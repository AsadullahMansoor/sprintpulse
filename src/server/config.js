import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

/**
 * Resolve runtime configuration from environment variables with sensible defaults.
 * @param {Record<string, string | undefined>} [env]
 */
export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT ?? '3000', 10);
  const host = env.HOST ?? '127.0.0.1';
  const dataDir = env.DATA_DIR ? path.resolve(env.DATA_DIR) : path.join(ROOT_DIR, 'data');
  const dbPath = env.DB_PATH ? path.resolve(env.DB_PATH) : path.join(dataDir, 'sprintpulse.json');
  const publicDir = path.join(ROOT_DIR, 'public');

  return {
    env: env.NODE_ENV ?? 'development',
    host,
    port: Number.isNaN(port) ? 3000 : port,
    rootDir: ROOT_DIR,
    dataDir,
    dbPath,
    publicDir,
    sessionSecret: env.SESSION_SECRET ?? 'sprintpulse-dev-secret-change-in-prod',
    sessionTtlMs: Number.parseInt(env.SESSION_TTL_MS ?? String(7 * 24 * 60 * 60 * 1000), 10),
    logLevel: env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : 'info'),
    rateLimitWindowMs: 60_000,
    rateLimitMax: 180
  };
}
