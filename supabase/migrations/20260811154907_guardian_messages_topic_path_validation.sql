begin;

create or replace function guardian_private.topic_conversation_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (select realtime.topic()) ~ '^guardian:conversation:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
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
    when split_part(object_name, '/', 1) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
      then split_part(object_name, '/', 1)::uuid
    else null
  end;
$$;

commit;
