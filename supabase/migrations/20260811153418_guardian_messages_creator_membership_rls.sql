begin;

create or replace function guardian_private.is_conversation_creator(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from public.conversations conversation
      where conversation.id = target_conversation_id
        and conversation.created_by = (select auth.uid())
    );
$$;
revoke all on function guardian_private.is_conversation_creator(uuid) from public, anon;
grant execute on function guardian_private.is_conversation_creator(uuid) to authenticated;

drop policy conversation_members_insert_authorized_self on public.conversation_members;
create policy conversation_members_insert_authorized_self on public.conversation_members for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    (role = 'owner' and guardian_private.is_conversation_creator(conversation_id))
    or (
      role = 'member'
      and exists (
        select 1
        from public.conversation_invites invite
        join public.profiles own_profile on own_profile.id = (select auth.uid())
        where invite.conversation_id = conversation_members.conversation_id
          and invite.invitee_email_hash = own_profile.email_hash
          and invite.status = 'pending'
          and invite.expires_at > now()
      )
    )
  )
);

commit;
