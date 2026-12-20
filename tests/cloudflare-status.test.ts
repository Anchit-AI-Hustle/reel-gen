import test from 'node:test';
import assert from 'node:assert/strict';
import { buildD1StorageStatus, isR2BucketBinding } from '../src/lib/db/cloudflare-status.ts';

test('D1-only configuration never reports R2 media storage as connected', () => {
  const status = buildD1StorageStatus(false, 'reel-gen-media');
  assert.equal(status.mode, 'cloudflare_d1_connected_r2_unavailable');
  assert.equal(status.configured, true);
  assert.equal(status.d1Connected, true);
  assert.equal(status.r2Bound, false);
  assert.equal(status.r2Verified, false);
  assert.equal(status.r2BucketName, '');
  assert.match(status.detail, /no MEDIA_BUCKET binding/i);
  assert.notEqual(status.provider, 'Cloudflare D1 + R2');
});

test('R2 binding presence is reported as configured but not operationally verified', () => {
  const bucket = { put: async () => {}, get: async () => null, delete: async () => {} };
  assert.equal(isR2BucketBinding(bucket), true);
  const status = buildD1StorageStatus(true, 'reel-gen-media');
  assert.equal(status.mode, 'cloudflare_d1_connected_r2_bound_unverified');
  assert.equal(status.d1Connected, true);
  assert.equal(status.r2Bound, true);
  assert.equal(status.r2Verified, false);
  assert.equal(status.r2BucketName, 'reel-gen-media');
  assert.match(status.detail, /not been verified/i);
});

test('a bucket name or partial object is not accepted as an R2 binding', () => {
  assert.equal(isR2BucketBinding('reel-gen-media'), false);
  assert.equal(isR2BucketBinding({ put: async () => {} }), false);
  assert.equal(isR2BucketBinding(null), false);
});
