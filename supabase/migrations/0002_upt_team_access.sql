-- Allow every active operator assigned to an UPT to manage that UPT's referrals,
-- while keeping UPT assignment immutable for UPT operators.
create or replace function public.can_edit_referral(ref_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.referrals r
    join public.profiles p on p.id = auth.uid() and p.active = true
    where r.id = ref_id
      and p.role = 'upt_operator'
      and p.upt_name = r.upt_name
  );
$$;

drop policy if exists "upt update own referrals or kanwil" on public.referrals;
create policy "upt update own referrals or kanwil" on public.referrals
for update to authenticated
using (public.can_edit_referral(id) or public.is_kanwil_verifier())
with check (
  public.is_kanwil_verifier()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.active = true
      and p.role = 'upt_operator'
      and p.upt_name = upt_name
  )
);

-- Kanwil may create referrals on behalf of UPT during controlled legacy-data migration.
drop policy if exists "kanwil create referrals" on public.referrals;
create policy "kanwil create referrals" on public.referrals
for insert to authenticated
with check (public.is_kanwil_verifier() and created_by = auth.uid());

-- Kanwil may register existing HTTPS document links during legacy-data migration.
drop policy if exists "kanwil register legacy documents" on public.referral_documents;
create policy "kanwil register legacy documents" on public.referral_documents
for insert to authenticated
with check (
  public.is_kanwil_verifier()
  and drive_url is not null
  and drive_url ~ '^https://'
  and status = 'menunggu_verifikasi'
);
