-- Guardian Pet-centric core anonymous grant hardening v1.
-- Scope: revoke unintended table privileges from anon on the 15 approved
-- Pet-centric core tables. RLS policies, authenticated grants, functions,
-- Messages ACL, schema shape and data remain unchanged.

revoke all privileges on table
  public.organization_type_definitions,
  public.organizations,
  public.organization_members,
  public.role_definitions,
  public.permission_definitions,
  public.role_default_permissions,
  public.organization_member_roles,
  public.species_definitions,
  public.pets,
  public.pet_access_grants,
  public.pet_access_grant_roles,
  public.pet_access_permissions,
  public.organization_pet_identifiers,
  public.conversation_pet_references,
  public.message_pet_references
from anon;

-- The postgres/public default ACL is intentionally not changed here. It also
-- governs future public tables, including potential Messages migrations, and
-- requires a separately bounded review before project-wide hardening.
