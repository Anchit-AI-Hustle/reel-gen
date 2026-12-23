export function classifyWorkerHealth(status, body) {
  if (status === 302) {
    return {
      ok: false,
      exitCode: 3,
      message: 'Worker health endpoint redirected (HTTP 302); Cloudflare Access is protecting it. An authorized service identity is required for this check. This is not a healthy API result.',
    };
  }
  if (status === 401 || status === 403) {
    return {
      ok: false,
      exitCode: 3,
      message: `Worker health endpoint denied access (HTTP ${status}); an authorized service identity is required. This is not a healthy API result.`,
    };
  }
  if (status !== 200) {
    return {
      ok: false,
      exitCode: 1,
      message: `Worker health check failed: expected HTTP 200, received ${status}.`,
    };
  }
  try {
    const health = JSON.parse(body);
    if (health.ok === true && health.service === 'reel-gen-api') {
      return { ok: true, exitCode: 0, message: 'Health endpoint returned valid healthy JSON.' };
    }
  } catch {
    // Invalid JSON is handled by the same fail-closed result below.
  }
  return {
    ok: false,
    exitCode: 1,
    message: 'Health check failed: expected JSON with ok=true and service=reel-gen-api.',
  };
}
