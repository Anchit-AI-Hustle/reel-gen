import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ActivityEventRecord,
  MediaAssetRecord,
  ProcessingJobRecord,
  ProjectRecord,
  RenderArtifactRecord,
  SourceConnectionRecord,
} from '@/types/reel-gen';
import { createWorkspaceClaimSignature } from '@/cloudflare/auth';
import { hasDurableStore, hasR2Store, readDoc, writeDoc } from '@/lib/db/docs';

export interface WorkspaceStoreState {
  workspaceId: string;
  projects: ProjectRecord[];
  media: MediaAssetRecord[];
  jobs: ProcessingJobRecord[];
  artifacts: RenderArtifactRecord[];
  activity: ActivityEventRecord[];
  sourceConnections?: SourceConnectionRecord[];
  settings: {
    workspaceName: string;
    defaultDurationSec: number;
    defaultAspectRatio: '9:16' | '16:9' | '1:1';
    defaultResolution: '720p' | '1080p';
    biometricRetentionHours: number;
    brandText: string;
  };
}

export interface CloudflareStatusInfo {
  mode:
    | 'cloudflare_d1_connected_r2_unavailable'
    | 'cloudflare_d1_connected_r2_bound_unverified'
    | 'cloudflare_worker_configured_unverified'
    | 'local_durable_fallback';
  configured: boolean;
  d1Connected: boolean;
  r2Bound: boolean;
  r2Verified: boolean;
  provider: string;
  workerApiUrl: string | null;
  d1DatabaseName: string;
  r2BucketName: string;
  detail: string;
}

export function validateCloudflareWorkerUrl(urlString: string): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'CLOUDFLARE_DB_API_URL must use HTTPS.' };
    }
    const host = parsed.hostname.toLowerCase();
    const allowed = host.endsWith('.workers.dev') || host.includes('reel-gen');
    if (!allowed) {
      return {
        valid: false,
        reason: 'CLOUDFLARE_DB_API_URL must point to your Cloudflare Worker endpoint.',
      };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'Malformed CLOUDFLARE_DB_API_URL.' };
  }
}

export async function getDatabaseStatus(): Promise<CloudflareStatusInfo> {
  if (await hasDurableStore()) {
    const r2Bound = await hasR2Store();
    return {
      mode: r2Bound
        ? 'cloudflare_d1_connected_r2_bound_unverified'
        : 'cloudflare_d1_connected_r2_unavailable',
      configured: true,
      d1Connected: true,
      r2Bound,
      // A binding proves configuration only. No object read/write probe is run here.
      r2Verified: false,
      provider: r2Bound
        ? 'Cloudflare D1 + R2 binding (R2 access unverified)'
        : 'Cloudflare D1 (R2 media storage unavailable)',
      workerApiUrl: null,
      d1DatabaseName: 'reel-gen-db',
      r2BucketName: r2Bound ? (process.env.CLOUDFLARE_R2_BUCKET || 'reel-gen-media') : '',
      detail: r2Bound
        ? 'Cloudflare D1 is connected and a MEDIA_BUCKET binding is present. R2 object access has not been verified; uploads and renders must not be marked operational until a real storage check passes.'
        : 'Cloudflare D1 is connected. The application Worker has no MEDIA_BUCKET binding, so R2 media uploads and renders are unavailable. A configured bucket name alone does not prove R2 activation or access.',
    };
  }

  const apiUrl = process.env.CLOUDFLARE_DB_API_URL || '';
  const apiToken = process.env.CLOUDFLARE_DB_API_TOKEN || '';
  const r2Bucket = process.env.CLOUDFLARE_R2_BUCKET || 'reel-gen-media';

  if (!apiUrl || !apiToken) {
    return {
      mode: 'local_durable_fallback',
      configured: false,
      d1Connected: false,
      r2Bound: false,
      r2Verified: false,
      provider: 'Cloudflare D1 + Workers + R2',
      workerApiUrl: null,
      d1DatabaseName: 'reel-gen-db',
      r2BucketName: r2Bucket,
      detail:
        'Cloudflare Worker API (CLOUDFLARE_DB_API_URL / CLOUDFLARE_DB_API_TOKEN) is not configured yet. Using durable local storage until Cloudflare D1 and R2 are provisioned.',
    };
  }

  const check = validateCloudflareWorkerUrl(apiUrl);
  if (!check.valid) {
    return {
      mode: 'local_durable_fallback',
      configured: false,
      d1Connected: false,
      r2Bound: false,
      r2Verified: false,
      provider: 'Cloudflare D1 + Workers + R2',
      workerApiUrl: null,
      d1DatabaseName: 'reel-gen-db',
      r2BucketName: r2Bucket,
      detail: check.reason || 'Invalid CLOUDFLARE_DB_API_URL.',
    };
  }

  return {
    mode: 'cloudflare_worker_configured_unverified',
    configured: true,
    d1Connected: false,
    r2Bound: false,
    r2Verified: false,
    provider: 'Cloudflare Worker (configuration present; capabilities unverified)',
    workerApiUrl: apiUrl,
    d1DatabaseName: 'reel-gen-db',
    r2BucketName: r2Bucket,
    detail: 'Cloudflare Worker URL and token are configured (' + apiUrl + '), but D1 and R2 capabilities have not been verified. Do not report media storage or rendering as connected based on configuration alone.',
  };
}

export async function callCloudflareWorker(params: {
  path: string;
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  workspaceId: string;
  actorId?: string;
  body?: unknown;
}): Promise<Response | null> {
  const status = await getDatabaseStatus();
  if (!status.configured || !status.workerApiUrl) return null;

  const token = process.env.CLOUDFLARE_DB_API_TOKEN!;
  const secret = process.env.AUTH_SECRET || token;
  const actorId = params.actorId || 'studio-owner';
  const ts = Date.now();
  const sig = await createWorkspaceClaimSignature({
    secret,
    workspaceId: params.workspaceId,
    actorId,
    timestampMs: ts,
  });

  const targetUrl = `${status.workerApiUrl.replace(/\/+$/, '')}${params.path}`;
  return fetch(targetUrl, {
    method: params.method || 'GET',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'x-reelgen-workspace': params.workspaceId,
      'x-reelgen-actor': actorId,
      'x-reelgen-ts': String(ts),
      'x-reelgen-sig': sig,
    },
    body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
  });
}

export function getDataDir(): string {
  const base = process.env.REEL_GEN_DATA_DIR || path.join(process.cwd(), '.reel-gen-data');
  fs.mkdirSync(base, { recursive: true });
  fs.mkdirSync(path.join(base, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(base, 'references'), { recursive: true });
  fs.mkdirSync(path.join(base, 'renders'), { recursive: true });
  fs.mkdirSync(path.join(base, 'thumbnails'), { recursive: true });
  return base;
}

function stateDocKey(workspaceId: string): string {
  const safeId = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `workspace:${safeId}`;
}

function createInitialState(workspaceId: string): WorkspaceStoreState {
  return {
    workspaceId,
    projects: [],
    media: [],
    jobs: [],
    artifacts: [],
    activity: [],
    settings: {
      workspaceName: 'Default Studio Workspace',
      defaultDurationSec: 30,
      defaultAspectRatio: '9:16',
      defaultResolution: '1080p',
      biometricRetentionHours: 24,
      brandText: 'Reel Gen Studio',
    },
  };
}

export async function readWorkspaceState(workspaceId = 'default-workspace'): Promise<WorkspaceStoreState> {
  const stored = await readDoc<WorkspaceStoreState>(stateDocKey(workspaceId));
  if (!stored) {
    const initial = createInitialState(workspaceId);
    await writeWorkspaceState(initial);
    return initial;
  }
  return { ...createInitialState(workspaceId), ...stored };
}

export async function writeWorkspaceState(state: WorkspaceStoreState): Promise<void> {
  await writeDoc(stateDocKey(state.workspaceId), state);
}

export function appendActivity(
  state: WorkspaceStoreState,
  action: string,
  detail: string,
  projectId: string | null = null
): ActivityEventRecord {
  const event: ActivityEventRecord = {
    id: crypto.randomUUID(),
    workspaceId: state.workspaceId,
    projectId,
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  state.activity.unshift(event);
  if (state.activity.length > 200) {
    state.activity = state.activity.slice(0, 200);
  }
  return event;
}
