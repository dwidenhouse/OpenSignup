import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/env', () => ({
  getEnv: () => ({ ORGANIZER_LOGIN: 'password', AUTH_SECRET: 'x'.repeat(40) }),
}));
const charge = vi.fn();
vi.mock('@/lib/rate-limit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
  chargeRateLimit: (...a: unknown[]) => charge(...a),
}));

import { issueLoginCode, redeemLoginCode } from './login-code';
import { redeemLoginCodeGuarded } from './login-code-guesses';

// A db that fails the test if anything touches it.
const db = new Proxy({}, { get: () => () => expect.fail('the database was used') }) as never;

describe('password mode turns the login code off', () => {
  it('issues none', async () => {
    await expect(
      issueLoginCode(db, {
        email: 'pat@example.com',
        callbackUrl: 'http://localhost:3000/x',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).rejects.toThrow('email sign-in is turned off');
  });

  it('redeems none, as a wrong code, before touching the database or the limits', async () => {
    for (const redeem of [redeemLoginCode, redeemLoginCodeGuarded]) {
      const result = await redeem(db, { email: 'pat@example.com', code: '123456' });
      expect(result).toMatchObject({ ok: false, error: { details: { reason: 'code_invalid' } } });
    }
    expect(charge).not.toHaveBeenCalled();
  });
});
