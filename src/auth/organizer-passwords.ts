import { getEnv } from '@/lib/env';
import { parseOrganizerPasswords } from './password-hash';

let cached: { raw: string | undefined; hashes: ReadonlyMap<string, string> } | null = null;

/**
 * `ORGANIZER_PASSWORDS` as hashes by lower-cased address, parsed once (the
 * env was validated at startup, so a bad entry never gets here). Re-parsed
 * only if the value itself changes, which only tests do.
 */
export function getOrganizerPasswords(raw: string | undefined = getEnv().ORGANIZER_PASSWORDS) {
  if (cached && cached.raw === raw) return cached.hashes;
  const parsed = parseOrganizerPasswords(raw);
  const hashes = parsed.ok ? parsed.value : new Map<string, string>();
  cached = { raw, hashes };
  return hashes;
}
