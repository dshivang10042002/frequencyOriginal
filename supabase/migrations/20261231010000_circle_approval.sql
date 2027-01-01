alter table public.study_circle_members add column approved boolean not null default false;
update public.study_circle_members set approved = true;
grant update (approved) on public.study_circle_members to authenticated;
create policy "owner approves" on public.study_circle_members for update to authenticated
using (exists (select 1 from public.study_circles c where c.id = circle_id and c.owner_id = (select auth.uid())))
with check (exists (select 1 from public.study_circles c where c.id = circle_id and c.owner_id = (select auth.uid())));
drop policy "see members" on public.study_circle_members;
create policy "see members" on public.study_circle_members for select to authenticated using (approved or user_id = (select auth.uid())
  or exists (select 1 from public.study_circles c where c.id = circle_id and c.owner_id = (select auth.uid())));
drop policy "leave" on public.study_circle_members;
create policy "leave or remove" on public.study_circle_members for delete to authenticated using (
  exists (select 1 from public.study_circles c where c.id = circle_id and c.owner_id <> user_id
    and (user_id = (select auth.uid()) or c.owner_id = (select auth.uid()))));

create or replace function private.circle_owner_joins() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.study_circle_members (circle_id, user_id, approved) values (new.id, new.owner_id, true); return new; end $$;
-- the 8 person cap counts approved members, on joining and on approval
create or replace function private.circle_limits() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'study_circles' then
    perform pg_advisory_xact_lock(hashtext(new.owner_id::text));
    if (select count(*) from public.study_circles where owner_id = new.owner_id) >= 3 then
      raise exception 'You can own up to 3 circles' using errcode = 'P0001'; end if;
  else
    perform pg_advisory_xact_lock(hashtext(new.circle_id::text));
    if (select count(*) from public.study_circle_members where circle_id = new.circle_id and approved and user_id <> new.user_id) >= 8 then
      raise exception 'This circle is full (8 people)' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger approve_cap before update on public.study_circle_members for each row execute function private.circle_limits();

do $$
declare d text := pg_get_functiondef('private.can_enter_ambient(text,uuid)'::regprocedure); n text;
begin
  n := replace(d, 's.user_id = _user)', 's.user_id = _user and s.approved)');
  if n = d then raise exception 'not patched'; end if;
  execute n;
end $$;
