import type { Db } from '@/db/client';
import type { ServiceError } from '@/lib/errors';
import { serviceError } from '@/lib/errors';
import { RateLimits, chargeRateLimit } from '@/lib/rate-limit';
import { err, type Result } from '@/lib/result';
import { normalizeEmail } from '@/schemas/common';
import { passwordLoginEnabled } from './login-mode';
import { redeemLoginCode } from './login-code';

/**
 * `redeemLoginCode` with a cap on wrong guesses per email across all codes
 * (`RateLimits.loginCodeWrongPerEmail`). Once an email is locked every code,
 * right or wrong, is refused as `rate_limited` until the window passes, so a
 * lucky guess cannot get through either. A wrong code is one that matched
 * nothing; an expired one is not a guess and is not counted.
 */
export async function redeemLoginCodeGuarded(
  db: Db,
  input: { email: string; code: string },
): Promise<Result<string, ServiceError>> {
  const email = normalizeEmail(input.email);
  // Password mode has no codes: refused before the limits are touched.
  if (passwordLoginEnabled()) {
    return err(
      serviceError('invalid_input', 'that code is not valid', {
        field: 'code',
        details: { reason: 'code_invalid' },
      }),
    );
  }
  // Cost 0 reads the count without adding to it.
  const lockedFor = await chargeRateLimit(db, RateLimits.loginCodeWrongPerEmail, email, 0);
  if (lockedFor !== null) {
    return err(
      serviceError('rate_limited', 'too many wrong codes — use the link in the email', {
        details: { retryAfterSeconds: lockedFor, bucket: RateLimits.loginCodeWrongPerEmail.bucket },
      }),
    );
  }
  const result = await redeemLoginCode(db, { email, code: input.code });
  if (!result.ok && result.error.details?.reason === 'code_invalid') {
    await chargeRateLimit(db, RateLimits.loginCodeWrongPerEmail, email);
  }
  return result;
}
