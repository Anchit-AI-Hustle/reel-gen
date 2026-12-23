import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyWorkerHealth } from '../scripts/worker-health-status.mjs';

test('Cloudflare Access redirect is reported as an authorization blocker, not health success', () => {
  const result = classifyWorkerHealth(302, '<html>Access login</html>');
  assert.equal(result.ok, false);
  assert.equal(result.exitCode, 3);
  assert.match(result.message, /Cloudflare Access/);
  assert.match(result.message, /not a healthy API result/);
});

test('401 and 403 are explicit authorization blockers', () => {
  for (const status of [401, 403]) {
    const result = classifyWorkerHealth(status, '');
    assert.equal(result.ok, false);
    assert.equal(result.exitCode, 3);
    assert.match(result.message, /authorized service identity/);
  }
});

test('valid application health JSON passes', () => {
  const result = classifyWorkerHealth(200, JSON.stringify({ ok: true, service: 'reel-gen-api' }));
  assert.deepEqual(result, {
    ok: true,
    exitCode: 0,
    message: 'Health endpoint returned valid healthy JSON.',
  });
});

test('HTTP 200 with an unrelated or malformed payload does not pass', () => {
  assert.equal(classifyWorkerHealth(200, '{"ok":false}').ok, false);
  assert.equal(classifyWorkerHealth(200, 'not-json').ok, false);
});

test('server errors remain ordinary health failures', () => {
  const result = classifyWorkerHealth(503, 'unavailable');
  assert.equal(result.ok, false);
  assert.equal(result.exitCode, 1);
  assert.match(result.message, /received 503/);
});
