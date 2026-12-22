-- Phase 3B: record explicit owner approval for every invoice email delivery.
alter table public.invoice_delivery_outbox
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz;
create index if not exists invoice_delivery_outbox_invoice_idx
  on public.invoice_delivery_outbox(invoice_id, created_at desc);
