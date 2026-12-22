-- Phase 3B: record explicit owner approval for every invoice email delivery.
alter table public.invoice_delivery_outbox
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz;
create index if not exists invoice_delivery_outbox_invoice_idx
  on public.invoice_delivery_outbox(invoice_id, created_at desc);

-- Enforce owner approval at the database boundary as well as in the server action.
drop policy if exists "Aderova managers can queue invoice delivery" on public.invoice_delivery_outbox;
create policy "Only owner can approve and queue invoice delivery"
  on public.invoice_delivery_outbox for insert to authenticated
  with check (
    (select auth.jwt()->'app_metadata'->>'role') = 'owner'
    and requested_by = (select auth.uid())
    and approved_by = (select auth.uid())
    and approved_at is not null
    and exists (
      select 1 from public.client_invoices i
      where i.id = invoice_id and i.status in ('sent','partially_paid','paid','overdue')
    )
  );
