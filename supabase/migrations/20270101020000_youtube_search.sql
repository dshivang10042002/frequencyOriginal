-- server-only tables: RLS on, no policies
create table public.yt_search_cache (q text primary key, results jsonb not null, created_at timestamptz not null default now());
create table public.yt_search_log (user_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now());
create index on public.yt_search_log (user_id, created_at);
alter table public.yt_search_cache enable row level security;
alter table public.yt_search_log enable row level security;
revoke all on public.yt_search_cache, public.yt_search_log from anon, authenticated;
