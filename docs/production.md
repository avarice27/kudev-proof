# Manual KudevProof release

Use a reviewed commit, Node 24, npm 11 and a clean checkout. Get the owner's
hosting, budget and launch decisions before activating services. The current
budget is US$0. Use the Neon Free profile below. Leave plan upgrades, paid
domains, R2 billing and paid email disabled.

## Neon Free profile

Neon supplies Node 24 Functions, a Singapore HTTPS origin, PostgreSQL and
branch-specific private object storage. Vercel Hobby restricts commercial
use and R2 requires activation. The Node runtime supports Sharp and PDF
generation. The free profile sends original uploads through the authenticated
app with a 5 MiB ceiling. Only validated, re-encoded photos and published
PDFs enter object storage.

Confirm the account still shows Free before each release. The documented
project allowances include 100 CU-hours/month, 1 GB PostgreSQL, 5 GB object
storage, 5 GB/month shared public transfer, 1M function calls and 10 active /
400 waiting capacity-hours. Check the account-wide storage limit too. Limits
can interrupt service and exports. The default restore window is six hours.
Track usage, restrict pilot seats and keep independent encrypted backups
before approaching those limits. Verify current provider terms and commercial
eligibility before accepting paying customers.
[Neon plans](https://neon.com/docs/introduction/plans) · [Terms](https://neon.com/terms-of-service)

1. Prepare the restricted role and migrations below on the isolated branch.
   Keep schema-only checks at NOLOGIN. For an approved hosted rehearsal use
   separate branch-only login credentials, synthetic data and sandbox email.
   Verify the branch ID, endpoint ID and Singapore cell in the console.
2. Create a **private** bucket named `kudev-private` on the target branch.
   Check authenticated upload, download, digest and anonymous read denial.
   The function uses Neon-injected AWS variables. Leave the bucket private,
   with all reads behind workspace or guest authorization. Treat forks as
   sensitive since they can inherit both data and functions.
3. On Linux with Python 3.9+, tar, Node 24 and npm 11, run `npm ci` and
   `npm run build:neon` in a clean checkout without release credentials.
   The build verifies the lockfile digests of the Linux ARM64 glibc Sharp
   packages and creates `.output/neon.zip`. Check the archive for the font,
   native libraries, client assets and absence of secrets.
4. Set `APP_ENV=production`, `UPLOAD_MODE=neon`, `NEON_PROJECT_ID`,
   `NEON_BRANCH_ID`, `NEON_ENDPOINT_ID`, `KUDEV_DATABASE_URL` (pooled
   `kudev_app`, TLS) and a fresh `BETTER_AUTH_SECRET` with at least 32 random
   bytes. Set `APP_BASE_URL` to the exact HTTPS origin without a trailing slash,
   e.g. `https://br-example-kudevproof.compute.c-7.ap-southeast-1.aws.neon.tech`.
   Configure `SMTP_HOST`, `SMTP_PORT` (465 TLS or 587 STARTTLS), `SMTP_USER`,
   `SMTP_PASSWORD` and a verified `MAIL_FROM`. Disable tracking for token
   links. A free SMTP option is [Brevo](https://www.brevo.com/pricing/)
   with up to 300 emails per day. Verify delivery and the provider's sender
   requirements before onboarding.
5. In a private operator shell set a project-scoped `NEON_API_KEY` and run
   `npm run release:neon -- <verified-project-id> <verified-branch-id>`.
   The command checks the live database identity and uploads the inspected
   ZIP through the [multipart API](https://neon.com/docs/compute/functions/deploy).
   The hosted MCP can reject the base64 archive with HTTP 413. The API key
   stays with the operator. The deployment overrides the two default owner
   URLs, passes application secrets as write-only variables and pins the
   function to its branch. Inspect existing variables before redeploying
   because Neon retains omitted settings.
6. Wait for the deployment to show completed and confirm the invocation URL,
   then run the checks below. Allow a minute for old instances to drain.
   Verify the forwarded client IP and upload size on the live origin. The
   platform concurrency limit is shared. Check the application's per-client
   budgets under realistic load before opening access. Revoke the temporary
   project key after use. For rollback upload the last verified ZIP with the
   matching settings. Restore the branch and its private objects together in
   isolation and verify all retained digests before reopening.

## Personal Vercel Hobby preview

Use the isolated Neon branch with fictional data for personal, noncommercial
testing under the [Hobby terms](https://vercel.com/legal/terms). Deploy the
contents of `.output/public` from the same Neon build as a static Vercel
project. Include this `vercel.json` at the deployment root, replacing the
example host with the verified Neon function host. Keep all credentials and
the server bundle on Neon.

```json
{
  "framework": null,
  "redirects": [{ "source": "/", "destination": "/app", "permanent": false }],
  "rewrites": [{
    "source": "/:path*",
    "destination": "https://br-example-kudevproof.compute.c-7.ap-southeast-1.aws.neon.tech/:path*"
  }]
}
```

Verify ownership of the stable project alias in Vercel. Set
`VERCEL_PREVIEW_ORIGIN` on the isolated Neon function to that exact HTTPS
origin without a trailing slash. It enables writes from the preview and
directs invitation, verification and reset links there. Keep `APP_BASE_URL`
pinned to the Neon branch. Verify the root redirect, private responses,
sign-in and rejection of writes from other origins.

To retire the preview, stop serving the app on the alias while retaining
ownership. Remove the preview origin on Neon (the manual release clears it
when omitted). Guest review links use the browser origin and can last seven
days. Revoke outstanding guest links or wait for them to expire. Release
the alias only after verifying that all guest links, account email links
and staff and guest sessions issued through it have expired or been revoked.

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

## Alternative Vercel and R2 profile (requires separate spending approval)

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

Run the repository checks and the selected profile's build in a clean
release workspace. The Vercel profile uses `NITRO_PRESET=vercel npm run build`.
Verify the function includes Sharp, libvips, Noto Sans
and streaming support. Deploy manually with the approved production settings.
Check the canonical login page, /api/health, no-store headers, absent demo,
and denial of unauthenticated requests. The health check verifies database
schema access. Verify email and object delivery separately.

After specific invitation approval, inject the runtime configuration in a
separate operator shell with OWNER_EMAIL, WORKSPACE_NAME and WORKSPACE_SLUG.
For Neon this includes the same branch's NEON_FUNCTION_HOST_SUFFIX and
AWS_REGION, AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
Keep the API key and owner database URLs out of the invitation environment.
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
the additive schema. Older bytea-only builds cannot read object-backed records.
For data recovery, restore Neon into an isolated branch, reconcile objects from
the matching backup, verify digests and replay applicable deletion requests.
Invalidate sessions and guest links, verify tenant isolation, then reopen.
