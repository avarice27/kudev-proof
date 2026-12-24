# KudevProof
**M0 · KP-001–003 · Local demo prototype**

Use Node 24 (see .nvmrc) and npm 11. Run `npm ci` with registry access, then
`npm run dev` and open the printed local address. Select the Maple Office Demo
visit, edit a checklist, then preview the report. Switch the interface language
in navigation and the report language in its settings. Use browser print with
A4 portrait, 100% scale and browser headers/footers off for a sample PDF.

The development server exposes fictional data in memory. Reload resets edits.
Production builds disable the demo. No login, persistence, real photos, publishing,
payment, server PDF service, database, secrets or paid resources are involved.
Static icons and system fonts use local resources. System fonts are supplied
under the operating system's license and are not redistributed.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.
CI repeats these checks on pull requests and main pushes. To roll back, revert
the M0 changes. There are no migrations or external resources to undo.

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
