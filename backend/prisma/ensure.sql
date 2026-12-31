do $$
begin
  alter table public.profiles
    add constraint profiles_role_check check (role in ('student', 'admin'));
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  alter table public.student_dossiers
    add constraint student_dossiers_progress_check check (progress between 0 and 100);
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  alter table public.student_files
    add constraint student_files_size_bytes_check check (size_bytes > 0);
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  alter table public.profiles
    add constraint profiles_id_fkey
    foreign key (id) references auth.users (id) on delete cascade;
exception
  when duplicate_object then null;
end
$$;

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
alter table public.form_catalog enable row level security;
alter table public.anabin_catalog enable row level security;
alter table public.student_files enable row level security;
alter table public.pending_registrations enable row level security;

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

drop policy if exists "student_files_select_own_or_admin" on public.student_files;
create policy "student_files_select_own_or_admin"
on public.student_files
for select
using (student_id = auth.uid() or public.is_admin());

notify pgrst, 'reload schema';
