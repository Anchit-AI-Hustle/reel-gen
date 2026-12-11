import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { appendActivity, readWorkspaceState, writeWorkspaceState } from '@/lib/db/cloudflare-store';
import { ensureGoogleAccessToken } from '@/lib/cloud/google-token';
import { readSession } from '@/lib/session';
import type { MediaAssetRecord, MediaKind } from '@/types/reel-gen';

// Files from a connected Drive are stored as references (id, name, mime, path).
// Bytes are read from Drive on demand, so nothing is copied into this app.

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

const MAX_FILES = 200;

function kindForMime(mimeType: string): MediaKind {
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('image/')) return 'image';
  return 'unknown';
}

function extractFolderId(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const folders = trimmed.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]+)/);
  if (folders) return folders[1];
  const byQuery = trimmed.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (byQuery) return byQuery[1];
  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}

export async function POST(request: Request) {
  const session = readSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in first, then connect Google Drive.' }, { status: 401 });
  }

  let body: { folderUrl?: string; folderId?: string } = {};
  try {
    body = (await request.json()) as { folderUrl?: string; folderId?: string };
  } catch {
    return NextResponse.json({ error: 'Send a folder link.' }, { status: 400 });
  }

  const folderId = body.folderId?.trim() || extractFolderId(body.folderUrl || '') || 'root';

  const state = await readWorkspaceState(session.workspaceId);
  const connections = state.sourceConnections || [];
  const connection = connections.find((c) => c.provider === 'google_drive');
  if (!connection || !connection.encryptedAccessToken) {
    return NextResponse.json(
      { error: 'Google Drive is not connected for this workspace. Connect it on the Drives page.' },
      { status: 404 }
    );
  }

  const tokenResult = await ensureGoogleAccessToken(connection);
  if (!tokenResult.accessToken) {
    connection.status = 'needs_authorization';
    connection.lastError = tokenResult.error;
    connection.updatedAt = new Date().toISOString();
    await writeWorkspaceState(state);
    return NextResponse.json({ error: tokenResult.error }, { status: 401 });
  }
  if (tokenResult.refreshed) {
    connection.updatedAt = new Date().toISOString();
  }

  const q = folderId === 'root'
    ? 'trashed = false'
    : `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`;
  const driveUrl = new URL('https://www.googleapis.com/drive/v3/files');
  driveUrl.searchParams.set('q', q);
  driveUrl.searchParams.set('pageSize', String(MAX_FILES));
  driveUrl.searchParams.set('orderBy', 'modifiedTime desc');
  driveUrl.searchParams.set('fields', 'files(id,name,mimeType,size,modifiedTime,webViewLink)');
  driveUrl.searchParams.set('supportsAllDrives', 'true');
  driveUrl.searchParams.set('includeItemsFromAllDrives', 'true');

  const res = await fetch(driveUrl.toString(), {
    headers: { authorization: `Bearer ${tokenResult.accessToken}`, accept: 'application/json' },
  });
  const payload = (await res.json()) as { files?: DriveFile[]; error?: { message?: string } };
  if (!res.ok) {
    const message = payload.error?.message || `Google Drive returned HTTP ${res.status}`;
    connection.status = res.status === 401 ? 'needs_authorization' : connection.status;
    connection.lastError = message;
    connection.updatedAt = new Date().toISOString();
    await writeWorkspaceState(state);
    return NextResponse.json({ error: message }, { status: res.status === 401 ? 401 : 502 });
  }

  const driveFiles = (payload.files || []).filter((f) => f.mimeType !== 'application/vnd.google-apps.folder');
  const now = new Date().toISOString();
  const added: MediaAssetRecord[] = [];
  let skipped = 0;

  for (const file of driveFiles) {
    const existing = state.media.find((m) => m.driveFileId === file.id);
    if (existing) {
      skipped += 1;
      continue;
    }
    const kind = kindForMime(file.mimeType);
    const asset: MediaAssetRecord = {
      id: crypto.randomUUID(),
      workspaceId: session.workspaceId,
      projectId: null,
      shootId: null,
      fileName: file.name,
      relativePath: `Drive/${file.name}`,
      mimeType: file.mimeType,
      kind,
      decodable: kind === 'video' || kind === 'audio',
      sizeBytes: file.size ? Number(file.size) : 0,
      sha256: '',
      storagePath: '',
      previewUrl: `/api/media/drive-file/${crypto.randomUUID()}`,
      thumbnailUrl: null,
      sourceProvider: 'google_drive',
      driveFileId: file.id,
      driveProvider: 'google_drive',
      driveFolderPath: folderId === 'root' ? 'My Drive' : folderId,
      webViewLink: file.webViewLink || null,
      captureTimestamp: file.modifiedTime || null,
      cameraLabel: null,
      locationLabel: null,
      shootName: null,
      availabilityStatus: 'ready',
      probe: null,
      segments: [],
      createdAt: now,
    };
    // The preview URL has to address this asset, so build it from the asset id.
    asset.previewUrl = `/api/media/drive-file/${asset.id}`;
    state.media.push(asset);
    added.push(asset);
  }

  connection.status = 'connected';
  connection.lastError = null;
  connection.lastSyncedAt = now;
  connection.updatedAt = now;
  if (added.length > 0) {
    appendActivity(
      state,
      'Added files from Google Drive',
      `${added.length} file(s) referenced from ${connection.accountEmail || 'Google Drive'}`
    );
  }
  await writeWorkspaceState(state);

  return NextResponse.json({
    account: connection.accountEmail,
    folderId,
    added: added.length,
    skipped,
    assets: added,
  });
}
