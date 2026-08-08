# Guardian Motion Calibration Harness v0 Preservation Manifest

Status: PRESERVATION CANDIDATE

- Branch: `codex/guardian-motion-calibration-harness-v0`
- Base SHA: `a86a9180911643755e9f1f357a2c567a72b2923b`
- Record contract: `guardian-motion-calibration-record-v0`
- Canonical artifact count: 7
- Hash algorithm: SHA-256
- Real-device evidence count: 0
- Approved thresholds: none

## Canonical artifacts

| Relative path | SHA-256 | Bytes | Role | Classification | Git inclusion |
|---|---|---:|---|---|---|
| `research/guardian-motion-calibration-v0/fixtures/synthetic-fixtures.mjs` | `a59c71c38df84507e9535e26e47337f4626dc100a6c310f735a5df757485681d` | 2372 | Deterministic engineering fixtures | Source / synthetic | Include |
| `research/guardian-motion-calibration-v0/GUARDIAN_MOTION_CALIBRATION_PROTOCOL_V0.md` | `8a9bf1b2fb1566bbe65b2ba8f495888c3910cb1c50a5ec005edca5640cf93cb6` | 2387 | Future authorized recording protocol | Source / protocol | Include |
| `research/guardian-motion-calibration-v0/README.md` | `b0a9d310fe8a323b9701426812bc316ea0de24dfaea6bfc7e0ae7704decd8a08` | 466 | Research scope and validation entrypoint | Source / configuration | Include |
| `research/guardian-motion-calibration-v0/RESEARCH_REPORT.md` | `188711cbf3d4f19950051a50b3aa4bf24a6e6340a0ef14f13dbffa4c9a35f62b` | 1501 | Engineering result and limitations | Source / report | Include |
| `research/guardian-motion-calibration-v0/schema/guardian-motion-calibration-record-v0.schema.json` | `e20f79655893ce0903967f18efe29ef54dc780d25da0b94521927cd7fa10f894` | 1332 | Calibration record schema | Source / schema | Include |
| `research/guardian-motion-calibration-v0/src/calibration-harness.mjs` | `5717300f87a1c8b4413edf3d9d44fb7aa0cd266400f9e67b0ad9e02e0158ef0c` | 12979 | Calibration harness and provenance ledger | Source / implementation | Include |
| `research/guardian-motion-calibration-v0/tests/calibration-harness.test.mjs` | `9567ef1c386719dfd0af9dbfd03742ca588230ce2058f7b4dd3028a5b0856b8d` | 7162 | Repeatability and firewall validation | Source / tests | Include |

This manifest is included in Git but excluded from its own artifact count and SHA table to avoid recursive self-hashing.

## Required exclusions

- raw videos, images, pixels, media, or user/production data;
- model weights, model archives, inference output, or generated research output;
- `node_modules`, `.venv`, caches, `__pycache__`, `*.pyc`, or coverage output;
- credentials, tokens, secrets, private configuration, or environment files;
- neutral tolerances, minimum frame/duration values, speed bands, reliability claims, or product Before/After validation;
- changes to Guardian A, Guardian E, main, PoC-2, or Motion Comparison Core v0.

## Validation gate

- Calibration Harness: 17/17 PASS;
- Motion Comparison Core v0: 30/30 PASS;
- frozen G2-C/G3-B/G3-C: 38/38 PASS;
- PoC-2: 10/10 PASS;
- canonical SHA-256: 7/7 exact match;
- JavaScript syntax and JSON schema parse: PASS;
- secret, exclusion, and staged-diff checks: required before commit.

No threshold selection, production integration, merge, or downstream validation is authorized by this manifest.
