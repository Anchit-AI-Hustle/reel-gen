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

## Evidence update (2026-12-21 14:03 IST)

| Gate | Test / environment | Tested SHA / deployment | Result and evidence |
|---|---|---|---|
| AUTH-02 | Cloud provider connection, disconnection and OAuth callback require a verified workspace session before state access/token exchange | Main baseline `e9489284ce38f1916ddbc49d56c25913813aa1a7`; fix `9e6074ed637bf311b529d1a42e37c3bf516b4c66`; no deployment | FAIL reproduced on baseline: new contract tests 3/3 failed because routes used `sessionWorkspaceId(request)`, which falls back to `default-workspace`. PASS after correction: 3/3 targeted tests. Local production-server smoke: unauthenticated connect and disconnect returned 401; OAuth callback returned 307 to /drives with session-expired message before token exchange. This does not establish authenticated OAuth or cross-tenant E2E. |
| CI-03 | Full local suite, typecheck and production build | `9e6074ed637bf311b529d1a42e37c3bf516b4c66`; no deployment | PASS: 36 JavaScript + 26 TypeScript tests, zero failures/skips; typecheck passed; Next.js production build generated 21/21 static pages. |
| REL-02 | Exact-head GitHub Actions for cloud OAuth session guard | `9e6074ed637bf311b529d1a42e37c3bf516b4c66`; run [50761654907](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50761654907), job 156642274964 | NOT TESTED at this snapshot: workflow in progress. Initial setup/checkout and FFmpeg install had completed; remaining tests/build were pending. Workflow still references checkout@v4/setup-node@v4 (Node 20 deprecation warning); PR #28's Node 24 update is separate and remains unmerged. |
| REL-03 | Current production deployment and custom-domain HTTP smoke | Deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z`, SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc` | PASS for homepage HTTP 200 and unauthenticated `/api/state` HTTP 401 only. Project reports `live=false`; deployment source is stale relative to main `e9489284ce38f1916ddbc49d56c25913813aa1a7`. No authenticated browser E2E. |
| R2-01 | Read-only Cloudflare GET `/accounts/{account_id}/r2/buckets` | Account `b480ae61b407c6ba187c20329be391f9`; Worker deployment `cedd271c-3e12-4295-a21b-e9b96dd0b0d3` | BLOCKED: HTTP 403, error 10042 (R2 subscription entitlement missing). Deployed Worker architecture exposes D1 binding `DB` but no R2 binding; Worker logs/traces disabled. No checkout or activation attempted. |
| DB-01 | Read-only D1 table inventory | Database `e2a1fd81-2709-42ca-8142-9fd69b2477c6` | PASS for schema inventory only: 21 application tables. Not evidence of authenticated application round trips, cross-session persistence or tenant isolation. |
| OPS-02 | Authorized Mac and source synchronization | Mac `Anchits-Mac`; primary checkout `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; fetched `origin/main` `e9489284ce38f1916ddbc49d56c25913813aa1a7` | BLOCKED for primary checkout update: it is 22 commits behind and has modified `tsconfig.tsbuildinfo`; no checkout, reset, clean or pull performed. A separate worktree was created from fetched origin/main for this fix. |
| GOV-01 | Review and branch protection | PR #30, head `6022746ebc1e420ef19c41225d0f23e867cd306e` | BLOCKED: PR #30 is draft with no independent reviews. Repository metadata indicates `main` is not protected; admin must configure required reviews/checks. |

PR #29 exact-head run [50736458916](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50736458916) passed all 27 steps, but its actual log contains a Node.js 20 deprecation warning for checkout@v4 and setup-node@v4. PR #28 exact-head run [50715235410](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50715235410) passed all 27 steps using checkout@v6 and setup-node@v7. PR #1 remains closed and merged at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`.

The Vercel combined status for PR #30 reports `Account is blocked`; Vercel's official status page reports no incident on Dec 21, 2026. Cloudflare's official status page reports no major incidents but 3 active issues; Workers are listed degraded, while R2 and D1 are operational as public services. Account-level R2 entitlement remains independently blocked.

The exhaustive route/control inventory, authenticated provider account lifecycle, real cloud file imports, arbitrary file/archive handling, consented labeled subject-matching fixtures with measured temporal metrics, strict real-footage constraints, live cross-tenant D1 round trips, private R2 object operations, production FFmpeg artifact inspection and responsive authenticated browser E2E remain NOT TESTED or BLOCKED. A green local build, schema inventory, unauthenticated HTTP smoke or Worker health response is not product acceptance.

### AUTH-02 correction refinement (2026-12-21 14:37 IST)

The OAuth state cookie is now also bound to the initiating `userId` and `workspaceId`, and the callback compares both against the current verified session before exchanging the authorization code. This prevents a session/workspace switch during the provider round trip from attaching the returned credentials to a different signed-in workspace.

- Implementation and contract-test commit: `6022746ebc1e420ef19c41225d0f23e867cd306e` (PR #30 head at this evidence update).
- Targeted contract tests: 4/4 passed, including signed-state user/workspace binding and ordering before token exchange.
- Full local test suite: 36 JavaScript + 27 TypeScript = 63 passed, zero failures/skips.
- TypeScript typecheck passed; production build passed after the OAuth binding code change and generated 21/21 static pages.
- The local unauthenticated HTTP checks above remain valid for the route-guard behavior. No provider OAuth credentials or authenticated cross-tenant fixtures were used.
- Exact-head CI for the final follow-up commit must be checked separately; the earlier PR #30 workflow on the prior code SHA is not carried forward as a PASS.


## Evidence update (2026-12-21 18:03 IST)

| Gate | Test / environment | Tested SHA / deployment | Result and evidence |
|---|---|---|---|
| REL-02 | Exact-head GitHub Actions run [50762090895](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50762090895), job 156643737943 | PR #30 head `04e4da7ad337f380f2de3174c4d6557d7e9ecf37`; no Vercel deployment | PASS: workflow completed SUCCESS; all 16 recorded steps succeeded, including D1 migration validation, dependency audit, typecheck, test suite and production build. The workflow still uses checkout@v4/setup-node@v4; Node 20 deprecation warnings remain a separate CI hygiene issue covered by PR #28. |
| CI-04 | Mac rerun of `npm test` and `npm run typecheck` in isolated PR #30 worktree | `04e4da7ad337f380f2de3174c4d6557d7e9ecf37`; no deployment | PASS: 36 JavaScript + 27 TypeScript tests = 63 passed, zero failures/skips; typecheck exit code 0. Synthetic FFmpeg/FFprobe and mocked R2/D1 tests are not real provider/media acceptance. `bash -n setup-cloudflare-and-vercel.sh` also PASS. |
| REL-04 | Cloudflare GitHub preview comment [7906448893](https://github.com/Anchit-AI-Hustle/reel-gen/pull/30#issuecomment-7906448893) | Preview deployment `f37fa877-a222-4861-abe7-79c09f343918`, commit `04e4da7` | PASS for preview deployment event only. Bot explicitly reports “Preview URL unavailable”; the workers.dev URL is recorded but no successful browser or authenticated API smoke is claimed. |
| REL-05 | Vercel preview lookup for PR #30 SHA | `04e4da7ad337f380f2de3174c4d6557d7e9ecf37` | BLOCKED / no deployment found. Project metadata remains `live=false`; latest production deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` is READY but source SHA remains stale at `5af14fc0c70e7beaa453362bdc410ec6683323fc`. Combined status for PR #30 and main reports Vercel `Account is blocked`. |
| PROD-HTTP | Authorized Mac unauthenticated HTTP smoke: custom-domain homepage and `/api/state` | Existing production deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` | PASS only for reachability/security response: homepage HTTP 200; `/api/state` HTTP 401. No authenticated browser E2E, upload, rendering or download test. |
| R2-01 | Read-only Cloudflare GET `/accounts/b480ae61b407c6ba187c20329be391f9/r2/buckets` | Account `b480ae61b407c6ba187c20329be391f9`; no deployment | BLOCKED: HTTP 403, error 10042, “Please enable R2 through the Cloudflare Dashboard.” No checkout or subscription action. |
| GOV-01 | GitHub main branch metadata and branch-protection API | Main SHA `e9489284ce38f1916ddbc49d56c25913813aa1a7` | BLOCKED: branch metadata reports `protected=false`; direct branch-protection endpoint returns HTTP 403 “Resource not accessible by integration”. Repository administrator must configure and verify required approvals/checks; no policy bypass attempted. |
| OPS-02 | Authorized Mac repository/worktree inspection | Primary checkout `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; `origin/main` `e9489284ce38f1916ddbc49d56c25913813aa1a7`; PR #30 isolated worktree `04e4da7ad337f380f2de3174c4d6557d7e9ecf37` | BLOCKED for primary sync: 22 commits behind with modified `tsconfig.tsbuildinfo`; no checkout/pull/reset/clean. PR #30 worktree remained on its branch; test run regenerated `tsconfig.tsbuildinfo`. No local changes were committed from this QA run. |

Open PR inventory on this run: #30 through #21 (10 open drafts). PR #1 remains CLOSED/MERGED at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`. PR #30 has zero submitted reviews and zero review threads. Main branch protection is not enforced; the branch-protection API read is separately denied to this integration.

Public provider status checked 2026-12-21: Vercel's official status page reports no incident today; the Dec 20 CDN/function incident is resolved. Cloudflare's public service inventory lists Workers degraded while D1 and R2 are operational. This public status does not resolve the account-specific R2 entitlement error 10042 or Vercel project account block.

The product release gates remain NOT TESTED or BLOCKED for authenticated provider OAuth lifecycle and real recursive imports; arbitrary file/archive safe extraction; consented labeled subject identity fixtures with precision/recall and temporal overlap; strict real-footage inclusion/exclusion; authenticated cross-tenant and cross-session D1 round trips; private R2 operations; production MP4 rendering/FFprobe/visual/audio inspection; responsive authenticated browser route/control E2E; and accepted-SHA production deployment. No synthetic fixture, Worker preview event, homepage HTTP 200, or green build is promoted to product acceptance.


## Evidence update (2026-12-21 19:03 IST)

| Gate | Test / environment | Tested SHA / deployment | Result and evidence |
|---|---|---|---|
| REL-06 | Exact PR #30 branch workflow | `f89a981a8cd23eaba9f76e6cb8cae461e80e7a2b`; GitHub Actions run [50801918583](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50801918583), job 156777915279 | PASS: workflow run completed SUCCESS. All 27 recorded steps succeeded, including shell syntax, D1 migration validation, dependency audit, typecheck, unit/D1/R2/constraint/reference/FFmpeg tests and production Next.js build. Job log shows 27/27 Node tests passing and 21/21 static pages generated. Workflow still uses checkout@v4/setup-node@v4; Node 20 deprecation warning remains on this branch. |
| CI-05 | Node 24 Actions maintenance PR | SHA `01ed3203f76e12f3c9f1fb731c3684361f51042c`; run [50715235410](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50715235410), job 156494760773 | PASS: 27/27 steps; exact job confirms checkout@v6 and setup-node@v7. PR #28 remains open/draft and has no submitted independent review. Do not infer this correction is on main or PR #30 until merged through review. |
| OPS-03 | Executable setup script PR | SHA `ca5808f5b909a73fdaa517bd95ea6e8c8057928f`; run [50736388735](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50736388735) | PASS: exact-head workflow conclusion SUCCESS. PR #29 remains open/draft. Its recorded real preflight stops at the Vercel project-link guard; no link/login/deployment was attempted. |
| OPS-04 | Cloudflare Access-aware preflight PR | SHA `b95556301c41d24ee90a724e723fba6aa0509259`; run [50676825915](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50676825915) | PASS: exact-head workflow conclusion SUCCESS. The live unauthenticated Worker health request remains HTTP 302 to Cloudflare Access login; this is an authorization blocker, not a healthy API response. |
| DB-02 | Read-only D1 schema inventory | Database `e2a1fd81-2709-42ca-8142-9fd69b2477c6`; read at 2026-12-21 19:03 IST | PASS for inventory only: 21 application tables returned by D1 Studio. No writes were run. Authenticated persistence and cross-tenant enforcement remain NOT TESTED. |
| R2-02 | Read-only Cloudflare R2 bucket-list API | Account `b480ae61b407c6ba187c20329be391f9` | BLOCKED: GET /accounts/{account_id}/r2/buckets returned HTTP 403, error 10042, “Please enable R2 through the Cloudflare Dashboard.” No checkout or subscription activation attempted. Current deployed Worker architecture discovery shows a D1 binding but no R2 binding; Worker logs, traces and previews are disabled in the inspected settings. |
| PROD-02 | Vercel project/deployment/domain/runtime inspection | Project `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM`; deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` | BLOCKED for current-source release: deployment READY but source SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc` is stale relative to main `e9489284ce38f1916ddbc49d56c25913813aa1a7`. Project metadata reports `live=false`; custom domain is verified. Runtime error aggregation returned no errors in the last 24 hours, which does not establish successful product E2E. |
| PROD-HTTP-02 | Read-only Mac curl smoke to custom domain and Worker health | Existing production; no new deployment | PASS only for HTTP reachability and unauthenticated rejection: homepage 200; `/api/state` 401. Worker `/health` returned 302 to Cloudflare Access login. No authenticated browser, upload, render or download flow was exercised. |
| OPS-05 | Mac remote refs and worktree preservation | Primary checkout `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; fetched `origin/main` `e9489284ce38f1916ddbc49d56c25913813aa1a7`; fetched PR #30 branch `f89a981a8cd23eaba9f76e6cb8cae461e80e7a2b` | BLOCKED for primary checkout sync: main is 22 commits behind and `tsconfig.tsbuildinfo` remains modified. Fetch updated remote refs only. No checkout, pull, reset, clean or overwrite. Other Gemini and Paperclip worktrees retain their previously observed local modifications/untracked dependencies. |
| GOV-02 | PR review state | PR #30 and PR #28 | BLOCKED: both review-list queries returned zero submitted reviews; PR #30 review-thread query returned zero threads. Main protection is separately recorded as unprotected in the prior governance evidence; administrator action is still required. |

Current open Reel Gen PRs returned by the repository issue listing: #30 through #22 (nine results in the returned page; this is not a claim that no further page exists). PR #1 remains CLOSED/MERGED at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`.

Public provider status checked 2026-12-21: [Vercel status](https://vercel.statuspage.io/) reports no incident today and the Dec 20 CDN/function incident resolved. [Cloudflare services status](https://www.cloudflarestatus.com/services) lists Workers as degraded and D1/R2 as operational public services. Public service status does not override the account-specific R2 entitlement error 10042.

The primary Mac checkout remains 22 commits behind; its modified `tsconfig.tsbuildinfo` and other worktree changes were preserved. The remote PR #30 ref fetched to `f89a981a8cd23eaba9f76e6cb8cae461e80e7a2b`. No local tests were rerun in this iteration. The exact-head GitHub workflow above is the CI evidence for this SHA.

Product acceptance remains NOT TESTED or BLOCKED for real authorized provider account lifecycle and recursive imports; arbitrary file/archive safe extraction; labeled consented subject identity fixtures with measured precision/recall and temporal overlap; strict real-footage constraints; authenticated cross-tenant and cross-session D1 round trips; private R2 upload/download; actual production MP4 rendering with FFprobe and visual/audio inspection; exhaustive responsive route/control browser E2E; and accepted-SHA Vercel production deployment. Synthetic tests, D1 schema inventory, homepage HTTP 200, Worker preview/deployment metadata and green CI are not substitutes for those gates.

## Evidence update (2026-12-21 20:03 IST)

This update records fresh repository, CI, infrastructure and production observations. It does not promote any product gate.

| Gate | Test / environment | Exact SHA / deployment | Result |
|---|---|---|---|
| REPO-01 | GitHub repository metadata and remote ls-remote | main = e9489284ce38f1916ddbc49d56c25913813aa1a7 | PASS: current default branch ref confirmed. |
| PR-30-01 | PR #30 metadata and exact-head workflow lookup | PR #30 head a3e77937ace7b94b32c5f99429b827a812e0e750; run [50812496210](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50812496210), job 156813910534 | PASS: workflow completed success; all 27 recorded steps successful, including shell syntax, merge-marker scan, D1 migration validation, dependency audit, TypeScript, unit/D1/R2/constraint/reference/FFmpeg MP4 tests and Next.js production build. The workflow still uses checkout@v4 and setup-node@v4. |
| CI-28-01 | Node 24 action migration | PR #28 head 01ed3203f76e12f3c9f1fb731c3684361f51042c; run [50715235410](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50715235410) | PASS: exact-head workflow success. This is a separate open PR and is not yet integrated into PR #30 or main. |
| CI-29-01 | Setup executable/preflight change | PR #29 head ca5808f5b909a73fdaa517bd95ea6e8c8057928f; run [50736388735](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50736388735) | PASS: exact-head workflow success. Real preflight still stops at the explicit Vercel project-link prerequisite; no link or deployment attempted. |
| GOV-01 | PR #30 independent review | PR #30, head a3e77937ace7b94b32c5f99429b827a812e0e750 | BLOCKED: PR remains open/draft; review submission query returned zero reviews. No merge. |
| PR-01 | PR #1 metadata | Merge 14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84 | PASS: PR #1 is closed and merged. Its scope is fail-closed consent/reference matching safeguards, not a completed visual recognition engine. |
| VERCEL-01 | Production deployment inventory and deployment metadata | dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z, production SHA 5af14fc0c70e7beaa453362bdc410ec6683323fc | BLOCKED: deployment is READY but stale; latest main SHA is not deployed. GitHub combined status for PR #30 SHA a3e77937... reports Vercel failure with Account is blocked. |
| WEB-01 | Authorized Mac HTTP smoke | Current custom domain; existing production deployment above | PASS for reachability only: homepage HTTP 200; unauthenticated /api/state HTTP 401. Worker /health HTTP 302 to Cloudflare Access. No browser E2E or authenticated app workflow was exercised. |
| DB-01 | Cloudflare D1 Studio table inventory | D1 e2a1fd81-2709-42ca-8142-9fd69b2477c6 | PASS for inventory only: 21 application tables. No authenticated application write/read round trip or cross-tenant negative test. |
| R2-01 | Read-only Cloudflare GET /accounts/{account_id}/r2/buckets | Account b480ae61b407c6ba187c20329be391f9; Worker deployment cedd271c-3e12-4295-a21b-e9b96dd0b0d3 | BLOCKED: HTTP 403, error 10042, R2 entitlement not enabled. No checkout or subscription activation attempted. Worker architecture discovery shows D1 binding DB, but no R2 binding; logs, traces and previews are disabled. |
| OPS-01 | Authorized Mac worktree inventory | Main checkout 498c1d9782bc93cbadab52796441bec1eb1d7ed7; origin/main e9489284ce38f1916ddbc49d56c25913813aa1a7 | BLOCKED for primary checkout synchronization: 22 commits behind and modified tsconfig.tsbuildinfo. Other PR, Gemini and Paperclip worktrees contain independent local modifications. No reset, clean, pull or overwrite performed. |

Fresh GitHub open-PR search returned ten open PRs: #30 through #21. PR #30, #28 and #29 remain drafts; PR #30 and PR #28 review queries returned no submitted reviews. PR #1 was independently confirmed closed/merged.

Cloudflare architecture discovery was refreshed at 2026-12-21T14:34:04Z. It shows the deployed reel-gen-api Worker connected to D1 and workers.dev, but not R2. The Cloudflare public services page on Dec 21 lists Workers degraded, with D1 and R2 operational as platform services; this public status does not remove the account-specific R2 error 10042. Vercel's official status page reports no incident on Dec 21; the Dec 20 CDN/function incident is resolved. These platform-wide statuses do not explain the Vercel project-specific Account is blocked failure.

The source-level UI and feature requirements remain NOT TESTED unless separately backed by execution evidence: hamburger drawer and keyboard/touch behavior at desktop/tablet/mobile sizes; all navigation/deep-link/back-forward states; connected-provider account chooser and multi-account lifecycle; real Google/Microsoft/OneDrive/SharePoint/Dropbox/Box/S3 authorization; authorized folder browsing/search/pagination/multiselect/recursive import; local file/folder/drag-drop/reference-image flows; arbitrary media/RAW/project/archive/unknown file classification and safe extraction; consented labeled identity fixtures with measured precision/recall and temporal overlap; strict inclusion/exclusion on real footage; authenticated cross-tenant D1 persistence; private R2 object operations; production FFmpeg render with FFprobe plus visual/audio inspection; editing/timeline and durable download; complete route/control state inventory and authenticated browser E2E.

No reproducible new application-code defect was established in this run, so no overlapping code patch was created. The only change in this iteration is this versioned evidence/traceability update. Release remains NO-GO.


## Fresh scheduled QA reconciliation (2026-12-21 22:03 IST)

This entry records a read-only recheck against the live repository, provider APIs, and authorized Mac. It does not change any product acceptance result by implication.

| Gate | Evidence | SHA / deployment | Result |
|---|---|---|---|
| GitHub main | Repository default branch metadata and current PR inventory | main `e9489284ce38f1916ddbc49d56c25913813aa1a7` | PASS — current main confirmed; 10 open PRs (#21–#30). |
| PR #30 | Open, draft, mergeable; head is unchanged; no submitted reviews or inline review threads returned | `362dacb52c621d658df3a2e6700b8686b7806ac1` | PASS for state inventory; independent review NOT RECEIVED. |
| PR #1 | Closed and merged | `a61a0bffee95df706fb4661bdb54dced6c24edaa` head | PASS for historical merge state; does not certify current real-world matching. |
| PR #30 CI | Exact-head workflow run [50823899187](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50823899187), job 156853278671; all 27 steps succeeded, including test, typecheck and Next.js production build | `362dacb52c621d658df3a2e6700b8686b7806ac1` | PASS for CI only. Job log still warns checkout@v4 and setup-node@v4 are forced to Node 24; PR #28's separate migration is not integrated. |
| D1 inventory | Read-only D1 Studio sqlite_master table inventory returned 21 application tables | DB `e2a1fd81-2709-42ca-8142-9fd69b2477c6` | PASS for schema inventory only; authenticated round-trip and tenant isolation NOT TESTED. |
| R2 entitlement | Read-only account bucket listing returned HTTP 403, Cloudflare error 10042, “Please enable R2 through the Cloudflare Dashboard.” | Account `b480ae61b407c6ba187c20329be391f9` | BLOCKED — no checkout, subscription or paid action attempted. |
| Vercel project | Project lookup and production deployment listing | Project `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM`; deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z`; source SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc` | BLOCKED for current release: deployment is READY but source is stale versus current main; project metadata says `live: false`. |
| Mac source | Desktop Commander reports Anchits-Mac online. Primary checkout remains 22 commits behind main with modified `tsconfig.tsbuildinfo`; Gemini checkout also has modified build info; Paperclip worktree has modified build info and untracked `node_modules`. | Primary local SHA `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; remote main `e9489284ce38f1916ddbc49d56c25913813aa1a7` | BLOCKED for synchronization; no checkout, pull, reset, clean or worktree removal performed. |
| Production HTTP | Authorized Mac curl: homepage HTTP 200; unauthenticated `/api/state` HTTP 401; Worker `/health` HTTP 302 to Access login. | Existing production deployment above | PASS only for reachability and unauthenticated rejection; browser E2E and authenticated product API remain NOT TESTED. |

Public provider status rechecked on 2026-12-21: Vercel's official page reports no incident today and shows the Dec 20 CDN/function incident resolved ([Vercel status](https://vercel.statuspage.io/)). Cloudflare's official component page lists Workers as degraded and D1/R2 as operational platform components ([Cloudflare services](https://www.cloudflarestatus.com/services)); this does not remove the account-specific R2 entitlement error.

The default-branch QA register remains behind this PR branch's evidence snapshot. Keep this update on the existing PR branch; do not merge or deploy documentation-only evidence. Product gates for provider OAuth/import, labeled subject identity and temporal constraints, authenticated cross-tenant D1 persistence, private R2 object operations, actual production FFmpeg output and FFprobe/visual/audio review, responsive full-route/control browser E2E, and production deployment from an accepted SHA remain NOT TESTED or BLOCKED.
## Fresh scheduled QA reconciliation (2026-12-21 23:03 IST)

This is a read-only reconciliation plus an exact-head CI result discovered after the previous evidence snapshot. No application code, production resources, credentials or customer data were changed.

| Gate | Evidence | SHA / deployment | Result |
|---|---|---|---|
| PR #30 head CI | GitHub Actions run [50847595738](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50847595738), job 156935819576, exact commit event pull_request; job completed success. The job executed setup, shell syntax, conflict-marker check, D1 migration validation, dependency audit, TypeScript, tests and production build. Test log includes strict inclusion/exclusion fail-closed cases, explicit regression that identical color descriptors cannot certify identity, missing exclusion evidence handling, and hosted-upload failure reporting. 27 tests in the displayed Node test process passed, zero failed/skipped; Next.js generated 21/21 static pages. | a60113d01370c3240932ecb56d46faf0c76166cc | PASS for this CI job only. The job still emits Node 20 action deprecation warning for checkout@v4/setup-node@v4. |
| PR #30 review | Fresh review and inline-thread queries returned empty arrays. | PR #30 | NOT RECEIVED; remains draft. |
| PR #1 | Fresh PR search confirms closed and merged on 2026-11-26. Scope was fail-closed consent/reference safeguards; not a completed visual identity engine. | PR #1 | PASS for historical merge state only. |
| PR inventory | Fresh open-PR search returned ten current open PRs, #21–#30. | Repository Anchit-AI-Hustle/reel-gen | PASS for inventory. |
| Vercel project/deployments | Project lookup reports live=false; latest listed production deployment is READY but uses SHA 5af14fc0c70e7beaa453362bdc410ec6683323fc, not current main e9489284ce38f1916ddbc49d56c25913813aa1a7. Four recent deployment records were returned; no newer production deployment of the current main or PR #30 head was observed. | Project prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM; production dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z | BLOCKED for release promotion; READY state alone is not current-source proof. |
| Deployed Worker architecture | Fresh Cloudflare architecture discovery at 2026-12-21T17:33:48Z shows reel-gen-api bound to D1 reel-gen-db and workers.dev. No R2 resource binding was discovered. Worker logs, traces and previews are disabled. | Worker deployment cedd271c-3e12-4295-a21b-e9b96dd0b0d3 | PASS for observed architecture only; no full application API or media pipeline claim. |
| Cloudflare R2 entitlement | Prior fresh account-level R2 list request returned HTTP 403 error 10042. This run's available Cloudflare connector exposes Worker architecture and D1 read tooling but no R2 bucket-list action; entitlement could not be independently re-queried through the connector in this run. | Account b480ae61b407c6ba187c20329be391f9 | BLOCKED on last direct evidence; current recheck unavailable. No checkout/activation attempted. |
| Public provider status | Official Vercel status page says no incidents reported Dec 21; Dec 20 CDN/function incident resolved. Cloudflare official status page says no major incidents, with 3 active minor issues; product page lists D1 and R2 operational. | 2026-12-21 | PASS for public provider status only; does not clear account-level entitlement or Vercel project restrictions. |
| Main acceptance register | Default-branch docs/QA_ACCEPTANCE_GATES.md was fetched and remains the release baseline. New exact-head run evidence is recorded in this PR-branch register, not represented as merged into main. | Main e9489284ce38f1916ddbc49d56c25913813aa1a7 | PASS for retrieval; main is unchanged. |

Product acceptance remains incomplete or untested: real OAuth/provider account linking and recursive imports; all file-type classifications and safe archive extraction; authenticated cross-tenant D1 round trips; private R2 operations; genuine consented identity fixtures with measured precision/recall and temporal overlap; strict real-footage inclusion/exclusion; real MP4 rendering, FFprobe plus visual/audio inspection; responsive route/control browser E2E; edit/download persistence; current-main production deployment. CI fixture tests are not production end-to-end evidence.

No new code patch was warranted by this read-only run. The exact-head CI result is a meaningful change from the previous pending state. Release remains NO-GO.

## Evidence update (2026-12-22 00:03 IST)

| Gate | Test / environment | Exact SHA / deployment | Result and evidence |
|---|---|---|---|
| REL-07 | GitHub Actions exact-head PR workflow | PR #30 head `8d14d42c1b302f256a1adeb49b75f94a117ec083`; run [50859279486](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50859279486), job `156976502697` | PASS: job completed SUCCESS; all 27 recorded workflow steps succeeded. Retrieved job log shows Node test summary 27 passed, 0 failed, 0 skipped; Next.js production build compiled and generated 21/21 static pages. Job still uses checkout@v4 and setup-node@v4 and emits the Node 20 deprecation warning; PR #28's Node 24 correction remains separate and unmerged. This CI result is for the exact PR #30 head, not main or production. |
| OPS-06 | `bash -n setup-cloudflare-and-vercel.sh` on authorized Mac primary checkout | Local HEAD `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; no deployment | PASS for shell syntax only. The actual preflight was not run: the primary checkout is 22 commits behind and has modified `tsconfig.tsbuildinfo`; the script requires a linked `.vercel/project.json`, authenticated Wrangler/Vercel CLIs, and performs remote read checks plus `npm ci`, tests and build. Do not run it in the dirty primary checkout. A clean, correctly linked isolated worktree and intended account authorization are required. |
| OPS-07 | Primary Mac source synchronization | Local HEAD `498c1d9782bc93cbadab52796441bec1eb1d7ed7`; remote main `e9489284ce38f1916ddbc49d56c25913813aa1a7`; QA branch `8d14d42c1b302f256a1adeb49b75f94a117ec083` | BLOCKED for primary checkout update: 22 commits behind, modified `tsconfig.tsbuildinfo`. Read-only remote refs confirm main and QA branch SHAs. No pull, checkout, reset, clean or overwrite. |
| DB-03 | Read-only D1 Studio `sqlite_master` inventory | D1 `e2a1fd81-2709-42ca-8142-9fd69b2477c6` | PASS for schema inventory only: 21 application tables. No writes. Authenticated application round trips and tenant-isolation proof remain NOT TESTED. |
| R2-03 | Read-only Cloudflare GET `/accounts/{account_id}/r2/buckets` | Account `b480ae61b407c6ba187c20329be391f9`; no deployment | BLOCKED: HTTP 403, error 10042, “Please enable R2 through the Cloudflare Dashboard.” No checkout or subscription activation. Current deployed Worker architecture discovery shows D1 binding `DB` but no R2 binding; Worker logs, traces and previews are disabled. |
| PROD-03 | Vercel project and production deployment listing | Project `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM`; deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` | BLOCKED for current-source release: deployment is READY but source SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc` is stale relative to main `e9489284ce38f1916ddbc49d56c25913813aa1a7`. Project metadata reports `live=false`. No current-head deployment or production promotion. |
| PROD-HTTP-03 | Authorized Mac read-only curl to custom domain and Worker health | Existing production deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` | PASS only for homepage HTTP 200 and unauthenticated `/api/state` HTTP 401. Worker `/health` returns HTTP 302 to Cloudflare Access login. Redirect URL/token intentionally omitted. No authenticated browser E2E, upload, rendering or download verified. |
| GOV-03 | PR and review state | PR #30 head `8d14d42c1b302f256a1adeb49b75f94a117ec083` | PR #30 remains OPEN/DRAFT/MERGEABLE; review and review-thread queries returned no submitted reviews/threads. PR #1 is CLOSED/MERGED at `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`. Current open PR inventory is #21–#30 (10 PRs), all returned as draft. |

Public provider status checked 2026-12-22: [Vercel status](https://vercel.statuspage.io/) reports no incident on Dec 21; the Dec 20 CDN/function incident is resolved. [Cloudflare status](https://www.cloudflarestatus.com/services) reports Workers degraded while D1 and R2 are operational at platform level. Platform status does not resolve the account-specific R2 entitlement error. Cloudflare documentation says R2 requires an activated subscription and a billing profile/payment method; no activation or billing action was taken ([R2 pricing](https://developers.cloudflare.com/r2/pricing/), [subscription activation changelog](https://developers.cloudflare.com/changelog/post/2026-11-25-activate-pay-as-you-go-cli-mcp/)).

Product acceptance remains NOT TESTED or BLOCKED for real provider account lifecycle and recursive cloud imports; arbitrary file/archive decoding and safe extraction; consented labeled subject-identity fixtures with measured precision/recall and temporal overlap; strict real-footage inclusion/exclusion; authenticated cross-tenant and cross-session D1 round trips; private R2 operations; production FFmpeg MP4 render with FFprobe and visual/audio inspection; full responsive route/control browser E2E; and current-main production deployment. Synthetic tests, D1 schema inventory, homepage HTTP 200, and Worker health redirects are not application acceptance.


## Fresh scheduled QA reconciliation — 2026-12-22 01:03 IST

| Gate | Evidence | SHA / resource | Result |
|---|---|---|---|
| PR #30 exact-head CI | GitHub Actions run [50870799689](https://github.com/Anchit-AI-Hustle/reel-gen/actions/runs/50870799689), job `157016812064`; completed SUCCESS. All 27 recorded workflow steps passed, including setup, shell syntax, conflict-marker check, D1 migration validation, dependency audit, TypeScript, unit/D1/R2/constraint/reference/FFmpeg tests and Next.js production build. | PR #30 head `434abcafea2f7a3f7151e53247b9d7be07dd0847` | PASS for exact-head CI only. Workflow still uses checkout@v4/setup-node@v4; Node 20 runtime warning remains. |
| PR #30 governance | Fresh PR fetch: OPEN, DRAFT, mergeable, head `434abcafea2f7a3f7151e53247b9d7be07dd0847`, base main `e9489284ce38f1916ddbc49d56c25913813aa1a7`; review list empty. | PR #30 | NOT REVIEWED; no merge. |
| PR inventory | Fresh open PR search returned #21–#30 (10 open PRs). PR #1 independently fetched as CLOSED/MERGED, merge commit `14d88b3b948f9ab3c95ed08313e2c1bc0ee97d84`. Historical PR #1 Codex review comments state review failed due to exhausted code-review usage; this does not change its merged state. | Repository `Anchit-AI-Hustle/reel-gen` | PASS for state inventory only. |
| Main HEAD | Fresh recent-commit query still returns main HEAD `e9489284ce38f1916ddbc49d56c25913813aa1a7` (2026-12-18). | main | No new main commit. |
| D1 inventory | Read-only D1 Studio queried `sqlite_master`; 21 application tables returned. | `reel-gen-db`, `e2a1fd81-2709-42ca-8142-9fd69b2477c6` | PASS for schema existence only; no application round trip or tenant isolation proof. |
| Deployed Worker | Cloudflare architecture discovery `2026-12-21T19:33:49Z`; Worker deployment `cedd271c-3e12-4295-a21b-e9b96dd0b0d3`, version `af6736f4-9b12-4b24-88e3-e8c2cd84972e` at 100%. D1 binding `DB` and workers.dev endpoint discovered; no R2 binding discovered; logs/traces/previews disabled. | `reel-gen-api` | Architecture observation only; not a full app API or media pipeline proof. |
| R2 account entitlement | Fresh read-only GET `/accounts/{account_id}/r2/buckets` returned HTTP 403, error 10042, “Please enable R2 through the Cloudflare Dashboard.” | Account `b480ae61b407c6ba187c20329be391f9` | BLOCKED. No checkout, activation or paid resource creation. |
| Vercel project | Project metadata: `live=false`, SSO protection enabled for all except custom domains; latest production deployment READY. | `prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM` | Project is not marked live. |
| Vercel production source | Deployment `dpl_7AUfkPY3utcf8C382tT2zLDj2a1Z` is READY but source SHA `5af14fc0c70e7beaa453362bdc410ec6683323fc`, not main or PR #30 head. | Production deployment | BLOCKED for current-source release. |
| Cloudflare public status | Official status page checked 2026-12-22: no major incidents, 3 active issues; Workers degraded, D1 and R2 operational at platform level. | [Cloudflare status](https://www.cloudflarestatus.com/services) | Platform status does not resolve account-specific R2 entitlement. |
| Vercel public status | Official status page checked 2026-12-22; Dec 21 Blob API latency/error incident resolved after 14 minutes; Dec 20 CDN/function incident resolved. | [Vercel status](https://vercel.statuspage.io/) | Provider-level status only. |

No reproducible new application-code defect was established in this run. The new CI result is a meaningful confirmation for the existing PR #30 head. Product acceptance remains NOT TESTED/BLOCKED for real provider OAuth and recursive imports, arbitrary file/archive handling, labeled identity matching and temporal metrics, real-footage hard constraints, authenticated cross-tenant D1 round trips, private R2 operations, production FFmpeg rendering and FFprobe/visual/audio inspection, responsive full-control browser E2E, and current-source production deployment. Main branch QA register is still not updated by this PR branch commit; this evidence remains on the existing PR #30 branch. No merge, deployment promotion, billing activation, secrets exposure or destructive operation occurred.
