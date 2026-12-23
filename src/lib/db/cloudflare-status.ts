export type CloudflareStatusInfo = {
  mode:
    | 'cloudflare_d1_connected_r2_unavailable'
    | 'cloudflare_d1_connected_r2_bound_unverified'
    | 'cloudflare_worker_configured_unverified'
    | 'local_durable_fallback';
  configured: boolean;
  d1Connected: boolean;
  r2Bound: boolean;
  r2Verified: boolean;
  provider: string;
  workerApiUrl: string | null;
  d1DatabaseName: string;
  r2BucketName: string;
  detail: string;
};

export function isR2BucketBinding(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const bucket = value as { put?: unknown; get?: unknown; delete?: unknown };
  return typeof bucket.put === 'function'
    && typeof bucket.get === 'function'
    && typeof bucket.delete === 'function';
}

export function buildD1StorageStatus(r2Bound: boolean, bucketName: string): CloudflareStatusInfo {
  return {
    mode: r2Bound
      ? 'cloudflare_d1_connected_r2_bound_unverified'
      : 'cloudflare_d1_connected_r2_unavailable',
    configured: true,
    d1Connected: true,
    r2Bound,
    // A binding proves configuration only. No object read/write probe is run here.
    r2Verified: false,
    provider: r2Bound
      ? 'Cloudflare D1 + R2 binding (R2 access unverified)'
      : 'Cloudflare D1 (R2 media storage unavailable)',
    workerApiUrl: null,
    d1DatabaseName: 'reel-gen-db',
    r2BucketName: r2Bound ? bucketName : '',
    detail: r2Bound
      ? 'Cloudflare D1 is connected and a MEDIA_BUCKET binding is present. R2 object access has not been verified; uploads and renders must not be marked operational until a real storage check passes.'
      : 'Cloudflare D1 is connected. The application Worker has no MEDIA_BUCKET binding, so R2 media uploads and renders are unavailable. A configured bucket name alone does not prove R2 activation or access.',
  };
}
