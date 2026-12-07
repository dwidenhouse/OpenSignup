import { getEnv } from '@/lib/env';
import { normalizeEmail } from '@/schemas/common';

/**
 * The addresses `ORGANIZER_EMAILS` names, trimmed and lower-cased, or null
 * when it is unset or empty (anyone may sign in). Entries are split on
 * commas; blank ones (a trailing comma) are dropped.
 */
export function parseOrganizerAllowlist(raw: string | undefined): ReadonlySet<string> | null {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => normalizeEmail(entry))
    .filter((entry) => entry.length > 0);
  return entries.length > 0 ? new Set(entries) : null;
}

/**
 * Whether this address may become or act as an organizer. Always true while
 * `ORGANIZER_EMAILS` is unset. Every path that creates an organizer, a
 * session or a sign-in email asks this, so the list is enforced in more than
 * one place and none of them has to trust another.
 */
export function isOrganizerEmailAllowed(
  email: string | null | undefined,
  raw: string | undefined = getEnv().ORGANIZER_EMAILS,
): boolean {
  const allowlist = parseOrganizerAllowlist(raw);
  if (!allowlist) return true;
  return typeof email === 'string' && allowlist.has(normalizeEmail(email));
}
