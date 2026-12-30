# Development and handover guide

[Documentation hub](INDEX.md) · [System map](SYSTEM_MAP.md) · [Current handoff](../.codex/SESSION_HANDOFF.md#current-handoff)

[Start](#handover) · [Recovery records](#recovery) · [Setup](#setup) · [Making changes](#changes) · [Tests](#testing) · [Delivery](#delivery)

<a id="handover"></a>
## Start a new session

**নতুন AI বা ডেভেলপারকে দেওয়ার জন্য** নিচের নির্দেশনাটি কপি করুন। নতুন কাজের বিবরণ ও ব্রাঞ্চ যোগ করুন। রিপো প্রাইভেট হলে সংশ্লিষ্ট অ্যাকাউন্টকে আগে অ্যাক্সেস দিন। পাসওয়ার্ড বা টোকেন চ্যাটে দেবেন না।

> Open https://github.com/DeveloperMahmud/mahmud_portfolio on the requested branch. If no branch is specified, inspect main. Start at README.md, AGENTS.md and docs/INDEX.md. Read the local V2 master specification and all four .codex recovery records. Reconcile the current handoff against Git and the actual code. Identify the requested outcome, what is already verified, blockers and the next dependency-ready action. Follow docs/DEVELOPMENT.md for validation, documentation and handover. Preserve existing user edits and production data. Ask before publishing or pushing unless I explicitly authorize it for this task.

This works with a Git checkout or an agent that can read repository files. A chat link alone does not grant repository, hosting or database access. Some clients hide dot-directories. Use the direct links below or list tracked files with Git. If a client does not load AGENTS.md automatically, include it in the starting context. [Claude entry](../CLAUDE.md) points to the same instructions.

### Obtain or refresh the checkout

For a new machine with Git and repository access, run once from the parent directory.

```sh
git clone https://github.com/DeveloperMahmud/mahmud_portfolio.git
cd mahmud_portfolio
```

For an existing checkout, inspect before updating.

```sh
git status --short --branch
git branch --show-current
git log -5 --oneline
git ls-files AGENTS.md .codex docs
git fetch origin
git log --left-right --oneline HEAD...origin/main
```

Only when on a clean main intended to follow origin/main, use `git pull --ff-only origin main`. If another branch is requested, compare with its upstream instead. Preserve local modifications. Resolve divergence deliberately. Never discard another contributor's work to match a handoff.

<a id="recovery"></a>
## Recovery records

Read [repository rules](../AGENTS.md) and the [master specification](MAHMUD_CODEX_MASTER_IMPLEMENTATION_INSTRUCTIONS_V2.md). Then read all four records. Each has a current section at the top followed by historical material. Older entries were sometimes appended and sometimes prepended. A later release or owner decision may supersede an older open task.

| Canonical file | What to read and update |
|---|---|
| [SESSION_HANDOFF.md](../.codex/SESSION_HANDOFF.md#current-handoff) | First screen for humans and agents. State the active workstream, evidence, blockers, branch, last known release and next precise action. |
| [IMPLEMENTATION_CHECKLIST.md](../.codex/IMPLEMENTATION_CHECKLIST.md#current-checklist) | Task IDs, dependencies, acceptance criteria and status. Distinguish the recent improvement plan from the original V2 phases. |
| [PROJECT_PROGRESS.md](../.codex/PROJECT_PROGRESS.md#current-progress) | Architecture decisions, shipped scope, pending integrations, constraints and specification checksum. |
| [IMPLEMENTATION_LOG.md](../.codex/IMPLEMENTATION_LOG.md#current-log) | Chronological evidence including paths, commands, results, failures, corrections, screenshots and unresolved risks. |

Update these four records together after meaningful work and at a safe stopping point. Maintain the current sections and preserve prior evidence. Use the following template **inside the existing records**, distributed according to the table.

```text
Workstream / task ID / date / branch / baseline commit
Requested outcome and authorization for this task
State and acceptance criteria
Changed files and decisions
Checks actually run, results, viewport and environment
Unverified items, blockers and rollback considerations
Next action with exact file, command or screen
```

Use `NOT_STARTED` for planned work, `IN_PROGRESS` for partial work, `BLOCKED` for a named unmet dependency, `COMPLETED` for delivered implementation and `VERIFIED` only when evidence covers the relevant acceptance criteria. Track implementation, tests, browser evidence and deployment separately. If the current user request differs from an old roadmap, follow the current request. If a feature already exists, test its behavior before replacing it.

Open [the current checklist](../.codex/IMPLEMENTATION_CHECKLIST.md#current-checklist) for pending work. For a phase boundary, include the original acceptance criteria, what passed, what remains, any regressions and the next dependency-ready task.

The SHA-256 in Project Progress refers to the Git file content. To compare it without Windows line-ending conversion, run from the repository root.

```sh
node -e "const b=require('child_process').execFileSync('git',['show','HEAD:docs/MAHMUD_CODEX_MASTER_IMPLEMENTATION_INSTRUCTIONS_V2.md']);console.log(require('crypto').createHash('sha256').update(b).digest('hex'))"
```

<a id="setup"></a>
## Safe local setup

1. Match the Node version in [quality.yml](../.github/workflows/quality.yml) and install locked packages with `npm ci`. Run `npm run prisma:generate` for the Prisma client. In Windows PowerShell, `npm.cmd` works when script execution is restricted.
2. For visual checks without backend access, run `node scripts/static-preview-server.mjs`. Open [home](http://127.0.0.1:8799/index.html), [admin shell](http://127.0.0.1:8799/admin.html), [Page Studio](http://127.0.0.1:8799/page-studio.html) or [widget QA](http://127.0.0.1:8799/widget-qa.html). PORT overrides 8799. Stop with Ctrl+C. This server serves portfolio files only. Use browser fixtures for data-driven views.
3. For API work use a fresh, isolated PostgreSQL database. Review [.env.example](../.env.example) and [runtime validation](../src/lib/env.ts). Set local DATABASE_URL, APP_ORIGIN, PORT and a unique JWT_SECRET in an ignored local environment. Keep live secrets and external delivery providers out of the test environment. Check the target host and database name without logging credentials.
4. After confirming the disposable target, `npm run prisma:deploy` applies checked-in migrations. Review seed scripts individually before using them. Use [CI rehearsals](../.github/workflows/quality.yml) for fixtures. Do not reset production or reuse a populated user database.
5. For an API preview bound to loopback only, use the following from the root after setup. The regular [server entry](../src/server.ts) omits an explicit listen host. The example below binds the same app to 127.0.0.1. Stop with Ctrl+C.

```sh
node --import tsx --input-type=module -e "import 'dotenv/config';import app from './src/app.ts';app.listen(8787,'127.0.0.1')"
```

Open [local app](http://127.0.0.1:8787/) with APP_ORIGIN matching the URL. Never claim API, authentication, persistence, publishing or real provider verification from a static screenshot. If database access is missing, finish independent checks and record the limitation.

<a id="changes"></a>
## Designing changes

Use the [feature table](SYSTEM_MAP.md#features) to trace a real screen before editing. Follow the current HTML script order, browser state, API contract, schema, stored data, public projection and renderer. Look for prior tests and compatibility fallbacks.

| Change | Implementation path | Acceptance examples |
|---|---|---|
| New CMS option | Add a bounded server field with a default, preserve sibling JSON keys, add an accessible editor and read the value in the public projection. | Old records render, save and reload work, unauthorized writes fail, private fields stay private. |
| New widget | Update the Page Studio registry, schema, migration/defaults, editor, thumbnail, renderer, styles and QA coverage. Check Homepage Studio registration separately. | Insert by click and drag, nest, duplicate, undo, save/reload, compare, preview and validate before publishing. Test missing media and narrow widths. |
| Public page or route | Check reserved paths, navigation, redirects, public eligibility, metadata, sitemap and analytics. Keep working deep links. | Direct load and in-site navigation agree. Draft pages remain private. Preserve the quote-only service journey. |
| Database evolution | Update Prisma schema, create and review an additive migration on disposable PostgreSQL, regenerate client and review backup and restore compatibility. | Existing rows survive, repeated seeds preserve user edits, rollback or forward correction documented. |
| Provider or credential change | Keep keys server-side. Check environment parsing, timeouts, failure paths, redaction and user-facing setup help. | Missing provider produces a truthful status. Never trigger a real email, restore or account change just to make a test pass. |
| UI optimization | Measure the existing screen first. Reuse typography and theme variables, provide keyboard access, reduced motion and stable loading states. | Compare desktop and mobile captures, tablet layout, focus, touch, overflow, empty and error states. |

<a id="testing"></a>
## Validation matrix

Run from the repository root. Inspect [package scripts](../package.json) and the relevant Playwright config first. Browser tests may require a local Chrome installation or a Playwright browser. CI uses a disposable PostgreSQL service for database rehearsals.

| Scope | Starting command | Evidence to record |
|---|---|---|
| Documentation | `node --test scripts/documentation-map.test.mjs` | Linked files, stable anchors, model and router coverage, handoff entry points |
| Frontend | `npm run test:frontend`, `npm run test:smoke:static`, `npm run test:performance-budget` | Route behavior, asset budgets and regressions |
| Studio | `npm run test:page-studio`, `npx playwright test -c playwright.studio-audit.config.mjs` | Widget interactions, draft roundtrip and viewport checks |
| Analytics | `npx playwright test -c playwright.monitor.config.mjs` | Admin report, CSV, scanner and Services fallback |
| Auth and recovery | `npm run test:operations`, `node --test scripts/backup-integrity.test.mjs scripts/password-recovery.test.mjs` | Role boundaries, recovery failures and integrity checks |
| Public visual matrix | `npx playwright test -c playwright.visual-matrix.config.mjs` | Review 12 fixture pages at 15 sizes. Use `--project=320 --project=1440` for a focused pass. |
| CMS login | `npx playwright test -c playwright.admin-access.config.mjs` | Email challenge, optional duration, workspace lock, restore confirmation, account security |
| Broad regression | `node --test --test-concurrency=3 scripts/*.test.mjs` | Exact pass, skip and failure counts |
| Build | `npm run release:check` | Prisma validation, TypeScript and build. Supply a valid isolated DATABASE_URL. |
| Durable records | [Rehearsal jobs](../.github/workflows/quality.yml) and [recovery runbook](OFFSITE_BACKUP_RUNBOOK_BN.md) | Use TEST_DATABASE_URL for a fresh local portfolio_rehearsal database. Verify what each script writes first. |

For visible work capture desktop and mobile evidence, plus tablet where layout changes. Record actual URLs, viewport sizes, screenshot locations, console issues and how to stop any temporary server. Test artifacts may be ignored locally. A new clone can rerun the commands but cannot recover ignored screenshots.

<a id="delivery"></a>
## Git, release and rollback

1. Check `git status --short --branch`, `git diff --stat` and `git diff --check`. Review untracked files separately. Stage only task-owned paths after authorization. Never include .env files, access or recovery tokens, account data, database dumps, private backups, screenshots of secrets or personal machine settings.
2. Update all four records. Update [change history](../CHANGELOG.md) for product changes and the [CMS guide](CMS_GUIDE_BN.md) for changed controls. Keep [the hub](INDEX.md) and [system map](SYSTEM_MAP.md) current when models, routes, workflows or documents move. Keep agent-specific entry files as links.
3. Review `git diff --cached --name-status` and `git diff --cached --check`. When the owner authorizes the current work, include documentation and handoff changes in the approved commit and push to the requested branch. Without that authorization leave the checkpoint local and state what is pending. No automatic push hook is installed.
4. Compare `git rev-parse HEAD` with `git ls-remote origin refs/heads/main` for main, or the requested branch. A push and a successful deployment are separate events. Check GitHub Actions, Vercel build and affected production behavior within authorization. Review [vercel.json](../vercel.json) and the `vercel-build` script before deploying. It can run database migrations and seeds.
5. Record post-deployment observations separately from the commit they verify. Include them in the next authorized sync or a documentation-only follow-up within the approved scope. Do not claim a commit contains its own later verification.
6. On failure, identify the last known good release and check schema compatibility before rolling back code. Use [operations guidance](operations-release-guide.md) and [off-site recovery](OFFSITE_BACKUP_RUNBOOK_BN.md) for data loss. A Git revert cannot restore deleted media or database rows.

[Back to documentation](INDEX.md) · [Current handoff](../.codex/SESSION_HANDOFF.md#current-handoff)

## Reviewing the visual matrix

Run the matrix with local fixtures only. The server starts at http://127.0.0.1:8845 and stops at test exit. Review the HTML report under playwright-report/visual-matrix. The push workflow runs layout assertions and collects screenshots. Screenshot comparison is opt-in and requires reviewed references on the same OS and browser. In PowerShell use `$env:VISUAL_COMPARE='1'` and run the matrix command with `--update-snapshots=missing` once. Inspect each image in tests/visual-baselines before accepting it. Rerun without the update flag to compare. Dynamic content needs manual review. Check the deployed site separately, including authenticated panels. Never use production credentials in fixture tests.
