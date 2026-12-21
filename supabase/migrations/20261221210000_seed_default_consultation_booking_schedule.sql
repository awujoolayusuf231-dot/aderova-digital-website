-- Seed a usable default consultation service and weekday schedule.
-- Idempotent: preserves existing service and availability configuration.
insert into public.booking_services (
  name, description, duration_minutes, buffer_minutes,
  requires_approval, is_active, display_order
)
select
  'Discovery Consultation',
  'A 30-minute call to understand your business goals, challenges and the best next step with Aderova Digital.',
  30, 0, false, true, 0
where not exists (
  select 1 from public.booking_services
  where lower(trim(name)) = lower('Discovery Consultation')
);

insert into public.booking_availability (
  weekday, start_time, end_time, slot_interval_minutes, timezone, is_active
)
select weekday, time '09:00', time '17:00', 30, 'Africa/Lagos', true
from generate_series(1, 5) as weekday
on conflict (weekday) do nothing;
