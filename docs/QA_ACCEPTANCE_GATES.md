# Reel Gen — acceptance and regression gates

This checklist is evidence-based. A successful deployment or synthetic fixture alone does not satisfy a real-media requirement.

| Gate | Required evidence |
|---|---|
| Build and CI | Typecheck, lint or static analysis, unit/integration tests, production build, actual CI conclusion |
| Cloudflare D1 | Versioned migrations, authenticated application reads/writes, tenant isolation, database round trip |
| Cloudflare R2 | Private bucket, signed uploads/downloads, quotas, explicit activation approval, lifecycle and deletion test |
| Authentication | Session verification, no default/shared workspace access, unauthorized and cross-tenant requests rejected |
| Ingest | Real files and recursive authorized cloud import, retries, deduplication, codec errors, persistence |
| Guided UX | Mobile and desktop browser recording, upload -> optional brief -> generate -> preview/edit -> download |
| Subject references | Consented and labeled footage, measured precision/recall and temporal overlap, lookalikes, occlusion, missing evidence, no filename or color-only identity claims |
| Hard requirements | Inclusion/exclusion, ordering, duration, format, ambiguity, contradictory brief, no filler or silent relaxation |
| Real rendering | FFmpeg MP4 output, audio/video sync, dimensions, timeline compliance, playable export, persistent artifact |
| Release | Commit SHA, deployment ID, browser evidence, live checks and rollback plan |

## Repair loop
1. Reproduce one failing gate and save the evidence.
2. Make the smallest complete correction on a versioned branch.
3. Add positive, negative, and regression tests.
4. Run all applicable tests; record failures and repeat the correction.
5. Deploy a preview only after applicable tests pass.
6. Re-test the browser flow and real rendered file. Promote only after acceptance gates pass.
7. Re-check production and report any blocked or unverified gate explicitly.

Do not mark reference subject matching complete using color similarity. Do not mark R2 or production generation complete while account activation, authentication, or rendering execution is blocked.

## Release traceability register (initial baseline, 2026-11-28)

Baseline source: 9f985e3e6b38ab812375178e1739c1a7ddda898e. Production deployment previously reported: dpl_48Xx98aEEV1DNzaYm4VDhEoVjVmR. This register does not certify that deployment. Each row requires an executed test, exact tested SHA, deployment ID (or N/A for local tests), evidence URL and result. Initial status NOT TESTED means no qualifying evidence recorded in this register; it does not imply a feature is absent.

| ID | Requirement / control inventory seed | Required test and evidence | Status |
|---|---|---|---|
| NAV-01 | Hamburger, drawer, active links, Escape, focus return, touch targets | Browser keyboard/touch tests at desktop/tablet/mobile widths | NOT TESTED |
| NAV-02 | All routes, redirects, back/forward, refresh, deep links | Enumerate actual routes and controls; browser navigation tests | NOT TESTED |
| AUTH-01 | Sign-in/out, session expiry, tenant isolation | Authenticated and unauthorized cross-tenant API/browser tests | NOT TESTED |
| LINK-01 | Google account chooser, multiple accounts, unlink, refresh, revocation | Real authorized OAuth and token lifecycle | NOT TESTED |
| LINK-02 | Microsoft OneDrive and SharePoint | Real authorized OAuth and folder/file operations | NOT TESTED |
| LINK-03 | Dropbox and Box | Real authorized OAuth and folder/file operations | NOT TESTED |
| LINK-04 | S3-compatible scoped credentials | Authorized list/read, denied out-of-scope access, revoke | NOT TESTED |
| ADD-01 | Add footage: connected accounts, folder browsing, search, pagination, multiselect, recursive import | Real provider fixtures, dedupe, permission and retry tests | NOT TESTED |
| ADD-02 | Multiple URLs, local files/folders, drag/drop, library, reference photos | Browser selection and import tests, malformed URL and SSRF denial | NOT TESTED |
| ADD-03 | Video/audio/image/RAW/project/archive/unknown assets | Classification vs actual decode, conversion/unsupported status, archive traversal and limits | NOT TESTED |
| BRIEF-01 | Optional brief, consent, reference inclusion/exclusion | Empty brief, consent denial, ambiguous/multiple references | NOT TESTED |
| MATCH-01 | Genuine subject identity and labeled intervals | Consented positive/negative fixtures, precision/recall and temporal overlap; no color-only identity | NOT TESTED |
| RULE-01 | Ordering, duration, format, inclusion/exclusion, contradictions | Constraint regression and actual selected source intervals | NOT TESTED |
| JOB-01 | Generate, progress, cancellation, timeout, retry, errors | Real job state transitions; no simulated success | NOT TESTED |
| EDIT-01 | Preview, timeline, trim, reorder, revisions, settings | Browser controls and persisted EDL assertions | NOT TESTED |
| OUT-01 | MP4 playback and download | FFprobe, visual/audio inspection, source compliance, authenticated download | NOT TESTED |
| DB-01 | D1 durable tenant-scoped persistence | Live migrations and cross-session round trip, isolation | NOT TESTED |
| R2-01 | Private R2 media | Activation read-only check, scoped upload/download and access denial | BLOCKED — Cloudflare GET /accounts/{account_id}/r2/buckets returned HTTP 403, error 10042 (R2 not enabled); no checkout performed. |
| OPS-01 | Setup script and real preflight | bash -n plus non-mutating credential/binding/compute checks | BLOCKED — shell syntax and fail-closed tests pass; live preflight verifies D1 but stops on R2 10042 and Worker /health HTTP 302. |
| OPS-02 | Local Mac and GitHub synchronization | Device availability, git status and exact SHA, no overwrite | BLOCKED — Mac online and fetch completed; local main is 8 commits behind with a modified tsconfig.tsbuildinfo, so no checkout/pull/reset was attempted. |
| REL-01 | Full CI, review, production SHA and custom-domain E2E | Exact commit workflow logs, deployment metadata and browser smoke | BLOCKED — CI passes, but Vercel status is Account is blocked; latest production deployment SHA is stale and no browser E2E was run. |

| STOR-STATUS-01 | Status API distinguishes D1 connection, R2 binding presence, and actual R2 operation verification | `tests/cloudflare-status.test.ts`; Worker binding inspection; live R2 object-access test for operational PASS | Exact-head CI PASS on implementation SHA `0d5262a27456f09231bdf7855320d057f9e722d4` via run `50632491173` and traceability-doc SHA `cf3d63a00dc2b1edf0faa90a50bd3362e896e841` via run `50632648930`: each run reported 36 + 26 = 62 tests passed, zero failures/skips; TypeScript and production build PASS. Live R2 object access remains BLOCKED by account activation error 10042. Binding presence alone is not operational verification. |

### Evidence record template

For each execution append: gate ID; test name; UTC date; tested commit SHA; deployment ID or N/A; fixture/environment; PASS/FAIL/BLOCKED/NOT TESTED; evidence link; observed result; remaining action. Never carry a PASS to another SHA without justified retesting.

### Execution evidence — 2026-12-21

| Gate | Test / environment | Tested SHA | Deployment ID | Result / evidence | Remaining action |
|---|---|---|---|---|---|
| OPS-01 | `test -x setup-cloudflare-and-vercel.sh`; `bash -n setup-cloudflare-and-vercel.sh`; direct script invocation on connected macOS | `ca5808f5b909a73fdaa517bd95ea6e8c8057928f` | N/A | BLOCKED (partial checks PASS): executable bit is tracked as `100755`; shell syntax passes. `npm ci`, `npm run typecheck`, `npm test` (36 JS + 23 TS, zero failures/skips), and `npm run build` (21/21 static pages) passed locally. Direct invocation starts but stops at the intended Vercel project identity guard because this isolated worktree has no `.vercel/project.json`. | Link this checkout to the existing Vercel project only after authorized project access is available; rerun non-mutating preflight. R2 activation remains separately blocked by Cloudflare error 10042; no checkout was entered. |

### Inventory expansion rule

The table is a seed, not an exhaustive inventory. Enumerate every actual route, API method, visible and keyboard-accessible control, modal, input, upload, setting, timeline operation and output from source and browser inspection. Assign stable IDs and map each to tests for empty/loading/success/error/disabled/permission/timeout/retry states where applicable. Record inapplicable states with rationale. Include accessibility, touch, keyboard focus and all viewport sizes. A missing inventory entry or unexecuted required test blocks release. Record real-world recognition limits separately from fixture results.


## Additional release-governance gate (2026-12-16)

| ID | Requirement | Required test and evidence | Status |
|---|---|---|---|
| GOV-01 | Protect `main` against unreviewed or unchecked changes | Read-only GitHub branch protection/ruleset inspection; record required CI check contexts, minimum independent approvals, stale-review dismissal and admin enforcement. Verify an attempted merge cannot bypass required checks. Do not configure guessed check names or weaken existing policy. | BLOCKED — current repository metadata reports `protected: false`; repository administrator must approve and configure the intended policy. |

A green workflow on a pull-request head is not equivalent to a required status check on `main`. For each release candidate, record the exact head SHA, workflow run ID, job IDs and conclusions, review approvals, mergeability, deployed SHA and deployment ID. A Vercel production deployment marked READY must also match the accepted main SHA. If the account reports deployment-blocked, treat that as a separate external blocker; do not retry through a different account or create paid resources.

For documentation-only changes, CI may establish repository consistency but does not satisfy any product, storage, authentication, rendering, or browser gate.


## Evidence update (2026-12-18, UTC)

| Gate | Test / environment | Tested SHA / deployment | Result and evidence |
|---|---|---|---|
| OPS-01 | `bash -n setup-cloudflare-and-vercel.sh`; `node --test tests/preflight-r2.test.mjs` | `155ca5d98dfdb827360a9566bcf77095c9ee0a52`; no deployment | PASS for syntax and 7/7 targeted regressions. The tests cover redirect HTML and HTTP 302 carrying a misleading healthy JSON payload. |
| OPS-01 | Read-only `bash setup-cloudflare-and-vercel.sh` on authorized Mac | `155ca5d98dfdb827360a9566bcf77095c9ee0a52`; no deployment | BLOCKED as expected: D1 identity verified; R2 unavailable (10042); Worker health returned HTTP 302 and preflight exited 1. No `--apply` or `--deploy-preview` was supplied. |
| CI-01 | `npm test` | `155ca5d98dfdb827360a9566bcf77095c9ee0a52`; no deployment | PASS: 36 JavaScript tests and 23 TypeScript tests. Includes synthetic FFmpeg/FFprobe, D1 SQLite, mocked R2 isolation, constraints and identity fail-closed tests; not a live R2 or production-media test. |
| CI-02 | `npm run typecheck`; `npm run build` | `155ca5d98dfdb827360a9566bcf77095c9ee0a52`; no deployment | PASS: TypeScript check and Next.js production build. |
| REL-01 | GitHub Actions run [50218646142](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50218646142), job 154880514554 | `155ca5d98dfdb827360a9566bcf77095c9ee0a52`; no deployment | PASS: all 15 job steps, including migrations, tests, typecheck and build. Vercel status on the same SHA is FAIL: `Account is blocked`. |
| REL-01 | GitHub Actions run [50187530841](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50187530841), job 154776057810 | `3edd8d43bf6398dc5b89c1deab93ae90661eb86f`; no deployment | PASS: job succeeded. Vercel status on the same SHA is FAIL: `Account is blocked`. |
| OPS-02 | Mac `git fetch --prune origin`, `git status`, `git rev-list --left-right --count HEAD...origin/main` | Local `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; remote `3edd8d43bf6398dc5b89c1deab93ae90661eb86f` | BLOCKED: local main is 0 ahead / 8 behind and has modified `tsconfig.tsbuildinfo`. Remote refs fetched; working tree not overwritten. |
| R2-01 | Cloudflare read-only GET `/accounts/{account_id}/r2/buckets` | Account `b480ae61b407c6ba187c20329be391f9`; no deployment | BLOCKED: HTTP 403, Cloudflare error 10042, “Please enable R2 through the Cloudflare Dashboard.” No subscription or checkout action. |
| PROD-HTTP | `curl` GET `https://reel-gen.anchit-tandon.com` | Production deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z`, SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc` | PASS for homepage HTTP 200 only; not an interactive browser E2E. |
| WORKER-HEALTH | `curl` GET `https://reel-gen-api.anchit-tandon.workers.dev/health` | Worker deployment `cedd271c-3e12-4295-a21b-e9b96dd0b0d3` | FAIL: HTTP 302 HTML. The PR-16 preflight correctly rejects it. This endpoint is not evidence of a complete application API. |

PR #15 and PR #16 remain open drafts with no independent reviews. PR #1 is closed and merged at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`. Branch-protection inspection is permission-blocked (GitHub API 403 for this integration); repository metadata reports `protected: false`. The exhaustive route/control inventory and live authenticated/media/browser gates remain NOT TESTED.

## Repository-state correction (2026-12-18 21:03 IST)

This dated correction supersedes the stale PR-state sentence in the earlier evidence update above:

- PR #15 is CLOSED and MERGED at `bc172a2e2f2c354dc3112e743fde5dde468e7958`.
- PR #16 is CLOSED and MERGED at `ede6ba4c691ab7cffcaa835f66024dac45a61372`.
- PR #1 remains CLOSED and MERGED at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`.
- Current `main` remains `ede6ba4c691ab7cffcaa835f66024dac45a61372`.
- PR #17 (`f34590f662b90029a2bb4d08e097f79da67e298c`) is the only open PR observed. Exact-head GitHub Actions run 50316769567 completed successfully: shell syntax, merge-marker check, D1 migrations, dependency audit, typecheck, test suite and Next.js build all succeeded. Its combined status still has a failing Vercel context: `Account is blocked`.
- PR #17 is documentation-only. Its successful CI does not satisfy live R2, authenticated provider imports, production media rendering, tenant isolation, or browser E2E gates.

The older statement that PR #15 and PR #16 remain open drafts is incorrect and must not be used for release decisions. No PR was merged and no production deployment was initiated by this correction.


## Repository-state correction (2026-12-18 22:03 IST)

This correction supersedes the 21:03 IST repository-state entry above:

- PR #17 is CLOSED and MERGED at `5908a2656516979266e344b9caa32b3ffe8d7b6a`.
- PR #18 is CLOSED and MERGED at `0ca7539e78930ccb9e5687b71c6f5e5396b3ce57`.
- PR #1, #15 and #16 remain CLOSED and MERGED.
- Latest main is `0ca7539e78930ccb9e5687b71c6f5e5396b3ce57`.
- PR #18 exact-head GitHub Actions run [50327992420](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50327992420) completed successfully; job 155247861851 passed shell syntax, migration validation, dependency audit, typecheck, tests and production build.
- Main push workflow run [50331778497](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50331778497), job 155261037056, also succeeded on latest main. Combined status still reports Vercel failure with the account-blocked guidance URL.
- The current open-PR query returned no open pull requests.
- Vercel project metadata still reports live=false. Latest production deployment dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z is READY but uses stale SHA 5af14fc0c70e7beaa453362bdc410ec6683323fc. Its build logs confirm it cloned that older main SHA.
- Cloudflare read-only R2 bucket listing again returned HTTP 403, error 10042: R2 must be enabled in the dashboard. No checkout or subscription action was attempted.
- The deployed reel-gen-api architecture shows the D1 DB binding and workers.dev endpoint, but no R2 binding or complete application-media service.
- D1 read-only inventory returned 21 application tables.
- Anchits-Mac is OFFLINE (last seen about two hours ago). No local fetch, worktree inspection or synchronization was attempted.
- Public status lookup on 2026-12-18: Vercel reports no incident today. Cloudflare reports no major widespread incident but has active increased-HTTP-response-time issues; the Mumbai/New Delhi latency and packet-loss incident was resolved at 06:54 UTC.

Real OAuth imports, labeled subject-matching fixtures, production FFmpeg output, private R2 upload/download, tenant-isolated cross-session persistence, interactive responsive browser E2E and the exhaustive route/control inventory remain NOT TESTED or BLOCKED. Successful GitHub workflows do not satisfy these product acceptance gates.


## Repository-state correction (2026-12-19 00:03 IST)

This entry supersedes the 2026-12-18 22:03 IST snapshot above. Evidence was refreshed from GitHub, Vercel and Cloudflare on this run.

- Default branch `main` now points to `1062213d1cb5b0ac96d79bbd2f8e8b1baa2e40f5`, the verified merge commit for PR #19. The earlier recorded main SHA `0ca7539e78930ccb9e5687b71c6f5e5396b3ce57` is no longer current.
- PR #19 is CLOSED and MERGED at `1062213d1cb5b0ac96d79bbd2f8e8b1baa2e40f5`. PR #1, #15, #16, #17 and #18 are also closed and merged. A fresh open-PR search returned zero open PRs before this documentation correction.
- PR #19 exact-head workflow run [50339721784](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50339721784), job 155288719388, completed successfully. All 27 recorded steps succeeded, including shell syntax, D1 migration validation, dependency audit, typecheck, tests and production build. This was documentation-branch CI and does not satisfy application acceptance gates.
- Main push workflow run [50354231212](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50354231212) completed successfully on the latest main SHA. Its combined status still reports a failed Vercel context with the account-blocked guidance URL.
- The Cloudflare GitHub integration reported a deployed `reel-gen` preview for PR #19 commit `b57cde2dbb1fa140533b761657785e3317965e86`, deployment `0b6185ec-1c47-4ff0-8f9a-974098851507`. The preview URL was explicitly reported as unavailable. This is not a verified application API or production deployment.
- The deployed `reel-gen-api` architecture was refreshed on 2026-12-18T18:34:02Z. It exposes the `reel-gen-db` D1 binding and workers.dev endpoint; no R2 binding is present in the discovered architecture. The health-only endpoint must not be treated as the full application/media API.
- A fresh read-only D1 table/schema inspection confirmed 21 tables. Core media/job/render records reference projects; source connections are workspace-scoped; workspace membership is explicit. This schema inspection does not prove that all application queries enforce tenant isolation or that cross-session persistence works.
- A fresh read-only Cloudflare R2 bucket-list request returned HTTP 403, error 10042: “Please enable R2 through the Cloudflare Dashboard.” No checkout, subscription activation or paid action was attempted.
- Vercel project metadata still reports `live: false`. The latest production deployment returned by the project deployment listing is `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z`, state READY, but its source SHA remains stale at `5af14fc0c70e7beaa453362bdc410ec6683323fc`. The latest main SHA is not deployed. Vercel combined status remains failure: `Account is blocked`.
- GitHub branch metadata reports `main.protected: false` and no required status checks. The intended branch protection/ruleset remains an administrator action; do not treat passing CI as enforcement.
- Current public status lookup: Vercel's official status page lists no incident on Dec 18; its latest listed incidents were the resolved Singapore latency event on Dec 16 and notification issues on Dec 15. Cloudflare's official history lists increased HTTP response times as identified on Dec 18 and the Mumbai/New Delhi latency and packet-loss incident as resolved at 06:54 UTC on Dec 18. Public status does not explain the account-specific R2 or Vercel restrictions.
- The public browser fetch of `https://reel-gen.anchit-tandon.com/` was inaccessible to the web reader in this run. No interactive browser E2E was executed; custom-domain functional acceptance remains NOT TESTED.

Product acceptance remains incomplete: provider OAuth and recursive cloud imports; arbitrary file-type handling and safe archive extraction; labeled consented subject-matching fixtures with measured precision/recall and temporal overlap; strict inclusion/exclusion and contradiction handling on real footage; authenticated tenant isolation and cross-session D1 round trips; private R2 uploads/downloads; production FFmpeg rendering and FFprobe plus visual/audio inspection; complete responsive route/control inventory and browser E2E; local Mac synchronization. Do not infer completion from the green documentation CI or Cloudflare preview deployment.


## Follow-up evidence correction (2026-12-19 02:05 IST)

This entry supersedes only the preview-availability and local-device observations in the 00:03 IST snapshot above; it does not change product acceptance status.

- PR #20 remains OPEN and DRAFT, head `a1723c31f392f851853ed2b51457e65c679e5679`, base main `1062213d1cb5b0ac96d79bbd2f8e8b1baa2e40f5`. The exact-head workflow [50361979261](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50361979261), job 155366106017, completed SUCCESS. The fetched job log shows 23/23 Node tests passing in the logged test process, production Next.js build compiling and generating 21 static pages; the job summary reports all 27 steps successful. The log includes non-fatal Node.js 20 action deprecation and MODULE_TYPELESS_PACKAGE_JSON warnings.
- Cloudflare GitHub integration posted a successful PR #20 preview deployment for this exact commit: deployment `300e9eb4-bd1b-42e3-af80-fdd9fad8fc6e`, URL [https://300e9eb4-reel-gen.anchit-tandon.workers.dev](https://300e9eb4-reel-gen.anchit-tandon.workers.dev). This supersedes any implication that the PR #20 preview URL is unavailable. A read-only Mac `curl` request returned HTTP 200 and `text/html` for this preview. This is an HTTP smoke test only, not browser E2E or proof of a working video API. The earlier PR #19 preview's own unavailable-URL report remains a separate historical fact.
- Read-only Mac `curl` to [https://reel-gen.anchit-tandon.com/](https://reel-gen.anchit-tandon.com/) returned HTTP 200 and `text/html`. This confirms homepage reachability only; no interactive browser, sign-in, upload, rendering, download or responsive control test was performed.
- Read-only Mac `curl` to `https://reel-gen-api.anchit-tandon.workers.dev/health` returned HTTP 302 to Cloudflare Access login HTML. This confirms the health route is protected by Access for this unauthenticated request; it is not an API health success and no authentication bypass was attempted.
- The deployed `reel-gen-api` architecture was queried again on 2026-12-18T20:33:53Z. It exposes the `reel-gen-db` D1 binding and workers.dev endpoint; the discovered architecture does not show R2 storage binding. Logs and traces are disabled in the inspected Worker settings.
- Read-only D1 Studio query of `sqlite_master` returned definitions for users, sessions, workspaces, workspace_members, source_connections, media_assets, processing_jobs and render_artifacts. Sessions are user-linked; memberships connect users to workspaces; source connections are workspace-linked. Media assets and processing jobs reference projects, and render artifacts reference jobs, without a direct workspace/user column in these records. Application authorization must therefore enforce ownership/membership through the project/workspace relationship on every query. Schema inspection alone does not prove that enforcement; cross-tenant negative tests remain NOT TESTED.
- Fresh read-only Cloudflare GET for R2 buckets returned HTTP 403, error 10042, requiring R2 activation in the dashboard. No subscription, checkout or paid action was attempted.
- Vercel project lookup still reports `live: false`. Latest production deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` is READY but built from stale SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc`, not current main `1062213d1cb5b0ac96d79bbd2f8e8b1baa2e40f5`. The combined status for main remains Vercel failure: `Account is blocked`.
- Anchits-Mac is now ONLINE. A read-only `git fetch --prune origin` completed successfully and updated `origin/main` to `1062213d1cb5b0ac96d79bbd2f8e8b1baa2e40f5`. The primary local checkout remains at `498c1d9782bc93cbadab52796441bec1eb1d7ed7`, 0 ahead / 19 behind, with modified `tsconfig.tsbuildinfo`. The Gemini checkout at `66e990ebbc5c15dfeb1dca2a15fd51f59c6b0794` also has modified `tsconfig.tsbuildinfo`. The Paperclip worktree `feat/paperclip-integration` at `e6e53ff146e523fe9b2bd1e13e6d23032e7603c0` has modified `tsconfig.tsbuildinfo` and untracked `node_modules`. No checkout, reset, clean, pull, merge or worktree removal was performed; these concurrent/local changes are preserved.
- The public browser reader could not load either the custom domain or preview URL; direct HTTP checks above used the authorized Mac. Interactive browser E2E remains NOT TESTED.

Release remains NO-GO. Provider OAuth and recursive imports, arbitrary file/archive handling, labeled subject identity fixtures and measured temporal matching, strict real-footage constraints, authenticated cross-tenant and cross-session D1 tests, private R2 upload/download, production FFmpeg render plus FFprobe/visual/audio inspection, and exhaustive responsive route/control E2E remain NOT TESTED or BLOCKED. No feature is promoted based on HTTP 200, synthetic tests, schema inspection or documentation CI.


## QA iteration — 2026-12-22 04:03 IST (Asia/Kolkata)

This entry records a fresh connected-app and Mac verification. It does not certify product release.

### Repository, PR and CI evidence

- Default branch remains `main` at `e9489284ce38f1916ddbc49d56c25913813aa1a7` (fresh Mac `git fetch --prune origin`).
- PR #1 is CLOSED and MERGED; its Nov 26 merge remains an interim consent/fail-closed reference safeguard, not a complete visual identity engine.
- Fresh open-PR inventory: #21–#30. Relevant active drafts: #25 (project/media API sessions), #26 (truthful D1/R2 status), #27 (Access-aware health preflight), #28 (Node 24 Actions), #29 (executable setup script), #30 (verified sessions for cloud OAuth routes).
- PR #29 current remote head: `2f7e46864dff6d12f9cedb70f21efd31615e856b`; exact-head GitHub Actions run [50736458916](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50736458916) completed SUCCESS. The `verify` job [156561702933](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50736458916/job/156561702933) passed executable-mode and shell syntax, merge-marker, D1 migration, dependency audit, typecheck, test, FFmpeg and production build steps. Its log still warns that checkout@v4 and setup-node@v4 use the Node 20 action runtime.
- PR #30 exact-head run [50881850928](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50881850928), job [157055209409](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50881850928/job/157055209409), completed SUCCESS with 27 recorded workflow steps; build generated 21/21 static pages. The job log has the same Node 20 action deprecation warning. This is CI evidence, not authenticated provider E2E.
- PR #28 exact-head run [50715235410](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50715235410) completed SUCCESS.
- PR #29 and #30 review-list queries returned zero submitted reviews. Both remain drafts. No PR was merged.
- PR #29 branch commit and worktree were reconciled with `git ls-remote`: local worktree HEAD and remote PR head both `2f7e46864dff6d12f9cedb70f21efd31615e856b`.

### Mac execution and setup preflight

- Anchits-Mac is ONLINE.
- Primary checkout `/Users/anchittandon/reel-gen`: HEAD `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; remote main `e9489284ce38f1916ddbc49d56c25913813aa1a7`; 0 ahead / 22 behind. Existing modified `tsconfig.tsbuildinfo` preserved.
- PR #29 isolated worktree `/tmp/reel-gen-setup-mode-qa`: HEAD matches remote PR #29; existing modified `tsconfig.tsbuildinfo` preserved.
- On PR #29 worktree, `test -x setup-cloudflare-and-vercel.sh` PASS (mode `100755`); `bash -n setup-cloudflare-and-vercel.sh` PASS.
- Re-ran `npm test`: 36 JavaScript tests + 23 TypeScript tests = 59 passed, zero failures/skips. This included a real local FFmpeg H.264/AAC MP4 fixture and FFprobe assertions, strict synthetic reference/constraint tests, D1 migration SQLite tests and tenant-key storage unit tests. Then `npm run typecheck` PASS and `npm run build` PASS (21/21 static pages).
- The same executable test on main still FAILS: mode `100644`, `test -x` exit 1; `bash -n` passes. PR #29 is the existing minimal correction; no duplicate patch was created.
- The PR #29 default preflight still stops at the Vercel project-link guard. It needs authorized `vercel link` to the existing project in that isolated checkout. No account login, project creation, deployment or credential exposure was attempted.

### Cloudflare and Vercel

- Read-only D1 Studio table inventory returned 21 tables for `reel-gen-db` (`e2a1fd81-2709-42ca-8142-9fd69b2477c6`). Schema inventory does not prove tenant-safe query execution or durable cross-session round trips.
- Fresh read-only R2 bucket list GET returned HTTP 403, Cloudflare error 10042: “Please enable R2 through the Cloudflare Dashboard.” Account-owner activation/entitlement is required. No subscription, checkout or paid activation was attempted.
- Fresh deployed Worker architecture query for `reel-gen-api` found its D1 `DB` binding and workers.dev endpoint, but no R2 binding. Worker logs and traces are disabled. Deployed Worker version is 100% on version `af6736f4-9b12-4b24-88e3-e8c2cd84972e`; deployment `cedd271c-3e12-4295-a21b-e9b96dd0b0d3` was created 2026-11-24. This health/API architecture does not prove a complete media service.
- Vercel production deployment listing (project `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM`) returned latest deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z`, READY, built from stale SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc`, not current main. Combined status for main and PR #29/#30 still reports Vercel failure with `Account is blocked`. Account/team owner must resolve the restriction; no deployment was promoted.
- Custom-domain read-only Mac requests: homepage HTTP 200; unauthenticated `/api/state` HTTP 401; Worker `/health` HTTP 302 to Cloudflare Access. The 302 is an auth challenge, not health success. No bypass or credentials were used.

### Public provider status checked 2026-12-22

- Vercel official status history: Dec 21 lists no incidents; the Dec 20 elevated CDN/function errors were resolved at 23:29 UTC, and the Dec 21 Blob API latency incident (13:38–13:52 UTC) is listed as resolved. [Vercel status](https://www.vercel-status.com/history).
- Cloudflare official services page currently lists Workers as Degraded while D1 and R2 are Operational at platform level. [Cloudflare service status](https://www.cloudflarestatus.com/services). Platform status does not resolve this account's R2 error 10042.

### Acceptance state

- PASS: PR #29 exact-head CI; local PR #29 executable bit; shell syntax; 59 local tests; typecheck; production build; D1 table inventory; homepage reachability.
- FAIL on main: setup script executable bit (`100644`).
- BLOCKED: R2 entitlement; Vercel account deployment restriction; authenticated Vercel project linking for isolated preflight.
- NOT TESTED: real provider OAuth/account chooser and recursive imports; authenticated cross-tenant and cross-session live D1 round trips; private R2 object operations; real labeled subject identity/temporal fixtures with measured precision, recall and overlap; full production FFmpeg render, FFprobe and visual/audio inspection; full responsive keyboard/touch browser E2E and exhaustive live route/control state inventory.

No local checkout was reset, cleaned, pulled or merged. No production deployment, paid resource, data mutation or security bypass occurred. Release remains NO-GO.


## QA iteration — 2026-12-22 05:03 IST (fresh connector verification)

This update supersedes the earlier PR #29 workflow-pending statement for the current branch head. It does not certify product release.

### PR #29 exact-head CI

- Current PR #29 head: `2a31f7468aab39410e1cb5795e71f775454dc257`.
- Exact-head pull-request workflow run [50915891904](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50915891904) completed SUCCESS; verify job [157172082855](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50915891904/job/157172082855) completed all 27 recorded steps successfully.
- The job steps include executable-mode and shell syntax verification, merge-marker rejection, D1 SQLite migration checks, dependency audit, TypeScript, unit/D1/R2/constraint/reference/real-FFmpeg MP4 tests, and Next.js production build.
- Decoded job log confirms 36 JavaScript tests and 23 TypeScript tests passed (zero failures in both processes); Next.js generated 21/21 static pages.
- The log still reports Node.js 20 action deprecation for actions/checkout@v4 and actions/setup-node@v4. PR #28's Node 24 migration remains a separate open draft.
- The combined status for this SHA reports a Vercel failure with target https://vercel.com/knowledge/why-is-my-account-deployment-blocked. No Vercel preview/production success is inferred from GitHub CI.

### Current PR and governance state

- Fresh open-PR inventory returned #21–#30. PR #29 and PR #30 are open drafts; review-list queries for both returned zero submitted reviews.
- PR #1 is closed and merged at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`; its fail-closed consent/reference safeguards are not a completed identity-recognition engine.
- Repository permissions report admin for the connected GitHub identity, but PRs remain drafts and no merge was performed. Do not infer branch protection from a PR status; verify ruleset settings separately before release.

### Current infrastructure recheck

- Cloudflare account identity is connected. Fresh read-only GET `/accounts/b480ae61b407c6ba187c20329be391f9/r2/buckets` returned HTTP 403, error 10042: R2 must be enabled through the dashboard. No subscription or checkout action was attempted.
- Fresh read-only D1 Studio table inventory for `reel-gen-db` returned 21 tables. This is schema evidence only, not authenticated round-trip or tenant-isolation proof.
- Fresh deployed Worker architecture inspection was performed for `reel-gen-api`; treat the displayed architecture as configuration evidence only, not observed successful rendering or complete application API behavior.
- Fresh Vercel production listing for project `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM` returned READY deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` built from SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc`. It is stale relative to main and PR #29. Vercel status for PR #29 remains Account is blocked.
- Desktop Commander currently reports Anchits-Mac OFFLINE (last seen 27 minutes before this check). No local command, checkout, synchronization or worktree mutation was attempted in this run.

### Public platform status checked 2026-12-22

- Vercel's official status history lists the Dec 21 Blob API latency incident (13:38–13:52 UTC) as resolved and the Dec 20 CDN/function incident as resolved at 23:29 UTC. [Official Vercel status history](https://www.vercel-status.com/history).
- Cloudflare's official services page lists Workers as Degraded while D1 and R2 are Operational at platform level. [Official Cloudflare service status](https://www.cloudflarestatus.com/services). Platform status does not remove the account-specific R2 entitlement error 10042.

### Acceptance state after this run

- PASS: PR #29 exact-head GitHub Actions run 50915891904; its 27 steps; 36 JavaScript + 23 TypeScript tests; TypeScript/build; 21/21 static pages; PR #29 executable-mode/shell checks; D1 table inventory.
- BLOCKED: R2 account entitlement (10042); Vercel deployment restriction; isolated Mac preflight cannot be rerun because Anchits-Mac is currently offline.
- NOT TESTED: live authorized provider OAuth and recursive imports; authenticated cross-tenant/cross-session D1 round trips; private R2 object upload/download; consented labeled identity fixtures with measured precision/recall/temporal overlap; real production rendering and audiovisual inspection; responsive browser E2E and exhaustive route/control state inventory.
- Release remains NO-GO. No merge, deployment promotion, paid activation, production data mutation or security bypass occurred.
