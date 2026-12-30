import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

export interface ProviderCredentials {
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface Config {
  host: string;
  port: number;
  dbPath: string;
  admin: { username: string; password: string };
  secureCookies: boolean;
  trustProxy: boolean;
  generateLimitPerHour: number;
  generateTimeoutMs: number;
  sttModelDir: string;
  sttThreads: number;
  providers: Record<'gemini' | 'openai' | 'anthropic' | 'compatible', ProviderCredentials>;
}

export function loadEnvFile() {
  const file = join(ROOT, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const get = (key: string) => (env[key] ?? '').trim();
  const num = (key: string, fallback: number) => {
    const value = Number(get(key));
    return get(key) && Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    host: get('API_HOST') || '127.0.0.1',
    port: num('API_PORT', 8787),
    dbPath: resolve(ROOT, get('DATABASE_PATH') || 'data/bookstory.db'),
    admin: { username: get('ADMIN_USERNAME'), password: env.ADMIN_PASSWORD ?? '' },
    secureCookies: get('COOKIE_SECURE') === 'true',
    trustProxy: get('TRUST_PROXY') === 'true',
    generateLimitPerHour: num('GENERATE_LIMIT_PER_HOUR', 10),
    generateTimeoutMs: num('GENERATE_TIMEOUT_SECONDS', 240) * 1000,
    sttModelDir: resolve(ROOT, get('STT_MODEL_DIR') || 'models/gipformer1.5-68M-rnnt-streaming'),
    sttThreads: num('STT_THREADS', 2),
    providers: {
      gemini: { apiKey: get('GEMINI_API_KEY'), model: get('GEMINI_MODEL') || 'gemini-flash-latest' },
      openai: { apiKey: get('OPENAI_API_KEY'), model: get('OPENAI_MODEL') },
      anthropic: { apiKey: get('ANTHROPIC_API_KEY'), model: get('ANTHROPIC_MODEL') },
      compatible: {
        apiKey: get('OPENAI_COMPATIBLE_API_KEY'),
        model: get('OPENAI_COMPATIBLE_MODEL'),
        baseUrl: get('OPENAI_COMPATIBLE_BASE_URL').replace(/\/+$/, ''),
      },
    },
  };
}
