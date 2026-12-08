import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
test('legacy setup delegates only read-only preflight and rejects mutation flags',()=>{
 const dir=mkdtempSync(join(tmpdir(),'reel-legacy-'));
 try {
  mkdirSync(join(dir,'scripts'));
  copyFileSync(new URL('../scripts/setup-cloudflare-and-vercel.sh',import.meta.url),join(dir,'scripts/setup.sh'));
  writeFileSync(join(dir,'setup-cloudflare-and-vercel.sh'),'#!/bin/bash\nprintf "SAFE ROOT %s\\n" "$*"\n');
  // Refuse to execute the old provisioning implementation, even against mocks.
  const source=spawnSync('bash',['-n',join(dir,'scripts/setup.sh')]); assert.equal(source.status,0);
  const content=spawnSync('cat',[join(dir,'scripts/setup.sh')],{encoding:'utf8'}).stdout;
  assert.doesNotMatch(content,/wrangler |vercel (?:deploy|env|login)|openssl /);
  const run=(args)=>spawnSync('bash',[join(dir,'scripts/setup.sh'),...args],{encoding:'utf8'});
  assert.equal(run([]).stdout.trim(),'SAFE ROOT');
  assert.equal(run(['--preflight']).stdout.trim(),'SAFE ROOT');
  for(const flag of ['--apply','--deploy-preview','--prod']) {const r=run([flag]);assert.equal(r.status,2);assert.doesNotMatch(r.stdout,/SAFE ROOT/);}
 } finally {rmSync(dir,{recursive:true,force:true});}
});
