create or replace function public.can_manage_knowledge()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' in ('owner','admin','editor'), false);
$$;

create or replace function public.guard_knowledge_article_changes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role text := auth.jwt() -> 'app_metadata' ->> 'role';
begin
  if v_role not in ('owner','admin','editor') then
    raise exception 'You are not authorised to manage knowledge articles.' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if coalesce(new.approved_for_ai, false) and v_role not in ('owner','admin') then
      raise exception 'Only an owner or admin can approve AI knowledge.' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.approved_for_ai is distinct from old.approved_for_ai and v_role not in ('owner','admin') then
      raise exception 'Only an owner or admin can change AI approval.' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_knowledge_article_changes on public.knowledge_articles;
create trigger guard_knowledge_article_changes
before insert or update on public.knowledge_articles
for each row execute function public.guard_knowledge_article_changes();

drop policy if exists "Staff insert knowledge articles" on public.knowledge_articles;
drop policy if exists "Staff update knowledge articles" on public.knowledge_articles;
drop policy if exists "Staff delete knowledge articles" on public.knowledge_articles;

create policy "Editors insert knowledge articles"
on public.knowledge_articles for insert to authenticated
with check (public.can_manage_knowledge());

create policy "Editors update knowledge articles"
on public.knowledge_articles for update to authenticated
using (public.can_manage_knowledge())
with check (public.can_manage_knowledge());

create policy "Editors delete knowledge articles"
on public.knowledge_articles for delete to authenticated
using (auth.jwt() -> 'app_metadata' ->> 'role' in ('owner','admin'));
