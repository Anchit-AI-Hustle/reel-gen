// Durable JSON document store.
//
// The app runs on Cloudflare Workers, where the filesystem is read-only, so the
// original file-backed store could not persist anything in production. Documents
// now live in Cloudflare D1 (binding `DB`, table `json_docs`) and fall back to a
// local JSON file only when no D1 binding is present, so `next dev` and the unit
// tests keep working without Cloudflare.

import fs from 'node:fs';
import path from 'node:path';
import { getCloudflareContext } from '@opennextjs/cloudflare';

interface D1PreparedLike {
  bind: (...values: unknown[]) => D1PreparedLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<unknown>;
}

export interface D1Like {
  prepare: (sql: string) => D1PreparedLike;
}

let cachedBinding: D1Like | null | undefined;

function looksLikeD1(value: unknown): value is D1Like {
  return Boolean(value) && typeof (value as D1Like).prepare === 'function';
}

/**
 * Resolves the D1 binding. OpenNext only copies string env vars into
 * process.env, so object bindings have to come from the Cloudflare context.
 */
export async function getD1(): Promise<D1Like | null> {
  if (cachedBinding !== undefined) return cachedBinding;

  // Set by worker-entry.ts on every request; this is the binding source that does
  // not depend on OpenNext's async context being present in the current call chain.
  const fromWorkerEntry = (globalThis as unknown as { __REELGEN_BINDINGS__?: { DB?: unknown } })
    .__REELGEN_BINDINGS__?.DB;
  if (looksLikeD1(fromWorkerEntry)) {
    cachedBinding = fromWorkerEntry;
    return cachedBinding;
  }

  const fromEnv = (process.env as unknown as { DB?: unknown }).DB;
  if (looksLikeD1(fromEnv)) {
    cachedBinding = fromEnv;
    return cachedBinding;
  }

  try {
    const ctx = (await getCloudflareContext({ async: true })) as { env?: { DB?: unknown } } | undefined;
    const binding = ctx?.env?.DB;
    if (looksLikeD1(binding)) {
      cachedBinding = binding;
      return cachedBinding;
    }
  } catch {
    // Not running on Cloudflare (local dev, unit tests, build step).
  }

  // Deliberately not cached: a null here usually means the Cloudflare context was
  // not ready yet (it can be undefined during a cold start right after a deploy).
  // Caching that would pin the isolate to the filesystem fallback for its whole
  // life and 500 every request it serves, so only a positive binding is remembered.
  return null;
}

export async function hasDurableStore(): Promise<boolean> {
  return (await getD1()) !== null;
}

function looksLikeR2Bucket(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const bucket = value as { put?: unknown; get?: unknown; delete?: unknown };
  return typeof bucket.put === 'function'
    && typeof bucket.get === 'function'
    && typeof bucket.delete === 'function';
}

/**
 * Detects only whether an R2 binding is available to this Worker request.
 * This is a configuration check, not proof that object operations succeed.
 */
export async function hasR2Store(): Promise<boolean> {
  const fromWorkerEntry = (
    globalThis as unknown as { __REELGEN_BINDINGS__?: { MEDIA_BUCKET?: unknown } }
  ).__REELGEN_BINDINGS__?.MEDIA_BUCKET;
  if (looksLikeR2Bucket(fromWorkerEntry)) return true;

  const fromEnv = (process.env as unknown as { MEDIA_BUCKET?: unknown }).MEDIA_BUCKET;
  if (looksLikeR2Bucket(fromEnv)) return true;

  try {
    const ctx = (await getCloudflareContext({ async: true })) as
      | { env?: { MEDIA_BUCKET?: unknown } }
      | undefined;
    return looksLikeR2Bucket(ctx?.env?.MEDIA_BUCKET);
  } catch {
    return false;
  }
}

function localDir(): string {
  return process.env.REEL_GEN_DATA_DIR || path.join(process.cwd(), '.reel-gen-data');
}

function localPath(key: string): string {
  const safe = key.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(localDir(), 'docs', `${safe}.json`);
}

export async function readDoc<T>(key: string): Promise<T | null> {
  const db = await getD1();
  if (db) {
    const row = await db
      .prepare('SELECT body FROM json_docs WHERE key = ?')
      .bind(key)
      .first<{ body: string }>();
    if (!row?.body) return null;
    try {
      return JSON.parse(row.body) as T;
    } catch {
      return null;
    }
  }

  const file = localPath(key);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

export async function writeDoc(key: string, value: unknown): Promise<void> {
  const body = JSON.stringify(value);
  const db = await getD1();
  if (db) {
    await db
      .prepare(
        `INSERT INTO json_docs (key, body, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`
      )
      .bind(key, body, new Date().toISOString())
      .run();
    return;
  }

  const file = localPath(key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, file);
}

export async function deleteDoc(key: string): Promise<void> {
  const db = await getD1();
  if (db) {
    await db.prepare('DELETE FROM json_docs WHERE key = ?').bind(key).run();
    return;
  }
  const file = localPath(key);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}
