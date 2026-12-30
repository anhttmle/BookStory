import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { LIMITS, type SessionUser } from '../shared/api';
import type { Config } from './config';
import type { Store } from './db';
import { HttpError } from './errors';

type Role = SessionUser['role'];

const COOKIES: Record<Role, string> = { user: 'bookstory_session', admin: 'bookstory_admin' };
const TTL: Record<Role, number> = { user: 7 * 24 * 3600_000, admin: 12 * 3600_000 };

const sha256 = (value: string) => createHash('sha256').update(value).digest();

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (error, key) => (error ? reject(error) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`;

export async function verifyPassword(password: string, stored = DUMMY_HASH) {
  const [salt, key] = stored.split(':');
  const derived = await derive(password, Buffer.from(salt, 'hex'));
  return timingSafeEqual(derived, Buffer.from(key, 'hex')) && stored !== DUMMY_HASH;
}

export function parseEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > LIMITS.emailMax || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}

export function parsePassword(value: unknown, min = 1) {
  if (typeof value !== 'string' || !value) throw new HttpError(400, 'Password is required.');
  if (value.length < min) throw new HttpError(400, `Password must be at least ${min} characters.`);
  if (value.length > LIMITS.passwordMax) throw new HttpError(400, `Password must be at most ${LIMITS.passwordMax} characters.`);
  return value;
}

function readCookie(header: string | undefined, name: string) {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

export function createAuth(store: Store, config: Config) {
  const { username, password } = config.admin;
  const adminEnabled = !!username && !!password;
  // Changing the admin credentials invalidates existing admin sessions.
  const fingerprint = sha256(JSON.stringify([username, password])).toString('hex');
  const tokenHash = (token: string) => sha256(token).toString('hex');
  const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: config.secureCookies, path: '/' };

  function session(cookieHeader: string | undefined, role: Role): SessionUser | null {
    const token = readCookie(cookieHeader, COOKIES[role]);
    if (!token) return null;
    const row = store.findSession(tokenHash(token));
    if (!row || row.role !== role) return null;
    if (role === 'admin') {
      return adminEnabled && row.admin_fingerprint === fingerprint ? { id: 'admin', name: username, role } : null;
    }
    return row.email ? { id: String(row.user_id), name: row.email, role } : null;
  }

  function end(req: Request, res: Response, role: Role) {
    const token = readCookie(req.headers.cookie, COOKIES[role]);
    if (token) store.deleteSession(tokenHash(token));
    res.clearCookie(COOKIES[role], cookieOptions);
  }

  function start(req: Request, res: Response, role: Role, userId: number | null): SessionUser {
    const previous = readCookie(req.headers.cookie, COOKIES[role]);
    if (previous) store.deleteSession(tokenHash(previous));
    const token = randomBytes(32).toString('base64url');
    store.createSession(tokenHash(token), {
      role,
      user_id: userId,
      admin_fingerprint: role === 'admin' ? fingerprint : null,
      expires_at: Date.now() + TTL[role],
    });
    res.cookie(COOKIES[role], token, { ...cookieOptions, maxAge: TTL[role] });
    return session(`${COOKIES[role]}=${token}`, role)!;
  }

  return {
    session,
    start,
    end,
    require(req: Request, role: Role): SessionUser {
      const user = session(req.headers.cookie, role);
      if (!user) throw new HttpError(401, role === 'admin' ? 'Admin login required.' : 'Please log in to continue.');
      return user;
    },
    checkAdmin(name: unknown, pass: unknown) {
      if (!adminEnabled) throw new HttpError(503, 'Admin login is not configured. Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.');
      const nameOk = timingSafeEqual(sha256(typeof name === 'string' ? name.trim() : ''), sha256(username));
      const passOk = timingSafeEqual(sha256(typeof pass === 'string' ? pass : ''), sha256(password));
      return nameOk && passOk;
    },
  };
}
