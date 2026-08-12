-- GUARDIAN PET-CENTRIC MULTI-ORGANIZATION MIGRATION ADJUSTMENT V1
-- STATUS: FINAL REVIEW DRAFT ONLY. DO NOT APPLY.
-- This file intentionally lives under docs/, not supabase/migrations/.
-- It is expected to be split into reviewed migrations after Guardian HQ approval.

begin;

create schema guardian_api authorization postgres;
revoke all on schema guardian_api from public, anon;
grant usage on schema guardian_api to authenticated;

create table public.organization_type_definitions (
  code text primary key,
  display_name text not null,
  active boolean not null default true
);

insert into public.organization_type_definitions (code, display_name) values
  ('clinic', 'Veterinary clinic'),
  ('care_center', 'Care center'),
  ('shelter', 'Shelter'),
  ('groomer', 'Grooming provider'),
  ('sitter', 'Pet sitting provider'),
  ('home_care', 'Home care provider'),
  ('pet_service_provider', 'Other pet-service provider'),
  ('zoo', 'Zoo'),
  ('equine', 'Equine organization'),
  ('livestock', 'Livestock organization'),
  ('government', 'Government'),
  ('animal_protection', 'Animal protection organization'),
  ('other', 'Other organization type');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  organization_type_code text not null references public.organization_type_definitions(code),
  display_name text not null check (char_length(display_name) between 1 and 160),
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  granted_by uuid not null references auth.users(id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  check (expires_at is null or expires_at > granted_at),
  check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

create table public.role_definitions (
  code text primary key,
  context text not null check (context in ('organization', 'pet', 'platform')),
  description text not null,
  system_role boolean not null default true
);

create table public.permission_definitions (
  code text primary key,
  description text not null,
  sensitive boolean not null default false
);

-- Defaults are templates copied into pet_access_permissions when a grant is
-- created. RLS never authorizes by joining this table or comparing role names.
create table public.role_default_permissions (
  role_code text not null references public.role_definitions(code) on delete cascade,
  permission_code text not null references public.permission_definitions(code) on delete cascade,
  permission_scope text not null default 'full' check (permission_scope in (
    'full', 'alerts', 'emergency_notes', 'selected'
  )),
  primary key (role_code, permission_code)
);

create table public.organization_member_roles (
  id uuid primary key default gen_random_uuid(),
  organization_member_id uuid not null references public.organization_members(id) on delete cascade,
  role_code text not null references public.role_definitions(code),
  granted_by uuid not null references auth.users(id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  check (expires_at is null or expires_at > granted_at),
  check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

create table public.species_definitions (
  code text primary key,
  common_name text not null,
  scientific_name text,
  active boolean not null default true
);

insert into public.species_definitions (code, common_name, scientific_name) values
  ('dog', 'Dog', 'Canis lupus familiaris'),
  ('cat', 'Cat', 'Felis catus'),
  ('rabbit', 'Rabbit', 'Oryctolagus cuniculus'),
  ('horse', 'Horse', 'Equus caballus'),
  ('cattle', 'Cattle', 'Bos taurus');

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 120),
  species_code text not null references public.species_definitions(code),
  status text not null default 'active' check (status in ('active', 'lost', 'deceased', 'archived')),
  microchip_number_normalized text,
  microchip_search_digest bytea generated always as (
    extensions.digest(lower(btrim(microchip_number_normalized)), 'sha256')
  ) stored,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    microchip_number_normalized is null
    or (
      char_length(microchip_number_normalized) between 4 and 64
      and microchip_number_normalized = upper(regexp_replace(btrim(microchip_number_normalized), '[^A-Za-z0-9]', '', 'g'))
    )
  )
);

create table public.pet_access_grants (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  grantee_user_id uuid references auth.users(id) on delete cascade,
  grantee_organization_id uuid references public.organizations(id) on delete cascade,
  role_code text not null references public.role_definitions(code),
  scope_code text not null check (scope_code in (
    'full_owner_baseline', 'clinical_service', 'care_service', 'shelter_service',
    'grooming_service', 'sitting_service', 'custom'
  )),
  granted_by uuid not null references auth.users(id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  check ((grantee_user_id is not null)::int + (grantee_organization_id is not null)::int = 1),
  check (expires_at is null or expires_at > granted_at),
  check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

-- Optional role restriction for an organization grant. An organization grant
-- with no active rows here grants nobody; broad all-member grants are forbidden.
create table public.pet_access_grant_roles (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.pet_access_grants(id) on delete cascade,
  organization_role_code text not null references public.role_definitions(code),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  check (expires_at is null or expires_at > granted_at),
  check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

-- This table, together with active grant/membership state, is the Pet RLS
-- authorization source. role_code and scope_code are never sufficient.
create table public.pet_access_permissions (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.pet_access_grants(id) on delete cascade,
  permission_code text not null references public.permission_definitions(code),
  permission_scope text not null default 'full' check (permission_scope in (
    'full', 'alerts', 'emergency_notes', 'selected'
  )),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  check (expires_at is null or expires_at > granted_at),
  check ((revoked_at is null and revoked_by is null) or (revoked_at is not null and revoked_by is not null))
);

create table public.organization_pet_identifiers (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  internal_identifier text not null check (char_length(internal_identifier) between 1 and 120),
  status text not null default 'active' check (status in ('active', 'discharged', 'transferred', 'archived')),
  created_at timestamptz not null default now(),
  primary key (organization_id, pet_id)
);

-- Chat membership remains independent. Both conversation membership and the
-- appropriate Pet permission are required to see or create these references.
create table public.conversation_pet_references (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  linked_by uuid not null references auth.users(id),
  linked_at timestamptz not null default now(),
  primary key (conversation_id, pet_id)
);

create table public.message_pet_references (
  message_id uuid not null,
  conversation_id uuid not null,
  pet_id uuid not null references public.pets(id) on delete cascade,
  reference_type text not null check (reference_type in ('general', 'care', 'clinical', 'emergency', 'document')),
  linked_by uuid not null references auth.users(id),
  linked_at timestamptz not null default now(),
  primary key (message_id, pet_id),
  foreign key (message_id, conversation_id) references public.messages(id, conversation_id) on delete cascade
);

-- Audit contains identifiers and state changes only; no Pet health, message,
-- microchip, free-text or media content is permitted here.
create table guardian_private.pet_access_audit_events (
  id bigint generated always as identity primary key,
  pet_id uuid not null references public.pets(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  grant_id uuid references public.pet_access_grants(id) on delete set null,
  actor_user_id uuid not null references auth.users(id),
  action text not null check (action in (
    'pet_created', 'grant_created', 'grant_revoked', 'grant_expired',
    'permission_added', 'permission_revoked', 'organization_suspended',
    'organization_archived', 'member_suspended', 'member_revoked'
  )),
  occurred_at timestamptz not null default now()
);

insert into public.role_definitions (code, context, description) values
  ('owner', 'pet', 'Pet guardian / owner classification'),
  ('vet', 'organization', 'Veterinarian'),
  ('clinic_staff', 'organization', 'Veterinary clinic staff'),
  ('care_center_staff', 'organization', 'Care center staff'),
  ('shelter_staff', 'organization', 'Shelter staff'),
  ('groomer', 'organization', 'Pet groomer'),
  ('pet_sitter', 'organization', 'Pet sitter'),
  ('home_caregiver', 'organization', 'Home caregiver'),
  ('organization_admin', 'organization', 'Organization administration only');

insert into public.permission_definitions (code, description, sensitive) values
  ('pet.basic.read', 'Read basic Pet identity and profile', true),
  ('pet.basic.write', 'Update basic Pet profile', true),
  ('pet.media.read', 'Read authorized Pet media', true),
  ('pet.media.write', 'Add or update authorized Pet media', true),
  ('pet.health.read', 'Read Pet health data within permission scope', true),
  ('pet.health.write', 'Write Pet health data within permission scope', true),
  ('pet.medication.read', 'Read Pet medication data', true),
  ('pet.medication.write', 'Write Pet medication data', true),
  ('pet.reminder.read', 'Read Pet reminders', false),
  ('pet.reminder.write', 'Write Pet reminders', false),
  ('pet.document.read', 'Read authorized Pet documents', true),
  ('pet.document.write', 'Write authorized Pet documents', true),
  ('pet.scanner.read', 'Read Scanner observation records', true),
  ('pet.scanner.write', 'Write Scanner observation records', true),
  ('pet.location.read', 'Read Pet location data', true),
  ('pet.location.write', 'Write Pet location data', true),
  ('pet.message.link', 'Link an authorized Pet to an authorized conversation/message', true),
  ('pet.share.manage', 'Manage Pet access grants and permissions', true);

-- Role defaults are copied into a concrete grant and remain editable/revocable
-- per grant. They are not queried by RLS.
insert into public.role_default_permissions (role_code, permission_code, permission_scope) values
  ('owner', 'pet.basic.read', 'full'),
  ('owner', 'pet.basic.write', 'full'),
  ('owner', 'pet.media.read', 'full'),
  ('owner', 'pet.media.write', 'full'),
  ('owner', 'pet.health.read', 'full'),
  ('owner', 'pet.health.write', 'full'),
  ('owner', 'pet.medication.read', 'full'),
  ('owner', 'pet.medication.write', 'full'),
  ('owner', 'pet.reminder.read', 'full'),
  ('owner', 'pet.reminder.write', 'full'),
  ('owner', 'pet.document.read', 'full'),
  ('owner', 'pet.document.write', 'full'),
  ('owner', 'pet.share.manage', 'full'),
  ('vet', 'pet.basic.read', 'full'),
  ('vet', 'pet.media.read', 'full'),
  ('vet', 'pet.health.read', 'full'),
  ('vet', 'pet.health.write', 'full'),
  ('vet', 'pet.medication.read', 'full'),
  ('vet', 'pet.medication.write', 'full'),
  ('vet', 'pet.document.read', 'full'),
  ('vet', 'pet.document.write', 'full'),
  ('vet', 'pet.scanner.read', 'full'),
  ('vet', 'pet.message.link', 'full'),
  ('clinic_staff', 'pet.basic.read', 'full'),
  ('clinic_staff', 'pet.media.read', 'full'),
  ('clinic_staff', 'pet.health.read', 'full'),
  ('clinic_staff', 'pet.health.write', 'full'),
  ('clinic_staff', 'pet.medication.read', 'full'),
  ('clinic_staff', 'pet.medication.write', 'full'),
  ('clinic_staff', 'pet.document.read', 'full'),
  ('clinic_staff', 'pet.document.write', 'full'),
  ('clinic_staff', 'pet.scanner.read', 'full'),
  ('clinic_staff', 'pet.message.link', 'full'),
  ('care_center_staff', 'pet.basic.read', 'full'),
  ('care_center_staff', 'pet.media.read', 'full'),
  ('care_center_staff', 'pet.media.write', 'full'),
  ('care_center_staff', 'pet.health.read', 'alerts'),
  ('care_center_staff', 'pet.medication.read', 'full'),
  ('care_center_staff', 'pet.reminder.read', 'full'),
  ('care_center_staff', 'pet.reminder.write', 'full'),
  ('care_center_staff', 'pet.message.link', 'full'),
  ('shelter_staff', 'pet.basic.read', 'full'),
  ('shelter_staff', 'pet.basic.write', 'full'),
  ('shelter_staff', 'pet.media.read', 'full'),
  ('shelter_staff', 'pet.media.write', 'full'),
  ('shelter_staff', 'pet.health.read', 'full'),
  ('shelter_staff', 'pet.health.write', 'full'),
  ('shelter_staff', 'pet.document.read', 'full'),
  ('shelter_staff', 'pet.document.write', 'full'),
  ('groomer', 'pet.basic.read', 'full'),
  ('groomer', 'pet.media.read', 'full'),
  ('groomer', 'pet.media.write', 'full'),
  ('groomer', 'pet.health.read', 'alerts'),
  ('pet_sitter', 'pet.basic.read', 'full'),
  ('pet_sitter', 'pet.media.read', 'full'),
  ('pet_sitter', 'pet.media.write', 'full'),
  ('pet_sitter', 'pet.health.read', 'emergency_notes'),
  ('pet_sitter', 'pet.medication.read', 'full'),
  ('pet_sitter', 'pet.reminder.read', 'full'),
  ('pet_sitter', 'pet.reminder.write', 'full'),
  ('home_caregiver', 'pet.basic.read', 'full'),
  ('home_caregiver', 'pet.media.read', 'full'),
  ('home_caregiver', 'pet.media.write', 'full'),
  ('home_caregiver', 'pet.health.read', 'emergency_notes'),
  ('home_caregiver', 'pet.medication.read', 'full'),
  ('home_caregiver', 'pet.reminder.read', 'full'),
  ('home_caregiver', 'pet.reminder.write', 'full');

-- organization_admin intentionally has no Pet permission defaults.

create unique index organization_members_one_active_idx
  on public.organization_members (organization_id, user_id)
  where revoked_at is null and status in ('active', 'suspended');
create index organizations_created_by_idx on public.organizations (created_by, id);
create index organization_members_user_active_idx
  on public.organization_members (user_id, organization_id)
  where revoked_at is null and status = 'active';
create index organization_members_org_active_idx
  on public.organization_members (organization_id, user_id)
  where revoked_at is null and status = 'active';
create index organization_members_granted_by_idx on public.organization_members (granted_by);
create index organization_members_revoked_by_idx on public.organization_members (revoked_by) where revoked_by is not null;
create unique index organization_member_roles_one_active_idx
  on public.organization_member_roles (organization_member_id, role_code)
  where revoked_at is null;
create index organization_member_roles_role_idx on public.organization_member_roles (role_code, organization_member_id);
create index organization_member_roles_granted_by_idx on public.organization_member_roles (granted_by, organization_member_id);
create index organization_member_roles_revoked_by_idx on public.organization_member_roles (revoked_by) where revoked_by is not null;
create index role_default_permissions_permission_idx on public.role_default_permissions (permission_code, role_code);
create index organizations_type_idx on public.organizations (organization_type_code, id);
create index pets_created_by_idx on public.pets (created_by, id);
create index pets_species_idx on public.pets (species_code, id);
create index pets_name_search_idx on public.pets (lower(display_name) text_pattern_ops, id);
create index pets_microchip_exact_idx on public.pets (microchip_search_digest, id) where microchip_search_digest is not null;
create index pet_access_user_active_idx
  on public.pet_access_grants (grantee_user_id, pet_id)
  where revoked_at is null and grantee_user_id is not null;
create index pet_access_org_active_idx
  on public.pet_access_grants (grantee_organization_id, pet_id)
  where revoked_at is null and grantee_organization_id is not null;
create index pet_access_pet_active_idx on public.pet_access_grants (pet_id, id) where revoked_at is null;
create index pet_access_role_idx on public.pet_access_grants (role_code, pet_id) where revoked_at is null;
create index pet_access_granted_by_idx on public.pet_access_grants (granted_by, pet_id);
create index pet_access_revoked_by_idx on public.pet_access_grants (revoked_by) where revoked_by is not null;
create unique index pet_access_grant_roles_one_active_idx
  on public.pet_access_grant_roles (grant_id, organization_role_code) where revoked_at is null;
create index pet_access_grant_roles_role_idx on public.pet_access_grant_roles (organization_role_code, grant_id);
create index pet_access_grant_roles_revoked_by_idx on public.pet_access_grant_roles (revoked_by) where revoked_by is not null;
create unique index pet_access_permissions_one_active_idx
  on public.pet_access_permissions (grant_id, permission_code) where revoked_at is null;
create index pet_access_permissions_permission_idx on public.pet_access_permissions (permission_code, grant_id);
create index pet_access_permissions_revoked_by_idx on public.pet_access_permissions (revoked_by) where revoked_by is not null;
create index organization_pet_status_page_idx
  on public.organization_pet_identifiers (organization_id, status, pet_id);
create unique index organization_pet_internal_unique_ci_idx
  on public.organization_pet_identifiers (organization_id, lower(internal_identifier));
create index organization_pet_internal_search_idx
  on public.organization_pet_identifiers (organization_id, lower(internal_identifier) text_pattern_ops, pet_id);
create index organization_pet_pet_idx on public.organization_pet_identifiers (pet_id, organization_id);
create index conversation_pet_pet_idx on public.conversation_pet_references (pet_id, conversation_id);
create index conversation_pet_linked_by_idx on public.conversation_pet_references (linked_by, conversation_id);
create index message_pet_conversation_idx on public.message_pet_references (conversation_id, message_id);
create index message_pet_pet_idx on public.message_pet_references (pet_id, message_id);
create index message_pet_linked_by_idx on public.message_pet_references (linked_by, message_id);
create index pet_access_audit_pet_time_idx on guardian_private.pet_access_audit_events (pet_id, occurred_at desc);
create index pet_access_audit_org_time_idx on guardian_private.pet_access_audit_events (organization_id, occurred_at desc) where organization_id is not null;

alter table public.organization_type_definitions enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.role_definitions enable row level security;
alter table public.permission_definitions enable row level security;
alter table public.role_default_permissions enable row level security;
alter table public.organization_member_roles enable row level security;
alter table public.species_definitions enable row level security;
alter table public.pets enable row level security;
alter table public.pet_access_grants enable row level security;
alter table public.pet_access_grant_roles enable row level security;
alter table public.pet_access_permissions enable row level security;
alter table public.organization_pet_identifiers enable row level security;
alter table public.conversation_pet_references enable row level security;
alter table public.message_pet_references enable row level security;
alter table guardian_private.pet_access_audit_events enable row level security;

-- Catalogs are readable to authenticated users but cannot authorize access.
create policy organization_type_definitions_authenticated_read on public.organization_type_definitions
  for select to authenticated using (true);
create policy role_definitions_authenticated_read on public.role_definitions
  for select to authenticated using (true);
create policy permission_definitions_authenticated_read on public.permission_definitions
  for select to authenticated using (true);
create policy role_default_permissions_authenticated_read on public.role_default_permissions
  for select to authenticated using (true);
create policy species_definitions_authenticated_read on public.species_definitions
  for select to authenticated using (true);

-- Private helper: no canonical role literal is hardcoded. The dynamic
-- organization role allowlist is an additional restriction, never a substitute
-- for an explicit active Pet permission row.
create or replace function guardian_private.has_pet_permission(
  target_pet_id uuid,
  target_permission_code text,
  target_scope text default 'full'
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.pet_access_grants grant_row
      join public.pet_access_permissions permission_row on permission_row.grant_id = grant_row.id
      where grant_row.pet_id = target_pet_id
        and grant_row.revoked_at is null
        and (grant_row.expires_at is null or grant_row.expires_at > now())
        and permission_row.permission_code = target_permission_code
        and permission_row.revoked_at is null
        and (permission_row.expires_at is null or permission_row.expires_at > now())
        and permission_row.permission_scope in ('full', target_scope)
        and (
          grant_row.grantee_user_id = (select auth.uid())
          or (
            grant_row.grantee_organization_id is not null
            and exists (
              select 1
              from public.organizations organization_row
              join public.organization_members membership_row
                on membership_row.organization_id = organization_row.id
              join public.organization_member_roles member_role
                on member_role.organization_member_id = membership_row.id
              join public.pet_access_grant_roles allowed_role
                on allowed_role.grant_id = grant_row.id
               and allowed_role.organization_role_code = member_role.role_code
              where organization_row.id = grant_row.grantee_organization_id
                and organization_row.status = 'active'
                and membership_row.user_id = (select auth.uid())
                and membership_row.status = 'active'
                and membership_row.revoked_at is null
                and (membership_row.expires_at is null or membership_row.expires_at > now())
                and member_role.revoked_at is null
                and (member_role.expires_at is null or member_role.expires_at > now())
                and allowed_role.revoked_at is null
                and (allowed_role.expires_at is null or allowed_role.expires_at > now())
            )
          )
        )
    );
$$;

revoke all on function guardian_private.has_pet_permission(uuid, text, text) from public, anon;
grant execute on function guardian_private.has_pet_permission(uuid, text, text) to authenticated;

-- Atomic Pet bootstrap. This is the only approved way to create the first Pet
-- and owner grant. The caller cannot submit user_id, role, permission, grantor,
-- digest or audit actor values.
create or replace function guardian_api.guardian_create_pet(
  pet_display_name text,
  pet_species_code text,
  pet_microchip_number text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  new_pet_id uuid := gen_random_uuid();
  new_grant_id uuid := gen_random_uuid();
  normalized_species_code text := nullif(lower(btrim(pet_species_code)), '');
  normalized_microchip text := nullif(upper(regexp_replace(btrim(pet_microchip_number), '[^A-Za-z0-9]', '', 'g')), '');
  inserted_permissions integer;
begin
  if actor_id is null then raise exception 'guardian-auth-required'; end if;
  if btrim(pet_display_name) = '' or char_length(btrim(pet_display_name)) > 120 then
    raise exception 'guardian-pet-input-invalid';
  end if;
  if normalized_species_code is null or not exists (
    select 1
    from public.species_definitions species_row
    where species_row.code = normalized_species_code
      and species_row.active
  ) then
    raise exception 'guardian-pet-input-invalid';
  end if;

  insert into public.pets (
    id, display_name, species_code, microchip_number_normalized, created_by
  ) values (
    new_pet_id, btrim(pet_display_name), normalized_species_code, normalized_microchip, actor_id
  );

  insert into public.pet_access_grants (
    id, pet_id, grantee_user_id, role_code, scope_code, granted_by
  ) values (
    new_grant_id, new_pet_id, actor_id, 'owner', 'full_owner_baseline', actor_id
  );

  insert into public.pet_access_permissions (
    grant_id, permission_code, permission_scope
  )
  select new_grant_id, default_permission.permission_code, default_permission.permission_scope
  from public.role_default_permissions default_permission
  where default_permission.role_code = 'owner';

  get diagnostics inserted_permissions = row_count;
  if inserted_permissions <> 13 then
    raise exception 'guardian-owner-baseline-invalid';
  end if;

  insert into guardian_private.pet_access_audit_events (
    pet_id, grant_id, actor_user_id, action
  ) values (
    new_pet_id, new_grant_id, actor_id, 'pet_created'
  );

  return new_pet_id;
end;
$$;

revoke all on function guardian_api.guardian_create_pet(text, text, text) from public, anon;
grant execute on function guardian_api.guardian_create_pet(text, text, text) to authenticated;

-- Representative Pet policies. Every dependent Pet resource table must use
-- its matching read/write permission and must not reference conversation ACL.
create policy pets_select_authorized on public.pets
  for select to authenticated
  using ((select guardian_private.has_pet_permission(id, 'pet.basic.read', 'full')));

create policy pets_update_authorized on public.pets
  for update to authenticated
  using ((select guardian_private.has_pet_permission(id, 'pet.basic.write', 'full')))
  with check ((select guardian_private.has_pet_permission(id, 'pet.basic.write', 'full')));

create policy conversation_pet_references_select_dual_acl on public.conversation_pet_references
  for select to authenticated
  using (
    guardian_private.is_conversation_member(conversation_id)
    and (select guardian_private.has_pet_permission(pet_id, 'pet.message.link', 'full'))
  );

create policy message_pet_references_select_dual_acl on public.message_pet_references
  for select to authenticated
  using (
    guardian_private.is_conversation_member(conversation_id)
    and (select guardian_private.has_pet_permission(pet_id, 'pet.message.link', 'full'))
  );

-- Data API grants are explicit. No Pet ACL table is granted to anon. Grant
-- mutations on grant/permission tables only through separately reviewed RPCs.
grant select, update on public.pets to authenticated;
grant select on public.organization_type_definitions,
  public.organizations, public.organization_members,
  public.organization_member_roles, public.role_definitions,
  public.permission_definitions, public.role_default_permissions,
  public.species_definitions,
  public.pet_access_grants, public.pet_access_grant_roles,
  public.pet_access_permissions, public.organization_pet_identifiers,
  public.conversation_pet_references, public.message_pet_references
  to authenticated;

-- guardian_api is an intentional API surface, unlike guardian_private. It must
-- be added to the project's exposed-schema allowlist only after this migration,
-- its EXECUTE grants and its negative tests are approved together.

-- V1 microchip lookup is exact-match only and only among Pets already visible
-- through pet.basic.read. Cross-owner discovery/claim is not authorized.
-- A reviewed security-invoker RPC/view may query microchip_search_digest and
-- keyset paginate by (lower(display_name), id) after RLS policies are complete.

-- Government / animal-protection namespace is reserved only. Do not seed an
-- integration permission, grant, API token, export, webhook or blanket policy.

-- Future extension contract only; intentionally not implemented here:
-- generic Pet identifiers, organization country/locale/timezone/jurisdiction/
-- data-region metadata, Pet groups, batch operations, and remote health/media/
-- scanner resource tables.

-- Pet resource tables are intentionally deferred to independent resource
-- migrations. The Core Authorization Schema may be applied independently.
-- Resource-level RLS gates remain mandatory before each resource becomes
-- remotely available.
-- Follow-up work before the corresponding client workflows are enabled:
-- 1. add organization and Pet grant-management RPCs that derive actor from auth.uid();
-- 2. add reviewed mutation policies/RPCs for each authorized workflow;
-- 3. run the executable core cases in GUARDIAN_PET_CENTRIC_RLS_TEST_MATRIX_V1.md transactionally;
-- 4. run deferred resource-level cases only with their real resource migrations;
-- 5. verify all FK and RLS predicate indexes with advisors and EXPLAIN;
-- 6. confirm the microchip normalization threat/legal review;
-- 7. confirm explicit Data API grants alongside each policy;
-- 8. never infer Pet permission from role_code, scope_code or conversation membership.

rollback;
