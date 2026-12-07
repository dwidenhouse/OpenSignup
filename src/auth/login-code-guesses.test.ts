import { beforeEach, describe, expect, it, vi } from 'vitest';
import { err, ok } from '@/lib/result';
import { serviceError } from '@/lib/errors';

vi.mock('@/auth/login-mode', () => ({ passwordLoginEnabled: () => false }));
const redeem = vi.fn();
vi.mock('./login-code', () => ({ redeemLoginCode: (...a: unknown[]) => redeem(...a) }));
const charge = vi.fn();
vi.mock('@/lib/rate-limit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
  chargeRateLimit: (...a: unknown[]) => charge(...a),
}));

import { redeemLoginCodeGuarded } from './login-code-guesses';

const db = {} as never;
const wrong = err(
  serviceError('invalid_input', 'that code is not valid', { details: { reason: 'code_invalid' } }),
);

beforeEach(() => {
  redeem.mockReset();
  charge.mockReset();
});

describe('redeemLoginCodeGuarded', () => {
  it('counts a wrong code against the email', async () => {
    charge.mockResolvedValue(null);
    redeem.mockResolvedValue(wrong);
    const r = await redeemLoginCodeGuarded(db, { email: 'Pat@Example.com', code: '111111' });
    expect(r.ok).toBe(false);
    // One read (cost 0), then one unit.
    expect(charge.mock.calls.map((c) => [c[2], c[3]])).toEqual([
      ['pat@example.com', 0],
      ['pat@example.com', undefined],
    ]);
  });

  it('does not count a right code or an expired one', async () => {
    charge.mockResolvedValue(null);
    redeem.mockResolvedValueOnce(ok('http://localhost/cb'));
    redeem.mockResolvedValueOnce(
      err(serviceError('already_consumed', 'expired', { details: { reason: 'code_expired' } })),
    );
    await redeemLoginCodeGuarded(db, { email: 'pat@example.com', code: '111111' });
    await redeemLoginCodeGuarded(db, { email: 'pat@example.com', code: '111111' });
    expect(charge).toHaveBeenCalledTimes(2);
  });

  it('refuses every code, even a right one, once the email is locked', async () => {
    charge.mockResolvedValue(3600);
    redeem.mockResolvedValue(ok('http://localhost/cb'));
    const r = await redeemLoginCodeGuarded(db, { email: 'pat@example.com', code: '222222' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('rate_limited');
    expect(redeem).not.toHaveBeenCalled();
  });
});
