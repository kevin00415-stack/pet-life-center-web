begin;

create schema if not exists guardian_private;
revoke all on schema guardian_private from public, anon;
grant usage on schema guardian_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind = 'direct'),
  title text check (title is null or char_length(title) between 1 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  muted boolean not null default false,
  archived_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.conversation_invites (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid not null references auth.users(id) on delete cascade,
  invite_channel text not null default 'email' check (invite_channel = 'email'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (conversation_id, invitee_user_id)
);

create table public.messages (
  id uuid primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  client_message_id uuid not null,
  message_type text not null check (message_type in ('text', 'image', 'video', 'file')),
  original_text text,
  original_language text check (original_language is null or original_language ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  client_created_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint messages_text_content_check check (
    (message_type = 'text' and original_text is not null and char_length(btrim(original_text)) between 1 and 10000)
    or (message_type <> 'text' and original_text is null)
  ),
  unique (sender_id, client_message_id),
  unique (id, conversation_id)
);

create table public.message_receipts (
  message_id uuid not null,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz,
  read_at timestamptz,
  deleted_for_me_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id),
  foreign key (message_id, conversation_id) references public.messages(id, conversation_id) on delete cascade
);

create table public.message_attachments (
  id uuid primary key,
  message_id uuid not null,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete restrict,
  bucket_id text not null default 'guardian-message-attachments' check (bucket_id = 'guardian-message-attachments'),
  object_path text not null,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (char_length(mime_type) between 1 and 127),
  byte_size bigint not null check (byte_size > 0),
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path),
  foreign key (message_id, conversation_id) references public.messages(id, conversation_id) on delete cascade
);

create index conversation_members_user_id_idx on public.conversation_members(user_id, conversation_id);
create index conversation_invites_invitee_idx on public.conversation_invites(invitee_user_id, status, created_at desc);
create index conversation_invites_inviter_rate_idx on public.conversation_invites(invited_by, created_at desc);
create index messages_conversation_created_idx on public.messages(conversation_id, created_at, id);
create index message_receipts_conversation_user_idx on public.message_receipts(conversation_id, user_id);
create index message_attachments_conversation_idx on public.message_attachments(conversation_id, message_id);

create or replace function guardian_private.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.conversation_members membership
      where membership.conversation_id = target_conversation_id
        and membership.user_id = (select auth.uid())
    );
$$;

create or replace function guardian_private.topic_conversation_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (select realtime.topic()) ~ '^guardian:conversation:[0-9a-fA-F-]{36}$'
      then substring((select realtime.topic()) from 23)::uuid
    else null
  end;
$$;

create or replace function guardian_private.storage_conversation_id(object_name text)
returns uuid
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) ~ '^[0-9a-fA-F-]{36}$'
      then split_part(object_name, '/', 1)::uuid
    else null
  end;
$$;

create or replace function guardian_private.handle_new_guardian_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger guardian_auth_user_profile
after insert on auth.users
for each row execute function guardian_private.handle_new_guardian_user();

create or replace function guardian_private.guard_message_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.id <> old.id
    or new.conversation_id <> old.conversation_id
    or new.sender_id <> old.sender_id
    or new.client_message_id <> old.client_message_id
    or new.client_created_at <> old.client_created_at
  ) then
    raise exception 'guardian-message-identity-immutable';
  end if;
  return new;
end;
$$;

create trigger guardian_message_identity_guard
before update on public.messages
for each row execute function guardian_private.guard_message_identity();

create or replace function guardian_private.broadcast_message_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_conversation_id uuid := coalesce(new.conversation_id, old.conversation_id);
begin
  perform realtime.broadcast_changes(
    'guardian:conversation:' || target_conversation_id::text,
    tg_op,
    tg_op,
    tg_table_name,
    tg_table_schema,
    new,
    old
  );
  return null;
end;
$$;

create trigger guardian_messages_broadcast
after insert or update or delete on public.messages
for each row execute function guardian_private.broadcast_message_change();

create trigger guardian_receipts_broadcast
after insert or update or delete on public.message_receipts
for each row execute function guardian_private.broadcast_message_change();

create or replace function public.guardian_create_conversation_with_email_invite(
  invitee_email text,
  conversation_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  invitee_id uuid;
  new_conversation_id uuid := gen_random_uuid();
  normalized_email text := lower(btrim(invitee_email));
begin
  if actor_id is null then
    raise exception 'guardian-auth-required';
  end if;
  if normalized_email = '' or normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'guardian-invite-unavailable';
  end if;
  if (
    select count(*)
    from public.conversation_invites
    where invited_by = actor_id and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'guardian-invite-rate-limited';
  end if;
  select id into invitee_id
  from auth.users
  where lower(email) = normalized_email and email_confirmed_at is not null
  limit 1;
  if invitee_id is null or invitee_id = actor_id then
    raise exception 'guardian-invite-unavailable';
  end if;

  insert into public.conversations (id, title, created_by)
  values (new_conversation_id, nullif(btrim(conversation_title), ''), actor_id);
  insert into public.conversation_members (conversation_id, user_id, role)
  values (new_conversation_id, actor_id, 'owner');
  insert into public.conversation_invites (conversation_id, invited_by, invitee_user_id)
  values (new_conversation_id, actor_id, invitee_id);
  return new_conversation_id;
end;
$$;

create or replace function public.guardian_respond_to_conversation_invite(
  invite_id uuid,
  accept_invite boolean
)
returns uuid
language plpgsql
security definer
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
    and invitee_user_id = actor_id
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

revoke all on function guardian_private.is_conversation_member(uuid) from public, anon;
revoke all on function guardian_private.topic_conversation_id() from public, anon;
revoke all on function guardian_private.storage_conversation_id(text) from public, anon;
revoke all on function guardian_private.handle_new_guardian_user() from public, anon, authenticated;
revoke all on function guardian_private.guard_message_identity() from public, anon, authenticated;
revoke all on function guardian_private.broadcast_message_change() from public, anon, authenticated;
grant execute on function guardian_private.is_conversation_member(uuid) to authenticated;
grant execute on function guardian_private.topic_conversation_id() to authenticated;
grant execute on function guardian_private.storage_conversation_id(text) to authenticated;
revoke all on function public.guardian_create_conversation_with_email_invite(text, text) from public, anon;
revoke all on function public.guardian_respond_to_conversation_invite(uuid, boolean) from public, anon;
grant execute on function public.guardian_create_conversation_with_email_invite(text, text) to authenticated;
grant execute on function public.guardian_respond_to_conversation_invite(uuid, boolean) to authenticated;

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.conversation_invites enable row level security;
alter table public.messages enable row level security;
alter table public.message_receipts enable row level security;
alter table public.message_attachments enable row level security;

create policy profiles_select_self on public.profiles for select to authenticated
using ((select auth.uid()) = id);
create policy profiles_insert_self on public.profiles for insert to authenticated
with check ((select auth.uid()) = id);
create policy profiles_update_self on public.profiles for update to authenticated
using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy conversations_select_member on public.conversations for select to authenticated
using (guardian_private.is_conversation_member(id));
create policy conversations_update_creator on public.conversations for update to authenticated
using ((select auth.uid()) = created_by and guardian_private.is_conversation_member(id))
with check ((select auth.uid()) = created_by and guardian_private.is_conversation_member(id));

create policy conversation_members_select_member on public.conversation_members for select to authenticated
using (guardian_private.is_conversation_member(conversation_id));
create policy conversation_members_update_self on public.conversation_members for update to authenticated
using ((select auth.uid()) = user_id and guardian_private.is_conversation_member(conversation_id))
with check ((select auth.uid()) = user_id and guardian_private.is_conversation_member(conversation_id));

create policy conversation_invites_select_party on public.conversation_invites for select to authenticated
using ((select auth.uid()) in (invited_by, invitee_user_id));

create policy messages_select_member on public.messages for select to authenticated
using (guardian_private.is_conversation_member(conversation_id));
create policy messages_insert_sender_member on public.messages for insert to authenticated
with check ((select auth.uid()) = sender_id and guardian_private.is_conversation_member(conversation_id));

create policy message_receipts_select_member on public.message_receipts for select to authenticated
using (guardian_private.is_conversation_member(conversation_id));
create policy message_receipts_insert_self on public.message_receipts for insert to authenticated
with check ((select auth.uid()) = user_id and guardian_private.is_conversation_member(conversation_id));
create policy message_receipts_update_self on public.message_receipts for update to authenticated
using ((select auth.uid()) = user_id and guardian_private.is_conversation_member(conversation_id))
with check ((select auth.uid()) = user_id and guardian_private.is_conversation_member(conversation_id));

create policy message_attachments_select_member on public.message_attachments for select to authenticated
using (guardian_private.is_conversation_member(conversation_id));
create policy message_attachments_insert_uploader on public.message_attachments for insert to authenticated
with check (
  (select auth.uid()) = uploader_id
  and guardian_private.is_conversation_member(conversation_id)
  and exists (
    select 1 from public.messages source_message
    where source_message.id = message_id
      and source_message.conversation_id = message_attachments.conversation_id
      and source_message.sender_id = (select auth.uid())
  )
);
create policy message_attachments_delete_uploader on public.message_attachments for delete to authenticated
using ((select auth.uid()) = uploader_id and guardian_private.is_conversation_member(conversation_id));

grant select, insert on public.profiles to authenticated;
grant update (display_name, updated_at) on public.profiles to authenticated;
grant select on public.conversations to authenticated;
grant update (title, updated_at) on public.conversations to authenticated;
grant select on public.conversation_members to authenticated;
grant update (last_read_at, muted, archived_at) on public.conversation_members to authenticated;
grant select on public.conversation_invites to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert on public.message_receipts to authenticated;
grant update (delivered_at, read_at, deleted_for_me_at, updated_at) on public.message_receipts to authenticated;
grant select, insert, delete on public.message_attachments to authenticated;

create policy guardian_private_broadcast_receive
on realtime.messages for select to authenticated
using (
  extension = 'broadcast'
  and guardian_private.is_conversation_member(guardian_private.topic_conversation_id())
);

insert into storage.buckets (id, name, public)
values ('guardian-message-attachments', 'guardian-message-attachments', false)
on conflict (id) do update set public = false;

create policy guardian_attachments_storage_select
on storage.objects for select to authenticated
using (
  bucket_id = 'guardian-message-attachments'
  and guardian_private.is_conversation_member(guardian_private.storage_conversation_id(name))
);
create policy guardian_attachments_storage_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'guardian-message-attachments'
  and owner_id = (select auth.uid())::text
  and guardian_private.is_conversation_member(guardian_private.storage_conversation_id(name))
);
create policy guardian_attachments_storage_update
on storage.objects for update to authenticated
using (bucket_id = 'guardian-message-attachments' and owner_id = (select auth.uid())::text)
with check (
  bucket_id = 'guardian-message-attachments'
  and owner_id = (select auth.uid())::text
  and guardian_private.is_conversation_member(guardian_private.storage_conversation_id(name))
);
create policy guardian_attachments_storage_delete
on storage.objects for delete to authenticated
using (bucket_id = 'guardian-message-attachments' and owner_id = (select auth.uid())::text);

comment on table public.conversation_invites is 'Registered-account email invite boundary. No public user search and no phone invite in V1.';
comment on table public.messages is 'Durability source of truth. Private Realtime Broadcast is notification transport only.';
comment on table public.message_attachments is 'Private attachment metadata. Binary objects remain in the private guardian-message-attachments bucket.';

commit;
