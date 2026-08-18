-- Bidfinance: private storage bucket for ID/selfie verification documents.
-- Run this in Supabase Dashboard → SQL Editor → New query.

insert into storage.buckets (id, name, public)
values ('verification', 'verification', false)
on conflict (id) do nothing;

-- Files are stored as "<user_id>/<kind>.<ext>" — each policy checks that
-- the first path segment matches the requesting user's own id.

create policy "Users can upload their own verification documents"
  on storage.objects for insert
  with check (
    bucket_id = 'verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can view their own verification documents"
  on storage.objects for select
  using (
    bucket_id = 'verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can replace their own verification documents"
  on storage.objects for update
  using (
    bucket_id = 'verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Same admin pattern as the applications table: only user_ids listed in
-- admin_users can see every file, not just their own.
create policy "Admins can view all verification documents"
  on storage.objects for select
  using (
    bucket_id = 'verification'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );
