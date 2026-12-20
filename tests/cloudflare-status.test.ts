import test from 'node:test';
import assert from 'node:assert/strict';
import { getDatabaseStatus } from '../src/lib/db/cloudflare-store.ts';

type TestBindings = {
  DB: { prepare: () => unknown };
  MEDIA_BUCKET?: { put: () => Promise<void>; get: () => Promise<null>; delete: () => Promise<void> };
};

const bindings = globalThis as unknown as { __REELGEN_BINDINGS__?: TestBindings };

function fakeD1() {
  return { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }) }) };
}

test('D1 binding alone never reports R2 media storage as connected', async () => {
  const previous = bindings.__REELGEN_BINDINGS__;
  bindings.__REELGEN_BINDINGS__ = { DB: fakeD1() };
  try {
    const status = await getDatabaseStatus();
    assert.equal(status.mode, 'cloudflare_d1_connected_r2_unavailable');
    assert.equal(status.configured, true);
    assert.equal(status.d1Connected, true);
    assert.equal(status.r2Bound, false);
    assert.equal(status.r2Verified, false);
    assert.match(status.detail, /no MEDIA_BUCKET binding/i);
    assert.doesNotMatch(status.provider, /D1 \+ R2$/);
  } finally {
    bindings.__REELGEN_BINDINGS__ = previous;
  }
});

test('R2 binding presence is reported as configured but not operationally verified', async () => {
  const previous = bindings.__REELGEN_BINDINGS__;
  bindings.__REELGEN_BINDINGS__ = {
    DB: fakeD1(),
    MEDIA_BUCKET: { put: async () => {}, get: async () => null, delete: async () => {} },
  };
  try {
    const status = await getDatabaseStatus();
    assert.equal(status.mode, 'cloudflare_d1_connected_r2_bound_unverified');
    assert.equal(status.d1Connected, true);
    assert.equal(status.r2Bound, true);
    assert.equal(status.r2Verified, false);
    assert.match(status.detail, /not been verified/i);
  } finally {
    bindings.__REELGEN_BINDINGS__ = previous;
  }
});
