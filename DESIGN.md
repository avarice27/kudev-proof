# KudevProof · Design system and UI specification

## Product feel
Professional field documentation, not a generic analytics dashboard. Mobile visit capture feels like a work checklist; admin desktop feels like a tidy document inbox. Plain A4 reports the client can forward or print. Avoid gradients, decorative AI art, excessive rounded cards and meaningless KPIs.

## Tokens
| Token | Value | Use |
|---|---|---|
| canvas | #F6F7F9 | workspace |
| surface | #FFFFFF | cards and modal |
| ink | #18242D | body & headers |
| muted | #51616D | secondary text |
| line | #DBE1E6 | boundaries |
| brand | #146B62 | buttons, links, active |
| brand hover | #0E5049 | interaction |
| brand soft | #E8F4F1 | selection |
| issue | #A32D24 | issue/error |
| warning ink | #78520A | needs review |
| warning bg | #FFF2D1 | warning |
| focus | #1D65BB | keyboard focus |
| disabled | #E8EBED | noninteractive |

Text: Inter or system equivalent (license documented); use bundled licensed Noto Sans for print when needed. Sizes: 12/14/16/20/24/32 px; body 14 desktop, 16 mobile. Tabular number/time. Base spacing 4/8/12/16/24/32/48. Radius 8 for inputs/cards, 12 for dialogs; minimal shadow on elevated only, 1px border. Button height >=44px mobile, >=40px desktop. Lucide icons 18–20px paired with text for important actions. WCAG 2.2 AA contrast, keyboard/focus, semantics and live status announcements; status never color-only.

## Layout
Desktop >=1024: 240px nav rail with logo/workspace switch and links, main content max 1440, top title/actions, 24–32px gutter. Mobile 360–430: 16px gutter, safe-area sticky actions, no sideways scroll, bottom navigation (Visits, Reports, More) for technician/admin where role-appropriate. Tables become labeled row cards. At 768 use compact nav. No horizontal scrolling at 320px except an intentionally scrollable PDF preview with accessible alternative.

## Key pages and UI states
| Route | Layout / key actions | Required states |
|---|---|---|
| / | Simple hero: "Professional service reports, straight from the field", workflow 3 steps, fictional sample report, pricing hypothesis, demo interest | responsive, accessible CTA; no unsupported claims |
| /login, /reset, /invite | Clean branded form; labels, show/hide password, explicit error, disabled loading | expired/used invitation; generic recovery |
| /app | Today / needs attention / recent reports; primary New visit; filtered work list, count real data | skeleton, empty, retry, no access |
| /app/clients | search + table or cards; open client, locations, assets | empty with add client; archive and confirmation |
| /app/visits | grouped/status filters, search by report/client/site, date, assign | zero results, paging, draft state |
| /app/visits/new | step: client/site/units -> template/assignee -> review | required field hints; no data in wrong workspace |
| /app/visits/:id | status/visit metadata, units cards, per-unit progress, review activity | invalid id, read-only published, returned comments |
| /app/visits/:id/capture | mobile checklist per unit; before/after capture and caption; issue note; progress; save draft and submit | upload progress/retry; required fields; unsaved warning; connection lost |
| /app/reports/:id | split preview + settings desktop; stacked on mobile; Publish / Export PDF / Copy link with state-aware actions | pending render, retry, superseded, revoked link |
| /app/templates | list and template editor with section toggles/reorder via keyboard buttons; preview | unsaved warning, required blocks, version commit |
| /app/settings | brand, role invites, language, timezone, plan, storage/retention, exports | disable actions based on permission, duplicate invite |
| /review | guest access with token exchange; no tenant navigation; report and acknowledgment form | expired/revoked, valid, already responded, conflict, PDF download, no-referrer |

All pages use the real API after implementation, with explicit empty/loading/error/success state. No fake KPI values outside labeled seed/demo.

## Admin desktop wireframe
```
┌─────────────────┬──────────────────────────────────────────────┐
│ KudevProof      │ Visits                          + New visit │
│ Nusa Service ▾  │ [Search client/site] [Status ▾] [Date ▾]    │
│ Overview        │ All | In progress | Needs review | Published │
│ Visits ●        │ ┌──────────────────────────────────────────┐ │
│ Clients         │ │ Maple Office | 3 units | Needs review    │ │
│ Reports         │ │ AC maintenance · 24 Dec · Technician 01  │ │
│ Templates       │ ├──────────────────────────────────────────┤ │
│ Team & settings │ │ Pine Studio | 2 units | Assigned        │ │
│                 │ └──────────────────────────────────────────┘ │
└─────────────────┴──────────────────────────────────────────────┘
```

## Technician mobile wireframe (390px)
```
┌──────────────────────────┐
│ ‹ Visits   Visit 0042    │
│ Maple Office / Level 2   │
│ In progress • 2 of 3     │
│ ──────────────────────── │
│ AC-03 · Meeting room     │
│ Filter      [OK][Issue]  │
│ Drain line  [OK][Issue]  │
│ Issue reason *           │
│ [Follow-up required   ]  │
│ Before photo   After     │
│ [ + Camera ]   [ + Add ] │
│ [ thumbnail + caption ]  │
│ Saved 14:20  •  Online   │
│ [ Save draft ] [Submit ] │
└──────────────────────────┘
```
Prefer native file pick/camera capture as supported by browsers. Actual iPhone/Android behavior must be tested, not assumed. Display each thumbnail tied to unit and category; provide delete confirmation and undo before publish. Capture metadata from server where trusted, label user-entered actual time, not tamperproof timestamp claim. Avoid requiring geolocation.

## Printed output
A4 portrait, 14–16mm margins, white, compact black/brand typography, 10–12pt body, headers repeated and page number footer. Document title shown exactly as configured (Service Report / Laporan Pekerjaan / BAST). Header issuer, client and site, report number/revision, visit date/time zone. Unit checklist table with ID and result. Each photo caption: unit, before/after, optional notes. Clearly flag unresolved issue and action. Acknowledgment block separates state/pending/recipient name/date; pre-acknowledgment artifact is immutable; later acknowledgment receipt is separate. Printed output is readable in grayscale. Never split caption from photo; wrap long names and notes; break images across pages safely. No handwritten signature forgery or simulated real signature in demo.
 
## Localized copy samples
- New visit / Kunjungan baru
- Needs review / Perlu ditinjau
- Request correction / Minta perbaikan
- Acknowledge receipt / Konfirmasi penerimaan
- Link expired / Tautan kedaluwarsa
- Upload failed / Unggah gagal. Coba lagi.
- Saved draft / Draf tersimpan

Navigation labels, error messages and PDF labels go through localization catalog; dates use Intl and workspace timezone, not language inference. Do not assume status names constitute legal acceptance.

## Visual QA gates
360, 390, 768, 1440 px; zoom 200%; keyboard-only, no focus trap, dialogs return focus. Access via actual mobile Safari + Android Chrome when available. Check upload interruption, QR/photo UI if later implemented, long Indonesian/English labels and all printed pages. See SKYDIVE-QA.md and QA.md.
