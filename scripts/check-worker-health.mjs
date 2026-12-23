import { classifyWorkerHealth } from './worker-health-status.mjs';

const status = Number(process.argv[2]);
const body = process.argv[3] ?? '';
if (!Number.isInteger(status) || status < 100 || status > 599) {
  console.error('Worker health check failed: invalid HTTP status.');
  process.exit(1);
}
const result = classifyWorkerHealth(status, body);
console.log(result.message);
process.exit(result.exitCode);
