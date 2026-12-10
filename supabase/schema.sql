create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 200),
  contact_email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  certificate_code text not null unique,
  recipient_name text not null,
  title text not null,
  issue_date date not null,
  file_hash text not null unique check (file_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'valid' check (status in ('valid', 'revoked')),
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  actor_id uuid,
  action text not null,
  certificate_id uuid references public.certificates (id) on delete cascade,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index certificates_institution_idx on public.certificates (institution_id, created_at desc);
create index audit_log_institution_idx on public.audit_log (institution_id, created_at desc);

create function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function public.owns_institution(p_institution_id uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.institutions
    where id = p_institution_id and user_id = auth.uid()
  );
$$;

create function public.is_approved_institution(p_institution_id uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.institutions
    where id = p_institution_id and user_id = auth.uid() and status = 'approved'
  );
$$;

alter table public.institutions enable row level security;
alter table public.admins enable row level security;
alter table public.certificates enable row level security;
alter table public.audit_log enable row level security;

create policy institutions_select on public.institutions
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy institutions_insert on public.institutions
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

create policy institutions_admin_update on public.institutions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy admins_select_self on public.admins
  for select to authenticated
  using (user_id = auth.uid());

create policy certificates_select on public.certificates
  for select to authenticated
  using (public.owns_institution(institution_id));

create policy certificates_insert on public.certificates
  for insert to authenticated
  with check (public.is_approved_institution(institution_id) and status = 'valid');

create policy audit_select on public.audit_log
  for select to authenticated
  using (public.owns_institution(institution_id));

revoke all on table public.institutions, public.admins, public.certificates, public.audit_log from anon;
revoke update, delete, truncate on table public.certificates, public.audit_log from authenticated;
revoke delete, truncate on table public.institutions from authenticated;
revoke insert, update, delete, truncate on table public.admins from authenticated;

create function public.log_certificate_issued() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (institution_id, actor_id, action, certificate_id, details)
  values (
    new.institution_id,
    auth.uid(),
    'certificate_issued',
    new.id,
    jsonb_build_object('certificate_code', new.certificate_code)
  );
  return new;
end;
$$;

create trigger certificates_issued
after insert on public.certificates
for each row execute function public.log_certificate_issued();

create function public.log_institution_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log (institution_id, actor_id, action, details)
    values (
      new.id,
      auth.uid(),
      'institution_' || new.status,
      jsonb_build_object('previous_status', old.status)
    );
  end if;
  return new;
end;
$$;

create trigger institutions_status_change
after update on public.institutions
for each row execute function public.log_institution_status();

create function public.revoke_certificate(p_certificate_id uuid, p_reason text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_institution_id uuid;
begin
  select institution_id into v_institution_id
  from public.certificates
  where id = p_certificate_id and status = 'valid';

  if v_institution_id is null or not public.is_approved_institution(v_institution_id) then
    raise exception 'Certificate not found, already revoked, or not allowed';
  end if;

  update public.certificates
  set status = 'revoked',
      revoked_at = now(),
      revoked_reason = nullif(trim(p_reason), '')
  where id = p_certificate_id;

  insert into public.audit_log (institution_id, actor_id, action, certificate_id, details)
  values (
    v_institution_id,
    auth.uid(),
    'certificate_revoked',
    p_certificate_id,
    jsonb_build_object('reason', nullif(trim(p_reason), ''))
  );
end;
$$;

create function public.verify_certificate(p_code text)
returns table (
  certificate_code text,
  recipient_name text,
  title text,
  issue_date date,
  institution_name text,
  status text,
  file_hash text
)
language sql security definer stable set search_path = public as $$
  select c.certificate_code, c.recipient_name, c.title, c.issue_date, i.name, c.status, c.file_hash
  from public.certificates c
  join public.institutions i on i.id = c.institution_id
  where c.certificate_code = upper(trim(p_code))
  limit 1;
$$;

create function public.verify_hash(p_hash text)
returns table (
  certificate_code text,
  recipient_name text,
  title text,
  issue_date date,
  institution_name text,
  status text,
  file_hash text
)
language sql security definer stable set search_path = public as $$
  select c.certificate_code, c.recipient_name, c.title, c.issue_date, i.name, c.status, c.file_hash
  from public.certificates c
  join public.institutions i on i.id = c.institution_id
  where c.file_hash = lower(trim(p_hash))
  limit 1;
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.owns_institution(uuid) from public;
revoke all on function public.is_approved_institution(uuid) from public;
revoke all on function public.revoke_certificate(uuid, text) from public;
revoke all on function public.verify_certificate(text) from public;
revoke all on function public.verify_hash(text) from public;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_institution(uuid) to authenticated;
grant execute on function public.is_approved_institution(uuid) to authenticated;
grant execute on function public.revoke_certificate(uuid, text) to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;
grant execute on function public.verify_hash(text) to anon, authenticated;
grant select, insert on table public.certificates to authenticated;
grant select on table public.audit_log to authenticated;
grant select, insert, update on table public.institutions to authenticated;
grant select on table public.admins to authenticated;
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.institutions (user_id, name, contact_email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'institution_name'), ''), 'Unnamed institution'),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
alter table public.certificates
  add column recipient_ref text not null check (char_length(recipient_ref) between 1 and 50);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-pdfs', 'certificate-pdfs', false, 2097152, array['application/pdf']);

create policy certificate_pdfs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'certificate-pdfs'
    and public.is_approved_institution(((storage.foldername(name))[1])::uuid)
  );

create policy certificate_pdfs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'certificate-pdfs'
    and public.owns_institution(((storage.foldername(name))[1])::uuid)
  );
  alter table public.certificates
  add column recipient_ref text not null check (char_length(recipient_ref) between 1 and 50);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-pdfs', 'certificate-pdfs', false, 2097152, array['application/pdf']);

create policy certificate_pdfs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'certificate-pdfs'
    and public.is_approved_institution(((storage.foldername(name))[1])::uuid)
  );

create policy certificate_pdfs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'certificate-pdfs'
    and public.owns_institution(((storage.foldername(name))[1])::uuid)
  );