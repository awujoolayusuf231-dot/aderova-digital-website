-- Phase 2: public consultation booking, configurable services, weekly availability and blackout periods.
-- Existing appointments remain intact; bookings are added to the existing appointments table.

create table if not exists public.booking_services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_minutes integer not null default 30 check (duration_minutes between 15 and 240),
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 120),
  requires_approval boolean not null default false,
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_service_name_length check (char_length(trim(name)) between 3 and 100),
  constraint booking_service_description_length check (description is null or char_length(description) <= 500)
);

create table if not exists public.booking_availability (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null unique check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_interval_minutes integer not null default 30 check (slot_interval_minutes between 15 and 240),
  timezone text not null default 'Africa/Lagos',
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint booking_availability_time_order check (end_time > start_time)
);

create table if not exists public.booking_blocks (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint booking_block_time_order check (ends_at > starts_at),
  constraint booking_block_reason_length check (reason is null or char_length(reason) <= 300)
);

alter table public.appointments
  add column if not exists booking_service_id uuid references public.booking_services(id) on delete set null,
  add column if not exists guest_name text,
  add column if not exists guest_email text,
  add column if not exists guest_phone text,
  add column if not exists booking_source text,
  add column if not exists booking_request_note text;

alter table public.appointments
  drop constraint if exists appointments_booking_source_check;
alter table public.appointments
  add constraint appointments_booking_source_check
  check (booking_source is null or booking_source in ('website','assistant','admin'));

alter table public.appointments
  drop constraint if exists appointments_guest_name_length;
alter table public.appointments
  add constraint appointments_guest_name_length
  check (guest_name is null or char_length(trim(guest_name)) between 2 and 160);
alter table public.appointments
  drop constraint if exists appointments_guest_email_length;
alter table public.appointments
  add constraint appointments_guest_email_length
  check (guest_email is null or (char_length(guest_email) <= 254 and position('@' in guest_email) > 1));
alter table public.appointments
  drop constraint if exists appointments_guest_phone_length;
alter table public.appointments
  add constraint appointments_guest_phone_length
  check (guest_phone is null or char_length(guest_phone) <= 40);
alter table public.appointments
  drop constraint if exists appointments_booking_note_length;
alter table public.appointments
  add constraint appointments_booking_note_length
  check (booking_request_note is null or char_length(booking_request_note) <= 2000);

create index if not exists appointments_booking_overlap_idx
  on public.appointments(starts_at, ends_at)
  where status in ('requested','confirmed');
create index if not exists booking_blocks_range_idx on public.booking_blocks(starts_at, ends_at);
create index if not exists booking_services_active_idx on public.booking_services(is_active, display_order);

alter table public.booking_services enable row level security;
alter table public.booking_availability enable row level security;
alter table public.booking_blocks enable row level security;

drop policy if exists "Public can view active booking services" on public.booking_services;
create policy "Public can view active booking services"
  on public.booking_services for select to anon, authenticated using (is_active = true);
drop policy if exists "Staff manage booking services" on public.booking_services;
create policy "Staff manage booking services"
  on public.booking_services for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "Public can view active booking availability" on public.booking_availability;
create policy "Public can view active booking availability"
  on public.booking_availability for select to anon, authenticated using (is_active = true);
drop policy if exists "Staff manage booking availability" on public.booking_availability;
create policy "Staff manage booking availability"
  on public.booking_availability for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "Staff manage booking blocks" on public.booking_blocks;
create policy "Staff manage booking blocks"
  on public.booking_blocks for all to authenticated using (public.is_staff()) with check (public.is_staff());

grant select on public.booking_services, public.booking_availability to anon, authenticated;\ngrant all on public.booking_services, public.booking_availability, public.booking_blocks to service_role;
grant insert, update, delete on public.booking_services, public.booking_availability, public.booking_blocks to authenticated;
grant select on public.booking_blocks to authenticated;

create or replace function public.get_public_booking_slots(
  p_service_id uuid,
  p_from date default current_date,
  p_days integer default 21
)
returns table(slot_start timestamptz, slot_end timestamptz, timezone text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_service public.booking_services%rowtype;
  v_day record;
  v_local_date date;
  v_local_start timestamp;
  v_local_end timestamp;
  v_slot timestamp;
  v_slot_start timestamptz;
  v_slot_end timestamptz;
begin
  if p_days < 1 or p_days > 45 then
    raise exception 'Booking window must be between 1 and 45 days.';
  end if;
  select * into v_service from public.booking_services
   where id = p_service_id and is_active = true;
  if not found then return; end if;

  for v_day in
    select a.weekday, a.start_time, a.end_time, a.slot_interval_minutes, a.timezone
      from public.booking_availability a
     where a.is_active = true
  loop
    for v_local_date in
      select d::date
        from generate_series(p_from::timestamp, (p_from + p_days - 1)::timestamp, interval '1 day') d
       where extract(dow from d)::integer = v_day.weekday
    loop
      v_local_start := v_local_date + v_day.start_time;
      v_local_end := v_local_date + v_day.end_time;
      v_slot := v_local_start;
      while v_slot + make_interval(mins => v_service.duration_minutes) <= v_local_end loop
        v_slot_start := v_slot at time zone v_day.timezone;
        v_slot_end := (v_slot + make_interval(mins => v_service.duration_minutes)) at time zone v_day.timezone;
        if v_slot_start > now()
          and not exists (
            select 1 from public.appointments a
             where a.status in ('requested','confirmed')
               and a.starts_at < v_slot_end + make_interval(mins => v_service.buffer_minutes)
               and coalesce(a.ends_at, a.starts_at) + make_interval(mins => coalesce((select bs.buffer_minutes from public.booking_services bs where bs.id = a.booking_service_id), 0)) > v_slot_start
          )
          and not exists (
            select 1 from public.booking_blocks b
             where b.starts_at < v_slot_end and b.ends_at > v_slot_start
          )
        then
          slot_start := v_slot_start;
          slot_end := v_slot_end;
          timezone := v_day.timezone;
          return next;
        end if;
        v_slot := v_slot + make_interval(mins => v_day.slot_interval_minutes);
      end loop;
    end loop;
  end loop;
end;
$$;

revoke all on function public.get_public_booking_slots(uuid,date,integer) from public;
grant execute on function public.get_public_booking_slots(uuid,date,integer) to anon, authenticated, service_role;

create or replace function public.create_public_appointment(
  p_service_id uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_starts_at timestamptz,
  p_timezone text,
  p_note text default null,
  p_source text default 'website'
)
returns table(appointment_id uuid, appointment_status public.appointment_status, starts_at timestamptz, ends_at timestamptz, service_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service public.booking_services%rowtype;
  v_appointment_id uuid;
  v_status public.appointment_status;
  v_end timestamptz;
  v_lead_id uuid;
  v_timezone text;
begin
  if char_length(trim(coalesce(p_name,''))) not between 2 and 160
     or char_length(trim(coalesce(p_email,''))) > 254
     or position('@' in coalesce(p_email,'')) < 2
     or char_length(coalesce(p_phone,'')) > 40
     or char_length(coalesce(p_note,'')) > 2000 then
    raise exception 'Please provide valid contact details.';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'Choose a future consultation time.';
  end if;
  if p_source not in ('website','assistant') then
    raise exception 'Invalid booking source.';
  end if;

  select * into v_service from public.booking_services
   where id = p_service_id and is_active = true;
  if not found then raise exception 'This consultation service is no longer available.'; end if;

  v_timezone := coalesce(nullif(p_timezone,''),'Africa/Lagos');
  if not exists(select 1 from pg_timezone_names where name = v_timezone) then
    raise exception 'Choose a valid timezone.';
  end if;
  v_end := p_starts_at + make_interval(mins => v_service.duration_minutes);

  -- Serialize concurrent attempts for the same start date before checking overlap.
  perform pg_advisory_xact_lock(hashtextextended('aderova-booking:' || (p_starts_at at time zone v_timezone)::date::text, 0));

  if not exists (
    select 1 from public.booking_availability a
     where a.is_active = true
       and a.weekday = extract(dow from p_starts_at at time zone a.timezone)::integer
       and (p_starts_at at time zone a.timezone)::time >= a.start_time
       and (v_end at time zone a.timezone)::time <= a.end_time
       and a.timezone = v_timezone
       and mod(extract(epoch from ((p_starts_at at time zone a.timezone)::time - a.start_time))::integer, a.slot_interval_minutes * 60) = 0
  ) then
    raise exception 'That time is outside the consultation schedule.';
  end if;

  if exists (
    select 1 from public.appointments a
     where a.status in ('requested','confirmed')
       and a.starts_at < v_end + make_interval(mins => v_service.buffer_minutes)
       and coalesce(a.ends_at,a.starts_at) + make_interval(mins => coalesce((select bs.buffer_minutes from public.booking_services bs where bs.id = a.booking_service_id), 0)) > p_starts_at
  ) or exists (
    select 1 from public.booking_blocks b
     where b.starts_at < v_end and b.ends_at > p_starts_at
  ) then
    raise exception 'That consultation time has just been booked. Please choose another slot.';
  end if;

  insert into public.leads(full_name,email,phone,service_interest,message,source,consent_to_contact,consent_at)
  values(trim(p_name),lower(trim(p_email)),nullif(trim(coalesce(p_phone,'')),''),array[v_service.name],
    nullif(trim(coalesce(p_note,'')),''),'website',true,now())
  returning id into v_lead_id;

  v_status := case when v_service.requires_approval then 'requested'::public.appointment_status else 'confirmed'::public.appointment_status end;
  insert into public.appointments(lead_id,title,starts_at,ends_at,timezone,status,guest_name,guest_email,guest_phone,booking_source,booking_service_id,booking_request_note)
  values(v_lead_id,v_service.name,p_starts_at,v_end,v_timezone,v_status,trim(p_name),lower(trim(p_email)),
    nullif(trim(coalesce(p_phone,'')),''),p_source,p_service_id,nullif(trim(coalesce(p_note,'')),''))
  returning id into v_appointment_id;

  return query select v_appointment_id,v_status,p_starts_at,v_end,v_service.name;
end;
$$;

revoke all on function public.create_public_appointment(uuid,text,text,text,timestamptz,text,text,text) from public, anon, authenticated;
grant execute on function public.create_public_appointment(uuid,text,text,text,timestamptz,text,text,text) to service_role;

create or replace function public.touch_booking_service_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function public.touch_booking_service_updated_at() from public, anon, authenticated, service_role;
drop trigger if exists touch_booking_service_updated_at on public.booking_services;
create trigger touch_booking_service_updated_at before update on public.booking_services
for each row execute function public.touch_booking_service_updated_at();
