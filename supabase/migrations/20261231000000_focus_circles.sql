create table public.study_circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 40),
  next_at timestamptz,
  created_at timestamptz not null default now());
create table public.study_circle_members (
  circle_id uuid not null references public.study_circles(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (circle_id, user_id));
alter table public.study_circles enable row level security;
alter table public.study_circle_members enable row level security;
revoke all on public.study_circles, public.study_circle_members from anon, authenticated;
grant select, delete on public.study_circles, public.study_circle_members to authenticated;
grant insert (name), update (next_at) on public.study_circles to authenticated;
grant insert (circle_id) on public.study_circle_members to authenticated;
create policy "list" on public.study_circles for select to authenticated using (not private.is_blocked((select auth.uid()), owner_id));
create policy "create" on public.study_circles for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "schedule" on public.study_circles for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "delete own" on public.study_circles for delete to authenticated using (owner_id = (select auth.uid()));
create policy "see members" on public.study_circle_members for select to authenticated using (true);
create policy "join" on public.study_circle_members for insert to authenticated with check (user_id = (select auth.uid())
  and exists (select 1 from public.study_circles c where c.id = circle_id));
create policy "leave" on public.study_circle_members for delete to authenticated using (user_id = (select auth.uid()));

create function private.circle_limits() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'study_circles' then
    perform pg_advisory_xact_lock(hashtext(new.owner_id::text));
    if (select count(*) from public.study_circles where owner_id = new.owner_id) >= 3 then
      raise exception 'You can own up to 3 circles' using errcode = 'P0001'; end if;
  else
    perform pg_advisory_xact_lock(hashtext(new.circle_id::text));
    if (select count(*) from public.study_circle_members where circle_id = new.circle_id) >= 8 then
      raise exception 'This circle is full (8 people)' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger circle_cap before insert on public.study_circles for each row execute function private.circle_limits();
create trigger member_cap before insert on public.study_circle_members for each row execute function private.circle_limits();
create function private.circle_owner_joins() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.study_circle_members values (new.id, new.owner_id); return new; end $$;
create trigger circle_owner after insert on public.study_circles for each row execute function private.circle_owner_joins();

do $$
declare d text := pg_get_functiondef('private.can_enter_ambient(text,uuid)'::regprocedure); n text;
begin
  n := replace(d, '_user is not null and (', '_user is not null and (exists (select 1 from public.study_circle_members s where s.circle_id::text = _room and s.user_id = _user) or ');
  if n = d then raise exception 'not patched'; end if;
  execute n;
end $$;
