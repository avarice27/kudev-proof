# KudevProof · Milestones, issue backlog and gates

One workstream at a time. Devin builds branches, Codex independently reviews changes, Rafi approves merges and production expenditure. Do not send one giant "build everything" prompt. Estimates intentionally omitted until environment and pilot scope are validated.

## M0 — Foundation and synthetic report spike (first PR)
- KP-001 Initialize app inside exact repo with stable Nuxt 4 / TypeScript / UI and lockfile. README local setup; .gitignore; lint/typecheck/test/build scripts, CI. Implement only local sample data, explicitly fictional.
- KP-002 Token-based layout, dashboard/visits skeleton based on DESIGN.md; mobile three-unit capture form and report template settings with synthetic fixture.
- KP-003 Printable A4 preview from structured fixture with per-unit photos, exception/follow-up. Check browser 390/1440, PDF output fit; include explicit no auth/no persistence/no production integrations limitation.
Gate: automated lint/typecheck/test/build pass; demonstrable capture/preview flow without fake success messaging. Rafi reviews actual screenshot/PDF. Customer validation: blank/redacted accepted report, imminent trial visit and operator who approves use. If no validation, keep this as prototype, not paid launch.

## M1 — Foundation, auth and tenancy
- KP-010 Local/Postgres + Drizzle migration and seed, users/workspaces/memberships.
- KP-011 Better Auth verification/reset and invite-only workspace, role testing.
- KP-012 Real navigation/permission gates, id/en and timezone, settings basic.
Gate: integration role and cross-tenant tests pass; login/reset using sandbox email; no demo in prod.

## M2 — Client/site/unit and operational capture
- KP-020 CRUD/archive and pagination.
- KP-021 versioned templates, visits/assignment, explicit state machine + optimistic lock.
- KP-022 Technician mobile capture/checklist and progress/draft/retry/pending, validation and review.
Gate: live seeded local DB; negative tests for assignment and stale edits; no incomplete submit.

## M3 — Private media and reports
- KP-030 R2-compatible bounded upload verified/normalized and scoped delivery; quotas.
- KP-031 PDF layout engine and immutable stored snapshots/artifacts, idempotent publish + retry, revision and export metadata.
- KP-032 Review/publish UI, test actual multi-page PDF and print preview both locales.
Gate: report matches fixture/approved pilot template, no lost or wrong-associated photos, publish race and failure tests, PDF version unchanged.

## M4 — Guest link and correction
- KP-040 secure token exchange, preview, private PDF download, expiry/revoke/rate limit/no-cache.
- KP-041 decision receipt, correction requested, revision, link revocation and copy to WhatsApp.
Gate: two browsers, stale second guest decision, expired/revoked/wrong resource tests, no indexing or tokens in logs. No certified signature claim.

## M5 — Pilot staging and launch readiness
- KP-050 isolated staging configuration/fixture docs, secrets inventory only, manual deployment gate and rollback.
- KP-051 tenant security review, performance and restore drill; account export and deletion/retention policy; private support and monitoring.
- KP-052 manual billing entitlements and quotas, landing/pricing, consent/privacy/terms drafts for owner/legal review.
- KP-053 realistic mobile and browser QA (Skydive checklist), customer pilot with owner-approved fictional or correctly authorized data. Invite customers only after owner approval.
Gate: first three pilot customers hypothesis (not a mandatory number for first demo), repeat trial and willingness-to-pay evidence; owner approves commercial hosting, billing, legal terms, support, data policy and production deploy.

## M6 — After first paying users (not authorized now)
Evaluate actual workflow usage, add provider billing (Indonesia and international) after requirements and availability check, richer controlled templates, offline sync, scheduling, repeat jobs, additional languages, mobile native only if demand. No ERP expansion by default.

## Issue/PR format
Title: KP-xxx: outcome. Include problem, exact affected workflow, dependencies, acceptance checks, screenshots (fictional), exclusions, rollback and test commands. For PR review, list blocking correctness/tenancy/privacy and UI issues first; keep implementation, CI, migration, infra changes separate when practical.
