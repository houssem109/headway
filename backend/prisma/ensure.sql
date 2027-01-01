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

-- One student can keep several reviews. Drop the old one-review unique index.
do $$
begin
  if to_regclass('public.client_reviews') is not null then
    alter table public.client_reviews drop constraint if exists client_reviews_student_id_key;
    drop index if exists public.client_reviews_student_id_key;
    create index if not exists client_reviews_student_id_idx on public.client_reviews (student_id);
  end if;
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

do $$
declare
  item record;
begin
  for item in
    select * from (values
      ('programs', 'programs_level_check', 'level in (''Bachelor'', ''Master'')'),
      ('field_definitions', 'field_definitions_entity_check', 'entity in (''university'', ''program'', ''test'')'),
      ('field_definitions', 'field_definitions_type_check', 'type in (''text'', ''long_text'', ''number'', ''url'', ''date'', ''boolean'', ''select'', ''multi_select'')'),
      ('field_definitions', 'field_definitions_level_check', 'applies_to_level in (''Bachelor'', ''Master'', ''both'')')
    ) as checks(tbl, name, expr)
  loop
    if to_regclass('public.' || item.tbl) is not null and not exists (
      select 1 from pg_constraint where conname = item.name and conrelid = to_regclass('public.' || item.tbl)
    ) then
      execute format('alter table public.%I add constraint %I check (%s)', item.tbl, item.name, item.expr);
    end if;
  end loop;

  -- Catalog tables are only reached through the API.
  for item in
    select t.tbl, r.rolname
    from unnest(array['universities', 'university_logos', 'programs', 'tests', 'field_definitions', 'student_choices', 'procedure_steps', 'student_steps', 'step_files', 'step_events', 'procedure_settings', 'client_reviews']) as t(tbl)
    cross join pg_roles r
    where r.rolname in ('anon', 'authenticated') and to_regclass('public.' || t.tbl) is not null
  loop
    execute format('revoke all on table public.%I from %I', item.tbl, item.rolname);
  end loop;
end
$$;

notify pgrst, 'reload schema';
