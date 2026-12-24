# Devin setup · KudevProof

## Recommended settings for the screenshot (24 Dec 2026)
- **Use ChatGPT plan:** ON (already visibly enabled). It indicates the mode is enabled, not that every model/session is included. Check plan/usage before starting; neither GitHub connection nor this switch proves cloud session entitlement. 
- **Capability:** Normal for the first milestone and normal implementation. Lite for straightforward edits only if tradeoff accepted; Ultra only for difficult work with approved usage. If using the explicit GPT-6.3 Astra preview model visible in the picker, verify it is available under the plan before selecting. Use heavier model for architecture, race conditions and review, not every UI change. Devin's general model recommendation is Fusion; for this project start with Normal/eligible GPT plan because Rafi wants to use his existing ChatGPT plan.
- **Agent/session type:** Local for initial project setup and short tasks, with the exact project repo open; use Plan then Code mode for implementation when available. Keep workspace sandbox on and permission prompts for shell/network/installation; no Bypass. Screenshot shows a session with macOS label; verify which device/host is selected. Do not assume it is Rafi's Windows checkout.
- **Cloud sessions:** Useful for a long isolated PR after repo is accessible; pricing and allowance may differ from Devin Local. Check quota first. Do not enable extra purchase/usage or cloud import blindly.

Docs: [Local modes](https://docs.devin.ai/desktop/devin-local/modes), [models](https://docs.devin.ai/desktop/models), [quota](https://docs.devin.ai/desktop/accounts/quota), [cloud setup](https://docs.devin.ai/work-with-devin/cloud-setup), [cloud sessions](https://docs.devin.ai/desktop/devin).

## 1. Set up GitHub
Create fresh **private** repository kudev-proof in your GitHub account. Repository access limited to this repo when granting Devin app access. Copy the Markdown files from this pack into the new repo root; don't use a repository with unrelated files. Commit docs on main (only initial setup, then feature branches). Enable main branch protection or rulesets requiring PR review and CI where your GitHub plan supports them; otherwise follow these manually.

Windows path: C:\Development\KudevProof. A safe manual method is to clone the new private repo into that specific path after confirming it does not already exist. Open GitHub Desktop or PowerShell from C:\Development:
```powershell
# Substitute your exact repository URL from GitHub; only if target does not exist.
Set-Location C:\Development
git clone https://github.com/YOUR-USERNAME/kudev-proof.git KudevProof
Set-Location .\KudevProof
git rev-parse --show-toplevel
```
Expected root: C:/Development/KudevProof. Copy these docs inside this directory. Use git status and explicit named files for staging; do not stage your home or parent directory. Ignore generated artifacts and secret files from the first commit. No repo/folder has been created by this document.

## 2. Open project in Devin
New session -> select Devin Local and the exact KudevProof root (or select the exact repository for Devin Cloud after authorization). Choose Normal and keep ChatGPT plan on where available. Read all docs. Use FIRST-DEVIN-PROMPT.md before generating any implementation.

For cloud: in the repository/environment settings add only kudev-proof. Index main for code understanding if useful. After M0 commits the actual lockfile/scripts, configure a repo-specific blueprint with pinned supported Node, npm ci as dependency setup, npm run dev as dev server (use approved preview port), npm run lint/typecheck/test/build. Add dedicated test Postgres in M1 and use isolated seed. These commands are targets, not existing scripts today. Do not run npm ci on doc-only repo before lockfile exists; M0 creates it. 
Review all import selections; skip copying global skills, AGENTS from other projects, memories, .env files, auth tokens and MCPs outside this repo. Never send all home secrets to cloud. 
For later staging credentials, add only scoped staging keys via provider/developer secret UI. No production API keys in Devin. Set budget/extra usage caps as available and check before sending multiple long sessions.

## 3. Workflow
- First session M0 only; read Plan then approve Code/implementation. Start a draft PR; do not autodeploy.
- Codex independently reviews changes in the exact checkout/PR. Ask it to review findings only (correctness, authz, UI, tests), then assign fixes separately.
- Close/merge approved PR, open next milestone with short acceptance criteria and exact commit. This keeps context and cost bounded.
- Rafi owns real billing/hosting approvals and production launch. Start with synthetic staging users, not copied customer data.
- Skydive later is for interacting with the test website, comparing layout and reporting issues; see SKYDIVE-QA.md.

## 4. Role assignments
Devin = implementation + local testing + draft PR. Codex = independent code/security review and targeted fixes only after direction. Skydive = interactive browser QA and visual feedback on the staging app. Rafi = product owner, customer validation, final merges, account and spending decisions. One shared source of truth: repo docs and GitHub PRs, not private memory imports. 
