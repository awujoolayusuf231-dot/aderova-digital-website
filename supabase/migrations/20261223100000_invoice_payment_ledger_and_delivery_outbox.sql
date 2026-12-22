-- Phase 3A: immutable invoice payment ledger and reliable invoice delivery queue.
-- Existing invoices and aggregate payment totals are preserved.

create table if not exists public.invoice_payment_transactions (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.client_invoices(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  payment_method text not null check (char_length(trim(payment_method)) between 1 and 80),
  payment_reference text,
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint invoice_payment_reference_length check (payment_reference is null or char_length(payment_reference) <= 160),
  constraint invoice_payment_notes_length check (notes is null or char_length(notes) <= 2000)
);

create index if not exists invoice_payment_transactions_invoice_idx
  on public.invoice_payment_transactions(invoice_id, created_at desc);
create unique index if not exists invoice_payment_transactions_reference_unique
  on public.invoice_payment_transactions(invoice_id, payment_reference)
  where payment_reference is not null and btrim(payment_reference) <> '';

alter table public.invoice_payment_transactions enable row level security;
drop policy if exists "Aderova staff can view invoice payment transactions" on public.invoice_payment_transactions;
create policy "Aderova staff can view invoice payment transactions"
  on public.invoice_payment_transactions for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Clients can view own invoice payment transactions" on public.invoice_payment_transactions;
create policy "Clients can view own invoice payment transactions"
  on public.invoice_payment_transactions for select to authenticated
  using (exists (
    select 1 from public.client_invoices i
    join public.client_profiles cp on cp.user_id = i.client_user_id
    where i.id = invoice_id and i.client_user_id = (select auth.uid())
      and cp.status = 'active' and i.status <> 'draft'
  ));
drop policy if exists "Aderova managers can record invoice payments" on public.invoice_payment_transactions;
create policy "Aderova managers can record invoice payments"
  on public.invoice_payment_transactions for insert to authenticated
  with check (
    (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales')
    and exists (
      select 1 from public.client_invoices i
      where i.id = invoice_id and i.status in ('sent','partially_paid','overdue')
    )
    and (recorded_by is null or recorded_by = (select auth.uid()))
  );
revoke all on public.invoice_payment_transactions from public, anon;
grant select, insert on public.invoice_payment_transactions to authenticated;

-- Seed a single clearly-labelled opening transaction for historical aggregate payments.
-- This preserves old totals without pretending that historical individual transactions are known.
insert into public.invoice_payment_transactions(invoice_id, amount, payment_method, payment_reference, notes, recorded_by, created_at)
select i.id, i.amount_paid, coalesce(nullif(i.payment_method,''),'Historical record'),
       i.payment_reference,
       coalesce(nullif(i.payment_notes,''),'Opening balance migrated from the previous invoice payment total.'),
       i.issued_by, coalesce(i.paid_at, i.updated_at, i.created_at)
from public.client_invoices i
where i.amount_paid > 0
  and not exists (
    select 1 from public.invoice_payment_transactions t
    where t.invoice_id = i.id
  )
on conflict do nothing;

create or replace function public.sync_invoice_payment_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total numeric(14,2);
  v_paid numeric(14,2);
begin
  select total_amount into v_total
  from public.client_invoices where id = new.invoice_id for update;
  if not found then raise exception 'Invoice not found.'; end if;

  select coalesce(sum(amount),0) into v_paid
  from public.invoice_payment_transactions where invoice_id = new.invoice_id;

  if v_paid > v_total then
    raise exception 'Recorded payments cannot exceed the invoice total.';
  end if;

  update public.client_invoices
  set amount_paid = v_paid,
      status = case
        when v_paid = 0 then 'sent'
        when v_paid >= v_total then 'paid'
        else 'partially_paid'
      end,
      paid_at = case when v_paid >= v_total then coalesce(paid_at, now()) else null end
  where id = new.invoice_id;
  return new;
end;
$$;
revoke all on function public.sync_invoice_payment_total() from public, anon, authenticated, service_role;
drop trigger if exists sync_invoice_payment_total on public.invoice_payment_transactions;
create trigger sync_invoice_payment_total
after insert on public.invoice_payment_transactions
for each row execute function public.sync_invoice_payment_total();

-- Immutable ledger: corrections are made with a separate reversal/adjustment workflow, never edits.
create or replace function public.prevent_invoice_payment_mutation()
returns trigger language plpgsql set search_path = ''
as $$ begin raise exception 'Invoice payment history is immutable.'; end; $$;
revoke all on function public.prevent_invoice_payment_mutation() from public, anon, authenticated, service_role;
drop trigger if exists prevent_invoice_payment_update on public.invoice_payment_transactions;
create trigger prevent_invoice_payment_update before update or delete
on public.invoice_payment_transactions for each row execute function public.prevent_invoice_payment_mutation();

create table if not exists public.invoice_delivery_outbox (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.client_invoices(id) on delete restrict,
  recipient text not null check (char_length(trim(recipient)) between 3 and 254),
  requested_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','processing','sent','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists invoice_delivery_outbox_pending_idx
  on public.invoice_delivery_outbox(status, next_attempt_at, created_at);

alter table public.invoice_delivery_outbox enable row level security;
drop policy if exists "Aderova managers can queue invoice delivery" on public.invoice_delivery_outbox;
create policy "Aderova managers can queue invoice delivery"
  on public.invoice_delivery_outbox for insert to authenticated
  with check (
    (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales')
    and (requested_by is null or requested_by = (select auth.uid()))
    and exists (select 1 from public.client_invoices i where i.id = invoice_id and i.status in ('sent','partially_paid','paid','overdue'))
  );
drop policy if exists "Aderova staff can view invoice delivery status" on public.invoice_delivery_outbox;
create policy "Aderova staff can view invoice delivery status"
  on public.invoice_delivery_outbox for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
revoke all on public.invoice_delivery_outbox from public, anon;
grant select, insert on public.invoice_delivery_outbox to authenticated;

-- A private storage bucket for generated invoice PDFs. Access is issued through authenticated server routes.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('client-invoices', 'client-invoices', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Aderova staff can manage invoice PDFs" on storage.objects;
create policy "Aderova staff can manage invoice PDFs"
  on storage.objects for all to authenticated
  using (bucket_id = 'client-invoices' and (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales'))
  with check (bucket_id = 'client-invoices' and (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales'));
drop policy if exists "Clients can read own invoice PDFs" on storage.objects;
create policy "Clients can read own invoice PDFs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'client-invoices'
    and exists (
      select 1 from public.client_invoices i
      join public.client_profiles cp on cp.user_id = i.client_user_id
      where i.id::text = (storage.foldername(name))[1]
        and i.client_user_id = (select auth.uid())
        and cp.status = 'active' and i.status <> 'draft'
    )
  );
