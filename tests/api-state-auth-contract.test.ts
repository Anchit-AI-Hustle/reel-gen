import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('workspace state API requires a verified session before any workspace read or write', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const source = fs.readFileSync(path.join(here, '../src/app/api/state/route.ts'), 'utf8');
  assert.match(source, /import \{ readSession \} from '@\/lib\/session'/);
  assert.match(source, /export async function GET\(request: Request\) \{\s*const session = readSession\(request\);\s*if \(!session\) \{\s*return NextResponse\.json\(\{ error: 'Authentication required\.' \}, \{ status: 401 \}\);\s*\}\s*\n\s*const state = await readWorkspaceState\(session\.workspaceId\)/);
  assert.match(source, /export async function PATCH\(request: Request\) \{\s*const session = readSession\(request\);\s*if \(!session\) \{\s*return NextResponse\.json\(\{ error: 'Authentication required\.' \}, \{ status: 401 \}\);\s*\}\s*\n\s*try \{\s*const body = await request\.json\(\);\s*const state = await readWorkspaceState\(session\.workspaceId\)/);
  assert.doesNotMatch(source, /sessionWorkspaceId\(request\)/);
});
