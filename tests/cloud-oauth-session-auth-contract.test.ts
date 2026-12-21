import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function readRoute(route: string): string {
  return fs.readFileSync(path.join(here, '../src/app/api', route, 'route.ts'), 'utf8');
}

for (const route of ['cloud/connect', 'cloud/disconnect']) {
  test(`${route} rejects requests without a verified session before workspace access`, () => {
    const source = readRoute(route);
    assert.match(source, /import \{ readSession \} from '@\/lib\/session'/);
    assert.match(source, /const session = readSession\(request\);\s*if \(!session\) return NextResponse\.json\(\{ error: 'Authentication required\.' \}, \{ status: 401 \}\);/);
    assert.match(source, /readWorkspaceState\(session\.workspaceId\)/);
    assert.doesNotMatch(source, /sessionWorkspaceId\(request\)|readWorkspaceState\(\)/);
  });
}

test('cloud OAuth callback requires the initiating authenticated workspace session before token exchange or persistence', () => {
  const source = readRoute('cloud/callback/[provider]');
  assert.match(source, /import \{ readSession \} from '@\/lib\/session'/);
  assert.match(source, /const session = readSession\(request\);/);
  assert.match(source, /if \(!session\) \{[\s\S]*?Your session has expired[\s\S]*?\}/);
  assert.match(source, /readWorkspaceState\(session\.workspaceId\)/);
  assert.match(source, /statePayload\.userId !== session\.userId \|\| statePayload\.workspaceId !== session\.workspaceId/);
  assert.doesNotMatch(source, /sessionWorkspaceId\(request\)|readWorkspaceState\(\)/);
  assert.ok(source.indexOf('if (!session)') < source.indexOf('exchangeOAuthCode('), 'session must be checked before exchanging provider credentials');
  assert.ok(source.indexOf('statePayload.userId !== session.userId') < source.indexOf('exchangeOAuthCode('), 'OAuth state must be bound to the initiating user and workspace before token exchange');
});

test('signed OAuth state is bound to the initiating user and workspace', () => {
  const oauth = fs.readFileSync(path.join(here, '../src/lib/cloud/oauth.ts'), 'utf8');
  assert.match(oauth, /userId: string;\s*workspaceId: string;/);
  assert.match(oauth, /userId: params\.userId,\s*workspaceId: params\.workspaceId,/);
  assert.match(oauth, /!parsed\.userId \|\| !parsed\.workspaceId/);
});
