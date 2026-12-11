import { NextResponse } from 'next/server';
import { ensureGoogleAccessToken } from '@/lib/cloud/google-token';
import { readWorkspaceState, writeWorkspaceState } from '@/lib/db/cloudflare-store';
import { readSession } from '@/lib/session';

// Streams a referenced Drive file straight from Google to the browser. No copy is kept.

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const { assetId } = await context.params;
  const session = readSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  const state = await readWorkspaceState(session.workspaceId);
  const asset = state.media.find((m) => m.id === assetId);
  if (!asset || !asset.driveFileId) {
    return NextResponse.json({ error: 'No Drive file for this asset.' }, { status: 404 });
  }

  const connection = (state.sourceConnections || []).find((c) => c.provider === 'google_drive');
  if (!connection || !connection.encryptedAccessToken) {
    return NextResponse.json({ error: 'Google Drive is not connected.' }, { status: 404 });
  }

  const tokenResult = await ensureGoogleAccessToken(connection);
  if (!tokenResult.accessToken) {
    await writeWorkspaceState(state);
    return NextResponse.json({ error: tokenResult.error }, { status: 401 });
  }
  if (tokenResult.refreshed) {
    connection.updatedAt = new Date().toISOString();
    await writeWorkspaceState(state);
  }

  const driveUrl = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(asset.driveFileId)}`);
  driveUrl.searchParams.set('alt', 'media');
  driveUrl.searchParams.set('supportsAllDrives', 'true');

  const range = request.headers.get('range');
  const headers: Record<string, string> = { authorization: `Bearer ${tokenResult.accessToken}` };
  if (range) headers.range = range;

  const res = await fetch(driveUrl.toString(), { headers });
  if (!res.ok && res.status !== 206) {
    return NextResponse.json(
      { error: `Google Drive returned HTTP ${res.status} for this file.` },
      { status: res.status === 401 ? 401 : 502 }
    );
  }

  const outHeaders = new Headers();
  outHeaders.set('content-type', res.headers.get('content-type') || asset.mimeType || 'application/octet-stream');
  const contentLength = res.headers.get('content-length');
  if (contentLength) outHeaders.set('content-length', contentLength);
  const contentRange = res.headers.get('content-range');
  if (contentRange) outHeaders.set('content-range', contentRange);
  outHeaders.set('accept-ranges', 'bytes');
  outHeaders.set('cache-control', 'private, max-age=300');

  return new Response(res.body, { status: res.status === 206 ? 206 : 200, headers: outHeaders });
}
