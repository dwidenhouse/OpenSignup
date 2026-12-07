import { createHash } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Several real scrypt runs per test, at the default cost for the dummy one.
vi.setConfig({ testTimeout: 60_000 });

const env = vi.hoisted(() => ({
  AUTH_SECRET: 'x'.repeat(40),
  AUTH_URL: 'http://localhost:3000',
  ORGANIZER_LOGIN: 'password' as 'email' | 'password',
  ORGANIZER_EMAILS: 'pat@example.com,lee@example.com' as string | undefined,
  ORGANIZER_PASSWORDS: undefined as string | undefined,
}));
vi.mock('@/lib/env', () => ({ getEnv: () => env }));

const counts = vi.hoisted(() => new Map<string, number>());
vi.mock('@/lib/rate-limit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
  // In-memory stand-in with the real contract: count up by cost, null while
  // the count is within `max`, else a retry time.
  chargeRateLimit: async (
    _db: unknown,
    policy: { bucket: string; max: number },
    subject: string,
    cost = 1,
  ) => {
    const key = `${policy.bucket}|${subject}`;
    const count = (counts.get(key) ?? 0) + cost;
    counts.set(key, count);
    return count <= policy.max ? null : 3600;
  },
}));

const log = vi.hoisted(() => ({ warn: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/log', () => ({ log }));

vi.mock('./password-hash', async (importOriginal) => {
  const real = await importOriginal<typeof import('./password-hash')>();
  return { ...real, verifyPassword: vi.fn(real.verifyPassword) };
});

import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password-hash';
import { isPasswordSignInProof, passwordLogin } from './password-login';

const PASSWORD = 'correct horse battery';
const inserted: Array<{ identifier: string; token: string; expires: Date }> = [];
const db = {
  insert: () => ({ values: async (row: (typeof inserted)[number]) => void inserted.push(row) }),
} as never;
const INVALID = { ok: false, reason: 'invalid' };

function attempt(email: string, password = PASSWORD, ip: string | null = '203.0.113.7') {
  return passwordLogin(db, { email, password, ip, callbackPath: '/app' });
}

/** The 15-minute limits restart; the 24-hour wrong-password count does not. */
function forgetShortWindows() {
  for (const key of counts.keys()) if (!key.startsWith('auth.password.wrong|')) counts.delete(key);
}

beforeAll(async () => {
  const hash = await hashPassword(PASSWORD, { N: 16_384, r: 8, p: 1 });
  // eve has a password but is not on ORGANIZER_EMAILS.
  env.ORGANIZER_PASSWORDS = `pat@example.com=${hash},lee@example.com=${hash},eve@example.com=${hash}`;
});

beforeEach(() => {
  counts.clear();
  inserted.length = 0;
  log.warn.mockClear();
  vi.mocked(verifyPassword).mockClear();
  env.ORGANIZER_LOGIN = 'password';
});

describe('passwordLogin', () => {
  it('turns a right password into the Auth.js email callback, with a one-time token', async () => {
    const result = await attempt('Pat@Example.com');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const url = new URL(result.url);
    expect(url.origin + url.pathname).toBe('http://localhost:3000/api/auth/callback/nodemailer');
    expect(url.searchParams.get('email')).toBe('pat@example.com');
    expect(url.searchParams.get('callbackUrl')).toBe('http://localhost:3000/app');
    const token = url.searchParams.get('token') ?? '';
    // Stored the way Auth.js stores a token: sha256 of token + secret.
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      identifier: 'pat@example.com',
      token: createHash('sha256').update(`${token}${env.AUTH_SECRET}`).digest('hex'),
    });
    expect(isPasswordSignInProof(token, url.searchParams.get('proof') ?? '')).toBe(true);
    expect(isPasswordSignInProof(token, 'f'.repeat(64))).toBe(false);
  });

  it('answers unknown, unlisted, wrong and locked alike, and makes no token', async () => {
    for (let i = 0; i < 10; i++) await attempt('lee@example.com', 'x'.repeat(14));
    forgetShortWindows();
    const answers = [
      await attempt('nobody@example.com'), // not in either list
      await attempt('eve@example.com'), // has a password, not on ORGANIZER_EMAILS
      await attempt('pat@example.com', 'the wrong password'),
      await attempt('lee@example.com'),
    ];
    for (const answer of answers) expect(answer).toEqual(INVALID);
    expect(inserted).toHaveLength(0);
  });

  it('runs exactly one scrypt for every refusal, the dummy one for an unknown address', async () => {
    await attempt('nobody@example.com');
    expect(verifyPassword).toHaveBeenCalledTimes(1);
    expect(vi.mocked(verifyPassword).mock.calls[0]?.[1]).toBe(DUMMY_PASSWORD_HASH);
    vi.mocked(verifyPassword).mockClear();
    await attempt('eve@example.com');
    expect(vi.mocked(verifyPassword).mock.calls[0]?.[1]).toBe(DUMMY_PASSWORD_HASH);
    vi.mocked(verifyPassword).mockClear();
    await attempt('pat@example.com', 'the wrong password');
    expect(verifyPassword).toHaveBeenCalledTimes(1);
    expect(vi.mocked(verifyPassword).mock.calls[0]?.[1]).not.toBe(DUMMY_PASSWORD_HASH);
  });

  it('locks an address after 10 wrong passwords, even for the right one', async () => {
    for (let i = 0; i < 9; i++) {
      expect(await attempt('pat@example.com', 'wrong'.repeat(3))).toEqual(INVALID);
    }
    // Nine wrong ones have not locked it yet.
    forgetShortWindows();
    expect((await attempt('pat@example.com')).ok).toBe(true);
    expect(await attempt('pat@example.com', 'wrong'.repeat(3))).toEqual(INVALID); // the tenth
    forgetShortWindows();
    expect(await attempt('pat@example.com')).toEqual(INVALID);
  });

  it('stops at the per-IP limit, and at the per-address limit, before checking anything', async () => {
    counts.set('auth.password.ip|203.0.113.7', 20);
    expect(await attempt('pat@example.com')).toEqual({ ok: false, reason: 'rate_limited' });
    counts.clear();
    counts.set('auth.password.email|pat@example.com', 10);
    expect(await attempt('pat@example.com')).toEqual({ ok: false, reason: 'rate_limited' });
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it('refuses everything when ORGANIZER_LOGIN is email', async () => {
    env.ORGANIZER_LOGIN = 'email';
    expect(await attempt('pat@example.com')).toEqual(INVALID);
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });

  it('logs a failure with the email domain only', async () => {
    await attempt('nobody@example.com', 'hunter2hunter2hunter2');
    const logged = JSON.stringify(log.warn.mock.calls);
    expect(logged).toContain('example.com');
    expect(logged).not.toContain('nobody');
    expect(logged).not.toContain('hunter2');
    expect(logged).not.toContain('scrypt');
  });
});
