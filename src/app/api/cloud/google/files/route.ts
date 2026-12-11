import { NextResponse } from 'next/server';
import { decryptSensitivePayload, encryptSensitivePayload } from '@/lib/auth';
import {
  readWorkspaceState,
  writeWorkspaceState,
} from '@/lib/db/cloudflare-store';
import { readSession } from '@/lib/session';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  expiresAt: string;
  refreshToken: string | null;
} | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  if (!clientId || !clientSecret) return null;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok || !data.access_token) return null;
  const expiresIn = Number(data.expires_in || 0);
  return {
    accessToken: String(data.access_token),
    expiresAt: expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000).toISOString() : new Date().toISOString(),
    refreshToken: data.refresh_token ? String(data.refresh_token) : null,
  };
}

export async function GET(request: Request) {
  const session = readSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in first, then connect Google Drive.' }, { status: 401 });
  }

  const url = new URL(request.url);
  const folderId = url.searchParams.get('folderId') || 'root';
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 25), 1), 100);

  const state = await readWorkspaceState(session.workspaceId);
  const connections = state.sourceConnections || [];
  const idx = connections.findIndex((c) => c.provider === 'google_drive');
  if (idx < 0 || !connections[idx].encryptedAccessToken) {
    return NextResponse.json({ error: 'Google Drive is not connected for this workspace.' }, { status: 404 });
  }

  const connection = connections[idx];
  let accessToken = decryptSensitivePayload(connection.encryptedAccessToken!);
  const expiresAt = connection.tokenExpiresAt ? Date.parse(connection.tokenExpiresAt) : 0;
  let refreshed: Awaited<ReturnType<typeof refreshAccessToken>> = null;

  if (!expiresAt || expiresAt - Date.now() < 60_000) {
    if (!connection.encryptedRefreshToken) {
      return NextResponse.json(
        { error: 'Google Drive access expired and there is no refresh token. Reconnect Drive.' },
        { status: 401 }
      );
    }
    refreshed = await refreshAccessToken(decryptSensitivePayload(connection.encryptedRefreshToken));
    if (!refreshed) {
      connection.status = 'needs_authorization';
      connection.lastError = 'Google refresh token was rejected. Reconnect Drive.';
      connection.updatedAt = new Date().toISOString();
      await writeWorkspaceState(state);
      return NextResponse.json({ error: connection.lastError }, { status: 401 });
    }
    accessToken = refreshed.accessToken;
  }

  const q = folderId === 'root'
    ? 'trashed = false'
    : `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`;
  const driveUrl = new URL('https://www.googleapis.com/drive/v3/files');
  driveUrl.searchParams.set('q', q);
  driveUrl.searchParams.set('pageSize', String(limit));
  driveUrl.searchParams.set('orderBy', 'modifiedTime desc');
  driveUrl.searchParams.set('fields', 'files(id,name,mimeType,size,modifiedTime,webViewLink)');
  driveUrl.searchParams.set('supportsAllDrives', 'true');
  driveUrl.searchParams.set('includeItemsFromAllDrives', 'true');

  const res = await fetch(driveUrl.toString(), {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  const payload = (await res.json()) as { files?: DriveFile[]; error?: { message?: string } };

  if (!res.ok) {
    const message = payload.error?.message || `Google Drive returned HTTP ${res.status}`;
    if (res.status === 401) {
      connection.status = 'needs_authorization';
      connection.lastError = message;
      connection.updatedAt = new Date().toISOString();
      await writeWorkspaceState(state);
    }
    return NextResponse.json({ error: message }, { status: res.status === 401 ? 401 : 502 });
  }

  if (refreshed) {
    connection.encryptedAccessToken = encryptSensitivePayload(refreshed.accessToken);
    connection.tokenExpiresAt = refreshed.expiresAt;
    if (refreshed.refreshToken) {
      connection.encryptedRefreshToken = encryptSensitivePayload(refreshed.refreshToken);
    }
  }
  connection.status = 'connected';
  connection.lastError = null;
  connection.lastSyncedAt = new Date().toISOString();
  connection.updatedAt = new Date().toISOString();
  await writeWorkspaceState(state);

  const files = (payload.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: f.size ? Number(f.size) : null,
    modifiedTime: f.modifiedTime || null,
    webViewLink: f.webViewLink || null,
  }));

  return NextResponse.json({
    account: connection.accountEmail,
    folderId,
    count: files.length,
    files,
  });
}
