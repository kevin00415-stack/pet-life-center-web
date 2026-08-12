# Guardian Pet-Centric Multi-Organization Schema Review v1

Status: `ANIMAL-NEUTRAL ADJUSTMENT COMPLETE — FINAL MIGRATION APPROVAL PENDING`

Reviewed project: `pet-life-center-v3` (`snscpstnsgvhmyhmpxan`)

Review date: `2026-08-12`

## Final architecture verdict

The existing Messages schema remains an isolated chat ACL. `conversation_members` authorizes only conversation access and can never authorize Pet health, media, medication, reminder, document, scanner, location or other Pet data.

The Pet platform ACL uses permanent `pets.id`, active grants and explicit Pet-level permissions. It has no `owner_user_id` ownership shortcut. A Pet remains one data subject while multiple users and organizations receive independent, revocable access. Species and organization types are catalog-backed codes, not fixed dog/cat or provider-type enums.

The Core Authorization Schema is approved for independent application. Pet resource tables remain intentionally deferred to their own reviewed migrations, and the corresponding resource-level RLS gates remain mandatory before any such resource becomes remotely available.

## Final table model

| Table | Responsibility |
|---|---|
| `organization_type_definitions` | Extensible active/inactive organization-type catalog; adding a type does not alter the `organizations` table constraint |
| `organizations` | Clinic, care center, shelter, grooming, sitting, home-care, other provider and future institution identity |
| `organization_members` | Account membership with active/suspended/revoked and expiry/revocation evidence |
| `role_definitions` | Canonical role labels for classification, UI and audit only |
| `permission_definitions` | Canonical Pet permission catalog |
| `role_default_permissions` | Baseline template copied into a concrete grant; never queried by RLS |
| `organization_member_roles` | Multiple revocable roles per account and organization |
| `species_definitions` | Extensible biological-species catalog with common/scientific names and active lifecycle |
| `pets` | Permanent internal Pet UUID, species-code FK, profile status and microchip identity fields |
| `pet_access_grants` | Revocable direct-user or organization grant |
| `pet_access_grant_roles` | Role allowlist for an organization grant; empty means nobody, not everybody |
| `pet_access_permissions` | Effective granular permission rows with permission-level scope/expiry/revocation |
| `organization_pet_identifiers` | Organization-local Pet ID, status and indexed roster query boundary |
| `conversation_pet_references` | Conversation-to-Pet context requiring chat and Pet ACL |
| `message_pet_references` | Message-to-Pet reference requiring chat and Pet ACL plus composite message/conversation integrity |
| `guardian_private.pet_access_audit_events` | Minimal grant/lifecycle audit metadata; never content or microchip values |

Every future remote Pet resource—photos, videos, health records, medications, reminders, abnormal events, documents, scanner/motion observations and timeline records—must carry an immutable `pet_id` FK and use its exact read/write permission.

## Animal-neutral catalogs

`pets.species_code` references `species_definitions(code)`. The catalog initially seeds `dog`, `cat`, `rabbit`, `horse` and `cattle`; it has no `other` species row and no dog/cat-only CHECK. An authenticated Pet-create request succeeds only when its normalized code resolves to an active catalog row. Adding a specific species—such as a zoo animal's biological species—requires a reviewed catalog row, not a `pets` table alteration.

“Zoo animal” and “shelter animal” describe custody or organization context, not biological species. Their actual species remains explicit while organization/Pet grants express the management relationship.

`organizations.organization_type_code` references `organization_type_definitions(code)`. The initial catalog reserves clinic, care-center, shelter, grooming, sitting, home-care, general pet-service, zoo, equine, livestock, government, animal-protection and other organization types. New organization types are catalog additions rather than CHECK-constraint changes.

Future extension contracts remain reserved but are not implemented by this adjustment: generic Pet identifiers, `country_code`, `default_locale`, `timezone`, `jurisdiction_code`, `data_region_code`, Pet groups and batch operations. No remote health, media or scanner table is added.

## Canonical roles

`owner`, `vet`, `clinic_staff`, `care_center_staff`, `shelter_staff`, `groomer`, `pet_sitter`, `home_caregiver`, `organization_admin`.

Role names never authorize. Changing or forging a role label has no effect unless concrete active permission rows also change through an authorized grant-management transaction.

## Canonical permission catalog

- `pet.basic.read`, `pet.basic.write`
- `pet.media.read`, `pet.media.write`
- `pet.health.read`, `pet.health.write`
- `pet.medication.read`, `pet.medication.write`
- `pet.reminder.read`, `pet.reminder.write`
- `pet.document.read`, `pet.document.write`
- `pet.scanner.read`, `pet.scanner.write`
- `pet.location.read`, `pet.location.write`
- `pet.message.link`
- `pet.share.manage`

Limited access is represented on the concrete permission row by `permission_scope`: `full`, `alerts`, `emergency_notes` or `selected`. A broad grant label or role is not sufficient.

## Role default matrix

These defaults are copied once when an authorized grant is created and may then be narrowed, expired or revoked. RLS reads only the concrete copied permissions.

| Role | Baseline concrete permissions |
|---|---|
| Owner | Basic, media, health, medication, reminder and document read/write; share-manage |
| Vet / Clinic staff | Basic/media read; health, medication and document read/write; scanner read; message link |
| Care Center staff | Basic read; media read/write; health read `alerts`; medication read; reminder read/write; message link |
| Shelter staff | Basic, media, health and document read/write; authorized-roster microchip exact search through basic-read |
| Groomer | Basic read; media read/write; health read `alerts`; no medication, document, location or messages by default |
| Pet sitter / Home caregiver | Basic read; media read/write; health read `emergency_notes`; medication read; reminder read/write |
| Organization admin | No implicit Pet permission; organization administration does not imply Pet access |

The owner matrix interprets approved “full health baseline” as including the separately cataloged medication read/write permissions. Location, scanner and message-link permissions are not implicit owner defaults and require a concrete grant if needed.

## Atomic Pet-create flow

The only approved bootstrap path is `guardian_api.guardian_create_pet`:

```text
verified auth.uid()
  -> validate/normalize Pet input and require an active species catalog code
  -> insert Pet with permanent UUID
  -> insert direct owner grant to auth.uid()
  -> copy exactly 13 approved owner permissions
  -> insert minimal audit event
  -> return Pet UUID
```

All operations execute in one database transaction. The function accepts no caller-supplied user ID, role, grantor, digest or permission list. If any insert or the expected permission count fails, the transaction rolls back, making an orphan Pet impossible.

The mutation entrypoint is isolated in the intentionally exposed `guardian_api` schema. RLS helpers remain in `guardian_private`, use fixed empty `search_path`, derive identity from `auth.uid()` and are not public/anonymous APIs.

## Organization and grant lifecycle

- Organization type: active catalog code referenced by `organizations.organization_type_code`; type classification never grants Pet access.
- Organization: `active`, `suspended`, `archived`.
- Organization member: `active`, `suspended`, `revoked`.
- Grants, organization memberships, member roles and permission rows carry `granted_at`, optional `expires_at`, optional `revoked_at` and `revoked_by`.
- An organization-derived access path is valid only when organization, membership, member role, Pet grant, grant-role allowlist and requested permission are all active and unexpired.
- Suspended/archived organizations and suspended/revoked members immediately fail existing and new Pet access.
- Grant management must require concrete `pet.share.manage`; `organization_admin` alone is insufficient.

## Microchip design

V1 uses:

- `microchip_number_normalized`: RLS-protected normalized plaintext;
- `microchip_search_digest`: database-generated SHA-256 digest for indexed exact lookup;
- `pets.id`: the only primary key.

The digest is generated by the database, so the client cannot forge it. Microchip is not assumed globally unique. `pet.basic.read` authorizes display/search in V1. Exact lookup returns only Pets already visible to the caller through Pet RLS; it is not a global discovery or claim API. No anonymous/public search, logs or analytics export may contain microchip values.

## Large-organization query contract

- name prefix search uses normalized name plus Pet UUID cursor;
- microchip lookup uses exact digest index;
- organization-local ID search uses case-normalized index;
- status filter uses `(organization_id, status, pet_id)`;
- pagination is keyset/cursor based, never `OFFSET` or client-side full-roster filtering;
- RLS is applied before results, including every page after grant revocation.

## RLS helper design

`guardian_private.has_pet_permission(pet_id, permission_code, scope)` evaluates:

1. authenticated `auth.uid()`;
2. active, unexpired direct user grant; or
3. active organization + active membership + active allowed member role + active organization Pet grant;
4. active, unexpired concrete permission row with matching permission code and acceptable scope.

No canonical role name or `scope_code` is hardcoded as authorization, and JWT user metadata or client-provided identity is never trusted. Organization role matching only narrows which active members may use an organization grant; an explicit active Pet permission remains mandatory. `full` permission scope may satisfy a narrower row scope; `alerts`, `emergency_notes` and `selected` cannot satisfy full access.

Dependent resource policies use the exact permission, for example health SELECT uses `pet.health.read`, health mutation uses `pet.health.write`, and medication mutation uses `pet.medication.write`. UPDATE policies require both `USING` and `WITH CHECK`.

Pet/message references require both `guardian_private.is_conversation_member(conversation_id)` and `pet.message.link`. Neither ACL implies the other.

## Government / animal-protection boundary

Only the future namespace, explicit-grant/API design boundary and audit requirement are reserved. No permission seed, government account, automatic grant, blanket organization access, export, webhook or API token is created in V1.

## Migration diff from the prior review draft

- replaced the fixed dog/cat/other species CHECK with `species_definitions` and `pets.species_code` FK;
- seeded distinct dog, cat, rabbit, horse and cattle species codes, with no catch-all `other` species;
- changed atomic Pet creation to accept only active species catalog codes while preserving the Pet/owner-grant transaction;
- replaced the fixed organization-type CHECK with `organization_type_definitions` and `organizations.organization_type_code` FK;
- reserved clinic, care-center, shelter, groomer, sitter, home-care, zoo, equine, livestock, government, animal-protection and future organization-type catalog growth;
- canonicalized 9 roles and 18 permissions;
- replaced role authorization with copy-only `role_default_permissions` templates;
- added permission-level scopes, expiry and revocation;
- added organization/member/role suspension and expiry checks;
- added `revoked_by` and minimal private audit events;
- added database-generated microchip digest and exact-search index;
- specified atomic `guardian_api.guardian_create_pet` with 13-permission invariant;
- added representative Pet and dual-ACL message-reference policies;
- added explicit Data API grants because table exposure and RLS are separate controls;
- expanded FK, RLS, active-row, search and keyset indexes;
- added 40 mandatory security cases and 6 scale/search cases in `GUARDIAN_PET_CENTRIC_RLS_TEST_MATRIX_V1.md`.

## Final gate

Guardian HQ approved the Core Authorization Schema for migration application to `pet-life-center-v3` only. This approval does not authorize remote Health, Medication, Documents, Media, Scanner or Location resources. Organization/Pet grant-management workflows remain fail-closed until separately reviewed RPCs or mutation policies exist. Core SQL execution proof, executable security cases, advisors, cleanup evidence and scale-query sanity remain required for the migration execution review.
