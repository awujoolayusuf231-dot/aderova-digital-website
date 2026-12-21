create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.lead_submission_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists lead_submission_attempts_ip_created_idx
  on private.lead_submission_attempts (ip_hash, created_at desc);

revoke all on table private.lead_submission_attempts from public, anon, authenticated, service_role;

create or replace function public.consume_lead_submission(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
begin
  if auth.role() <> 'service_role' or p_ip_hash is null or length(p_ip_hash) <> 64 then
    raise exception 'Not authorised.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_ip_hash, 0));

  select count(*)::integer
    into v_attempts
  from private.lead_submission_attempts
  where ip_hash = p_ip_hash
    and created_at > pg_catalog.now() - interval '1 hour';

  if v_attempts >= 5 then
    return false;
  end if;

  insert into private.lead_submission_attempts (ip_hash) values (p_ip_hash);

  delete from private.lead_submission_attempts
  where created_at < pg_catalog.now() - interval '24 hours';

  return true;
end;
$$;

revoke all on function public.consume_lead_submission(text) from public, anon, authenticated;
grant execute on function public.consume_lead_submission(text) to service_role;

create or replace function public.audit_public_lead_creation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity_logs (actor_user_id, action, entity_type, entity_id, details, ip_hash)
  values (
    null,
    'lead.created',
    'lead',
    new.id::text,
    jsonb_build_object(
      'source', new.source,
      'service_interest', new.service_interest,
      'budget_provided', new.budget_range is not null,
      'consent_recorded', new.consent_to_contact
    ),
    new.metadata ->> 'ip_hash'
  );
  return new;
end;
$$;

drop trigger if exists audit_public_lead_creation on public.leads;
create trigger audit_public_lead_creation
after insert on public.leads
for each row execute function public.audit_public_lead_creation();
