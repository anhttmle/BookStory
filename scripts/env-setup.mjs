// Adds admin credentials to .env when they are missing. Existing values are kept.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const file = fileURLToPath(new URL('../.env', import.meta.url));
const content = existsSync(file) ? readFileSync(file, 'utf8') : '';
const env = parseEnv(content);

const additions = {
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: randomBytes(18).toString('base64url'),
};
const missing = Object.entries(additions).filter(([key]) => !env[key]);
if (missing.length) {
  // Drop empty placeholders so each key appears once.
  let cleaned = content;
  for (const [key] of missing) cleaned = cleaned.replace(new RegExp(`^${key}=.*(\\r?\\n|$)`, 'm'), '');
  if (cleaned !== content) writeFileSync(file, cleaned);
  const prefix = cleaned && !cleaned.endsWith('\n') ? '\n' : '';
  appendFileSync(file, `${prefix}\n# Admin login\n${missing.map(([k, v]) => `${k}=${v}`).join('\n')}\n`, { mode: 0o600 });
  console.log(`Added ${missing.map(([k]) => k).join(' and ')} to .env. Open that file to see the admin login.`);
}
