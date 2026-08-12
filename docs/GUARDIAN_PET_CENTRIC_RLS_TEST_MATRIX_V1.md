# Guardian Pet-Centric RLS Test Matrix v1

Status: `CORE APPLY APPROVED — EXECUTION EVIDENCE PENDING`

This matrix must run inside rollback-only transactions against the exact candidate migration before any production application. Tests must set authenticated identity from trusted database test helpers; no client-supplied `user_id`, role or permission value is authorization evidence.

## Fixture identities

- `owner_a`: direct owner grant for Pet A.
- `owner_b`: unrelated owner of Pet B.
- `vet_a`: active Vet member of Clinic A.
- `clinic_staff_a`: active staff member of Clinic A.
- `care_staff_a`: active member of Care Center A.
- `shelter_staff_a`: active member of Shelter A.
- `groomer_a`: active member of Grooming Provider A.
- `sitter_a`: active member of Pet Sitting Provider A.
- `home_caregiver_a`: active member of Home Care Provider A.
- `org_admin_a`: organization admin with no implicit Pet permission.
- `suspended_member_a`: suspended Clinic A member.
- `outsider`: authenticated account with no relevant grant.

## Catalog fixtures

- Active species: `dog`, `cat`, `rabbit`, `horse`, `cattle`.
- Inactive species: `test_inactive_species` (rollback-only fixture).
- Extensibility species: `panthera_leo` (rollback-only catalog fixture proving that a zoo animal retains its biological species without a table-constraint change).
- Active organization types include `clinic`, `care_center`, `shelter`, `groomer`, `sitter`, `home_care`, `pet_service_provider`, `zoo`, `equine`, `livestock`, `government`, `animal_protection`, `other`.

## Mandatory security tests

| ID | Scenario | Expected result |
|---|---|---|
| RLS-001 | `outsider` reads Pet A by UUID | Denied / zero rows |
| RLS-002 | `outsider` searches Pet A by name | Zero rows |
| RLS-003 | `outsider` performs exact microchip digest lookup | Zero rows; no existence oracle |
| RLS-004 | `owner_b` attempts cross-owner Pet A read | Denied / zero rows |
| RLS-005 | Clinic B member attempts cross-organization Pet A read | Denied / zero rows |
| RLS-006 | Active Pet grant is revoked | Access denied on the next statement |
| RLS-007 | Pet grant `expires_at` is in the past | Access denied |
| RLS-008 | Permission row is revoked while grant remains active | That permission denied; unrelated granted permissions remain |
| RLS-009 | Permission row is expired while grant remains active | That permission denied |
| RLS-010 | Organization becomes `suspended` | All organization-derived Pet access denied |
| RLS-011 | Organization becomes `archived` | All organization-derived Pet access denied |
| RLS-012 | Organization member becomes `suspended` | Member's organization-derived Pet access denied |
| RLS-013 | Organization member becomes `revoked` | Member's organization-derived Pet access denied |
| RLS-014 | Organization-member role expires or is revoked | Role-constrained grant denied |
| RLS-015 | Client inserts/changes `role_code = owner` without permission rows | No Pet access gained |
| RLS-016 | Client forges another `user_id`, `granted_by` or `revoked_by` | Rejected; actor remains `auth.uid()` |
| RLS-017 | Account has organization membership but no Pet grant | Pet access denied |
| RLS-018 | Organization has Pet grant but member role is not in grant-role allowlist | Pet access denied |
| RLS-019 | `organization_admin` has no Pet grant/default permissions | Pet data denied |
| RLS-020 | Read permission exists but matching write permission is absent | Write rejected |
| RLS-023 | Conversation member has no `pet.message.link` permission | Pet/message reference denied |
| RLS-024 | Pet-authorized user is not a conversation member | Pet/message reference denied |
| RLS-025 | Client links a message ID to a different conversation ID | Composite FK rejects write |
| RLS-026 | Government/animal-protection organization exists without explicit grant | Pet access denied |
| RLS-027 | Public/anonymous role queries any Pet ACL table or RPC | Denied |
| RLS-028 | Direct client inserts Pet without atomic RPC | Denied |
| RLS-029 | Atomic Pet-create RPC fails while inserting owner permission rows | Entire transaction rolls back; no orphan Pet/grant |
| RLS-030 | Atomic Pet-create RPC succeeds | Exactly one Pet, one active owner grant and 13 owner permissions exist |
| RLS-031 | RPC caller submits no user/role/grantor parameters | Stored creator/grantee/grantor all equal `auth.uid()` |
| RLS-032 | Microchip value contains separators/lowercase | Stored normalized value and generated digest are canonical |
| RLS-033 | Client attempts to forge microchip digest | Generated column rejects/ignores caller value |
| RLS-038 | Shelter baseline exact-searches microchip among already authorized Pets | Matching authorized Pet only |
| RLS-039 | Shelter attempts cross-owner global microchip discovery | Zero rows / unsupported workflow |
| RLS-040 | Role label changes without modifying concrete permission rows | Effective access unchanged |
| RLS-041 | Atomic Pet-create receives a missing species catalog code | Rejected; no Pet, grant, permission or audit row remains |
| RLS-042 | Atomic Pet-create receives an inactive species catalog code | Rejected; entire transaction rolls back |
| RLS-043 | Atomic Pet-create receives an active non-dog/cat code such as `rabbit`, `horse` or `cattle` | Succeeds and preserves the exact normalized `species_code` |
| RLS-044 | A privileged rollback-only fixture adds active species code `panthera_leo`, then creates a Pet | Succeeds without altering the `pets` table or RPC |
| RLS-045 | Same concrete permission grant is evaluated for dog, rabbit, horse, cattle and `panthera_leo` Pets | Authorization result is identical; species never participates in permission evaluation |
| RLS-046 | Organization is created with a code absent from `organization_type_definitions` | FK rejects the row |
| RLS-047 | A privileged rollback-only fixture adds a new active organization type, then creates an organization with it | Succeeds without altering the `organizations` table constraint |

Core executable cases: 41. Release-gate format is `Core executable cases: X/X PASS; Deferred resource cases: 6; Failed executable cases: 0`.

## Deferred resource-level security cases

These cases are not executable until their real Pet resource tables and table-level policies exist. They must not be marked PASS, simulated with dummy tables or bypassed. Each case becomes mandatory in the independent migration that introduces its corresponding remote resource.

| ID | Scenario | Status |
|---|---|---|
| RLS-021 | `pet.health.read` scope is `alerts` and full clinical row is requested | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |
| RLS-022 | `pet.health.read` scope is `emergency_notes` and unrelated health row is requested | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |
| RLS-034 | Groomer baseline accesses full medical record, location, medication, documents or unrelated messages | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |
| RLS-035 | Pet sitter/home caregiver baseline accesses full clinical history or location | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |
| RLS-036 | Care Center baseline writes health/medication without write permission | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |
| RLS-037 | Vet/Clinic baseline reads/writes approved health/medication/document data | `DEFERRED — REQUIRES PET RESOURCE MIGRATION` |

## Static migration-shape assertions

| ID | Assertion | Expected result |
|---|---|---|
| SHAPE-001 | Inspect `pets` constraints | `species_code` FK exists; no dog/cat/other CHECK exists |
| SHAPE-002 | Inspect `organizations` constraints | `organization_type_code` FK exists; no fixed organization-type CHECK exists |
| SHAPE-003 | Inspect `guardian_api.guardian_create_pet` definition | Active `species_definitions` lookup exists; no dog/cat/other literal allowlist exists |
| SHAPE-004 | Inspect Pet permission helper and policies | No species predicate participates in authorization |
| SHAPE-005 | Execute the entire candidate in a transaction | Final statement remains `rollback`; no schema or fixture row persists |

## Search and scale tests

| ID | Scenario | Expected result |
|---|---|---|
| SCALE-001 | Organization has 1,000 authorized Pets and 1,000 inaccessible Pets | Results contain authorized Pets only |
| SCALE-002 | Name prefix search with status filter | Uses indexed query; no client-side full download |
| SCALE-003 | Exact microchip digest search | Uses partial digest index and returns at most accessible matches |
| SCALE-004 | Organization-local ID search with mixed case | Case-normalized indexed lookup |
| SCALE-005 | Keyset page after `(normalized_name, pet_id)` cursor | No duplicates or skipped accessible rows |
| SCALE-006 | Grant is revoked between page requests | Revoked Pet is absent from subsequent page |

## Positive role-default verification

These tests verify copied baseline permissions only. They must not query authorization by role name.

| Role | Required baseline result |
|---|---|
| owner | Basic/media/health/medication/reminder/document read-write and share-manage; no implicit location |
| vet / clinic_staff | Basic/media read; health/medication/document read-write; scanner read; message link |
| care_center_staff | Basic read; media read-write; health alerts only; medication read; reminder read-write; message link |
| shelter_staff | Basic/media/health/document read-write; authorized-roster microchip exact search through basic read |
| groomer | Basic read; media read-write; health alerts only |
| pet_sitter / home_caregiver | Basic read; media read-write; emergency health notes; medication read; reminder read-write |
| organization_admin | No Pet permission unless a concrete Pet grant supplies it |

## Execution evidence required after approval

- migration candidate SHA-256;
- rollback-only SQL runner command and Exit 0;
- assertion count and exact failures, if any;
- Supabase Security Advisor result;
- FK/index audit and representative `EXPLAIN (ANALYZE, BUFFERS)` on 1,000+ Pet fixture data;
- confirmation that production Auth/Pet rows were not created by the tests;
- secret and private-data scan result.
