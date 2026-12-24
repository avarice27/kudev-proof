# KudevProof · Architecture and deployment

## Stack and choices
- Nuxt 4 stable, Vue 3, TypeScript strict, Nitro API, Nuxt UI/Tailwind, Lucide Vue, Nuxt i18n for app localization.
- Node.js 24 LTS if the current Nuxt/deployment runtime supports it; otherwise choose supported Node 22 LTS. Pin engine and .nvmrc. npm + lockfile, no monorepo or Rust microservice initially.
- PostgreSQL (local Docker for integration tests; dedicated Neon project in Singapore if offered), Drizzle ORM + migrations; pg driver and pooled connection for Node runtime. Use explicit transaction boundaries for publication and guest decisions.
- Better Auth: email/password with verification/reset, session cookies, invite-based memberships and explicit workspace roles. App must verify membership itself on every endpoint; auth provider organization features do not substitute for domain permissions.
- Cloudflare R2 private bucket + S3 SDK presigned upload/download; never enable public bucket. Local development supports a filesystem fixture adapter limited to an explicit sandbox or S3-compatible MinIO. Validate content and authorization after upload.
- Zod validates API inputs and template/snapshot versions. pdf-lib + licensed embedded font (fontkit if needed) for deterministic bounded PDF generation; no headless browser dependency initially. Implement shared layout mapping and explicit pagination, test PDF text/layout. For image normalization use a tested server-side Node-compatible image processor (e.g. sharp) on bounded bytes, strip EXIF; confirm deployment compatibility. No SVG or remote image fetch.
- Resend for transactional email (invite, reset, verification) via sandbox initially; no real email during tests. WhatsApp/manual copy as UI action only.
- Vitest unit/integration + Playwright browser tests, PostgreSQL CI service, GitHub Actions, ESLint / Prettier / typecheck. Keep CI secret-free whenever possible.

## Deployment decision
Initial supported deployment profile: **Node/Nitro** (local + Vercel Pro when commercialization is approved; also portable to a conventional Node host). Use Vercel preview for fictional testing only if account/resources are authorized. Confirm current Node, function duration, body size, memory and font bundling limits in provider docs. Build direct-to-R2 uploads rather than passing large files to serverless function. 
Cloudflare Workers is a later low-cost hosting option; verify Nitro preset, Node compatibility, Postgres connection via appropriate Neon driver/Hyperdrive, PDF and image processing compatibility before claiming production portability. Do not silently switch database architecture. KudevProof stays independent of KudevQuote infrastructure.
Vercel Hobby is limited to personal/non-commercial use. For paid service use permitted commercial plan/host. Pricing is metered and variable; target initial small pilot budget $5–20/month only if chosen deployment and usage fit. A Vercel Pro base may consume that amount alone; storage, emails, domain and database are extra. Make a cost estimate and set spending thresholds before purchase. 
Official sources: https://vercel.com/pricing | https://vercel.com/docs/plans/hobby | https://neon.com/docs/introduction/plans | https://developers.cloudflare.com/workers/platform/pricing/ | https://developers.cloudflare.com/r2/pricing/ | https://resend.com/pricing

## Proposed repo layout
```
app/
  pages/             # route UI
  components/        # reusable app, form, report blocks
  composables/       # client helpers
  layouts/
  assets/
i18n/               # id and en message catalogs
server/
  api/               # thin HTTP handlers
  domain/            # lifecycle, template, validation, publishing
  db/                # Drizzle schema, migrations and local seed
  services/          # auth, media, PDFs, storage, email
  utils/             # authz, error, logging; server only
shared/              # versioned contracts/schema
tests/
  unit/ integration/ e2e/ fixtures/
docs/decisions/
.github/workflows/
```
Final Nuxt paths follow installed version conventions. No external source code imported without license review.

## Data model (all tenant-owned entities include workspace_id)
Use UUIDs, timestamptz for instants; store date-only fields as date, tenant tz as IANA identifier. Derive membership on server; unique/composite foreign keys (workspace_id, id) enforce same workspace. Index (workspace_id,status,updated_at), workspace/site, workspace/assignee, workspace/report number; bound list pagination.

| Table | Key fields and invariants |
|---|---|
| auth_user/account/session/verification | Better Auth schema via migration, never plaintext password |
| workspace | id, display_name, slug unique, locale, timezone, report_prefix, logo_media, status |
| membership | unique workspace + user, role owner/admin/technician, active, invited_at |
| invitation | role, normalized intended email, token_hash, expiry, used_at, inviter; role grants controlled by owner |
| client | id, workspace_id, name, contact name, minimal optional email/phone, archived_at |
| site | client_id, label, address, archived_at |
| unit | site_id, asset code unique per site, type, label, optional serial, archived_at |
| template | name, state, current_version_id |
| template_version | template_id, version positive unique, validated JSON configuration, created_by; immutable on publish |
| visit | client/site, template_version_id, assigned_user_id, planned_at, state, lock_version, arrival/completion, active_report_id |
| visit_unit | visit_id, unit_id, order, status, notes, follow_up; a unit from same site only |
| checklist_response | visit_unit, stable item_key, result (ok/issue/na), note; unique item per visit_unit; template schema validated |
| media | visit_id, optional visit_unit_id, category enum, safe object_key unique, bytes, content_type, state pending/ready/failed, caption, created_by; relations same workspace |
| report | visit_id, revision, report_number, template_version_id, immutable snapshot JSON, pdf_media_id, sha256, published_at, report_state (active/superseded), created_by |
| guest_link | report_id, token_hash, expires_at, revoked_at, created_at/by; plaintext never stored |
| guest_decision | report_id unique for one decision/version, decision, name, optional role/note, time, link_id, snapshot SHA; append-only |
| audit_event | actor/ref, event, object_ref, safe summary, ts, no token or full document |
| entitlement | workspace_id, plan, valid_until, limits, status; platform-controlled |
| usage_ledger | unique workspace/period/key, published_count, byte totals and reservations |

No actual private data, passwords/keys, or example customer info in schema comments. Use immutable versioned snapshots containing display-ready necessary fields; changes to units/templates after publish cannot mutate historical reports. Audit archive and retention deletions according to documented policy. Use unique report number per workspace+sequence; publication revision per visit; derive report number under database transaction.

## API outline
All /api/app endpoints require authenticated workspace context verified server-side; use explicit active membership and scoped SQL. Client IDs are resource references, never proof of authorization.
- /api/auth/* handled by Better Auth.
- /api/app/workspaces, /members, /invites, /settings (owner/admin according to role).
- /api/app/clients, /sites, /units (list/search/create/update/archive).
- /api/app/templates, /templates/:id/versions (owner/admin writes, assigned technician can read stored version).
- /api/app/visits list/create, /:id detail, /:id/assign, /start, /draft, /submit, /return, /cancel. If-Match or lock_version check on writes. Server defines transitions.
- /api/app/media/reserve, /:id/complete, /:id/download, /:id/delete (only draft and associated assignment as appropriate).
- /api/app/reports/:visitId/publish, /:id/detail, /:id/download, /:id/revise, /:id/share, /:id/revoke, /export. Publication request has idempotency key plus stale guard.
- /api/guest/exchange (POST token), /report, /media/:id, /decision (POST). No tenant endpoints for guest. Guest cookie narrowly scoped, short-lived and still checked against current link/report state.

Errors stable typed envelope {code,message,requestId,fieldErrors?}; 401 for auth, neutral 404 for unauthorized object, 403 for authenticated disallowed action where resource visible, 409 for stale/invalid transition, 422 for invalid fields, 429 for throttling. Never expose SQL or token.

## Media and PDF pipeline
Client chooses JPEG/PNG/WebP, compress photos to dimensions/bytes suitable for print, show progress and retry. Example initial caps: 5 MB original per photo, max 2 before and 2 after per unit, max 20 units and 40 total photos per report, 25 MB aggregate normalized media (tune after load test). Browser validation is UX only. Server reserves quota atomically, issues short-lived restricted presigned PUT with opaque key, verifies actual object size/type/magic and decodes under limit, rewrites normalized image to controlled key, strips metadata, marks ready. Never trust filename/content-type, let uploaded raw keys serve as verified media, allow public listing, or let one user attach another's object. Quarantine pending/failed and sweep only verified stale unreferenced objects with approved retention job. Limit preview and report size; if service runtime cannot render within tested limits, add explicit queued job/outbox before production instead of hiding a failure.

Publish:
1. Authorize manager and validate submitted revision/required items/media. Acquire publication reservation tied to (visit, lock_version, idempotency key); freeze normalized snapshot and number in transaction; never report published until artifact available.
2. Render PDF from approved snapshot, with deterministic order and bounded image bytes, write private unique artifact and compute SHA-256. Retry same reservation safely; on failure keep submitted/publish retry visible.
3. Transaction verifies reservation and version, sets report active and visit published only when artifact durable, audits; supersede/revoke old links as required. Use unique constraints and compensation for orphaned storage. Avoid holding transaction across network calls.
4. Deliver via authorized signed short-lived download. Guest acknowledgment is separate receipt linked to immutable PDF snapshot hash; repeat PDF download returns identical original bytes. If need amended PDF, new published revision.

Guest link: cryptographic >=32 random bytes, store SHA-256 hash only. Prefer /review#token exchanged via POST, then clear fragment via replaceState without reloading; do not log raw token or body. Use HttpOnly secure same-site guest session cookie, expiry and link-revocation check every access. Guest app and downloads no-store, noindex, strict referrer policy, no third party telemetry. Scope media reads and issue short-lived signing links (e.g. 60s); already downloaded files cannot be recalled. Validate origin/CSRF on state changes, use rate limits; decision transaction checks current version + link validity + unique decision. Never call acknowledgment an authenticated signature.

## Security and operations
- Explicit role policy matrix with deny-by-default. Tenant tests on all resource ID and relational joins, media, PDF, guest, export. Prefer composite relational constraints; consider DB RLS only after verified integration, not as claimed safety substitute.
- Secure cookies, allowed origins, CSRF defenses, rate limiting for public/auth/upload, CSP and least privilege. Avoid HTML interpolation/XSS, SSRF, arbitrary URL fetch and unsafe filename paths. 
- Audit create/assign/submit/return/publish/revoke/guest decisions/membership changes. Logs structured with request IDs, no personally sensitive notes/passwords, signed URLs or raw tokens.
- Separate local/staging/production DB + R2 buckets/credentials and explicit runtime env. Staging protected and fictional. No shared Harini / KudevQuote keys. Backups and tested restore to isolated branch. Define retention, data export and deletion; documented support and privacy contact. Minimize patient/employee identity, no location tracking.
- Track basic uptime/health and error rate, storage quotas, monthly costs and anonymized workflow timings. Validate tenant privacy and guest no-cache with actual requests.
- Accessibility audits and dependency/license review. No third-party scripts on guest/report or sensitive capture pages.

## Planned environment keys (not secrets)
```
APP_ENV=local
APP_BASE_URL=http://localhost:3000
DATABASE_URL=                 # local disposable DB; pooled staging/prod
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
R2_ENDPOINT=
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
RESEND_API_KEY=
MAIL_FROM=
DEMO_MODE=true
```
Do not provide defaults for production secrets. Fail fast if APP_ENV production and demo mode or required secrets invalid. In local fixtures use isolated storage adapter and sandbox email. Add explicit preflight before migrations, no automatic production DB writes in install/postinstall.
