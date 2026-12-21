-- In-app notifications for client portal and internal workspace events.
create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('message','project','milestone','file','invoice')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 500),
  href text not null default '/portal',
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists user_notifications_recipient_created_idx on public.user_notifications(recipient_user_id,created_at desc);
create index if not exists user_notifications_unread_idx on public.user_notifications(recipient_user_id,created_at desc) where read_at is null;
create unique index if not exists user_notifications_dedupe_idx on public.user_notifications(recipient_user_id,dedupe_key) where dedupe_key is not null;
alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon;
grant select,update on public.user_notifications to authenticated;
drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications for select to authenticated using(recipient_user_id=(select auth.uid()));
drop policy if exists "Users mark own notifications read" on public.user_notifications;
create policy "Users mark own notifications read" on public.user_notifications for update to authenticated using(recipient_user_id=(select auth.uid())) with check(recipient_user_id=(select auth.uid()));

create or replace function public.create_user_notification(p_recipient uuid,p_type text,p_title text,p_body text,p_href text,p_metadata jsonb default '{}'::jsonb,p_dedupe_key text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_recipient is null then return; end if;
 insert into public.user_notifications(recipient_user_id,type,title,body,href,metadata,dedupe_key)
 values(p_recipient,p_type,p_title,left(p_body,500),p_href,coalesce(p_metadata,'{}'::jsonb),p_dedupe_key)
 on conflict(recipient_user_id,dedupe_key) where dedupe_key is not null do nothing;
end;$$;
revoke all on function public.create_user_notification(uuid,text,text,text,text,jsonb,text) from public,anon,authenticated;

create or replace function public.notify_client_message_participants()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_client uuid; v_subject text; v_sender_name text; v_staff record;
begin
 select c.client_user_id,c.subject into v_client,v_subject from public.client_conversations c where c.id=new.conversation_id;
 if new.sender_role='client' then
  select coalesce(cp.display_name,u.email,'A client') into v_sender_name from auth.users u left join public.client_profiles cp on cp.user_id=u.id where u.id=new.sender_user_id;
  for v_staff in select id from auth.users where coalesce(raw_app_meta_data->>'role','') in ('owner','admin','sales','support') loop
   perform public.create_user_notification(v_staff.id,'message','New client message',coalesce(v_sender_name,'A client')||' sent a message: '||left(new.body,300),'/admin/messages',jsonb_build_object('conversation_id',new.conversation_id),'client-message:'||new.id::text||':'||v_staff.id::text);
  end loop;
 elsif v_client is not null then
  perform public.create_user_notification(v_client,'message','New reply from Aderova','Aderova replied to "'||coalesce(v_subject,'your conversation')||'": '||left(new.body,300),'/portal',jsonb_build_object('conversation_id',new.conversation_id),'staff-message:'||new.id::text);
 end if;
 return new;
end;$$;
revoke all on function public.notify_client_message_participants() from public,anon,authenticated;
drop trigger if exists client_message_notification on public.client_messages;
create trigger client_message_notification after insert on public.client_messages for each row execute function public.notify_client_message_participants();

create or replace function public.notify_client_project_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  perform public.create_user_notification(new.client_user_id,'project','A project has been created','Your Aderova project "'||new.name||'" is now available in your portal.','/portal',jsonb_build_object('project_id',new.id),'project-created:'||new.id::text);
 elsif old.status is distinct from new.status or old.progress is distinct from new.progress or old.due_date is distinct from new.due_date then
  perform public.create_user_notification(new.client_user_id,'project','Your project was updated','"'||new.name||'" has a new status or delivery update.','/portal',jsonb_build_object('project_id',new.id),'project-update:'||new.id::text||':'||new.updated_at::text);
 end if;
 return new;
end;$$;
revoke all on function public.notify_client_project_change() from public,anon,authenticated;
drop trigger if exists client_project_created_notification on public.client_projects;
create trigger client_project_created_notification after insert on public.client_projects for each row execute function public.notify_client_project_change();
drop trigger if exists client_project_updated_notification on public.client_projects;
create trigger client_project_updated_notification after update on public.client_projects for each row execute function public.notify_client_project_change();

create or replace function public.notify_client_milestone_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_client uuid; v_project_name text;
begin
 select p.client_user_id,p.name into v_client,v_project_name from public.client_projects p where p.id=new.project_id;
 if v_client is not null and (tg_op='INSERT' or old.status is distinct from new.status or old.due_date is distinct from new.due_date) then
  perform public.create_user_notification(v_client,'milestone','Project milestone updated','"'||new.title||'" in "'||coalesce(v_project_name,'your project')||'" has been added or updated.','/portal',jsonb_build_object('project_id',new.project_id,'milestone_id',new.id),'milestone:'||new.id::text||':'||new.updated_at::text);
 end if;
 return new;
end;$$;
revoke all on function public.notify_client_milestone_change() from public,anon,authenticated;
drop trigger if exists client_milestone_insert_notification on public.project_milestones;
create trigger client_milestone_insert_notification after insert on public.project_milestones for each row execute function public.notify_client_milestone_change();
drop trigger if exists client_milestone_update_notification on public.project_milestones;
create trigger client_milestone_update_notification after update on public.project_milestones for each row execute function public.notify_client_milestone_change();

create or replace function public.notify_client_file_shared()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_client uuid; v_project_name text;
begin
 select p.client_user_id,p.name into v_client,v_project_name from public.client_projects p where p.id=new.project_id;
 if v_client is not null and new.visibility='client' and (tg_op='INSERT' or old.visibility is distinct from new.visibility or old.approval_status is distinct from new.approval_status) then
  perform public.create_user_notification(v_client,'file','A project file is available','"'||new.file_name||'" is available in "'||coalesce(v_project_name,'your project')||'".','/portal',jsonb_build_object('project_id',new.project_id,'file_id',new.id),'file-shared:'||new.id::text||':'||new.updated_at::text);
 end if;
 return new;
end;$$;
revoke all on function public.notify_client_file_shared() from public,anon,authenticated;
drop trigger if exists client_file_shared_insert_notification on public.project_files;
create trigger client_file_shared_insert_notification after insert on public.project_files for each row execute function public.notify_client_file_shared();
drop trigger if exists client_file_shared_update_notification on public.project_files;
create trigger client_file_shared_update_notification after update on public.project_files for each row execute function public.notify_client_file_shared();

create or replace function public.notify_client_invoice_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status not in ('draft','void') and (tg_op='INSERT' or old.status is distinct from new.status or old.amount_paid is distinct from new.amount_paid) then
  perform public.create_user_notification(new.client_user_id,'invoice',case when new.status='paid' then 'Invoice marked as paid' else 'Invoice updated' end,'Invoice '||new.invoice_number||' ('||new.title||') has been updated.','/portal',jsonb_build_object('invoice_id',new.id),'invoice:'||new.id::text||':'||new.updated_at::text||':'||new.status);
 end if;
 return new;
end;$$;
revoke all on function public.notify_client_invoice_change() from public,anon,authenticated;
drop trigger if exists client_invoice_insert_notification on public.client_invoices;
create trigger client_invoice_insert_notification after insert on public.client_invoices for each row execute function public.notify_client_invoice_change();
drop trigger if exists client_invoice_update_notification on public.client_invoices;
create trigger client_invoice_update_notification after update on public.client_invoices for each row execute function public.notify_client_invoice_change();

-- Users may only change the read timestamp on their own notification rows.
revoke update on table public.user_notifications from authenticated;
grant update(read_at) on table public.user_notifications to authenticated;
