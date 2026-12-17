import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/app/page.tsx', import.meta.url), 'utf8');

test('create-flow guidance does not promise unverified analysis, matching, or rendering', () => {
  assert.match(page, /Only files confirmed as decodable are eligible for generation/);
  assert.match(page, /Person, product, and object matching is not yet verified/);
  assert.match(page, /unsupported identity constraints are rejected rather than silently ignored/);
  assert.match(page, /A finished MP4 is available only after a processing service returns a verified, playable artifact/);

  assert.doesNotMatch(page, /indexing and FFprobe analysis start automatically/);
  assert.doesNotMatch(page, /attach reference images for specific people, products, or styles/);
  assert.doesNotMatch(page, /render an H\.264\/AAC MP4, and verify every requirement/);
});
