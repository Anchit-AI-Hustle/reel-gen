import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (p: string) => fs.readFileSync(path.join(here, p), 'utf8');

test('generation rejects missing sessions before workspace access', () => {
 const s=read('../src/app/api/projects/generate/route.ts');
 assert.match(s,/const session = readSession\(request\)/);
 assert.match(s,/status: 401/);
 assert.match(s,/readWorkspaceState\(session\.workspaceId\)/);
 assert.doesNotMatch(s,/readWorkspaceState\(\)/);
});
test('project GET PATCH and POST require sessions and use session workspace', () => {
 const s=read('../src/app/api/projects/[projectId]/route.ts');
 assert.equal((s.match(/const session = readSession\(request\)/g)||[]).length,3);
 assert.equal((s.match(/readWorkspaceState\(session\.workspaceId\)/g)||[]).length,3);
 assert.equal((s.match(/status: 401/g)||[]).length,3);
 assert.doesNotMatch(s,/readWorkspaceState\(\)/);
});
test('media upload rejects missing sessions and uses session workspace', () => {
 const s=read('../src/app/api/media/upload/route.ts');
 assert.match(s,/const session = readSession\(request\)/);
 assert.match(s,/status: 401/);
 assert.match(s,/readWorkspaceState\(session\.workspaceId\)/);
 assert.doesNotMatch(s,/readWorkspaceState\(\)/);
});

test('reference uploads require a session and persist ownership in that workspace', () => {
 const s=read('../src/app/api/references/upload/route.ts');
 assert.match(s,/const session = readSession\(request\)/);
 assert.match(s,/status: 401/);
 assert.match(s,/readWorkspaceState\(session\.workspaceId\)/);
 assert.match(s,/state\.references\.unshift\(asset\)/);
});
test('file reads require a session and enforce workspace ownership', () => {
 const s=read('../src/app/api/files/[...slug]/route.ts');
 assert.match(s,/const session = readSession\(request\)/);
 assert.match(s,/status: 401/);
 assert.match(s,/readWorkspaceState\(session\.workspaceId\)/);
 assert.match(s,/if \(!owned\)/);
});
