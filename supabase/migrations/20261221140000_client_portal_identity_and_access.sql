-- Phase 1: client identity, account state and row-level access.
create table if not exists public.client_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  company_name text,
  phone text,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_profile_name_length check (char_length(trim(display_name)) between 2 and 120),
  constraint client_profile_company_length check (company_name is null or char_length(company_name) <= 160),
  constraint client_profile_phone_length check (phone is null or char_length(phone) <= 40)
);
create index if not exists client_profiles_status_idx on public.client_profiles(status);
alter table public.client_profiles enable row level security;
drop policy if exists "Clients can read their own active profile" on public.client_profiles;
create policy "Clients can read their own active profile" on public.client_profiles for select to authenticated using (user_id=(select auth.uid()) and status='active');
drop policy if exists "Aderova admins can read client profiles" on public.client_profiles;
create policy "Aderova admins can read client profiles" on public.client_profiles for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin','sales','support'));
drop policy if exists "Aderova admins can create client profiles" on public.client_profiles;
create policy "Aderova admins can create client profiles" on public.client_profiles for insert to authenticated with check ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin'));
drop policy if exists "Aderova admins can update client profiles" on public.client_profiles;
create policy "Aderova admins can update client profiles" on public.client_profiles for update to authenticated using ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin')) with check ((select auth.jwt()->'app_metadata'->>'role') in ('owner','admin'));
revoke all on public.client_profiles from public,anon;
grant select,insert,update on public.client_profiles to authenticated;
create or replace function public.sync_client_profile_role() returns trigger language plpgsql security definer set search_path='' as $$
declare v_role text;
begin
 select raw_app_meta_data->>'role' into v_role from auth.users where id=new.user_id for update;
 if new.status='active' then
  update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('role','client'),updated_at=now()
  where id=new.user_id and (raw_app_meta_data->>'role' is null or raw_app_meta_data->>'role'='client');
 elsif new.status='suspended' and v_role='client' then
  update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)-'role',updated_at=now() where id=new.user_id;
 end if;
 return new;
end;$$;
revoke all on function public.sync_client_profile_role() from public,anon,authenticated,service_role;
drop trigger if exists sync_client_profile_role_after_change on public.client_profiles;
create trigger sync_client_profile_role_after_change after insert or update of status on public.client_profiles for each row execute function public.sync_client_profile_role();
create or replace function public.touch_client_profile_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end;$$;
revoke all on function public.touch_client_profile_updated_at() from public,anon,authenticated,service_role;
drop trigger if exists touch_client_profile_updated_at on public.client_profiles;
create trigger touch_client_profile_updated_at before update on public.client_profiles for each row execute function public.touch_client_profile_updated_at();
