-- Supabase foundation for Sistem Informasi Pelaporan Rujukan WATKESREHAB BANTEN
-- Run once in Supabase SQL Editor. Storage bucket is private by design.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('upt_operator', 'kanwil_verifier')),
  upt_name text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_upt_role_check check (
    (role = 'upt_operator' and nullif(trim(upt_name), '') is not null)
    or role = 'kanwil_verifier'
  )
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id),
  upt_name text not null,
  patient_name text not null,
  referral_date date not null,
  service_type text not null default 'Rawat Jalan' check (service_type in ('Rawat Jalan','Rawat Inap')),
  return_status text not null default 'Masih di RS' check (return_status in ('Masih di RS','Sudah kembali ke UPT','Meninggal Dunia')),
  return_date date,
  hospital_name text,
  diagnosis text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.referral_documents (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null references public.referrals(id) on delete cascade,
  category text not null check (category in (
    'surat_pengantar_rujukan',
    'surat_jawaban_rs',
    'resume_medis',
    'bukti_pelayanan_rs',
    'surat_kembali_upt',
    'dokumen_kematian'
  )),
  file_path text,
  drive_url text,
  original_file_name text,
  mime_type text,
  file_size_bytes bigint,
  status text not null default 'menunggu_verifikasi'
    check (status in ('belum_diunggah','menunggu_verifikasi','terverifikasi','perlu_perbaikan')),
  uploaded_by uuid references auth.users(id),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  verification_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (referral_id, category),
  constraint document_has_source check (
    file_path is not null or drive_url is not null
    or status = 'belum_diunggah'
  ),
  constraint drive_url_https check (
    drive_url is null or drive_url ~ '^https://'
  )
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  table_name text not null,
  record_id text not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists referrals_upt_date_idx on public.referrals (upt_name, referral_date desc);
create index if not exists referrals_patient_idx on public.referrals (lower(patient_name));
create index if not exists documents_referral_idx on public.referral_documents (referral_id, category);
create index if not exists audit_record_idx on public.audit_logs (table_name, record_id, created_at desc);

create or replace function public.current_app_role()
returns text
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles
  where id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.is_kanwil_verifier()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'kanwil_verifier', false);
$$;

create or replace function public.can_access_referral(ref_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.referrals r
    left join public.profiles p on p.id = auth.uid() and p.active = true
    where r.id = ref_id
      and (
        p.role = 'kanwil_verifier'
        or (p.role = 'upt_operator' and p.upt_name = r.upt_name)
      )
  );
$$;

create or replace function public.can_edit_referral(ref_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.referrals r
    join public.profiles p on p.id = auth.uid() and p.active = true
    where r.id = ref_id
      and p.role = 'upt_operator'
      and p.upt_name = r.upt_name
      and r.created_by = auth.uid()
  );
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
drop trigger if exists referrals_set_updated_at on public.referrals;
create trigger referrals_set_updated_at before update on public.referrals
for each row execute function public.set_updated_at();
drop trigger if exists documents_set_updated_at on public.referral_documents;
create trigger documents_set_updated_at before update on public.referral_documents
for each row execute function public.set_updated_at();

create or replace function public.write_audit_log()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  old_json jsonb;
  new_json jsonb;
  rec_id text;
begin
  if tg_op = 'INSERT' then
    new_json := to_jsonb(new);
    rec_id := new_json ->> 'id';
  elsif tg_op = 'UPDATE' then
    old_json := to_jsonb(old);
    new_json := to_jsonb(new);
    rec_id := coalesce(new_json ->> 'id', old_json ->> 'id');
  else
    old_json := to_jsonb(old);
    rec_id := old_json ->> 'id';
  end if;

  insert into public.audit_logs(actor_id, table_name, record_id, action, old_data, new_data)
  values (auth.uid(), tg_table_name, rec_id, tg_op, old_json, new_json);

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists referrals_audit on public.referrals;
create trigger referrals_audit after insert or update or delete on public.referrals
for each row execute function public.write_audit_log();
drop trigger if exists documents_audit on public.referral_documents;
create trigger documents_audit after insert or update or delete on public.referral_documents
for each row execute function public.write_audit_log();

alter table public.profiles enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_documents enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "profile read self or kanwil" on public.profiles;
create policy "profile read self or kanwil" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_kanwil_verifier());

drop policy if exists "kanwil manage profiles" on public.profiles;
create policy "kanwil manage profiles" on public.profiles
for all to authenticated
using (public.is_kanwil_verifier())
with check (public.is_kanwil_verifier());

drop policy if exists "read accessible referrals" on public.referrals;
create policy "read accessible referrals" on public.referrals
for select to authenticated
using (public.can_access_referral(id));

drop policy if exists "upt create own referrals" on public.referrals;
create policy "upt create own referrals" on public.referrals
for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active = true
      and p.role = 'upt_operator' and p.upt_name = upt_name
  )
);

drop policy if exists "upt update own referrals or kanwil" on public.referrals;
create policy "upt update own referrals or kanwil" on public.referrals
for update to authenticated
using (public.can_edit_referral(id) or public.is_kanwil_verifier())
with check (
  public.is_kanwil_verifier()
  or (
    created_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.active = true
        and p.role = 'upt_operator' and p.upt_name = upt_name
    )
  )
);

drop policy if exists "kanwil delete referrals" on public.referrals;
create policy "kanwil delete referrals" on public.referrals
for delete to authenticated
using (public.is_kanwil_verifier());

drop policy if exists "read accessible documents" on public.referral_documents;
create policy "read accessible documents" on public.referral_documents
for select to authenticated
using (public.can_access_referral(referral_id));

drop policy if exists "upt manage documents" on public.referral_documents;
create policy "upt manage documents" on public.referral_documents
for insert to authenticated
with check (
  uploaded_by = auth.uid()
  and public.can_edit_referral(referral_id)
  and status in ('menunggu_verifikasi','belum_diunggah')
);

drop policy if exists "upt replace documents or kanwil verify" on public.referral_documents;
create policy "upt replace documents or kanwil verify" on public.referral_documents
for update to authenticated
using (public.can_edit_referral(referral_id) or public.is_kanwil_verifier())
with check (
  public.is_kanwil_verifier()
  or (
    public.can_edit_referral(referral_id)
    and uploaded_by = auth.uid()
    and status in ('menunggu_verifikasi','belum_diunggah')
  )
);

drop policy if exists "kanwil delete documents" on public.referral_documents;
create policy "kanwil delete documents" on public.referral_documents
for delete to authenticated
using (public.is_kanwil_verifier());

drop policy if exists "read relevant audit logs" on public.audit_logs;
create policy "read relevant audit logs" on public.audit_logs
for select to authenticated
using (
  public.is_kanwil_verifier()
  or (
    table_name = 'referrals'
    and exists (
      select 1 from public.referrals r
      where r.id::text = record_id and public.can_access_referral(r.id)
    )
  )
);

-- Private bucket: never make this bucket public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rujukan-documents', 'rujukan-documents', false, 15728640, array['application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "read referral pdfs" on storage.objects;
create policy "read referral pdfs" on storage.objects
for select to authenticated
using (
  bucket_id = 'rujukan-documents'
  and exists (
    select 1 from public.referrals r
    where r.id::text = (storage.foldername(name))[1]
      and public.can_access_referral(r.id)
  )
);

drop policy if exists "upt upload referral pdfs" on storage.objects;
create policy "upt upload referral pdfs" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'rujukan-documents'
  and exists (
    select 1 from public.referrals r
    where r.id::text = (storage.foldername(name))[1]
      and public.can_edit_referral(r.id)
  )
);

drop policy if exists "upt update referral pdfs" on storage.objects;
create policy "upt update referral pdfs" on storage.objects
for update to authenticated
using (
  bucket_id = 'rujukan-documents'
  and exists (
    select 1 from public.referrals r
    where r.id::text = (storage.foldername(name))[1]
      and (public.can_edit_referral(r.id) or public.is_kanwil_verifier())
  )
)
with check (
  bucket_id = 'rujukan-documents'
  and exists (
    select 1 from public.referrals r
    where r.id::text = (storage.foldername(name))[1]
      and (public.can_edit_referral(r.id) or public.is_kanwil_verifier())
  )
);

drop policy if exists "kanwil delete referral pdfs" on storage.objects;
create policy "kanwil delete referral pdfs" on storage.objects
for delete to authenticated
using (
  bucket_id = 'rujukan-documents'
  and public.is_kanwil_verifier()
);

-- Provision users through Supabase Auth first, then insert matching rows into public.profiles.
-- Do not enable unrestricted public sign-up for this application.
