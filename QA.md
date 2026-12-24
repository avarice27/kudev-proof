# KudevProof · Acceptance and regression checklist

## Test strategy
Vitest: validate schemas, lifecycle, roles, locale/timezone, template order, snapshot, PDF pagination, staleness, quota arithmetic. Integration: dedicated test Postgres and mock/sandbox media/email with real constraints and transaction concurrency; assert effective test endpoint. Playwright: desktop Chromium, mobile viewport, WebKit where available, actual device follow-up. No external email or production mutation during CI. No tests are claimed to have run from planning pack.

## Critical scenarios
| ID | Scenario | Expected |
|---|---|---|
| Q01 | Owner logs in; manager/tech invitation; link reused/expired | Correct access, generic auth failure; used/expired denied |
| Q02 | Create two tenants, try cross-tenant list, IDs, FK, template, report, signed download, CSV | All cross-tenant requests denied without leak |
| Q03 | Technician opens assigned then others' visit and attempts publish | Assigned allowed; other read/write and publish denied |
| Q04 | Admin creates 3 units and template; technician completes 2/3 | required issue note/NA reason/photo missing prevents submit |
| Q05 | Interrupted upload, invalid MIME, large/bad image, forged completion/another attachment | retry visible, unverified object never ready, no incorrect association |
| Q06 | Two tabs edit same visit | stale writer gets conflict, no silent lost update |
| Q07 | Submit then manager return with reason, edit and resubmit | only allowed transitions, notes visible, audit |
| Q08 | Publish with same key twice concurrently, storage fails then retry | one number/artifact, retryable submitted state until artifact durable |
| Q09 | Long ID/notes, missing optional fields, 3–20 units and photos | PDF pagination wraps, photo captions with correct unit, no clipped text, size bounded |
| Q10 | Change template/logo/unit after publication; download prior PDF again | exact historical bytes/snapshot retained |
| Q11 | Guest valid, missing, random, expired, revoked, wrong-resource token | scoped active report only, generic invalid/expired, no tenant browsing |
| Q12 | Guest decision two devices; duplicate same request vs conflicting decision | one durable decision/version; idempotency or 409; receipt references PDF hash |
| Q13 | Guest requests correction; manager revises and publishes | new version, former decision preserved internally, old links revoked, new link required |
| Q14 | Browser back/reload and sharing link | access remains scoped; raw token removed from URL after exchange; no leaks to logs/referrers |
| Q15 | Locale id-ID/en-US, timezone Asia/Jakarta and UTC boundary | understandable dates/labels, snapshot locale stable, guest language correct |
| Q16 | Keyboard-only, 200% zoom, 320/390/768/1440 widths | focus visible, label geometry, no blocked controls, accessible error messages |
| Q17 | Run local/staging/production config checks; seeded fixtures | demo never available in production, secrets absent in commit/logs |
| Q18 | Quota exhaustion and retry, role change or deactivated member | enforced server side, predictable messaging and access loss |
| Q19 | Private bucket and no-referrer/cache behavior; CSP, CSRF | headers checked in actual responses; no public media listing |
| Q20 | Backup restore to isolated non-prod DB + export/delete test | documented successful restore, no deletion of another tenant, retention/exports as disclosed |

## Manual demo script
Use three fictional AC units, two OK and one drainage issue with follow-up. Capture synthetic before/after images, manager reviews A4 preview, publishes, copies guest link, client opens separate clean browser, acknowledges and downloads. Inspect each page and verify report history. Separate new report for correction flow and revoked link. Test actual phone; desktop device emulation is not equivalent. Capture only dummy data, no URL tokens in screenshots.

## Release evidence
Record commit/PR, exact env identifier (no secrets), browser/version/device, test command + result and known failures, screenshots before/after, sample PDF pages, security checks, restore drill, rollback instructions. Check actual user entry points. Do not announce paid-ready until ROADMAP M5 gate.
