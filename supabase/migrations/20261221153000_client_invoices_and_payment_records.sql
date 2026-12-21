-- Phase 4: client invoices and payment records.
create table if not exists public.client_invoices(
 id uuid primary key default gen_random_uuid(),invoice_number text not null unique,
 client_user_id uuid not null references public.client_profiles(user_id) on delete restrict,
 project_id uuid references public.client_projects(id) on delete set null,title text not null,description text,
 currency char(3) not null default 'NGN',subtotal numeric(14,2) not null check(subtotal>=0),
 tax_amount numeric(14,2) not null default 0 check(tax_amount>=0),
 total_amount numeric(14,2) generated always as (subtotal+tax_amount) stored,
 amount_paid numeric(14,2) not null default 0 check(amount_paid>=0 and amount_paid<=subtotal+tax_amount),
 status text not null default 'draft' check(status in ('draft','sent','partially_paid','paid','overdue','void')),
 issue_date date not null default current_date,due_date date,payment_reference text,payment_method text,payment_notes text,
 issued_by uuid references auth.users(id) on delete set null,paid_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 constraint client_invoice_number_length check(char_length(trim(invoice_number)) between 3 and 40),
 constraint client_invoice_title_length check(char_length(trim(title)) between 3 and 180),
 constraint client_invoice_description_length check(description is null or char_length(description)<=3000),
 constraint client_invoice_currency check(currency ~ '^[A-Z]{3}$'),
 constraint client_invoice_dates check(due_date is null or due_date>=issue_date),
 constraint client_invoice_payment_method check(payment_method is null or char_length(payment_method)<=80),
 constraint client_invoice_reference check(payment_reference is null or char_length(payment_reference)<=160),
 constraint client_invoice_notes check(payment_notes is null or char_length(payment_notes)<=2000)
);
create index if not exists client_invoices_client_idx on public.client_invoices(client_user_id,issue_date desc);
create index if not exists client_invoices_status_idx on public.client_invoices(status,due_date);
alter table public.client_invoices enable row level security;
drop policy if exists "Clients can view own active invoices" on public.client_invoices;
create policy "Clients can view own active invoices" on public.client_invoices for select to authenticated using(client_user_id=(select auth.uid()) and exists(select 1 from public.client_profiles cp where cp.user_id=(select auth.uid()) and cp.status='active') and status<>'draft');
drop policy if exists "Aderova staff can view invoices" on public.client_invoices;
create policy "Aderova staff can view invoices" on public.client_invoices for select to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Aderova managers can create invoices" on public.client_invoices;
create policy "Aderova managers can create invoices" on public.client_invoices for insert to authenticated with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales') and exists(select 1 from public.client_profiles cp where cp.user_id=client_user_id and cp.status='active'));
drop policy if exists "Aderova managers can update invoices" on public.client_invoices;
create policy "Aderova managers can update invoices" on public.client_invoices for update to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales')) with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales') and exists(select 1 from public.client_profiles cp where cp.user_id=client_user_id and cp.status='active'));
drop policy if exists "Aderova managers can delete draft invoices" on public.client_invoices;
create policy "Aderova managers can delete draft invoices" on public.client_invoices for delete to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin') and status='draft');
revoke all on public.client_invoices from public,anon;grant select,insert,update,delete on public.client_invoices to authenticated;
create or replace function public.touch_client_invoice_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now();return new;end;$$;
revoke all on function public.touch_client_invoice_updated_at() from public,anon,authenticated,service_role;
drop trigger if exists touch_client_invoice_updated_at on public.client_invoices;
create trigger touch_client_invoice_updated_at before update on public.client_invoices for each row execute function public.touch_client_invoice_updated_at();
