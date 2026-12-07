import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * Organizer password hashes: `scrypt:<N>:<r>:<p>:<salt>:<key>`, salt and key
 * base64url. No `$` in it, which Docker Compose would read as interpolation
 * in a `.env` file. Node's own `crypto.scrypt`, so there is no native
 * dependency. `scripts/hash-password.mjs` makes the same format with the same
 * defaults and has no imports from `src/` (it has to run in the production
 * image, which has no tsx); a test checks that the two agree.
 *
 * The password is hashed as the UTF-8 bytes of the string as typed, with no
 * normalisation, in both places.
 */

export const SCRYPT_DEFAULTS = { N: 131_072, r: 8, p: 1, saltBytes: 16, keyBytes: 32 } as const;
export const MIN_PASSWORD_LENGTH = 14;
/** Longer than this is refused without hashing it, so one request cannot be made to cost more. */
export const MAX_PASSWORD_LENGTH = 1024;

export interface ScryptParams {
  N: number;
  r: number;
  p: number;
}

export interface ParsedHash extends ScryptParams {
  salt: Buffer;
  key: Buffer;
}

const B64URL = /^[A-Za-z0-9_-]+$/;

/** Memory scrypt needs for these parameters (128 * N * r), with headroom. */
function maxmemFor({ N, r, p }: ScryptParams): number {
  return 128 * r * (N + p + 2) * 2;
}

function derive(password: string, salt: Buffer, params: ScryptParams, keyLength: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      Buffer.from(password, 'utf8'),
      salt,
      keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem: maxmemFor(params) },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(
  password: string,
  params: ScryptParams = SCRYPT_DEFAULTS,
): Promise<string> {
  const salt = randomBytes(SCRYPT_DEFAULTS.saltBytes);
  const key = await derive(password, salt, params, SCRYPT_DEFAULTS.keyBytes);
  return [
    'scrypt',
    params.N,
    params.r,
    params.p,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join(':');
}

function decode(part: string, min: number, max: number): Buffer | null {
  if (!B64URL.test(part)) return null;
  const bytes = Buffer.from(part, 'base64url');
  if (bytes.length < min || bytes.length > max || bytes.toString('base64url') !== part) return null;
  return bytes;
}

/** The hash's parts, or a short reason it is not one (never the hash itself). */
export function parsePasswordHash(
  stored: string,
): { ok: true; value: ParsedHash } | { ok: false; reason: string } {
  const parts = stored.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return { ok: false, reason: 'not in the form scrypt:<N>:<r>:<p>:<salt>:<key>' };
  }
  const [, n, r, p, saltPart, keyPart] = parts as [string, string, string, string, string, string];
  const num = (s: string) => (/^[1-9]\d{0,9}$/.test(s) ? Number(s) : NaN);
  const N = num(n);
  const R = num(r);
  const P = num(p);
  // 2^14 is the smallest worth having; 2^20 at r=8 is already a gigabyte.
  if (!Number.isInteger(Math.log2(N)) || N < 2 ** 14 || N > 2 ** 20) {
    return { ok: false, reason: 'N must be a power of two from 16384 to 1048576' };
  }
  if (!(R >= 1 && R <= 32)) return { ok: false, reason: 'r must be from 1 to 32' };
  if (!(P >= 1 && P <= 16)) return { ok: false, reason: 'p must be from 1 to 16' };
  const salt = decode(saltPart, 8, 64);
  if (!salt) return { ok: false, reason: 'the salt is not base64url of 8 to 64 bytes' };
  const key = decode(keyPart, 16, 128);
  if (!key) return { ok: false, reason: 'the key is not base64url of 16 to 128 bytes' };
  return { ok: true, value: { N, r: R, p: P, salt, key } };
}

/**
 * Whether `password` is the one `stored` was made from: scrypt with the
 * stored parameters, compared in constant time. A hash that does not parse is
 * a failure, never a throw, so a bad entry cannot be told apart by its error.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (!parsed.ok) return false;
  const { salt, key, ...params } = parsed.value;
  const candidate = await derive(password, salt, params, key.length);
  return candidate.length === key.length && timingSafeEqual(candidate, key);
}

/**
 * A well-formed hash of no password anyone has, with the default cost. An
 * unknown address is checked against it so the answer takes as long as a real
 * one.
 */
export const DUMMY_PASSWORD_HASH = `scrypt:${SCRYPT_DEFAULTS.N}:${SCRYPT_DEFAULTS.r}:${SCRYPT_DEFAULTS.p}:${'A'.repeat(22)}:${'A'.repeat(43)}`;

/**
 * `ORGANIZER_PASSWORDS`: comma-separated `email=hash`. Returns the hashes by
 * lower-cased address, or the problems, which name the address (it is the
 * operator's own file) and never the hash.
 */
export function parseOrganizerPasswords(
  raw: string | undefined,
): { ok: true; value: Map<string, string> } | { ok: false; problems: string[] } {
  const value = new Map<string, string>();
  const problems: string[] = [];
  for (const entry of (raw ?? '').split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const at = trimmed.indexOf('=');
    const email = (at < 0 ? trimmed : trimmed.slice(0, at)).trim().toLowerCase();
    if (at < 0 || !email.includes('@') || /\s/.test(email)) {
      problems.push(
        `ORGANIZER_PASSWORDS: an entry${at < 0 ? '' : ` for "${email}"`} is not in the form email=hash`,
      );
      continue;
    }
    if (value.has(email)) {
      problems.push(`ORGANIZER_PASSWORDS: ${email} is listed twice`);
      continue;
    }
    const hash = trimmed.slice(at + 1).trim();
    const parsed = parsePasswordHash(hash);
    if (!parsed.ok) {
      problems.push(`ORGANIZER_PASSWORDS: the hash for ${email} is not valid: ${parsed.reason}`);
      continue;
    }
    value.set(email, hash);
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, value };
}
