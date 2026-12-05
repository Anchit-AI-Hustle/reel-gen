import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHostedUploadBlock } from '../src/lib/media/upload-availability.ts';
import { readUploadResponse, isFootageReceipt, isReferenceReceipt } from '../src/lib/media/upload-client.ts';

test('hosted uploads fail closed without disabling self-hosted uploads', () => {
  assert.equal(getHostedUploadBlock({}), null);
  assert.equal(getHostedUploadBlock({ VERCEL: '0' }), null);
  assert.equal(getHostedUploadBlock({ VERCEL: '1', REEL_GEN_DATA_DIR: '/tmp' })?.code, 'MEDIA_STORAGE_UNAVAILABLE');
});

test('a plain text hosting rejection is explained instead of exposing a JSON parse error', async () => {
  const response = new Response('FUNCTION_PAYLOAD_TOO_LARGE', { status: 413 });
  await assert.rejects(readUploadResponse(response, 'Upload failed', isFootageReceipt), /hosting limit/);
});

test('structured errors reach the UI and an HTML gateway failure gets a useful fallback', async () => {
  const blocked = getHostedUploadBlock({ VERCEL: '1' })!;
  await assert.rejects(readUploadResponse(Response.json(blocked, { status: 503 }), 'Upload failed', isFootageReceipt), /durable storage/);
  await assert.rejects(readUploadResponse(new Response('<html>Bad gateway</html>', { status: 502 }), 'Upload failed', isReferenceReceipt), /HTTP 502/);
});

test('uploads require a usable response before showing success', async () => {
  await assert.rejects(readUploadResponse(Response.json({ assets: [] }), 'Upload failed', isFootageReceipt), /did not confirm/);
  await assert.rejects(readUploadResponse(Response.json({ reference: {} }), 'Upload failed', isReferenceReceipt), /did not confirm/);
  const assets = await readUploadResponse(Response.json({ assets: [{ id: 'a' }] }), 'Upload failed', isFootageReceipt);
  assert.equal(assets.assets[0].id, 'a');
  const reference = await readUploadResponse(Response.json({ reference: { id: 'r' } }), 'Upload failed', isReferenceReceipt);
  assert.equal(reference.reference.id, 'r');
});
