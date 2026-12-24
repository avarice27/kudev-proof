# KudevProof · Product requirements
Version 0.1 | proposed MVP | owner: Rafi / Kudev Studio

## Vision
Help contractors send a consistent professional service report the same day as a visit. Start with AC service/maintenance SMEs; expand to IT installation, CCTV, facilities, cleaning and equipment service after validation. Indonesian-first, English-ready.

### Market positioning
Beres by Jostar already advertises scheduling, per-unit checklists, before/after photos, offline Android, signatures and PDFs (Tim package Rp199,000/month for five technicians as checked 24 Dec 2026). CompanyCam also offers photo reports. Competing head-on against a full suite is not the first release.
- [Beres](https://jostar.id/produk/beres)
- [CompanyCam photo reports](https://companycam.com/photo-report-app)

**Wedge to validate:** configurable output matching an existing client's accepted report format, without adopting a new CRM. The advantage is not proven; ask an operator for a blank/redacted report, the last manual rework step, and the next visit they would trial.

## Personas and permissions
- Owner: creates workspace, sets branding/templates, manages team, subscription, exports and deletion.
- Manager/admin: creates clients/sites/assets/visits, reviews field submissions, publishes and manages report delivery.
- Technician: sees assigned visits only, records checklist/photos/notes, submits for review. Cannot publish, browse all customers, or edit reviewed files.
- Guest recipient: scoped access to one published report version via revocable expiring link, no workspace account required. May acknowledge or request correction. Acknowledgment is a recorded business action, NOT a claim of certified or legally binding e-signature.
- Platform admin (later): support and billing only, no unrestricted browsing of customer content; access must be explicitly authorized/audited.

## MVP workflow
1. Owner creates workspace; upload logo, select id-ID/en-US, time zone, default report language, numbering prefix. Invite manager and technician.
2. Admin creates client, site, unit(s) and visit; chooses a versioned template and assigns technician. Separate client contact from user identity.
3. Technician opens assigned visit on phone; taps unit checklist values (OK / Issue / N/A with reason), uploads before/after photo(s) with notes, records arrival/completion time and follow-up action. No continuous GPS. Unit identity and media association are always visible.
4. Technician submits; missing required fields block submission and point to the exact item. Draft can be edited; manager may request correction with reason.
5. Admin reviews an A4 report preview, edits allowed presentation fields, chooses template settings, publishes immutable numbered version. PDF saved as private artifact and versioned snapshot.
6. Admin may download PDF or copy a time-limited guest link manually into WhatsApp or email; app does NOT send WhatsApp messages automatically.
7. Guest sees company logo, visit summary, each unit, photos, issues, and optional download. They confirm their name/role and either acknowledge or request a correction; one decision per active report version. Guest action does not change historical facts.
8. Correction creates a new draft/report revision, preserving earlier version and recorded decision. Publish superseding version and issue new link; prior links revoked or explicitly expired.

## Requirements and acceptance
| ID | Priority | Requirement | Acceptance |
|---|---|---|---|
| P01 | Must | Owner sign-in, verification, reset, invite | Expired/used invite denied, reset doesn't expose whether an account exists |
| P02 | Must | Workspace segregation and role checks | Tenant A cannot read/update B via altered ID, search, guest route or media endpoint; technician can only access assignments |
| P03 | Must | Clients, locations, units/reference IDs, searchable list | Archive rather than delete historical references; no accidental cross-workspace relations |
| P04 | Must | Visit create/assign/filter/status | New visit defaults draft; list by status/site/date; assignment changes audited |
| P05 | Must | Template versions | Configure title, logo, fixed sections/labels, required fields, checklist items, photo grid and acknowledgment block; existing report unchanged after edits |
| P06 | Must | Mobile editor with per-unit capture | Save progress on reliable online connection; show retry and progress; no silent success or media mismatch |
| P07 | Must | Submit / review / return / publish | Explicit allowed transitions; no incomplete required values; server rejects stale edits |
| P08 | Must | PDF generation | Printable A4 with page numbers, header, unit IDs, captioned photo pairs, clear exception/follow-up, no clipping; identical report snapshot on repeated download |
| P09 | Must | Scoped guest review, share & revoke | High-entropy token, expiry and revocation checked each request, no guessable or indexed links; decision idempotent |
| P10 | Must | Search + export visits/reports | Workspace scoped; filters, CSV metadata export and PDF download; secure links |
| P11 | Must | Localization | UI and report locale independent; Indonesian/English, locale dates, explicit workspace timezone; no hard-coded copy |
| P12 | Must | Production safeguards | Backups, traceable publish and guest decisions, account deletion/export support, rate limits, upload quotas and security testing |
| P13 | Pilot | Manual plan limits and manual billing | Entitlements checked server side; owner-admin handles invoice and manual activation; no cards collected |
| P14 | Later | Offline-first full sync, scheduling/dispatch, recurring visits, QR scan, payment gateway, native mobile | Only if pilot proves required; not part of MVP |

### Template boundaries (important)
Provide a structured template builder, not an arbitrary document execution engine. The first fixed layout supports logo/name/header, document title, visit metadata, unit checklist table, before/after photos, observations, follow-up, totals/counts, optional acknowledgment summary. Choose order/visibility/labels of supported blocks, required fields, configurable per-unit checklist, photo count limits. No arbitrary HTML, code, external URLs, DOCX upload/rendering or pixel-perfect import claims. Build one AC template from the fictional example; validate against authorized customer templates before selling as custom-fit. Add more controlled layout variants only after evidence.

### State machine and definitions
Visit: draft -> assigned -> in_progress -> submitted -> changes_requested -> in_progress -> submitted -> published. Admin can cancel before publishing; cancellation is tracked. Draft and assigned may be edited under role rules. One active revision per visit; post-publication changes create a new revision rather than mutating the published snapshot. Guest decision state on active published version: pending -> acknowledged OR correction_requested. Repeated identical submission returns same result; conflicting attempt returns conflict. Report artifacts and prior decisions remain readable by authorized staff according to retention rules. Publish failure stays submitted; retry must not create duplicate numbering/revisions.

### Demo and pilot
One imaginary firm (Nusa Service Demo), fictional customer (Maple Office Demo), one building and 3 AC units. Unit AC-01 OK; AC-02 OK; AC-03 issue (drain line requires follow-up). Six synthetic before/after sample images marked DEMO; no real client or staff backgrounds. Preview, publish, guest acknowledge, request correction in a second fresh run, revoke, and export.

### UX and product success metrics (proposed)
- Median technician visit documentation < 5 min excluding actual work.
- Admin can publish accepted report without recreating it manually, ideally < 2 min.
- No lost photos or incorrectly assigned unit images; measure failed uploads and retry outcomes.
- 3 pilot businesses; at least one real repeat visit and explicit willingness to pay before expanding scope.
These are targets, not evidence of results.

### Proposed monetization (validate)
Trial: demo and 10 reports; Starter Rp149,000/mo (or $12/mo) up to 3 field users / 100 reports per month and a capped storage allowance; Team Rp299,000/mo (or $25/mo) up to 10 users / 300 reports and more storage. Final quotas/prices subject to pilot evidence; manual activation for pilot. Clearly disclose limits, renewal, exports, retention and cancellation. No automatic billing, tax invoice issuance or plan upgrades until owner explicitly approves provider and terms.

### Exclusions
Payroll, inventory/parts purchasing, route optimization, ERP, invoice/tax generation, OCR/generative AI, live location, WhatsApp Business API, open public signups, native apps, full offline mode, legally certified electronic signatures. No customer data from other Rafi projects.

## Release criteria
See QA.md, ROADMAP.md and ARCHITECTURE.md. Paid launch requires commercially permitted hosting, tested restore, workspace/guest authorization tests, clear privacy/terms and retention, support channel and a real pilot acceptance. No "ready to sell" label solely because pages look complete.
