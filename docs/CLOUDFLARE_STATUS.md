# Cloudflare backend migration (24 Nov 2026)

Cloudflare account: The Tandon Group (b480ae61b407c6ba187c20329be391f9)
D1 database: reel-gen-db (e2a1fd81-2709-42ca-8142-9fd69b2477c6), region APAC
D1 binding: DB
Worker: reel-gen-api (https://reel-gen-api.anchit-tandon.workers.dev)
Production frontend: https://reel-gen.anchit-tandon.com
Vercel project: prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM

## Confirmed actions
- D1 database created using the connected Cloudflare account.
- Core SQLite/D1 schema applied and read back (migration 0001_core).
- Read-only health Worker deployed and bound to DB.
- Vercel project framework changed to nextjs; incorrect output directory override cleared.
- Non-secret Cloudflare account/database/Worker URL variables configured in Vercel.

## Blockers and security gates
- R2 is NOT enabled: Cloudflare rejects bucket creation with HTTP 403 code 10042, "Please enable R2 through the Cloudflare Dashboard."
- Enabling R2 requires the account owner to review its dashboard checkout, which can include billing beyond the free allowance. This must not be automated without payment approval.
- Media upload and MP4 exports MUST NOT claim production readiness until an R2 bucket (or another explicitly approved durable storage provider) is operational.
- The current Worker only exposes /health. Authentication and authorized CRUD are not deployed.
- The existing Next.js app still uses local filesystem persistence and Neon-specific code. Environment variables alone do NOT migrate the app.
- Reference-image/person matching requires consent-aware processing, R2 media storage, QA, and actual visual E2E tests.
- The local Mac device was offline when checked. Save source at /Users/anchittandon/reel-gen only after reconnect and verification.

## Account owner action
Visit https://dash.cloudflare.com/?to=/:account/r2/overview and review R2 activation/checkout. Do not enable paid usage or billing without explicit approval. After activation, create private bucket reel-gen-media, bind as MEDIA_BUCKET, and implement protected upload/download endpoints with quotas.

## Required development sequence
1. Replace PostgreSQL/Neon repositories and migrations with Cloudflare D1-compatible code.
2. Implement authenticated Worker CRUD; enforce user/workspace authorization independently of CORS.
3. Update Vercel server routes to use a secure Worker service token; do not expose tokens client-side.
4. Add R2 private storage with consent-based retention for images/videos and signed access.
5. Move FFmpeg to a real, authorized background compute worker; Vercel ephemeral filesystem is not durable.
6. Test full create -> media ingest -> reference selection -> generate -> preview -> MP4 download flow.
7. Run CI and human-verified browser E2E; do not mark features verified without evidence.

## Cost restrictions
Use only free-tier/open-source components and stop at any billing or paid-service activation boundary. Cloudflare R2 free allowance is not the same as guaranteed zero cost.

## Update (11 Dec 2026): D1-backed state, Google sign-in and Drive

- Workspace state, accounts and cloud-drive connections are now stored in Cloudflare D1 (`reel-gen-db`, table `json_docs`) through `src/lib/db/docs.ts`. The filesystem store was the reason `/api/state` returned 500 on Workers.
- The app deploys from this repo with `npx opennextjs-cloudflare build && npx wrangler deploy`; `wrangler.jsonc` declares the D1 binding, `nodejs_compat` and the assets binding. The previous root `wrangler.toml` (the read-only `reel-gen-api` stub) is now `wrangler.api.toml`.
- Google sign-in and Drive connection share one OAuth consent: `GET /api/auth/google/start` and `/api/auth/google/callback` create the session and save the Drive connection; `GET /api/cloud/google/files` lists Drive files and refreshes the access token.
- Required Worker secrets: `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET`, `ENCRYPTION_KEY`. `GOOGLE_CLIENT_ID` and `APP_URL` are plain vars in `wrangler.jsonc`.
- R2 is still not enabled, so media uploads and MP4 renders remain blocked; sign-in, Drive connection and Drive file listing do not depend on R2.

## 11 Dec, later: adding files from a connected drive

Reported: adding files from a connected drive did not work. Reproduced on the live
domain with a throwaway account.

- `POST /api/media/upload` returned 500. The handler writes to the local filesystem and
  runs ffprobe, neither of which exists on Workers. It now returns 503 with a plain
  message telling the user to add footage from a connected drive instead.
- The Drives page only listed files and the Create page's "Paste cloud link" box had no
  action behind it, so there was no way to bring a drive file into a project at all.

Fix (references, not copies, so no storage is needed):

- `POST /api/media/import-drive` lists a Drive folder with the refreshed token and adds
  each file as a workspace media asset carrying the Drive file id, name, mime type,
  folder id and web link. Nothing is copied.
- `GET /api/media/drive-file/[assetId]` streams a referenced file from Drive on demand,
  with Range support, so preview and playback work without local storage.
- Create page: "Add files from this folder" button beside the link box; added files land
  in the footage strip and are selected like uploads.
- `src/lib/cloud/google-token.ts` holds the shared access-token refresh.

Still open: rendering needs the bytes in the renderer, and there is no storage for
rendered output, so generation from these references fails until R2 is enabled.

## 11 Dec: session signing secret

`src/lib/auth.ts` signs the session cookie with `BETTER_AUTH_SECRET` and falls back
to the literal `reel-gen-local-session-secret` when it is unset. With the fallback
live, anyone reading this repo could mint a cookie for any user id; that was
confirmed against the deployed app. `BETTER_AUTH_SECRET` is now set as a Worker
secret, so the fallback no longer validates, and Google sign-in was re-run end to
end to confirm sessions still work.

Follow-up worth doing in code: drop the fallback so a missing secret fails closed
instead of silently using a public string.
