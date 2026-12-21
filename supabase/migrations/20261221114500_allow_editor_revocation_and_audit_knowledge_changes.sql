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
    if new.approved_for_ai is true and old.approved_for_ai is distinct from true and v_role not in ('owner','admin') then
      raise exception 'Only an owner or admin can approve AI knowledge.' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.audit_knowledge_article_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_action text;
  v_details jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'knowledge_article.created';
    v_details := jsonb_build_object('title', new.title, 'slug', new.slug, 'is_published', new.is_published, 'approved_for_ai', new.approved_for_ai);
  else
    v_action := 'knowledge_article.updated';
    v_details := jsonb_build_object(
      'title', new.title,
      'slug', new.slug,
      'is_published', new.is_published,
      'previous_is_published', old.is_published,
      'approved_for_ai', new.approved_for_ai,
      'previous_approved_for_ai', old.approved_for_ai
    );
  end if;
  insert into public.activity_logs(actor_user_id, action, entity_type, entity_id, details)
  values (v_actor, v_action, 'knowledge_article', new.id::text, v_details);
  return new;
end;
$$;

drop trigger if exists audit_knowledge_article_changes on public.knowledge_articles;
create trigger audit_knowledge_article_changes
after insert or update on public.knowledge_articles
for each row execute function public.audit_knowledge_article_changes();
