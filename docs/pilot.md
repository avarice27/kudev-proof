# Fictional pilot runbook

## Local rehearsal

Follow the account setup in README. Run `npm run db:migrate` and `npm run db:seed:demo` against the disposable local database, then `npm run pilot:photos`. The latter writes six marked JPEGs under .local/photos. A technician uploads the matching before and after pair on each unit. Use the Maple Office fixture, two OK units and a drain issue with a follow-up on AC-03. Save before navigating away.

An owner or manager opens the submitted visit, chooses the title, document language and summary, previews the PDF and publishes. If rendering fails, retry with the same settings. To change a reserved snapshot, return the visit to the technician for resubmission. The visit version supplies the publication idempotency key. Allow gaps in workspace numbering when a reservation is abandoned.

Create a seven-day link and copy it before leaving the page. The link is shown through the clipboard once per creation session. Replacing it invalidates the old one. In a separate browser, open it and record an acknowledgment. Run again with a correction request. In the report history, start a revision and give the technician a reason. This immediately revokes the previous link. Resubmit, publish and issue a fresh link. Downloads already saved by a recipient remain on their device.

## Private staging configuration

The reference staging environment is a single Node 24 process on a private host with Docker Compose, its own loopback PostgreSQL and its own Mailpit. Use only fictional contacts ending in example.test. A reverse proxy must protect the entire host with an allowlist or access gateway, terminate TLS, preserve the origin and enforce request limits. Keep ports 3105, 55434, 11026 and 18026 private. Never expose Mailpit externally. The rehearsal runs entirely on loopback.

Use a new ignored .env.staging with permissions 0600. Leave unrelated local environment variables unset in the launch shell. Supply independent values via the secret manager for any hosted rehearsal.

| Variable | Staging value or source |
| --- | --- |
| APP_ENV, STAGING_GATE | staging, fictional-only |
| APP_BASE_URL | https://staging.example.test for the loopback HTTP test. Use a dedicated approved HTTPS staging origin for browsers. |
| STAGING_DB_PASSWORD | Dedicated random alphanumeric value |
| STAGING_DATABASE_URL | postgres://kudev:<STAGING_DB_PASSWORD>@127.0.0.1:55434/kudev_staging with the actual value supplied securely |
| BETTER_AUTH_SECRET | Independent random secret of at least 32 bytes |
| UPLOAD_MODE | database for the rehearsal. Optional r2 requires separate approval. |
| R2_ENDPOINT, R2_BUCKET | Approved account S3 endpoint and dedicated private kudev-staging- prefixed bucket |
| R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY | Bucket-scoped credentials for staging only |

The optional R2 path is a quarantine for original uploads. Before enabling, test exact content-length and content-type signing, PUT-only CORS for the staging origin, a one-day lifecycle on pending/ and blocked public reads. Confirm 120-second expiry and replacement behavior on the provider. Normalized JPEGs and PDFs are stored in PostgreSQL and streamed through authorized application routes. This adds database, backup and bandwidth cost. The storage counter covers retained normalized photos and PDFs plus five-minute reservations. Track originals and infrastructure overhead separately.

## Manual deployment and rollback

1. Record owner approval, release SHA, independent review, CI, fixture scope, private access policy, expected storage and spending ceiling. Use an isolated host and fresh staging credentials. Keep deployment manual.
2. Run the following from the selected release. Wait for PostgreSQL readiness before migration. Take a restricted encrypted backup before upgrading any existing staging instance.

   ```sh
   npm ci
   npm run build
   docker compose -f compose.staging.yaml --env-file .env.staging up -d
   node --env-file=.env.staging --import tsx scripts/migrate.ts
   node --env-file=.env.staging --import tsx scripts/seed.ts
   HOST=127.0.0.1 PORT=3105 node --env-file=.env.staging .output/server/index.mjs
   ```

3. Check /api/health and /pilot. Use a second shell to run `npm run test:e2e -- --restore` against the example.test rehearsal. The script provisions temporary fictional members and workspaces, uses the HTTP API and compares PDF bytes. Its optional restore step streams a custom-format dump into a new random database on the staging instance, verifies the report hash, receipt and six photo records and drops only the drill database. The dump buffer is capped at 64 MiB. Use a dedicated isolated restore host and encrypted streaming tools for larger data.
4. On failure, close the gateway, stop writes and keep the failed volume for diagnosis. Restore the pre-upgrade dump into a fresh volume with matching Postgres major version. Run the prior reviewed application against that restored schema, invalidate sessions and guest links before reopening, reconcile intervening writes and verify tenant isolation and PDF checksums. Migrations 0002 and 0003 add a visit enum value and tables. Restore the prior DB and release together for M2 rollback.

## Access and data handling

- Membership is rechecked for each staff operation. Technicians are constrained by assignment. Only owners and managers can preview, publish, export visit metadata, issue links and access report history. Only owners change workspace preferences or invite staff.
- Guests exchange the fragment for a 30-minute HttpOnly cookie. Every request checks the link and current report. Any holder can see the report and recorded response. A named response records a business acknowledgment or correction request. Identity verification and certified signing are outside this pilot.
- Settings exports the signed-in account profile and active memberships. Export each filtered visit page as CSV and each published version as PDF. For a full export, an authorized operator must verify the requester privately, scope to one workspace and include receipt data and retained photos via controlled transfer.
- Draft policy for owner and legal review. On cancellation, revoke links and disable members after export. Retain records for 30 days, then confirm holds and authorization with the owner before scoped deletion. Remove dependent workspace records transactionally and verify unaffected tenants. Preserve shared identities until other memberships and record references are resolved. For personal deletion, revoke sessions, remove unused identity records or restrict retained audit records under the approved policy. Track purges separately so restores reapply them. Expire backup copies within a further 30 days. These are manual procedures.
- Before a hosted pilot, schedule daily encrypted backups, verify off-host access controls and run monthly restore rehearsals. Proposed recovery targets are 24 hours of data loss and four hours to restore. Confirm these targets with the owner.

## Commercial and operational review

- The draft /pilot page lists the PRD price hypotheses. Use `npm run pilot:plan -- <workspace-slug> <trial|starter|team> <UTC-expiry-ISO>` for a local grant. In private staging use `node --env-file=.env.staging --import tsx scripts/plan.ts` with those same arguments. Record who authorized the change and the expiry in the private support register. Renewal and invoicing require manual owner action.
- Trial includes ten total reports, three field seats and 256 MiB. Starter includes 100 reports per UTC calendar month, three field seats and 512 MiB. Team includes 300 reports per UTC calendar month, ten field seats and 1 GiB. Each revision counts. Seats are checked when technicians redeem invites. Existing published downloads remain available until deletion, subject to membership or valid guest access.
- Monitor /api/health, stage request IDs, response class, latency, database growth, bucket storage and usage in Settings. At 80% of approved storage or spend, alert the owner privately. Investigate repeated 5xx errors, failed uploads and restoration failures before admitting more users. Keep proxy logs free of request bodies, URLs with credentials, cookies and private content.
- The single process limits exchanges, anonymous reads, guest traffic and staff writes separately by peer address. Valid guest sessions also have individual limits. For hosted staging, enforce per-client limits at the gateway, bind Node to loopback and configure the trusted proxy to overwrite X-Real-IP with the verified client IP. Only then enable `TRUST_LOOPBACK_PROXY=true`. Otherwise clients behind one proxy share its address limits. Leave this flag unset during local rehearsal.
- Route issues privately through the workspace owner. Collect time, request ID and sanitized reproduction steps. For suspected disclosure, close access, revoke affected links and sessions, preserve restricted evidence and involve the owner. Establish a monitored private support contact and approve incident and notification procedures before onboarding.

## Evidence still required

Run QA.md and SKYDIVE-QA.md with fictional data. Check 390px and 1440px, keyboard navigation, zoom, interrupted uploads, two independent browsers, actual Android Chrome and iPhone Safari. Record device and browser versions, timing, failure counts, report fit and acceptance. Compare the fixed AC layout against a permitted blank customer template. Obtain approval before contacting anyone.

For each authorized trial record an anonymous operator reference, time to publish, retries, acceptance or requested changes, repeat visit and explicit willingness to pay at a stated price. Three businesses are a hypothesis. Owner sign-off is required for commercial hosting and spend, support, terms, privacy and retention, billing and any production release.
