-- Headaway starter schema for Supabase (PostgreSQL).
-- Core columns stay stable. Extra or changing fields live in JSONB,
-- so you can add keys now and promote them to real columns later.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'admin')),
  extra jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_dossiers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.profiles (id) on delete cascade,
  status text not null default 'draft',
  profile_section jsonb not null default '{}'::jsonb,
  passport_section jsonb not null default '{}'::jsonb,
  studies_section jsonb not null default '{}'::jsonb,
  university_section jsonb not null default '{}'::jsonb,
  finance_section jsonb not null default '{}'::jsonb,
  documents_section jsonb not null default '{}'::jsonb,
  progress smallint not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists student_dossiers_status_idx on public.student_dossiers (status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

drop trigger if exists student_dossiers_set_updated_at on public.student_dossiers;
create trigger student_dossiers_set_updated_at
before update on public.student_dossiers
for each row execute procedure public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'student'
  )
  on conflict (id) do nothing;

  insert into public.student_dossiers (student_id)
  values (new.id)
  on conflict (student_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.student_dossiers enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
on public.profiles
for select
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
using (id = auth.uid())
with check (id = auth.uid() and role = 'student');

drop policy if exists "dossiers_select_own_or_admin" on public.student_dossiers;
create policy "dossiers_select_own_or_admin"
on public.student_dossiers
for select
using (student_id = auth.uid() or public.is_admin());

drop policy if exists "dossiers_update_own" on public.student_dossiers;
create policy "dossiers_update_own"
on public.student_dossiers
for update
using (student_id = auth.uid())
with check (student_id = auth.uid());

create table if not exists public.form_catalog (
  id text primary key,
  catalog jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.anabin_catalog (
  id text primary key,
  catalog jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.form_catalog enable row level security;
alter table public.anabin_catalog enable row level security;

create table if not exists public.student_files (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  form_id text not null,
  field_key text not null,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes integer not null check (size_bytes > 0),
  content_base64 text not null,
  created_at timestamptz not null default now()
);

create index if not exists student_files_student_idx on public.student_files (student_id, form_id, field_key);

alter table public.student_files enable row level security;

create table if not exists public.pending_registrations (
  email text primary key,
  password_enc text not null,
  code_hash text not null,
  expires_at bigint not null,
  attempts integer not null default 0,
  last_sent_at bigint not null default 0,
  mode text not null,
  user_id text not null default ''
);

alter table public.pending_registrations enable row level security;

drop policy if exists "student_files_select_own_or_admin" on public.student_files;
create policy "student_files_select_own_or_admin"
on public.student_files
for select
using (student_id = auth.uid() or public.is_admin());

-- Make an admin after that person has registered:
-- update public.profiles set role = 'admin' where email = 'admin@example.com';
