import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Db } from '@/db/client';
import { verificationTokens } from '@/db/schema/auth';
import { getEnv } from '@/lib/env';
import { log } from '@/lib/log';
import { RateLimits, chargeRateLimit, ipSubject } from '@/lib/rate-limit';
import { normalizeEmail } from '@/schemas/common';
import { extractEmailDomain } from './email-domain';
import { passwordLoginEnabled } from './login-mode';
import { getOrganizerPasswords } from './organizer-passwords';
import { isOrganizerEmailAllowed } from './organizer-allowlist';
import { DUMMY_PASSWORD_HASH, MAX_PASSWORD_LENGTH, verifyPassword } from './password-hash';

/** How long the one-time sign-in token made after a right password can be used. */
const TOKEN_LIFETIME_MS = 2 * 60_000;
const CALLBACK_PATH = '/api/auth/callback/nodemailer';

export type PasswordLoginResult =
  | { ok: true; url: string }
  // `invalid` is every way of being wrong (unknown address, address not on
  // ORGANIZER_EMAILS, wrong password, locked out, password sign-in off), so
  // the answer never says which. `rate_limited` is charged before any of
  // that is looked at, so it says nothing about the address either.
  | { ok: false; reason: 'invalid' | 'rate_limited' | 'failed' };

/**
 * Proof that a callback token was made by `createPasswordSignInUrl`: an HMAC
 * of it under AUTH_SECRET. In password mode the Auth.js email callback
 * (`/api/auth/callback/nodemailer`) is served only with it, so a magic link
 * emailed earlier, or one made by POSTing to Auth.js, signs nobody in.
 */
export function passwordSignInProof(token: string): string {
  return createHmac('sha256', getEnv().AUTH_SECRET)
    .update(`password-login:${token}`)
    .digest('hex');
}

export function isPasswordSignInProof(token: string, proof: string): boolean {
  const expected = Buffer.from(passwordSignInProof(token));
  const given = Buffer.from(proof);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Turns a right password into a session the way the emailed link does: a
 * one-time token stored exactly as Auth.js stores one (sha256 of
 * `token + AUTH_SECRET`), and the Auth.js email callback URL that spends it.
 * The browser goes there; Auth.js checks the token, applies the
 * ORGANIZER_EMAILS gates, creates the database session and sets its cookie
 * with its own flags.
 */
export async function createPasswordSignInUrl(
  db: Db,
  { email, callbackPath }: { email: string; callbackPath: string },
): Promise<string> {
  const { AUTH_SECRET, AUTH_URL } = getEnv();
  const token = randomBytes(32).toString('hex');
  await db.insert(verificationTokens).values({
    identifier: email,
    token: createHash('sha256').update(`${token}${AUTH_SECRET}`).digest('hex'),
    expires: new Date(Date.now() + TOKEN_LIFETIME_MS),
  });
  const url = new URL(CALLBACK_PATH, AUTH_URL);
  url.searchParams.set('callbackUrl', new URL(callbackPath, AUTH_URL).toString());
  url.searchParams.set('token', token);
  url.searchParams.set('email', email);
  url.searchParams.set('proof', passwordSignInProof(token));
  return url.toString();
}

/**
 * Checks an address and password and, if right, returns the URL that signs
 * the browser in. The caller passes a `callbackPath` already cleaned by
 * `safeCallbackUrl`.
 */
export async function passwordLogin(
  db: Db,
  input: { email: string; password: string; ip: string | null; callbackPath: string },
): Promise<PasswordLoginResult> {
  if (!passwordLoginEnabled()) return { ok: false, reason: 'invalid' };
  const email = normalizeEmail(input.email);
  try {
    // IP first, so one client cannot burn a victim's allowance for the address.
    if (
      (await chargeRateLimit(db, RateLimits.passwordLoginPerIp, ipSubject(input.ip))) !== null ||
      (await chargeRateLimit(db, RateLimits.passwordLoginPerEmail, email)) !== null
    ) {
      return { ok: false, reason: 'rate_limited' };
    }
    // Cost 0 reads the count without adding to it.
    const locked =
      (await chargeRateLimit(db, RateLimits.passwordWrongPerEmail, email, 0)) !== null;

    // Always one scrypt, whichever way this is going to end: against the
    // address's own hash when it has one and may sign in, else the dummy.
    const stored = isOrganizerEmailAllowed(email)
      ? getOrganizerPasswords().get(email)
      : undefined;
    const tooLong = input.password.length > MAX_PASSWORD_LENGTH;
    const matches = await verifyPassword(
      tooLong ? '' : input.password,
      stored ?? DUMMY_PASSWORD_HASH,
    );

    if (!stored || !matches || tooLong || locked) {
      if (!locked) await chargeRateLimit(db, RateLimits.passwordWrongPerEmail, email);
      // The domain only: never the password, its hash or the address.
      log.warn({ emailDomain: extractEmailDomain(email), locked }, 'password sign-in failed');
      return { ok: false, reason: 'invalid' };
    }
    const url = await createPasswordSignInUrl(db, { email, callbackPath: input.callbackPath });
    return { ok: true, url };
  } catch (err) {
    log.error({ err }, 'password sign-in errored');
    return { ok: false, reason: 'failed' };
  }
}
