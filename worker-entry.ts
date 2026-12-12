// Worker entry that wraps the generated OpenNext worker.
//
// The OpenNext runtime exposes the Cloudflare bindings only through an
// AsyncLocalStorage store that is set around the request handler. Code that runs
// outside that async chain sees no context, and D1 reads then silently fall back
// to the filesystem, which fails on Workers. Capturing `env` here, once per
// request, gives the app a binding source that cannot go missing.

// Generated at build time by `opennextjs-cloudflare build`.
import openNextWorker from './.open-next/worker.js';

interface WorkerEnv {
  [key: string]: unknown;
}

const globalWithBindings = globalThis as unknown as { __REELGEN_BINDINGS__?: WorkerEnv };

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: unknown): Promise<Response> {
    globalWithBindings.__REELGEN_BINDINGS__ = env;
    return openNextWorker.fetch(request, env, ctx);
  },
};
