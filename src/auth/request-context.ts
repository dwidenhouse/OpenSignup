import { isIP } from 'node:net';
import { headers } from 'next/headers';

/**
 * `TRUSTED_PROXY_HOPS`, from `process.env` so a route can read it without the
 * rest of the server env. Anything but a positive whole number is 0.
 */
function trustedProxyHops(): number {
  const n = Number(process.env.TRUSTED_PROXY_HOPS);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * The client's address. With no trusted proxies (hops 0, the default) the first
 * `X-Forwarded-For` entry, else `X-Real-IP`: right for a deployment whose proxy
 * overwrites both, wrong for one that appends, where the client chooses the
 * first entry. With `TRUSTED_PROXY_HOPS=N` it is the Nth entry from the right,
 * the one the outermost trusted proxy appended, and `X-Real-IP` is ignored.
 */
export function extractClientIp(h: Headers, hops: number = trustedProxyHops()): string | null {
  const forwarded = h.get('x-forwarded-for');
  let raw: string | undefined;
  if (hops > 0) {
    const entries = forwarded?.split(',').map((e) => e.trim()) ?? [];
    raw = entries[entries.length - hops];
  } else {
    raw = forwarded?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || undefined;
  }
  return raw && isIP(raw) ? raw : null;
}

/**
 * Read the IP of the current Next.js request. Works inside server
 * actions, route handlers, and RSCs — anywhere `next/headers` is valid.
 * Returns null when called outside any request scope (e.g. background
 * jobs) so callers can fall back to a shared bucket.
 */
export async function getCurrentRequestIp(): Promise<string | null> {
  try {
    return extractClientIp(await headers());
  } catch {
    return null;
  }
}

/**
 * Read the current Next.js request's `Accept-Language` header, as sent, or
 * null when it has none or there is no request (outside any request scope),
 * as `getCurrentRequestIp` does. Account creation reads it once, for the new
 * organizer's language (`newOrganizerLocale`): Auth.js creates the account
 * in the callback request, which the browser that signs in makes itself,
 * whether from the magic link, the six-digit code or a sign-in provider such
 * as Google.
 */
export async function getCurrentRequestAcceptLanguage(): Promise<string | null> {
  try {
    return (await headers()).get('accept-language');
  } catch {
    return null;
  }
}
