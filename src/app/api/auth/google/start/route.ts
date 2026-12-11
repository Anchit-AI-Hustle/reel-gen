import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { generatePkcePair } from '@/lib/cloud/oauth';
import {
  OAUTH_STATE_COOKIE,
  safeNextPath,
  sessionCookieOptions,
  signOAuthState,
} from '@/lib/session';

const GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.readonly',
];

function appUrl(request: Request): string {
  return (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, '');
}

function googleRedirectUri(request: Request): string {
  return `${appUrl(request)}/api/auth/google/callback`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get('next'));
  const clientId = process.env.GOOGLE_CLIENT_ID || '';

  if (!clientId) {
    return NextResponse.redirect(
      new URL(`/drives?error=${encodeURIComponent('Google sign-in is not configured on the server yet.')}`, appUrl(request))
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const redirectUri = googleRedirectUri(request);

  const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', redirectUri);
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('scope', GOOGLE_SCOPES.join(' '));
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('code_challenge', codeChallenge);
  authorize.searchParams.set('code_challenge_method', 'S256');
  authorize.searchParams.set('access_type', 'offline');
  authorize.searchParams.set('prompt', 'consent');
  authorize.searchParams.set('include_granted_scopes', 'true');

  const res = NextResponse.redirect(authorize.toString());
  res.cookies.set(
    OAUTH_STATE_COOKIE,
    signOAuthState({
      state,
      next: `${next}|${codeVerifier}|${redirectUri}`,
      exp: Date.now() + 10 * 60 * 1000,
    }),
    sessionCookieOptions(600)
  );
  return res;
}
