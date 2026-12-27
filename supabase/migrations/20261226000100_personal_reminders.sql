create table public.ns_reminders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(length(trim(title)) between 1 and 120),
 due_at timestamptz not null,
 priority text not null check(priority in ('High','Medium','Low')),
 sensitive boolean not null default false,
 done boolean not null default false
);
create index ns_reminder_due on public.ns_reminders(user_id,done,due_at);
alter table public.ns_reminders enable row level security;
revoke all on public.ns_reminders from public,anon,authenticated;
grant select,insert,update,delete on public.ns_reminders to authenticated;
create policy own_reminders on public.ns_reminders for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));