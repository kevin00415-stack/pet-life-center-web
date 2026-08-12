-- Run against an isolated/local database owner connection. Every fixture is rolled back.
begin;

create temp table guardian_rls_results (test_name text primary key, passed boolean not null);
grant select, insert on guardian_rls_results to authenticated;

insert into auth.users (id,email,email_confirmed_at,aud,role,created_at,updated_at) values
('11111111-1111-4111-8111-111111111111','guardian-rls-a@example.test',now(),'authenticated','authenticated',now(),now()),
('22222222-2222-4222-8222-222222222222','guardian-rls-b@example.test',now(),'authenticated','authenticated',now(),now()),
('33333333-3333-4333-8333-333333333333','guardian-rls-c@example.test',now(),'authenticated','authenticated',now(),now());

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select public.guardian_create_conversation_with_email_invite('guardian-rls-b@example.test','RLS invite test');

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
select public.guardian_respond_to_conversation_invite((select id from public.conversation_invites limit 1),true);
insert into guardian_rls_results values
('invite_accepts_for_matching_email_hash',(select count(*)=1 from public.conversations)),
('invite_creates_two_members',(select count(*)=2 from public.conversation_members));

reset role;
insert into public.messages(id,conversation_id,sender_id,client_message_id,message_type,original_text,original_language,client_created_at)
select 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id,'11111111-1111-4111-8111-111111111111','cccccccc-cccc-4ccc-8ccc-cccccccccccc','text','private','en-US',now()
from public.conversations limit 1;
insert into public.message_attachments(id,message_id,conversation_id,uploader_id,object_path,file_name,mime_type,byte_size)
select 'dddddddd-dddd-4ddd-8ddd-dddddddddddd','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id,'11111111-1111-4111-8111-111111111111',null,'private.jpg','image/jpeg',10
from public.conversations limit 1;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',true);
insert into guardian_rls_results values
('nonmember_conversation_hidden',(select count(*)=0 from public.conversations)),
('nonmember_message_hidden',(select count(*)=0 from public.messages)),
('nonmember_attachment_hidden',(select count(*)=0 from public.message_attachments));

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
begin
  begin
    insert into public.messages(id,conversation_id,sender_id,client_message_id,message_type,original_text,client_created_at)
    select 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',id,'22222222-2222-4222-8222-222222222222','ffffffff-ffff-4fff-8fff-ffffffffffff','text','forged',now()
    from public.conversations limit 1;
    insert into guardian_rls_results values ('forged_sender_blocked',false);
  exception when insufficient_privilege then
    insert into guardian_rls_results values ('forged_sender_blocked',true);
  end;
end;
$$;

do $$
begin
  if exists (select 1 from guardian_rls_results where not passed) then
    raise exception 'guardian-messages-rls-test-failed';
  end if;
end;
$$;

select * from guardian_rls_results order by test_name;
rollback;
