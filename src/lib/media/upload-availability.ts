export const HOSTED_MEDIA_UPLOAD_UNAVAILABLE =
  'Hosted media uploads are unavailable because durable storage is not connected to this app. No files were saved.';

export const WORKERS_UPLOAD_UNAVAILABLE =
  'Direct uploads are unavailable on the hosted app because no file storage is connected. Add footage from a connected Google Drive instead, or run the app locally.';

function isWorkerRuntime(): boolean {
  // Workers expose WebSocketPair globally; Node and Vercel do not.
  return typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== 'undefined';
}

export function getHostedUploadBlock(env: Readonly<Record<string, string | undefined>> = process.env) {
  // Both Next.js upload handlers still use the local filesystem. On Vercel
  // even writable scratch space is not durable across requests or instances.
  if (env.VERCEL === '1') {
    return { error: HOSTED_MEDIA_UPLOAD_UNAVAILABLE, code: 'MEDIA_STORAGE_UNAVAILABLE' };
  }
  if (isWorkerRuntime()) {
    return { error: WORKERS_UPLOAD_UNAVAILABLE, code: 'MEDIA_STORAGE_UNAVAILABLE' };
  }
  return null;
}
