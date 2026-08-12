begin;

drop policy conversation_invites_select_party on public.conversation_invites;

alter table public.profiles add column email_hash bytea;
update public.profiles profile
set email_hash = extensions.digest(lower(btrim(auth_user.email)), 'sha256')
from auth.users auth_user
where auth_user.id = profile.id and auth_user.email is not null;
alter table public.profiles alter column email_hash set not null;

alter table public.conversation_invites add column invitee_email_hash bytea;
update public.conversation_invites invite
set invitee_email_hash = extensions.digest(lower(btrim(auth_user.email)), 'sha256')
from auth.users auth_user
where auth_user.id = invite.invitee_user_id and auth_user.email is not null;
alter table public.conversation_invites alter column invitee_email_hash set not null;
alter table public.conversation_invites drop column invitee_user_id;
alter table public.conversation_invites
  add constraint conversation_invites_conversation_email_key unique (conversation_id, invitee_email_hash);

create or replace function guardian_private.handle_new_guardian_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then
    raise exception 'guardian-email-required';
  end if;
  insert into public.profiles (id, email_hash)
  values (new.id, extensions.digest(lower(btrim(new.email)), 'sha256'))
  on conflict (id) do update
    set email_hash = excluded.email_hash, updated_at = now();
  return new;
end;
$$;

create trigger guardian_auth_user_email_profile
after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function guardian_private.handle_new_guardian_user();

drop function public.guardian_create_conversation_with_email_invite(text, text);
drop function public.guardian_respond_to_conversation_invite(uuid, boolean);

create policy conversations_insert_creator on public.conversations for insert to authenticated
with check ((select auth.uid()) = created_by);

create policy conversation_members_insert_authorized_self on public.conversation_members for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    (
      role = 'owner'
      and exists (
        select 1 from public.conversations target_conversation
        where target_conversation.id = conversation_id
          and target_conversation.created_by = (select auth.uid())
      )
    )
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

create policy conversation_invites_select_party on public.conversation_invites for select to authenticated
using (
  (select auth.uid()) = invited_by
  or invitee_email_hash = (
    select own_profile.email_hash
    from public.profiles own_profile
    where own_profile.id = (select auth.uid())
  )
);

create policy conversation_invites_insert_member on public.conversation_invites for insert to authenticated
with check (
  (select auth.uid()) = invited_by
  and guardian_private.is_conversation_member(conversation_id)
  and invite_channel = 'email'
  and invitee_email_hash <> (
    select own_profile.email_hash
    from public.profiles own_profile
    where own_profile.id = (select auth.uid())
  )
);

create policy conversation_invites_update_invitee on public.conversation_invites for update to authenticated
using (
  status = 'pending'
  and expires_at > now()
  and invitee_email_hash = (
    select own_profile.email_hash
    from public.profiles own_profile
    where own_profile.id = (select auth.uid())
  )
)
with check (
  status in ('accepted', 'declined')
  and invitee_email_hash = (
    select own_profile.email_hash
    from public.profiles own_profile
    where own_profile.id = (select auth.uid())
  )
);

grant insert on public.conversations to authenticated;
grant insert on public.conversation_members to authenticated;
grant insert on public.conversation_invites to authenticated;
grant update (status, responded_at) on public.conversation_invites to authenticated;

create or replace function public.guardian_create_conversation_with_email_invite(
  invitee_email text,
  conversation_title text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  new_conversation_id uuid := gen_random_uuid();
  normalized_email text := lower(btrim(invitee_email));
  target_email_hash bytea;
  own_email_hash bytea;
begin
  if actor_id is null then
    raise exception 'guardian-auth-required';
  end if;
  if normalized_email = '' or normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'guardian-invite-unavailable';
  end if;

  target_email_hash := extensions.digest(normalized_email, 'sha256');
  select email_hash into own_email_hash
  from public.profiles
  where id = actor_id;
  if own_email_hash is null or target_email_hash = own_email_hash then
    raise exception 'guardian-invite-unavailable';
  end if;

  if (
    select count(*)
    from public.conversation_invites
    where invited_by = actor_id and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'guardian-invite-rate-limited';
  end if;

  insert into public.conversations (id, title, created_by)
  values (new_conversation_id, nullif(btrim(conversation_title), ''), actor_id);
  insert into public.conversation_members (conversation_id, user_id, role)
  values (new_conversation_id, actor_id, 'owner');
  insert into public.conversation_invites (
    conversation_id, invited_by, invitee_email_hash
  ) values (
    new_conversation_id, actor_id, target_email_hash
  );
  return new_conversation_id;
end;
$$;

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
  if actor_id is null then
    raise exception 'guardian-auth-required';
  end if;

  select * into target
  from public.conversation_invites
  where id = invite_id
    and status = 'pending'
    and expires_at > now()
  for update;
  if target.id is null then
    raise exception 'guardian-invite-unavailable';
  end if;

  if accept_invite then
    insert into public.conversation_members (conversation_id, user_id, role)
    values (target.conversation_id, actor_id, 'member')
    on conflict (conversation_id, user_id) do nothing;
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

revoke all on function public.guardian_create_conversation_with_email_invite(text, text) from public, anon;
revoke all on function public.guardian_respond_to_conversation_invite(uuid, boolean) from public, anon;
grant execute on function public.guardian_create_conversation_with_email_invite(text, text) to authenticated;
grant execute on function public.guardian_respond_to_conversation_invite(uuid, boolean) to authenticated;

comment on column public.profiles.email_hash is 'SHA-256 of normalized verified Auth email; never used as a public directory.';
comment on column public.conversation_invites.invitee_email_hash is 'Private contact invite target. No public identity search or plaintext email persistence.';

commit;
