alter table public.ns_reminders
 add column source_id uuid references public.ns_reminders(id) on delete cascade,
 add column shared_by uuid references public.ns_handles(id) on delete cascade,
 add constraint ns_share_once unique(source_id,user_id),
 add constraint ns_share_origin check ((source_id is null)=(shared_by is null));
revoke insert,update on public.ns_reminders from authenticated;
grant insert(user_id,title,due_at,priority,sensitive),update(done,due_at) on public.ns_reminders to authenticated;

create function public.ns_reminder_contacts()
returns table(person uuid,username text,accepted boolean,incoming boolean,shared uuid[])
language sql stable security definer set search_path='' as $$
 select h.id,h.username::text,f.accepted,f.recipient=auth.uid(),
 array(select r.source_id from public.ns_reminders r where r.shared_by=auth.uid() and r.user_id=h.id)
 from public.ns_friends f join public.ns_handles h on h.id=case when f.sender=auth.uid() then f.recipient else f.sender end
 where auth.uid() in (f.sender,f.recipient) order by h.username
$$;

create function public.ns_share_reminder(item uuid,person uuid,enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not enabled then
   delete from public.ns_reminders where source_id=item and shared_by=me and user_id=person;
   return;
 end if;
 perform 1 from public.ns_friends where accepted and
 ((sender=me and recipient=person) or (recipient=me and sender=person)) for share;
 if not found then raise exception 'Accepted friendship required'; end if;
 insert into public.ns_reminders(user_id,title,due_at,priority,sensitive,source_id,shared_by)
 select person,title,due_at,priority,sensitive,id,me from public.ns_reminders
 where id=item and user_id=me and source_id is null and not done
 on conflict(source_id,user_id) do nothing;
 if not found and not exists(select 1 from public.ns_reminders where source_id=item and user_id=person and shared_by=me)
 then raise exception 'Reminder unavailable'; end if;
end $$;

create function public.ns_clear_reminder_shares() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from public.ns_reminders where (shared_by=old.sender and user_id=old.recipient)
 or (shared_by=old.recipient and user_id=old.sender);
 return old;
end $$;
create trigger ns_clear_reminder_shares after delete on public.ns_friends
 for each row when(old.accepted) execute function public.ns_clear_reminder_shares();
revoke all on function public.ns_clear_reminder_shares(), public.ns_reminder_contacts(), public.ns_share_reminder(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.ns_reminder_contacts(), public.ns_share_reminder(uuid,uuid,boolean) to authenticated;