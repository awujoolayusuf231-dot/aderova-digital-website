-- Phase 2: projects and milestones, visible only to the assigned active client and authorised staff.
create table if not exists public.client_projects (
 id uuid primary key default gen_random_uuid(), client_user_id uuid not null references public.client_profiles(user_id) on delete restrict,
 name text not null, description text, status text not null default 'planning' check(status in ('planning','in_progress','on_hold','review','completed','cancelled')),
 progress integer not null default 0 check(progress between 0 and 100), start_date date, due_date date, created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint client_project_name_length check(char_length(trim(name)) between 3 and 160),
 constraint client_project_description_length check(description is null or char_length(description)<=5000),
 constraint client_project_dates check(start_date is null or due_date is null or due_date>=start_date),
 constraint client_project_completed_progress check(status<>'completed' or progress=100)
);
create index if not exists client_projects_client_idx on public.client_projects(client_user_id,created_at desc);
create index if not exists client_projects_status_idx on public.client_projects(status,due_date);
alter table public.client_projects enable row level security;
drop policy if exists "Clients can view their own projects" on public.client_projects;
create policy "Clients can view their own projects" on public.client_projects for select to authenticated using(client_user_id=(select auth.uid()) and exists(select 1 from public.client_profiles cp where cp.user_id=(select auth.uid()) and cp.status='active'));
drop policy if exists "Aderova staff can view client projects" on public.client_projects;
create policy "Aderova staff can view client projects" on public.client_projects for select to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Aderova managers can create client projects" on public.client_projects;
create policy "Aderova managers can create client projects" on public.client_projects for insert to authenticated with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales') and exists(select 1 from public.client_profiles cp where cp.user_id=client_user_id and cp.status='active'));
drop policy if exists "Aderova managers can update client projects" on public.client_projects;
create policy "Aderova managers can update client projects" on public.client_projects for update to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales')) with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales') and exists(select 1 from public.client_profiles cp where cp.user_id=client_user_id and cp.status='active'));
drop policy if exists "Aderova managers can delete client projects" on public.client_projects;
create policy "Aderova managers can delete client projects" on public.client_projects for delete to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin'));
create table if not exists public.project_milestones (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.client_projects(id) on delete cascade,
 title text not null, description text, status text not null default 'upcoming' check(status in ('upcoming','in_progress','completed','blocked')),
 due_date date, sort_order integer not null default 0, completed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint project_milestone_title_length check(char_length(trim(title)) between 2 and 160),
 constraint project_milestone_description_length check(description is null or char_length(description)<=3000)
);
create index if not exists project_milestones_project_idx on public.project_milestones(project_id,sort_order,due_date);
alter table public.project_milestones enable row level security;
drop policy if exists "Clients can view milestones for their projects" on public.project_milestones;
create policy "Clients can view milestones for their projects" on public.project_milestones for select to authenticated using(exists(select 1 from public.client_projects p join public.client_profiles cp on cp.user_id=p.client_user_id where p.id=project_id and p.client_user_id=(select auth.uid()) and cp.status='active'));
drop policy if exists "Aderova staff can view project milestones" on public.project_milestones;
create policy "Aderova staff can view project milestones" on public.project_milestones for select to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Aderova managers can create project milestones" on public.project_milestones;
create policy "Aderova managers can create project milestones" on public.project_milestones for insert to authenticated with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales'));
drop policy if exists "Aderova managers can update project milestones" on public.project_milestones;
create policy "Aderova managers can update project milestones" on public.project_milestones for update to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales')) with check((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales'));
drop policy if exists "Aderova managers can delete project milestones" on public.project_milestones;
create policy "Aderova managers can delete project milestones" on public.project_milestones for delete to authenticated using((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin'));
revoke all on public.client_projects,public.project_milestones from public,anon;
grant select,insert,update,delete on public.client_projects,public.project_milestones to authenticated;
create or replace function public.touch_client_project_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now();return new;end;$$;
revoke all on function public.touch_client_project_updated_at() from public,anon,authenticated,service_role;
drop trigger if exists touch_client_project_updated_at on public.client_projects;
create trigger touch_client_project_updated_at before update on public.client_projects for each row execute function public.touch_client_project_updated_at();
create or replace function public.touch_project_milestone_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); if new.status='completed' and old.status<>'completed' then new.completed_at=now(); elsif new.status<>'completed' then new.completed_at=null; end if; return new;end;$$;
revoke all on function public.touch_project_milestone_updated_at() from public,anon,authenticated,service_role;
drop trigger if exists touch_project_milestone_updated_at on public.project_milestones;
create trigger touch_project_milestone_updated_at before update on public.project_milestones for each row execute function public.touch_project_milestone_updated_at();
