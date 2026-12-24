# Skydive handoff — later visual and interactive testing

Assumption: Rafi means OpenAI's Skydive in ChatGPT desktop, not the similarly named third-party cloud-agent product. OpenAI announced Windows availability on 18 Dec 2026 for eligible plans, and it draws from ChatGPT/Codex allowance. Check account access before use; a Business workspace or Devin connection does not itself prove Business Premium/Skydive eligibility. [Official announcement](https://openai.com/index/meet-skydive/).
No SDK or integration is required inside KudevProof. Skydive is a QA assistant using the desktop; it is not the project's backend or hosting.

## Prerequisites
- Devin M0 demo locally or later isolated staging URL, test accounts authorized for the role, fictional fixtures only.
- Hide unrelated apps, tabs, chats, credentials and notifications before opening Skydive, and keep only demo on screen. Do not expose real employee/customer data, secret manager or developer console with tokens.
- Test one scenario at a time; save screenshot evidence only if data sanitized. No production settings, purchases, Git changes, customer messaging, or account entitlement changes.

## Copy/paste Skydive QA prompt (when app exists)
Open the KudevProof staging/demo page I have selected. Use fictional records only. Act as a first-time service technician, then as an admin, and later as a guest reviewer when those features are implemented. Follow the QA checklist below; don't modify code or deploy anything. Do not access unrelated tabs or files. Stop and ask if login, billable action or access to real data is required. Do not send any emails or WhatsApp messages.

1. At mobile viewport 390px open the demo visit with three units. Check unit IDs, checklist completion, issue input, photo layout, save/submit button and navigation. Verify errors focus exact missing field, no clipped text, no horizontal scroll, no overlapping sticky controls.
2. At 1440px assess dashboard hierarchy, navigation, visit lists, empty/loading/error states and template settings.
3. Preview the service report: confirm title, issuer/client/site, all 3 distinct units, before/after pairs associated with correct unit, AC-03 exception/follow-up, margins/page breaks. If PDF is implemented, open and inspect every page.
4. When M1–M4 exist, use authorized synthetic test users to create/submit/review/publish, then guest link in a separate clean browser. Test expiry/revoke and already responded behavior only with demo records; never expose token in screenshot.
5. Toggle English/Indonesian and check font, dates, long text, responsive buttons and error messages. Keyboard-only tab/focus, zoom 200%; verify a real phone separately if possible.
6. Return findings as: Severity (blocking/high/medium/low), page, viewport, steps, observed, expected, screenshot if safe. Describe only observed evidence; list unimplemented or inaccessible items separately. Do not label untested behavior passed. Do not fix directly; send issues to Devin/Codex for review.

## Handoff artifacts
Use a GitHub issue per reproducible defect with scrubbed screenshots, commit hash and clear acceptance. Developer fixes and tests; repeat exact visual flow on staging. Skydive complements, not replaces, automated code/security/tenancy and real-device tests. 
