// Access-token handling for a workspace's Google Drive connection.

import { decryptSensitivePayload, encryptSensitivePayload } from '@/lib/auth';
import type { SourceConnectionRecord } from '@/types/reel-gen';

export interface TokenRefreshResult {
  accessToken: string | null;
  refreshed: boolean;
  error: string | null;
}

export async function refreshGoogleToken(refreshToken: string): Promise<{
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

/**
 * Returns a usable access token for the connection, refreshing and writing the
 * new tokens back onto the connection record when it is close to expiry.
 */
export async function ensureGoogleAccessToken(connection: SourceConnectionRecord): Promise<TokenRefreshResult> {
  if (!connection.encryptedAccessToken) {
    return { accessToken: null, refreshed: false, error: 'Google Drive has no stored token. Reconnect it.' };
  }
  const expiresAt = connection.tokenExpiresAt ? Date.parse(connection.tokenExpiresAt) : 0;
  const accessToken = decryptSensitivePayload(connection.encryptedAccessToken);

  if (expiresAt && expiresAt - Date.now() > 60_000) {
    return { accessToken, refreshed: false, error: null };
  }
  if (!connection.encryptedRefreshToken) {
    return { accessToken: null, refreshed: false, error: 'Google Drive access expired. Reconnect it.' };
  }

  const refreshed = await refreshGoogleToken(decryptSensitivePayload(connection.encryptedRefreshToken));
  if (!refreshed) {
    return { accessToken: null, refreshed: false, error: 'Google rejected the refresh token. Reconnect Drive.' };
  }
  connection.encryptedAccessToken = encryptSensitivePayload(refreshed.accessToken);
  connection.tokenExpiresAt = refreshed.expiresAt;
  if (refreshed.refreshToken) {
    connection.encryptedRefreshToken = encryptSensitivePayload(refreshed.refreshToken);
  }
  return { accessToken: refreshed.accessToken, refreshed: true, error: null };
}
