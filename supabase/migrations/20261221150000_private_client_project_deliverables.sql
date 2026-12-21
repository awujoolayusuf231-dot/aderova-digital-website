-- Phase 3: private project files and deliverables.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('client-deliverables','client-deliverables',false,20971520,array['application/pdf','image/jpeg','image/png','image/webp','text/plain','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create table if not exists public.project_files(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.client_projects(id) on delete cascade,
 uploaded_by uuid not null references auth.users(id) on delete restrict,file_name text not null,storage_path text not null unique,
 mime_type text not null,file_size bigint not null check(file_size>0 and file_size<=20971520),
 category text not null default 'deliverable' check(category in ('brief','deliverable','reference','contract','invoice','other')),
 visibility text not null default 'client' check(visibility in ('client','internal')),
 approval_status text not null default 'shared' check(approval_status in ('shared','pending_review','approved','revision_requested')),
 client_note text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 constraint project_file_name_length check(char_length(trim(file_name)) between 1 and 255),
 constraint project_file_path_matches_project check(storage_path like project_id::text||'/%'),
 constraint project_file_note_length check(client_note is null or char_length(client_note)<=2000)
);
create index if not exists project_files_project_idx on public.project_files(project_id,created_at desc);
alter table public.project_files enable row level security;
drop policy if exists "Clients can view visible files for own projects" on public.project_files;
create policy "Clients can view visible files for own projects" on public.project_files for select to authenticated using(visibility='client' and exists(select 1 from public.client_projects p join public.client_profiles cp on cp.user_id=p.client_user_id where p.id=project_id and p.client_user_id=(select auth.uid()) and cp.status='active'));
drop policy if exists "Aderova staff can view project files" on public.project_files;
create policy "Aderova staff can view project files" on public.project_files for select to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Clients and staff can upload project files" on public.project_files;
create policy "Clients and staff can upload project files" on public.project_files for insert to authenticated with check(uploaded_by=(select auth.uid()) and storage_path like project_id::text||'/'||(select auth.uid())::text||'/%' and exists(select 1 from public.client_projects p join public.client_profiles cp on cp.user_id=p.client_user_id where p.id=project_id and cp.status='active' and (p.client_user_id=(select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'))) and ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support') or (visibility='client' and approval_status='pending_review')));
drop policy if exists "Aderova staff can update project files" on public.project_files;
create policy "Aderova staff can update project files" on public.project_files for update to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support')) with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Aderova managers can delete project files" on public.project_files;
create policy "Aderova managers can delete project files" on public.project_files for delete to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin'));
revoke all on public.project_files from public,anon;grant select,insert,update,delete on public.project_files to authenticated;
drop policy if exists "Project members can read deliverables" on storage.objects;
create policy "Project members can read deliverables" on storage.objects for select to authenticated
using(bucket_id='client-deliverables' and exists(
 select 1 from public.project_files f
 join public.client_projects p on p.id=f.project_id
 join public.client_profiles cp on cp.user_id=p.client_user_id
 where f.storage_path=name and cp.status='active'
 and ((p.client_user_id=(select auth.uid()) and f.visibility='client')
 or (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'))
));
drop policy if exists "Project members can upload deliverables" on storage.objects;
create policy "Project members can upload deliverables" on storage.objects for insert to authenticated with check(bucket_id='client-deliverables' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.client_projects p join public.client_profiles cp on cp.user_id=p.client_user_id where p.id=(storage.foldername(name))[1]::uuid and cp.status='active' and (p.client_user_id=(select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'))));
drop policy if exists "Project members can update own deliverables" on storage.objects;
create policy "Project members can update own deliverables" on storage.objects for update to authenticated using(bucket_id='client-deliverables' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.client_projects p where p.id=(storage.foldername(name))[1]::uuid and (p.client_user_id=(select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support')))) with check(bucket_id='client-deliverables' and (storage.foldername(name))[2]=(select auth.uid())::text);
drop policy if exists "Project managers can delete deliverables" on storage.objects;
create policy "Project managers can delete deliverables" on storage.objects for delete to authenticated using(bucket_id='client-deliverables' and (select auth.jwt()->'app_metadata'->>'role') in ('owner','admin') and exists(select 1 from public.client_projects p where p.id=(storage.foldername(name))[1]::uuid));
create or replace function public.touch_project_file_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now();return new;end;$$;
revoke all on function public.touch_project_file_updated_at() from public,anon,authenticated,service_role;
drop trigger if exists touch_project_file_updated_at on public.project_files;
create trigger touch_project_file_updated_at before update on public.project_files for each row execute function public.touch_project_file_updated_at();
