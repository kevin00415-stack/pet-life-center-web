begin;

create or replace function public.guardian_respond_to_conversation_invite(
  invite_id uuid,
  accept_invite boolean
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target public.conversation_invites%rowtype;
begin
  if actor_id is null then raise exception 'guardian-auth-required'; end if;
  select * into target
  from public.conversation_invites
  where id = invite_id and status = 'pending' and expires_at > now()
  for update;
  if target.id is null then raise exception 'guardian-invite-unavailable'; end if;
  if accept_invite then
    insert into public.conversation_members (conversation_id, user_id, role)
    values (target.conversation_id, actor_id, 'member');
    update public.conversation_invites
      set status = 'accepted', responded_at = now()
      where id = target.id;
  else
    update public.conversation_invites
      set status = 'declined', responded_at = now()
      where id = target.id;
  end if;
  return target.conversation_id;
end;
$$;

revoke all on function public.guardian_respond_to_conversation_invite(uuid, boolean) from public, anon;
grant execute on function public.guardian_respond_to_conversation_invite(uuid, boolean) to authenticated;

commit;
