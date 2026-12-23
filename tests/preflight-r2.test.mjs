import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, copyFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../setup-cloudflare-and-vercel.sh',import.meta.url));
function run(args, r2, failTest=false, healthBody='{"ok":true,"service":"reel-gen-api"}', healthStatus=200) {
 const dir=mkdtempSync(join(tmpdir(),'reel-preflight-'));
 try {
  const bin=join(dir,'bin'), log=join(dir,'calls');
  mkdirSync(bin); mkdirSync(join(dir,'.vercel'));
  copyFileSync(source,join(dir,'setup.sh'));
  mkdirSync(join(dir,'scripts'));
  copyFileSync(new URL('../scripts/check-worker-health.mjs',import.meta.url),join(dir,'scripts/check-worker-health.mjs'));
  copyFileSync(new URL('../scripts/worker-health-status.mjs',import.meta.url),join(dir,'scripts/worker-health-status.mjs'));
  writeFileSync(join(dir,'.vercel/project.json'),JSON.stringify({projectId:'prj_efOs4Q6F6m2pczlNQpQDVeI6iwbM',orgId:'team_yC0I2xlKsitxFcfizef9EDQl'}));
  for(const name of ['npm','wrangler','vercel','curl','ffmpeg','ffprobe']) {
   writeFileSync(join(bin,name),`#!/bin/bash
echo "${name} $*" >> "$CALL_LOG"
if [ "${name}" = "curl" ] && [[ "$*" == *"/health"* ]]; then printf '%s\n%s' "$HEALTH_BODY" "$HEALTH_STATUS"; fi
case "${name} $*" in
 "wrangler d1 info "*) echo '{"uuid":"e2a1fd81-2709-42ca-8142-9fd69b2477c6"}';;
 "wrangler r2 bucket list") exit "$R2_STATUS";;
 "npm test") exit "$TEST_STATUS";;
esac
exit 0
`,{mode:0o755});
  }
  const result=spawnSync('bash',[join(dir,'setup.sh'),...args],{encoding:'utf8',env:{...process.env,PATH:bin+':'+process.env.PATH,CALL_LOG:log,R2_STATUS:String(r2),TEST_STATUS:failTest?'1':'0',HEALTH_BODY:healthBody,HEALTH_STATUS:String(healthStatus)}});
  return {status:result.status,stderr:result.stderr,calls:readFileSync(log,'utf8')};
 } finally {rmSync(dir,{recursive:true,force:true});}
}
test('preflight shell syntax',()=>assert.equal(spawnSync('bash',['-n',source]).status,0));
test('R2 failure prevents preview deployment',()=>{
 const x=run(['--deploy-preview'],1);
 assert.equal(x.status,3,x.stderr); assert.match(x.stderr,/BLOCKED: R2/);
 assert.doesNotMatch(x.calls,/^vercel /m);
});
test('available R2 allows explicit preview after build',()=>{
 const x=run(['--deploy-preview'],0);
 assert.equal(x.status,0,x.stderr);
 assert.match(x.calls,/npm run build\nvercel --yes\n/);
});
test('default preflight never deploys',()=>{
 const x=run([],0); assert.equal(x.status,0,x.stderr); assert.doesNotMatch(x.calls,/^vercel /m);
});
test('failed local tests prevent preview',()=>{
 const x=run(['--deploy-preview'],0,true); assert.equal(x.status,1); assert.doesNotMatch(x.calls,/^vercel /m);
});


test('redirect HTML from health endpoint fails preflight instead of being accepted as healthy',()=>{
 const x=run([],0,false,'<html><title>302 Found</title></html>',302);
 assert.notEqual(x.status,0,'HTML redirect must not pass a health check');
 assert.doesNotMatch(x.calls,/^npm ci/m,'invalid health response must stop before local build');
});

test('HTTP 302 is rejected even if the redirect body looks like a healthy JSON payload',()=>{
 const x=run([],0,false,'{\"ok\":true,\"service\":\"reel-gen-api\"}',302);
 assert.notEqual(x.status,0);
 assert.doesNotMatch(x.calls,/^npm ci/m);
});
