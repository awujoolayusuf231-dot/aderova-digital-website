create table if not exists public.lead_email_outbox (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  recipient text not null,
  reply_to text,
  subject text not null,
  text_body text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  provider_message_id text,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lead_email_outbox_due_idx
  on public.lead_email_outbox (next_attempt_at, created_at)
  where status = 'pending';

alter table public.lead_email_outbox enable row level security;
revoke all on table public.lead_email_outbox from public, anon, authenticated;
grant select, insert, update on table public.lead_email_outbox to service_role;

create or replace function public.set_lead_email_outbox_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_lead_email_outbox_updated_at() from public, anon, authenticated, service_role;
drop trigger if exists set_lead_email_outbox_updated_at on public.lead_email_outbox;
create trigger set_lead_email_outbox_updated_at
before update on public.lead_email_outbox
for each row execute function public.set_lead_email_outbox_updated_at();
