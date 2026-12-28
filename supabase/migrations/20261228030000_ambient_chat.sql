create table public.ambient_messages (
  id uuid primary key default gen_random_uuid(),
  room text not null check (room in ('study','chill','night','gaming','music')),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 200),
  created_at timestamptz not null default now());
create index on public.ambient_messages (room, created_at desc);
create index on public.ambient_messages (user_id, created_at desc);
alter table public.ambient_messages enable row level security;
revoke all on public.ambient_messages from anon, authenticated;
grant select on public.ambient_messages to authenticated;
grant insert (room, content) on public.ambient_messages to authenticated;
create policy "read recent unblocked" on public.ambient_messages for select to authenticated
using (created_at > now() - interval '24 hours' and not private.is_blocked((select auth.uid()), user_id));
create policy "send own" on public.ambient_messages for insert to authenticated
with check (user_id = (select auth.uid()));
create function private.limit_ambient() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if exists (select 1 from public.ambient_messages where user_id = new.user_id and created_at > clock_timestamp() - interval '1 second') then
    raise exception 'Slow down' using errcode = 'P0001';
  end if;
  new.created_at := clock_timestamp();
  return new;
end $$;
create trigger ambient_rate_limit before insert on public.ambient_messages for each row execute function private.limit_ambient();
alter publication supabase_realtime add table public.ambient_messages;

create function public.blocked_ids() returns setof uuid language sql stable security definer set search_path = '' as $$
  select blocked_id from public.user_blocks where blocker_id = auth.uid()
  union select blocker_id from public.user_blocks where blocked_id = auth.uid() $$;
revoke execute on function public.blocked_ids() from public, anon;
grant execute on function public.blocked_ids() to authenticated;
