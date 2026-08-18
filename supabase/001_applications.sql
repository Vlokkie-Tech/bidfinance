-- Bidfinance: applications table + RLS
-- Run this whole file in Supabase Dashboard → SQL Editor → New query.

create extension if not exists pgcrypto;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'reviewing', 'approved', 'declined', 'funds_released')),

  -- Sign Up
  name text,
  email text,
  mobile text,

  -- Financing Selector / Amount Selector
  subject text check (subject in ('house', 'vehicle')),
  amount numeric,
  term integer,

  -- Bank Details (payout account)
  bank text,
  account_number text,
  account_type text,

  -- Confirm Details
  income numeric,
  debt numeric,
  employment text,
  job_length text,
  has_credit boolean,

  -- ID Scan / Selfie Scan
  id_document_url text,
  selfie_url text,

  -- Offers / Confirm & Sign
  selected_bank text,
  selected_rate numeric,
  selected_monthly numeric,
  total_repayable numeric,
  reference text,
  signed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists applications_user_id_idx on public.applications(user_id);
create index if not exists applications_status_idx on public.applications(status);

alter table public.applications enable row level security;

create policy "Users can view their own applications"
  on public.applications for select
  using (auth.uid() = user_id);

create policy "Users can insert their own applications"
  on public.applications for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own applications"
  on public.applications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- Admin access: a small table of user_ids allowed to see every application.
-- Populated separately once you've logged in for the first time (next step).
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.admin_users enable row level security;

create policy "Users can check their own admin status"
  on public.admin_users for select
  using (auth.uid() = user_id);

create policy "Admins can view all applications"
  on public.applications for select
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
