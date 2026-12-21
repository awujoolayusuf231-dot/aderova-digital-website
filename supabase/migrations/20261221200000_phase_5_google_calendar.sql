-- Phase 5: secure Google Calendar connection and appointment sync metadata.
create table if not exists public.google_calendar_connections (
  id smallint primary key default 1 check (id = 1),
  connected_email text not null,
  calendar_id text not null default 'primary',
  refresh_token_encrypted text not null,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.google_calendar_connections enable row level security;
revoke all on public.google_calendar_connections from public, anon, authenticated;
grant all on public.google_calendar_connections to service_role;

alter table public.appointments
  add column if not exists calendar_event_id text,
  add column if not exists calendar_event_url text,
  add column if not exists calendar_sync_status text not null default 'not_connected',
  add column if not exists calendar_sync_error text;

alter table public.appointments
  drop constraint if exists appointments_calendar_sync_status_check;
alter table public.appointments
  add constraint appointments_calendar_sync_status_check
  check (calendar_sync_status in ('not_connected','synced','failed'));
