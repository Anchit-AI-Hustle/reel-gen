import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { encryptSensitivePayload } from '@/lib/auth';
import {
  appendActivity,
  readWorkspaceState,
  writeWorkspaceState,
} from '@/lib/db/cloudflare-store';
import { readDoc, writeDoc } from '@/lib/db/docs';
import { createSignedSessionToken } from '@/lib/auth';
import {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyOAuthState,
  workspaceIdForGoogleSubject,
} from '@/lib/session';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  workspaceId: string;
  passwordHash: string;
  provider?: 'password' | 'google';
  googleSubject?: string | null;
  createdAt: string;
}

const USERS_DOC_KEY = 'users';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function appUrl(request: Request): string {
  return (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, '');
}

function back(request: Request, path: string, params: Record<string, string>) {
  const url = new URL(path, appUrl(request));
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_STATE_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieHeader = request.headers.get('cookie') || '';
  const stateMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${OAUTH_STATE_COOKIE}=([^;]+)`));
  const rawState = stateMatch ? decodeURIComponent(stateMatch[1]) : null;
  const stored = verifyOAuthState(rawState);

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return back(request, '/drives', {
      error: `Google sign-in was cancelled: ${url.searchParams.get('error_description') || oauthError}`,
    });
  }

  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  if (!returnedState || !stored || !safeEqual(stored.state, returnedState)) {
    const res = NextResponse.json(
      { error: 'Invalid or missing OAuth state parameter.' },
      { status: 403 }
    );
    res.cookies.set(OAUTH_STATE_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
    return res;
  }

  if (!code) {
    return back(request, '/drives', {
      error: 'Google sign-in could not be verified. Please try again.',
    });
  }

  const [next, codeVerifier, redirectUri] = stored.next.split('|');
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  if (!clientId || !clientSecret) {
    return back(request, '/drives', {
      error: 'Google sign-in is not configured on the server yet.',
    });
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
        code_verifier: codeVerifier,
      }).toString(),
    });
    const tokenData = (await tokenRes.json()) as Record<string, unknown>;
    if (!tokenRes.ok || !tokenData.access_token) {
      const detail = String(tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`);
      return back(request, '/drives', { error: `Google sign-in failed: ${detail}` });
    }

    const accessToken = String(tokenData.access_token);
    const refreshToken = tokenData.refresh_token ? String(tokenData.refresh_token) : null;
    const expiresIn = Number(tokenData.expires_in || 0);
    const grantedScopes = typeof tokenData.scope === 'string' ? tokenData.scope.split(/\s+/).filter(Boolean) : [];

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
    });
    const profile = (await profileRes.json()) as Record<string, unknown>;
    if (!profileRes.ok || !profile.sub || !profile.email) {
      return back(request, '/drives', { error: 'Google did not return an account identity. Please try again.' });
    }

    const subject = String(profile.sub);
    const email = String(profile.email).toLowerCase();
    const name = String(profile.name || email.split('@')[0]);
    const workspaceId = workspaceIdForGoogleSubject(subject);

    const users = (await readDoc<StoredUser[]>(USERS_DOC_KEY)) || [];
    let user = users.find((u) => u.googleSubject === subject || u.email === email);
    if (!user) {
      user = {
        id: crypto.randomUUID(),
        email,
        name,
        workspaceId,
        passwordHash: '',
        provider: 'google',
        googleSubject: subject,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
    } else {
      user.googleSubject = subject;
      user.name = user.name || name;
      if (user.provider !== 'password') user.provider = 'google';
    }
    await writeDoc(USERS_DOC_KEY, users);

    let driveConnected = false;
    if (grantedScopes.includes(DRIVE_SCOPE) || grantedScopes.includes('https://www.googleapis.com/auth/drive')) {
      const state = await readWorkspaceState(workspaceId);
      const connections = state.sourceConnections || [];
      const now = new Date().toISOString();
      const existingIdx = connections.findIndex((c) => c.provider === 'google_drive');
      const record = {
        id: existingIdx >= 0 ? connections[existingIdx].id : crypto.randomUUID(),
        workspaceId,
        provider: 'google_drive' as const,
        accountEmail: email,
        accountLabel: name,
        status: 'connected' as const,
        encryptedAccessToken: encryptSensitivePayload(accessToken),
        encryptedRefreshToken: refreshToken
          ? encryptSensitivePayload(refreshToken)
          : existingIdx >= 0
            ? connections[existingIdx].encryptedRefreshToken
            : null,
        tokenExpiresAt: expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
        scopes: grantedScopes,
        lastSyncedAt: now,
        lastError: null,
        createdAt: existingIdx >= 0 ? connections[existingIdx].createdAt : now,
        updatedAt: now,
      };
      if (existingIdx >= 0) connections[existingIdx] = record;
      else connections.unshift(record);
      state.sourceConnections = connections;
      appendActivity(state, 'Cloud drive connected', `Connected Google Drive (${email}) via Google sign-in`);
      await writeWorkspaceState(state);
      driveConnected = true;
    }

    const token = createSignedSessionToken({ userId: user.id, workspaceId, email });
    const target = back(
      request,
      next || '/drives',
      driveConnected
        ? { connected: 'google_drive', account: email }
        : { error: 'Signed in, but Google Drive access was not granted. Connect Drive again to allow file listing.' }
    );
    target.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(7 * 24 * 60 * 60));
    return target;
  } catch (err: any) {
    return back(request, '/drives', {
      error: err?.message || 'Google sign-in failed unexpectedly.',
    });
  }
}
