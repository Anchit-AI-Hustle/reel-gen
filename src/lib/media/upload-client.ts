import type { MediaAssetRecord, ReferenceAsset } from '../../types/reel-gen';

export async function readUploadResponse<T>(
  response: Response,
  fallback: string,
  validate: (body: unknown) => body is T,
): Promise<T> {
  if (response.status === 413) {
    throw new Error('This upload is larger than the hosting limit. Try a smaller file or a smaller batch.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body && typeof body === 'object' && 'error' in body ? body.error : null;
    throw new Error(typeof detail === 'string' && detail.trim() ? detail : `${fallback} (HTTP ${response.status}).`);
  }
  if (!validate(body)) throw new Error(`${fallback}: the server did not confirm the upload.`);
  return body;
}

function isObject(body: unknown): body is Record<string, unknown> {
  return body !== null && typeof body === 'object';
}

function hasId(body: unknown): boolean {
  return isObject(body) && typeof body.id === 'string' && body.id.length > 0;
}

export const isFootageReceipt = (body: unknown): body is { assets: MediaAssetRecord[]; deduplicatedCount?: number } =>
  isObject(body) && Array.isArray(body.assets) && body.assets.length > 0 && body.assets.every(hasId);

export const isReferenceReceipt = (body: unknown): body is { reference: ReferenceAsset } =>
  isObject(body) && hasId(body.reference);
