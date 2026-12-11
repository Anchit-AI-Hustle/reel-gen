// Session helpers shared by the password and Google sign-in routes.

import crypto from 'node:crypto';
import { verifySignedSessionToken } from '@/lib/auth';

export const SESSION_COOKIE = 'reelgen_session';
export const OAUTH_STATE_COOKIE = 'reelgen_google_state';

export interface SessionPayload {
  userId: string;
  workspaceId: string;
  email: string;
  name?: string;
}

export function readSession(request: Request): SessionPayload | null {
  const header = request.headers.get('cookie') || '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match) return null;
  const session = verifySignedSessionToken(decodeURIComponent(match[1]));
  if (!session) return null;
  return session as SessionPayload;
}

export function sessionWorkspaceId(request: Request): string {
  return readSession(request)?.workspaceId || 'default-workspace';
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

/** Stable workspace id for a Google account, derived from its immutable subject id. */
export function workspaceIdForGoogleSubject(sub: string): string {
  const digest = crypto.createHash('sha256').update(`google:${sub}`).digest('hex');
  return `ws_g${digest.slice(0, 12)}`;
}

function stateSecret(): string {
  return process.env.AUTH_SECRET || process.env.ENCRYPTION_KEY || 'reel-gen-local-state-secret';
}

export interface SignedState {
  state: string;
  next: string;
  exp: number;
}

export function signOAuthState(payload: SignedState): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', stateSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyOAuthState(value: string | null): SignedState | null {
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', stateSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedState;
    if (!parsed.state || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Only allow same-site relative redirect targets. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/drives';
  return next;
}
