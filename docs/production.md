# Manual KudevProof release

Use a reviewed commit, Node 24, npm 11 and a clean checkout. Get the owner's
hosting, budget, domain and launch decisions before activating services.
Vercel Pro starts at US$20 per month plus usage and taxes. Budget separately
for Neon, R2 storage and operations, transactional email, backups and domain
renewals. Configure provider alerts and available spend controls. Alerts
alone cannot cap a bill.

## Database

1. Use a dedicated Singapore Neon PostgreSQL 17 database named
   `kudev_production`. Verify project, branch, direct endpoint, role and
   database in Neon. Rehearse on a separate branch first. Record a restore
   point before migrating and check the available restore window.
2. As `kudev_owner`, create the application role using SQL, with
   `CREATE ROLE kudev_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`.
   Set a unique password through a secure operator session and enable LOGIN
   for runtime. Keep the rehearsal role NOLOGIN. Check role memberships and
   ensure the application cannot create objects or update the Drizzle journal.
3. In a private operator shell inject `APP_ENV=production`, `NEON_BRANCH_ID`,
   `NEON_ENDPOINT_ID` and the **direct** `DIRECT_DATABASE_URL` for
   `kudev_owner` from the secret manager. Require certificate verification.
   Review the SQL, then run `npm run release:migrate -- <verified-branch-id> <verified-endpoint-id>`.
   The command checks the live branch and privileges, serializes migrations
   and grants table access in the dedicated public schema. A retry reapplies
   grants after a partial failure. Verify the journal and table permissions.
   Migration 0004 adds a nullable photo digest and a request counter table.
   Keep the owner URL confined to this operator shell.

## Hosting and runtime

Create the Nuxt project on the approved team. Use manual deployments with the
Singapore function region, Node 24 and Vercel system variables enabled.
Set the following in the **Production** environment only. Mark credentials
as sensitive. Keep staging and preview resources separate.

| Variables | Required configuration |
| --- | --- |
| APP_ENV, APP_BASE_URL | production and the exact canonical HTTPS origin without trailing slash |
| BETTER_AUTH_SECRET | Fresh random value with at least 32 bytes of entropy |
| NEON_ENDPOINT_ID, DATABASE_URL | Direct endpoint ID and its pooled postgresql URL for kudev_app on kudev_production with sslmode=verify-full |
| UPLOAD_MODE, R2_BUCKET | r2 and kudev-proof-production |
| R2_ENDPOINT | HTTPS account endpoint under r2.cloudflarestorage.com |
| R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY | Bucket-scoped object read and write credentials |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM | Authenticated 465 TLS or 587 STARTTLS and a verified sender |

Leave staging, demo and migration variables unset. Verify SPF, DKIM and DMARC
with the chosen sender. Disable link tracking for account email. Add the
approved hostname to Vercel and use the project-specific DNS target in
Cloudflare with DNS-only routing. Confirm HTTPS and certificate renewal.
The server checks the host and uses Vercel's forwarded client address.
Monitor authentication, guest and upload limits at the edge and in PostgreSQL.
Keep request bodies, query strings, cookies, signed URLs and private data out of logs.

Use a private R2 bucket with public access disabled. Allow CORS PUT from the
canonical origin with Content-Type. Set a one-day expiration **only** on
`pending/`. The server signs uploads for 120 seconds. It decodes and rewrites
the original and stores JPEGs and PDFs under `verified/` by workspace, type,
ID and digest. Access goes through the app with live authorization and
digest checks. Back up this prefix independently of Neon. After a failed
transaction, reconcile unreferenced objects against all retained revisions
and restore points before any approved cleanup.

## Verification and rollback

Run the repository checks and `NITRO_PRESET=vercel npm run build` in a clean
release workspace. Verify the function includes Sharp, libvips, Noto Sans
and streaming support. Deploy manually with the approved production settings.
Check the canonical login page, /api/health, no-store headers, absent demo,
and denial of unauthenticated requests. The health check verifies database
schema access. Verify email and object delivery separately.

After specific invitation approval, inject the runtime configuration in a
separate operator shell with OWNER_EMAIL, WORKSPACE_NAME and WORKSPACE_SLUG.
Run `npm run release:invite -- <approved-slug>` once. This sends an owner
invitation and creates an empty 30-day trial with one AC template. A duplicate
slug fails. If the invitation expires unused, confirm approval and use the
same address, workspace name and slug with
`npm run release:invite -- <approved-slug> --resend-expired`. This requires
an empty membership list and preserves the original trial expiry. Keep demo
seeding and the pilot test harness on disposable resources.

Before admitting customer data, check invitation, verification, recovery,
tenant isolation, a 5 MB upload, denied public reads, a PDF over 4.5 MB,
expiry, revocation, exports and restore with approved test accounts. Confirm
privacy, support, deletion, backup retention and commercial terms with the owner.

For rollback, stop writes and block access at the gateway. Restore the last
compatible reviewed deployment or keep the first release closed. Preserve
the additive schema. Older bytea-only builds cannot read R2-backed records.
For data recovery, restore Neon into an isolated branch, reconcile R2 from
the matching backup, verify digests and replay applicable deletion requests.
Invalidate sessions and guest links, verify tenant isolation, then reopen.
