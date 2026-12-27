create function public.ns_edit_own_reminder(item uuid, previous_due timestamptz, new_title text, new_due timestamptz, new_priority text, time_sensitive boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or new_due is null or not isfinite(new_due) or (new_due<>previous_due and new_due<=now()) then
   raise exception 'Invalid reminder time';
 end if;
 update public.ns_reminders set title=trim(new_title),due_at=new_due,priority=new_priority,sensitive=time_sensitive
 where id=item and user_id=auth.uid() and shared_by is null and source_id is null and due_at=previous_due;
 if not found then raise exception 'Reminder unavailable or changed'; end if;
end $$;
revoke all on function public.ns_edit_own_reminder(uuid,timestamptz,text,timestamptz,text,boolean) from public,anon;
grant execute on function public.ns_edit_own_reminder(uuid,timestamptz,text,timestamptz,text,boolean) to authenticated;