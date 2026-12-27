alter table public.ns_reminders add column note_id uuid references public.notes(id) on delete set null;
create index ns_reminders_note on public.ns_reminders(note_id) where note_id is not null;
create policy own_note_link on public.ns_reminders as restrictive for insert to authenticated
with check (note_id is null or (shared_by is null and source_id is null and exists (
 select 1 from public.notes n where n.id=ns_reminders.note_id and n.user_id=(select auth.uid())
)));
grant insert(note_id) on public.ns_reminders to authenticated;