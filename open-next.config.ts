import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No incremental cache configured: every route in Reel Gen is dynamic.
export default defineCloudflareConfig({});
