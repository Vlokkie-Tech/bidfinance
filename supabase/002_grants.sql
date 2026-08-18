-- Fix: RLS policies only filter rows — the role still needs a table-level
-- grant to query the table at all. admin_users was missing this.
grant select, insert, update on public.applications to authenticated;
grant select on public.admin_users to authenticated;
