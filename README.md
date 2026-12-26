# KudevProof

See the [manual production release guide](docs/production.md) for Vercel, Neon,
private Cloudflare R2 storage, SMTP and rollback. Local builds default to
disabled mode. The production configuration requires a separate release.

## M3–M5 · Private reports and fictional pilot

Use Node 24, npm 11 and the M1 local setup below. Migrations 0002–0003 add
private media, published versions, guest receipts and manual pilot plans.
Run `npm run pilot:photos` to generate the six synthetic upload fixtures.
See [the pilot runbook](docs/pilot.md) for the review flow, isolated staging,
HTTP checks, restore rehearsal, rollback and pending launch decisions.

## M2 · KP-020–022 · Local service visits

Follow the local setup below. For an existing M1 sandbox, run the migration
and demo seed again. The seed adds Maple Office Demo, three AC units and the
first checklist version once. Keep the M1 volume backup for rollback. To
roll back, stop the app, restore that backup and run M1 against it.

1. In Workspace → Team invite a fictional technician through Mailpit.
   Owners and managers can manage Clients → Sites → Units. Archive hides
   a record and its descendants from new visits. Restore parents first.
2. Templates creates new AC checklist versions. Visits → New visit uses
   the latest version, frozen when the form opens. Pick 1–20 units, schedule
   in workspace time and create a draft. Assign an active technician.
3. As that technician, open Visits. Record arrival and completion, checklist
   results, reasons for issues or N/A and follow-up for affected units.
   Save online before leaving. Pending edits live in this tab only. For a
   conflict, copy unsaved notes before reloading the latest version.
4. Submit for review. Owners and managers can request changes with a reason.
   The assigned technician can revise and resubmit. Include both verified
   photos per unit before submission.

## M1 · KP-010–012 · Local accounts and workspaces

Use Node 24 (see .nvmrc), npm 11 and Docker Compose. Keep the development
server on loopback. Use only fictional identities. The local mailbox is shared
by everyone with access to this machine.

1. Run `npm ci` and `npm run local:init` once. Initialization creates a private
   .env with random credentials and will refuse to replace an existing file.
2. Run `docker compose up -d`. Wait for PostgreSQL to accept connections.
   The local database listens on 127.0.0.1 port 55432. The separate temporary
   integration database uses port 55433. Mailpit captures SMTP on port 11025.
3. Run `npm run db:migrate` then `npm run db:seed:demo`. The seed creates Nusa
   Service Demo and sends a local invitation to owner@example.test. Repeating
   the seed replaces a pending owner invite and skips an existing owner.
4. Start `npm run dev` at http://localhost:3000. Open http://127.0.0.1:18025
   and follow the owner's invitation. Choose a fictional name and a unique
   password of 12–128 characters. Follow the verification message, verify
   and sign in. Recovery uses the same mailbox. Reopen the original message
   if you reload a link before completing its form.
5. Owners can invite managers and technicians from Team. New users follow
   the same verification flow. Existing users sign in first, then reopen the
   invitation for their account. Switch workspaces on the workspace page.
   Everyone can view their workspace language and time zone. Only owners
   can change them. The language buttons change the current interface.

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`
and `npm run build`. The integration tests use kudev_test and an in-memory
mail sink. CI runs those checks on PRs and pushes to main or docs/planning-pack.
Generate reviewed schema changes with `npm run db:generate`. Migrations and
demo seed run explicitly against kudev_local only.

Stop services with `docker compose down`. The local DB volume persists.
For rollback, stop the services, revert M1 and retain the volume for recovery.
Use a fresh volume to restart from scratch with disposable data. Mailpit
messages and the temporary test DB are disposable. Production builds disable
the demo and local workspace APIs.

## M0 · KP-001–003 · Local demo prototype

In a fresh checkout without APP_ENV or .env, run `npm ci` with registry access, then
`npm run dev` and open the printed local address. Select the Maple Office Demo
visit, edit a checklist, then preview the report. Switch the interface language
in navigation and the report language in its settings. Use browser print with
A4 portrait, 100% scale and browser headers/footers off for a sample PDF.

The development server exposes fictional data in memory. Reload resets edits.
Production builds disable the demo. No login, persistence, real photos, publishing,
payment, server PDF service, database, secrets or paid resources are involved.
Static icons and system fonts use local resources. System fonts are supplied
under the operating system's license and are not redistributed.

## Original planning pack · 24 December 2026

KudevProof is a mobile-first SaaS for service businesses that need to turn field visits into professional, client-specific service reports and berita acara serah terima (BAST). It is not a general field-service ERP.

## Start here
1. Read `PRD.md` (product and acceptance criteria).
2. Read `DESIGN.md` (UI and printed report specification).
3. Read `ARCHITECTURE.md` (stack, data model, security, deployment).
4. Read `AGENTS.md` (repo-scoped rules for Devin, Codex and future agents).
5. Follow `ROADMAP.md` (one reviewable milestone at a time).
6. Use `DEVIN-SETUP.md` and paste `FIRST-DEVIN-PROMPT.md` into a fresh session.
7. Use `QA.md` to review each release, and `SKYDIVE-QA.md` for later visual QA.

The planning documents describe later milestones as well as this prototype.

## Target repo
Private GitHub repository: `kudev-proof`. Local Windows checkout: `C:\Development\KudevProof`. Each project has its own Git root. Do NOT initialize Git in C:\Users\rafim or C:\Development.

## Product hypothesis
The buyer is a service business owner/administrator who spends time rebuilding reports in Word or collating photos in WhatsApp for each client. The primary outcome is a report that matches the client's accepted structure, not another dispatch, CRM or time-tracking dashboard.

Validate with a blank/redacted sample from a willing operator and a planned trial visit. Never assume customer demand, legal acceptance, or willingness to pay. Use fictional data for all development, demo, agent and preview work.
