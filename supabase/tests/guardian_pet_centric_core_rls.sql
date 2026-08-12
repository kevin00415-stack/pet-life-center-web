-- Guardian Pet-Centric Core Authorization RLS verification
-- 41 executable core cases; 6 resource-level cases remain deferred.
-- All identities and Pet/organization data are rollback-only fixtures.
begin;

create temp table guardian_core_results (
  test_id text primary key,
  passed boolean not null,
  detail text
);
grant select, insert on guardian_core_results to authenticated, anon;

create or replace function pg_temp.record_result(target_id text, did_pass boolean, result_detail text default null)
returns void
language plpgsql
as $$
begin
  insert into guardian_core_results(test_id, passed, detail)
  values (target_id, did_pass, result_detail);
end;
$$;
grant execute on function pg_temp.record_result(text, boolean, text) to authenticated, anon;

create temp table fixture_identities (
  identity_key text primary key,
  id uuid not null unique
);
grant select on fixture_identities to authenticated, anon;

insert into fixture_identities(identity_key, id)
select identity_key, gen_random_uuid()
from unnest(array[
  'owner_a','owner_b','outsider','clinic_b_user','revoked_user','expired_user',
  'revoked_perm_user','expired_perm_user','forged_role_user','read_only_user',
  'role_change_user','link_user','suspended_org_user','archived_org_user',
  'suspended_member_user','revoked_member_user','expired_role_user',
  'mismatch_role_user','org_admin_user','government_user','shelter_user',
  'org_no_grant_user','message_member'
]) as identity_key;

insert into auth.users(id, email, email_confirmed_at, aud, role, created_at, updated_at)
select id, identity_key || '@guardian-core.example.test', now(),
       'authenticated', 'authenticated', now(), now()
from fixture_identities;

create or replace function pg_temp.identity_id(target_key text)
returns uuid
language sql
stable
as $$
  select id from fixture_identities where identity_key = target_key;
$$;

create or replace function pg_temp.set_actor(target_key text, target_role text default 'authenticated')
returns void
language plpgsql
as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', pg_temp.identity_id(target_key), 'role', target_role)::text,
    true
  );
end;
$$;
grant execute on function pg_temp.identity_id(text) to authenticated, anon;
grant execute on function pg_temp.set_actor(text, text) to authenticated, anon;

insert into public.species_definitions(code, common_name, scientific_name, active)
values
  ('test_inactive_species', 'Inactive fixture species', null, false),
  ('panthera_leo', 'Lion', 'Panthera leo', true);

-- RLS-041: an unknown species is rejected atomically.
do $$
declare
  caught boolean := false;
  before_pets bigint;
begin
  select count(*) into before_pets from public.pets;
  perform pg_temp.set_actor('owner_a');
  begin
    perform guardian_api.guardian_create_pet('Unknown species', 'missing_species', null);
  exception when others then
    caught := sqlerrm = 'guardian-pet-input-invalid';
  end;
  perform pg_temp.record_result(
    'RLS-041',
    caught and (select count(*) = before_pets from public.pets),
    'unknown species rejected with no Pet row'
  );
end;
$$;

-- RLS-042: an inactive species is rejected atomically.
do $$
declare
  caught boolean := false;
  before_pets bigint;
begin
  select count(*) into before_pets from public.pets;
  perform pg_temp.set_actor('owner_a');
  begin
    perform guardian_api.guardian_create_pet('Inactive species', 'test_inactive_species', null);
  exception when others then
    caught := sqlerrm = 'guardian-pet-input-invalid';
  end;
  perform pg_temp.record_result(
    'RLS-042',
    caught and (select count(*) = before_pets from public.pets),
    'inactive species rejected with no Pet row'
  );
end;
$$;

-- RLS-029: owner baseline corruption causes full rollback.
do $$
declare
  caught boolean := false;
  before_pets bigint;
  before_grants bigint;
begin
  select count(*) into before_pets from public.pets;
  select count(*) into before_grants from public.pet_access_grants;
  perform pg_temp.set_actor('owner_a');
  begin
    delete from public.role_default_permissions
    where role_code = 'owner' and permission_code = 'pet.share.manage';
    perform guardian_api.guardian_create_pet('Broken baseline', 'dog', null);
  exception when others then
    caught := sqlerrm = 'guardian-owner-baseline-invalid';
  end;
  perform pg_temp.record_result(
    'RLS-029',
    caught
      and (select count(*) = before_pets from public.pets)
      and (select count(*) = before_grants from public.pet_access_grants)
      and exists (
        select 1 from public.role_default_permissions
        where role_code = 'owner' and permission_code = 'pet.share.manage'
      ),
    'permission-count invariant rolled back Pet, grant and template mutation'
  );
end;
$$;

create temp table fixture_pets (
  pet_key text primary key,
  id uuid not null unique
);
grant select on fixture_pets to authenticated, anon;

select pg_temp.set_actor('owner_a');
insert into fixture_pets values
  ('pet_a', guardian_api.guardian_create_pet('Guardian Alpha', 'dog', 'ab-12 cd')),
  ('rabbit', guardian_api.guardian_create_pet('Guardian Rabbit', 'rabbit', null)),
  ('horse', guardian_api.guardian_create_pet('Guardian Horse', 'horse', null)),
  ('cattle', guardian_api.guardian_create_pet('Guardian Cattle', 'cattle', null)),
  ('lion', guardian_api.guardian_create_pet('Guardian Lion', 'panthera_leo', null));

select pg_temp.set_actor('owner_b');
insert into fixture_pets values
  ('pet_b', guardian_api.guardian_create_pet('Guardian Beta', 'cat', 'zz-999'));

create or replace function pg_temp.pet_id(target_key text)
returns uuid
language sql
stable
as $$
  select id from fixture_pets where pet_key = target_key;
$$;
grant execute on function pg_temp.pet_id(text) to authenticated, anon;

-- RLS-030, RLS-031, RLS-032 and species creation evidence.
select pg_temp.record_result(
  'RLS-030',
  (select count(*) = 1 from public.pets where id = pg_temp.pet_id('pet_a'))
  and (select count(*) = 1 from public.pet_access_grants
       where pet_id = pg_temp.pet_id('pet_a') and role_code = 'owner' and revoked_at is null)
  and (select count(*) = 13
       from public.pet_access_permissions permission_row
       join public.pet_access_grants grant_row on grant_row.id = permission_row.grant_id
       where grant_row.pet_id = pg_temp.pet_id('pet_a') and permission_row.revoked_at is null),
  'one Pet, one owner grant and 13 owner permissions'
);

select pg_temp.record_result(
  'RLS-031',
  (select created_by = pg_temp.identity_id('owner_a') from public.pets where id = pg_temp.pet_id('pet_a'))
  and (select grantee_user_id = pg_temp.identity_id('owner_a')
              and granted_by = pg_temp.identity_id('owner_a')
       from public.pet_access_grants
       where pet_id = pg_temp.pet_id('pet_a') and role_code = 'owner'),
  'creator, grantee and grantor derive from auth.uid()'
);

select pg_temp.record_result(
  'RLS-032',
  (select microchip_number_normalized = 'AB12CD'
          and microchip_search_digest = extensions.digest('ab12cd', 'sha256')
   from public.pets where id = pg_temp.pet_id('pet_a')),
  'microchip normalized and digest generated'
);

select pg_temp.record_result(
  'RLS-043',
  (select array_agg(species_code order by species_code)
     = array['cattle','horse','rabbit']::text[]
   from public.pets
   where id in (pg_temp.pet_id('rabbit'), pg_temp.pet_id('horse'), pg_temp.pet_id('cattle'))),
  'rabbit, horse and cattle retain distinct species codes'
);

select pg_temp.record_result(
  'RLS-044',
  (select species_code = 'panthera_leo' from public.pets where id = pg_temp.pet_id('lion')),
  'dynamic lion catalog row accepted without Pet/RPC alteration'
);

-- RLS-033: the generated microchip digest cannot be forged.
do $$
declare
  caught boolean := false;
begin
  begin
    insert into public.pets(
      id, display_name, species_code, microchip_number_normalized,
      microchip_search_digest, created_by
    ) values (
      gen_random_uuid(), 'Forged digest', 'dog', 'FORGED1',
      decode(repeat('00', 32), 'hex'), pg_temp.identity_id('owner_a')
    );
  exception when sqlstate '428C9' then
    caught := true;
  end;
  perform pg_temp.record_result('RLS-033', caught, 'generated digest rejects caller value');
end;
$$;

create temp table fixture_direct_grants (
  grant_key text primary key,
  id uuid not null unique
);

create or replace function pg_temp.create_direct_grant(
  target_key text,
  target_user_key text,
  target_role text,
  permission_codes text[]
)
returns uuid
language plpgsql
as $$
declare
  new_grant_id uuid := gen_random_uuid();
  permission_code text;
begin
  insert into public.pet_access_grants(
    id, pet_id, grantee_user_id, role_code, scope_code, granted_by
  ) values (
    new_grant_id, pg_temp.pet_id('pet_a'), pg_temp.identity_id(target_user_key),
    target_role, 'custom', pg_temp.identity_id('owner_a')
  );
  foreach permission_code in array permission_codes loop
    insert into public.pet_access_permissions(grant_id, permission_code, permission_scope)
    values (new_grant_id, permission_code, 'full');
  end loop;
  insert into fixture_direct_grants values (target_key, new_grant_id);
  return new_grant_id;
end;
$$;

select pg_temp.create_direct_grant('revoked', 'revoked_user', 'clinic_staff', array['pet.basic.read']);
select pg_temp.create_direct_grant('expired', 'expired_user', 'clinic_staff', array['pet.basic.read']);
select pg_temp.create_direct_grant('revoked_permission', 'revoked_perm_user', 'clinic_staff', array['pet.basic.read','pet.media.read']);
select pg_temp.create_direct_grant('expired_permission', 'expired_perm_user', 'clinic_staff', array['pet.basic.read','pet.media.read']);
select pg_temp.create_direct_grant('forged_role', 'forged_role_user', 'owner', array[]::text[]);
select pg_temp.create_direct_grant('read_only', 'read_only_user', 'clinic_staff', array['pet.basic.read']);
select pg_temp.create_direct_grant('role_change', 'role_change_user', 'clinic_staff', array['pet.basic.read']);
select pg_temp.create_direct_grant('link_only', 'link_user', 'clinic_staff', array['pet.message.link']);

update public.pet_access_grants
set revoked_at = now(), revoked_by = pg_temp.identity_id('owner_a')
where id = (select id from fixture_direct_grants where grant_key = 'revoked');

update public.pet_access_grants
set granted_at = now() - interval '2 days',
    expires_at = now() - interval '1 day'
where id = (select id from fixture_direct_grants where grant_key = 'expired');

update public.pet_access_permissions
set revoked_at = now(), revoked_by = pg_temp.identity_id('owner_a')
where grant_id = (select id from fixture_direct_grants where grant_key = 'revoked_permission')
  and permission_code = 'pet.basic.read';

update public.pet_access_permissions
set granted_at = now() - interval '2 days',
    expires_at = now() - interval '1 day'
where grant_id = (select id from fixture_direct_grants where grant_key = 'expired_permission')
  and permission_code = 'pet.basic.read';

-- Organization fixtures are isolated per negative case so role allowlists cannot cross-authorize.
create temp table fixture_orgs (
  org_key text primary key,
  id uuid not null unique
);

insert into fixture_orgs(org_key, id)
select org_key, gen_random_uuid()
from unnest(array[
  'clinic_b','suspended_org','archived_org','suspended_member_org',
  'revoked_member_org','expired_role_org','mismatch_role_org',
  'shelter_org','no_grant_org','government_org'
]) as org_key;

insert into public.organizations(id, organization_type_code, display_name, status, created_by)
select id,
  case
    when org_key = 'shelter_org' then 'shelter'
    when org_key = 'government_org' then 'government'
    else 'clinic'
  end,
  org_key,
  case
    when org_key = 'suspended_org' then 'suspended'
    when org_key = 'archived_org' then 'archived'
    else 'active'
  end,
  pg_temp.identity_id('owner_a')
from fixture_orgs;

create temp table fixture_members (
  member_key text primary key,
  id uuid not null unique,
  org_key text not null,
  user_key text not null,
  role_code text not null
);

insert into fixture_members(member_key, id, org_key, user_key, role_code) values
  ('clinic_b_member', gen_random_uuid(), 'clinic_b', 'clinic_b_user', 'clinic_staff'),
  ('suspended_org_member', gen_random_uuid(), 'suspended_org', 'suspended_org_user', 'clinic_staff'),
  ('archived_org_member', gen_random_uuid(), 'archived_org', 'archived_org_user', 'clinic_staff'),
  ('suspended_member', gen_random_uuid(), 'suspended_member_org', 'suspended_member_user', 'clinic_staff'),
  ('revoked_member', gen_random_uuid(), 'revoked_member_org', 'revoked_member_user', 'clinic_staff'),
  ('expired_role_member', gen_random_uuid(), 'expired_role_org', 'expired_role_user', 'vet'),
  ('mismatch_role_member', gen_random_uuid(), 'mismatch_role_org', 'mismatch_role_user', 'clinic_staff'),
  ('shelter_member', gen_random_uuid(), 'shelter_org', 'shelter_user', 'shelter_staff'),
  ('org_admin_member', gen_random_uuid(), 'no_grant_org', 'org_admin_user', 'organization_admin'),
  ('org_no_grant_member', gen_random_uuid(), 'no_grant_org', 'org_no_grant_user', 'clinic_staff'),
  ('government_member', gen_random_uuid(), 'government_org', 'government_user', 'organization_admin');

insert into public.organization_members(
  id, organization_id, user_id, status, granted_by, granted_at, revoked_at, revoked_by
)
select member.id, org.id, pg_temp.identity_id(member.user_key),
  case
    when member.member_key = 'suspended_member' then 'suspended'
    when member.member_key = 'revoked_member' then 'revoked'
    else 'active'
  end,
  pg_temp.identity_id('owner_a'), now(),
  case when member.member_key = 'revoked_member' then now() end,
  case when member.member_key = 'revoked_member' then pg_temp.identity_id('owner_a') end
from fixture_members member
join fixture_orgs org on org.org_key = member.org_key;

insert into public.organization_member_roles(
  organization_member_id, role_code, granted_by, granted_at, expires_at
)
select id, role_code, pg_temp.identity_id('owner_a'),
  case when member_key = 'expired_role_member' then now() - interval '2 days' else now() end,
  case when member_key = 'expired_role_member' then now() - interval '1 day' end
from fixture_members;

create or replace function pg_temp.create_org_grant(
  target_org_key text,
  target_allowed_role text,
  target_permission text
)
returns uuid
language plpgsql
as $$
declare
  new_grant_id uuid := gen_random_uuid();
begin
  insert into public.pet_access_grants(
    id, pet_id, grantee_organization_id, role_code, scope_code, granted_by
  ) values (
    new_grant_id, pg_temp.pet_id('pet_a'),
    (select id from fixture_orgs where org_key = target_org_key),
    target_allowed_role, 'custom', pg_temp.identity_id('owner_a')
  );
  insert into public.pet_access_grant_roles(grant_id, organization_role_code)
  values (new_grant_id, target_allowed_role);
  insert into public.pet_access_permissions(grant_id, permission_code, permission_scope)
  values (new_grant_id, target_permission, 'full');
  return new_grant_id;
end;
$$;

select pg_temp.create_org_grant('suspended_org', 'clinic_staff', 'pet.basic.read');
select pg_temp.create_org_grant('archived_org', 'clinic_staff', 'pet.basic.read');
select pg_temp.create_org_grant('suspended_member_org', 'clinic_staff', 'pet.basic.read');
select pg_temp.create_org_grant('revoked_member_org', 'clinic_staff', 'pet.basic.read');
select pg_temp.create_org_grant('expired_role_org', 'vet', 'pet.basic.read');
select pg_temp.create_org_grant('mismatch_role_org', 'vet', 'pet.basic.read');
select pg_temp.create_org_grant('shelter_org', 'shelter_staff', 'pet.basic.read');

-- Helper-level revocation, expiry, organization lifecycle and role isolation.
select pg_temp.set_actor('revoked_user');
select pg_temp.record_result('RLS-006',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'revoked direct grant denied');

select pg_temp.set_actor('expired_user');
select pg_temp.record_result('RLS-007',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'expired direct grant denied');

select pg_temp.set_actor('revoked_perm_user');
select pg_temp.record_result('RLS-008',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.media.read', 'full'),
  'revoked permission denied while unrelated permission remains');

select pg_temp.set_actor('expired_perm_user');
select pg_temp.record_result('RLS-009',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.media.read', 'full'),
  'expired permission denied while unrelated permission remains');

select pg_temp.set_actor('suspended_org_user');
select pg_temp.record_result('RLS-010',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'suspended organization denied');

select pg_temp.set_actor('archived_org_user');
select pg_temp.record_result('RLS-011',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'archived organization denied');

select pg_temp.set_actor('suspended_member_user');
select pg_temp.record_result('RLS-012',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'suspended organization member denied');

select pg_temp.set_actor('revoked_member_user');
select pg_temp.record_result('RLS-013',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'revoked organization member denied');

select pg_temp.set_actor('expired_role_user');
select pg_temp.record_result('RLS-014',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'expired organization role denied');

select pg_temp.set_actor('forged_role_user');
select pg_temp.record_result('RLS-015',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'owner role label without permission rows grants nothing');

select pg_temp.set_actor('org_no_grant_user');
select pg_temp.record_result('RLS-017',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'organization membership without Pet grant denied');

select pg_temp.set_actor('mismatch_role_user');
select pg_temp.record_result('RLS-018',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'organization role absent from grant allowlist denied');

select pg_temp.set_actor('org_admin_user');
select pg_temp.record_result('RLS-019',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'organization admin has no implicit Pet access');

select pg_temp.set_actor('government_user');
select pg_temp.record_result('RLS-026',
  not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full'),
  'government organization without explicit grant denied');

-- RLS-040: changing a classification label does not create new permissions.
select pg_temp.set_actor('role_change_user');
do $$
declare
  before_read boolean;
  before_write boolean;
  after_read boolean;
  after_write boolean;
begin
  before_read := guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full');
  before_write := guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.write', 'full');
  update public.pet_access_grants
  set role_code = 'owner'
  where id = (select id from fixture_direct_grants where grant_key = 'role_change');
  after_read := guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full');
  after_write := guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.write', 'full');
  perform pg_temp.record_result(
    'RLS-040',
    before_read and after_read and not before_write and not after_write,
    'role label change leaves concrete permissions unchanged'
  );
end;
$$;

-- RLS-045: permission evaluation is species-neutral.
select pg_temp.set_actor('owner_a');
select pg_temp.record_result(
  'RLS-045',
  guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('rabbit'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('horse'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('cattle'), 'pet.basic.read', 'full')
  and guardian_private.has_pet_permission(pg_temp.pet_id('lion'), 'pet.basic.read', 'full'),
  'same permission helper works for all catalog species'
);

-- Actual RLS visibility checks.
set local role authenticated;
select pg_temp.set_actor('outsider');
select pg_temp.record_result('RLS-001',
  (select count(*) = 0 from public.pets where id = pg_temp.pet_id('pet_a')),
  'unrelated user cannot read Pet by UUID');
select pg_temp.record_result('RLS-002',
  (select count(*) = 0 from public.pets where lower(display_name) like 'guardian alpha%'),
  'unrelated user cannot search Pet by name');
select pg_temp.record_result('RLS-003',
  (select count(*) = 0 from public.pets
   where microchip_search_digest = extensions.digest('ab12cd', 'sha256')),
  'unrelated user receives no microchip existence oracle');

select pg_temp.set_actor('owner_b');
select pg_temp.record_result('RLS-004',
  (select count(*) = 0 from public.pets where id = pg_temp.pet_id('pet_a')),
  'different owner cannot read Pet A');

select pg_temp.set_actor('clinic_b_user');
select pg_temp.record_result('RLS-005',
  (select count(*) = 0 from public.pets where id = pg_temp.pet_id('pet_a')),
  'cross-organization Pet read denied');

-- RLS-016: clients cannot forge grant actor/recipient fields.
select pg_temp.set_actor('outsider');
do $$
declare
  caught boolean := false;
begin
  begin
    insert into public.pet_access_grants(
      pet_id, grantee_user_id, role_code, scope_code, granted_by, revoked_by, revoked_at
    ) values (
      pg_temp.pet_id('pet_a'), pg_temp.identity_id('owner_a'), 'owner', 'custom',
      pg_temp.identity_id('owner_a'), pg_temp.identity_id('owner_a'), now()
    );
  exception when insufficient_privilege then
    caught := true;
  end;
  perform pg_temp.record_result('RLS-016', caught, 'client grant forgery rejected');
end;
$$;

-- RLS-020: read permission cannot mutate a Pet without write permission.
select pg_temp.set_actor('read_only_user');
do $$
declare
  changed integer;
begin
  update public.pets
  set display_name = display_name
  where id = pg_temp.pet_id('pet_a');
  get diagnostics changed = row_count;
  perform pg_temp.record_result(
    'RLS-020',
    changed = 0
      and guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.read', 'full')
      and not guardian_private.has_pet_permission(pg_temp.pet_id('pet_a'), 'pet.basic.write', 'full'),
    'read-only grant cannot update Pet'
  );
end;
$$;

-- RLS-028: direct client Pet insertion is denied.
select pg_temp.set_actor('outsider');
do $$
declare
  caught boolean := false;
begin
  begin
    insert into public.pets(display_name, species_code, created_by)
    values ('Direct client Pet', 'dog', pg_temp.identity_id('outsider'));
  exception when insufficient_privilege then
    caught := true;
  end;
  perform pg_temp.record_result('RLS-028', caught, 'direct client Pet insert rejected');
end;
$$;

reset role;

-- Conversation fixtures for independent Messages/Pet ACL checks.
create temp table fixture_conversations(conversation_key text primary key, id uuid not null unique);
insert into fixture_conversations values ('one', gen_random_uuid()), ('two', gen_random_uuid());

create temp table fixture_messages(message_key text primary key, id uuid not null unique);
insert into fixture_messages values ('linked', gen_random_uuid()), ('mismatch', gen_random_uuid());

insert into public.conversations(id, kind, title, created_by)
select id, 'direct', conversation_key, pg_temp.identity_id('owner_a')
from fixture_conversations;

insert into public.conversation_members(conversation_id, user_id, role)
values (
  (select id from fixture_conversations where conversation_key = 'one'),
  pg_temp.identity_id('message_member'),
  'member'
);

insert into public.messages(
  id, conversation_id, sender_id, client_message_id, message_type,
  original_text, original_language, client_created_at
)
select message.id,
  (select id from fixture_conversations where conversation_key = 'one'),
  pg_temp.identity_id('message_member'),
  gen_random_uuid(), 'text', message.message_key, 'en-US', now()
from fixture_messages message;

insert into public.conversation_pet_references(conversation_id, pet_id, linked_by)
values (
  (select id from fixture_conversations where conversation_key = 'one'),
  pg_temp.pet_id('pet_a'), pg_temp.identity_id('owner_a')
);

insert into public.message_pet_references(
  message_id, conversation_id, pet_id, reference_type, linked_by
)
select message.id, message.conversation_id, pg_temp.pet_id('pet_a'), 'general',
       pg_temp.identity_id('owner_a')
from public.messages message
where message.id = (select id from fixture_messages where message_key = 'linked');

set local role authenticated;
select pg_temp.set_actor('message_member');
select pg_temp.record_result(
  'RLS-023',
  (select count(*) = 0 from public.conversation_pet_references)
  and (select count(*) = 0 from public.message_pet_references),
  'conversation membership without pet.message.link reveals no Pet reference'
);

select pg_temp.set_actor('link_user');
select pg_temp.record_result(
  'RLS-024',
  (select count(*) = 0 from public.conversation_pet_references)
  and (select count(*) = 0 from public.message_pet_references),
  'Pet authorization without conversation membership reveals no reference'
);
reset role;

-- RLS-025: message/conversation mismatch is structurally rejected.
do $$
declare
  caught boolean := false;
begin
  begin
    insert into public.message_pet_references(
      message_id, conversation_id, pet_id, reference_type, linked_by
    )
    select message.id,
      (select id from fixture_conversations where conversation_key = 'two'),
      pg_temp.pet_id('pet_a'), 'general', pg_temp.identity_id('owner_a')
    from public.messages message
    where message.id = (select id from fixture_messages where message_key = 'mismatch');
  exception when foreign_key_violation then
    caught := true;
  end;
  perform pg_temp.record_result('RLS-025', caught, 'composite message/conversation FK enforced');
end;
$$;

-- RLS-027: anon has neither Pet table access nor RPC execution.
set local role anon;
select pg_temp.set_actor('outsider', 'anon');
do $$
declare
  table_denied boolean := false;
  rpc_denied boolean := false;
begin
  begin
    perform count(*) from public.pets;
  exception when insufficient_privilege then
    table_denied := true;
  end;
  begin
    perform guardian_api.guardian_create_pet('Anon Pet', 'dog', null);
  exception when insufficient_privilege then
    rpc_denied := true;
  end;
  perform pg_temp.record_result(
    'RLS-027', table_denied and rpc_denied,
    'anonymous table and RPC access rejected'
  );
end;
$$;
reset role;

-- RLS-038 and RLS-039: authorized-roster exact lookup without global discovery.
set local role authenticated;
select pg_temp.set_actor('shelter_user');
select pg_temp.record_result(
  'RLS-038',
  (select count(*) = 1 from public.pets
   where microchip_search_digest = extensions.digest('ab12cd', 'sha256')),
  'shelter sees exact microchip match only for explicitly granted Pet'
);
select pg_temp.record_result(
  'RLS-039',
  (select count(*) = 0 from public.pets
   where microchip_search_digest = extensions.digest('zz999', 'sha256')),
  'shelter cannot discover ungranted Pet by microchip'
);
reset role;

-- RLS-046 and RLS-047: organization types are catalog-extensible.
do $$
declare
  caught boolean := false;
begin
  begin
    insert into public.organizations(
      organization_type_code, display_name, created_by
    ) values (
      'missing_organization_type', 'Missing type', pg_temp.identity_id('owner_a')
    );
  exception when foreign_key_violation then
    caught := true;
  end;
  perform pg_temp.record_result('RLS-046', caught, 'unknown organization type rejected by FK');
end;
$$;

insert into public.organization_type_definitions(code, display_name, active)
values ('wildlife_rehabilitation', 'Wildlife rehabilitation', true);

insert into public.organizations(organization_type_code, display_name, created_by)
values ('wildlife_rehabilitation', 'Wildlife fixture', pg_temp.identity_id('owner_a'));

select pg_temp.record_result(
  'RLS-047',
  (select count(*) = 1 from public.organizations
   where organization_type_code = 'wildlife_rehabilitation'),
  'new catalog type works without organizations table alteration'
);

do $$
declare
  result_count integer;
  failure_count integer;
  case_results text;
begin
  select count(*),
         count(*) filter (where not passed),
         jsonb_agg(
           jsonb_build_object(
             'case_id', test_id,
             'status', case when passed then 'PASS' else 'FAIL' end,
             'condition', detail
           )
           order by test_id
         )::text
  into result_count, failure_count, case_results
  from guardian_core_results;

  if result_count <> 41 then
    raise exception 'guardian-core-rls-test-count-invalid: expected 41, got %; results=%',
      result_count, case_results;
  end if;
  if failure_count <> 0 then
    raise exception 'guardian-core-rls-test-failed: % executable cases failed; results=%',
      failure_count, case_results;
  end if;
end;
$$;

rollback;

select
  'PASS' as result,
  41 as core_executable_passed,
  41 as core_executable_total,
  6 as deferred_resource_cases,
  0 as failed_executable_cases,
  true as fixture_transaction_rolled_back;
