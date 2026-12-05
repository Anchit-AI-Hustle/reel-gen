export const HOSTED_MEDIA_UPLOAD_UNAVAILABLE =
  'Hosted media uploads are unavailable because durable storage is not connected to this app. No files were saved.';

export function getHostedUploadBlock(env: Readonly<Record<string, string | undefined>> = process.env) {
  // Both Next.js upload handlers still use the local filesystem. On Vercel
  // even writable scratch space is not durable across requests or instances.
  return env.VERCEL === '1'
    ? { error: HOSTED_MEDIA_UPLOAD_UNAVAILABLE, code: 'MEDIA_STORAGE_UNAVAILABLE' }
    : null;
}
