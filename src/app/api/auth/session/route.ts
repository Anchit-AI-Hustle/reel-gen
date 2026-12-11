import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  createSignedSessionToken,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';
import { readDoc, writeDoc } from '@/lib/db/docs';
import {
  SESSION_COOKIE,
  readSession,
  sessionCookieOptions,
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

async function readUsers(): Promise<StoredUser[]> {
  const stored = await readDoc<StoredUser[]>(USERS_DOC_KEY);
  return Array.isArray(stored) ? stored : [];
}

async function writeUsers(users: StoredUser[]): Promise<void> {
  await writeDoc(USERS_DOC_KEY, users);
}

export async function GET(request: Request) {
  const session = readSession(request);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = String(body.mode || 'signin');
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || 'Studio Creator').trim();

    if (!email || !email.includes('@') || password.length < 8) {
      return NextResponse.json(
        { error: 'Valid email and password (minimum 8 characters) are required.' },
        { status: 400 }
      );
    }

    const users = await readUsers();
    let user = users.find((u) => u.email === email);

    if (mode === 'signup') {
      if (user) {
        return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
      }
      user = {
        id: crypto.randomUUID(),
        email,
        name,
        workspaceId: `ws_${crypto.randomBytes(6).toString('hex')}`,
        passwordHash: hashPassword(password),
        provider: 'password',
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      await writeUsers(users);
    } else {
      if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }
    }

    const token = createSignedSessionToken({
      userId: user.id,
      workspaceId: user.workspaceId,
      email: user.email,
    });

    const res = NextResponse.json({
      authenticated: true,
      user: { userId: user.id, workspaceId: user.workspaceId, email: user.email, name: user.name },
    });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(7 * 24 * 60 * 60));
    return res;
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Authentication failed' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
