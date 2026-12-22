-- Enforce owner approval before an invoice can be issued to a client.
alter table public.client_invoices
  drop constraint if exists client_invoices_status_check;
alter table public.client_invoices
  add constraint client_invoices_status_check
  check (status in ('draft','pending_approval','sent','partially_paid','paid','overdue','void'));

alter table public.client_invoices
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz;

create or replace function public.enforce_client_invoice_owner_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_role text := coalesce(auth.jwt()->'app_metadata'->>'role', '');
begin
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'pending_approval') then
      raise exception 'Invoices must be saved as draft or submitted for owner approval.';
    end if;
    if new.approved_by is not null or new.approved_at is not null then
      raise exception 'Invoice approval metadata can only be set by the owner approval action.';
    end if;
    return new;
  end if;

  if new.status = 'sent' and old.status is distinct from 'sent' then
    if old.status <> 'pending_approval' or actor_role <> 'owner' then
      raise exception 'Only the platform owner can approve and issue an invoice awaiting approval.';
    end if;
    if new.approved_by is distinct from auth.uid() or new.approved_at is null then
      raise exception 'Owner approval metadata is required before issuing an invoice.';
    end if;
  end if;

  if (new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at)
     and actor_role <> 'owner' then
    raise exception 'Only the platform owner can change invoice approval metadata.';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_client_invoice_owner_approval() from public, anon, authenticated, service_role;
drop trigger if exists enforce_client_invoice_owner_approval on public.client_invoices;
create trigger enforce_client_invoice_owner_approval
before insert or update on public.client_invoices
for each row execute function public.enforce_client_invoice_owner_approval();
