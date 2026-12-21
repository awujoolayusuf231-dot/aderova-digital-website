alter table public.leads
  add column if not exists next_follow_up_date date;

drop function if exists public.manage_lead(uuid, text, text, uuid, text);

create or replace function public.manage_lead(
  p_lead_id uuid,
  p_status text,
  p_priority text,
  p_assigned_to uuid default null,
  p_note text default null,
  p_next_follow_up_date date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  v_actor uuid := auth.uid();
  v_old public.leads%rowtype;
begin
  if v_actor is null or v_role not in ('owner', 'admin', 'sales') then
    raise exception 'You are not authorised to manage leads.' using errcode = '42501';
  end if;
  if p_status not in ('new','contacted','qualified','proposal_sent','won','lost','archived') then
    raise exception 'Invalid lead status.' using errcode = '22023';
  end if;
  if p_priority not in ('low','normal','high','urgent') then
    raise exception 'Invalid lead priority.' using errcode = '22023';
  end if;
  if p_next_follow_up_date is not null and p_next_follow_up_date < current_date then
    raise exception 'Follow-up date cannot be in the past.' using errcode = '22023';
  end if;
  if p_assigned_to is not null and not exists (
    select 1 from public.staff_members s
    where s.user_id = p_assigned_to and s.is_active = true
  ) then
    raise exception 'Choose an active team member.' using errcode = '22023';
  end if;
  select * into v_old from public.leads where id = p_lead_id for update;
  if not found then
    raise exception 'Lead not found.' using errcode = 'P0002';
  end if;
  update public.leads
  set status = p_status::public.lead_status,
      priority = p_priority::public.lead_priority,
      assigned_to = p_assigned_to,
      next_follow_up_date = p_next_follow_up_date,
      last_contacted_at = case when p_status = 'contacted' and v_old.status::text <> 'contacted'
        then now() else last_contacted_at end,
      updated_at = now()
  where id = p_lead_id;
  insert into public.activity_logs(actor_user_id, action, entity_type, entity_id, details)
  values (
    v_actor, 'lead.updated', 'lead', p_lead_id::text,
    jsonb_build_object(
      'previous_status', v_old.status::text, 'status', p_status,
      'previous_priority', v_old.priority::text, 'priority', p_priority,
      'previous_assigned_to', v_old.assigned_to, 'assigned_to', p_assigned_to,
      'previous_follow_up_date', v_old.next_follow_up_date,
      'next_follow_up_date', p_next_follow_up_date,
      'note', nullif(left(trim(coalesce(p_note, '')), 1000), '')
    )
  );
end;
$$;

revoke all on function public.manage_lead(uuid, text, text, uuid, text, date) from public, anon;
grant execute on function public.manage_lead(uuid, text, text, uuid, text, date) to authenticated;
