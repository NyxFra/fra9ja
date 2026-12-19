-- Fra9ja starter database. Run this entire file in Supabase SQL Editor.
-- Public registration is enabled by Supabase Auth. Only authenticated members can read community content.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Fra9ja member' check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 160),
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1200),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;

-- Profiles are visible only to signed-in community members. Members can edit only themselves.
create policy "members read profiles" on public.profiles for select to authenticated using (true);
create policy "members create own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "members update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "members read visible posts" on public.posts for select to authenticated using (is_hidden = false or author_id = auth.uid());
create policy "members create own posts" on public.posts for insert to authenticated with check (auth.uid() = author_id);
create policy "authors delete own posts" on public.posts for delete to authenticated using (auth.uid() = author_id);

create policy "members read comments" on public.comments for select to authenticated using (
  exists (select 1 from public.posts p where p.id = post_id and p.is_hidden = false)
);
create policy "members create own comments" on public.comments for insert to authenticated with check (auth.uid() = author_id);
create policy "authors delete own comments" on public.comments for delete to authenticated using (auth.uid() = author_id);

create policy "members submit reports" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
-- No member read/update policy for reports: reports are private to moderators/service-side tooling.

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists comments_post_id_idx on public.comments(post_id);
create index if not exists reports_status_idx on public.reports(status);

-- Create a profile automatically after each signup. Display name comes from signup metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name',''), 'Fra9ja member'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- IMPORTANT: For moderation, use the Supabase dashboard to review reports and hide posts.
-- Do not give ordinary users access to reports or allow users to set their own moderator role.
