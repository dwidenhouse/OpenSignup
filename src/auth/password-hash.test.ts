import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  parseOrganizerPasswords,
  parsePasswordHash,
  verifyPassword,
} from './password-hash';

const FAST = { N: 16_384, r: 8, p: 1 };
const PASSWORD = 'correct horse battery';

describe('password hashes', () => {
  it('round-trips, in a format with no $ and the default cost', async () => {
    const hash = await hashPassword(PASSWORD);
    expect(hash).toMatch(/^scrypt:131072:8:1:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]{43}$/);
    expect(hash).not.toContain('$');
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword(`${PASSWORD}!`, hash)).toBe(false);
  });

  it('salts: the same password hashes differently each time', async () => {
    expect(await hashPassword(PASSWORD, FAST)).not.toBe(await hashPassword(PASSWORD, FAST));
  });

  it('reads the cost from the hash it checks', async () => {
    const hash = await hashPassword(PASSWORD, { N: 32_768, r: 8, p: 2 });
    expect(parsePasswordHash(hash)).toMatchObject({ ok: true, value: { N: 32_768, r: 8, p: 2 } });
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
  });

  it('says false, and does not throw, for a hash that does not parse', async () => {
    expect(await verifyPassword(PASSWORD, 'not-a-hash')).toBe(false);
  });

  it('has a dummy hash that parses at the default cost and matches nothing', async () => {
    expect(parsePasswordHash(DUMMY_PASSWORD_HASH)).toMatchObject({
      ok: true,
      value: { N: 131_072 },
    });
    expect(await verifyPassword('', DUMMY_PASSWORD_HASH)).toBe(false);
  });

  it.each([
    ['wrong scheme', 'bcrypt:131072:8:1:AAAAAAAAAAAAAAAAAAAAAA:' + 'A'.repeat(43)],
    ['too few parts', 'scrypt:131072:8:1:AAAAAAAAAAAAAAAAAAAAAA'],
    ['N not a power of two', 'scrypt:100000:8:1:AAAAAAAAAAAAAAAAAAAAAA:' + 'A'.repeat(43)],
    ['N too small', 'scrypt:1024:8:1:AAAAAAAAAAAAAAAAAAAAAA:' + 'A'.repeat(43)],
    ['r zero', 'scrypt:131072:0:1:AAAAAAAAAAAAAAAAAAAAAA:' + 'A'.repeat(43)],
    ['salt not base64url', 'scrypt:131072:8:1:AAAA+AAAAAAAAAAAAAAAAA:' + 'A'.repeat(43)],
    ['key too short', 'scrypt:131072:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAA'],
  ])('rejects %s', (_name, hash) => {
    expect(parsePasswordHash(hash).ok).toBe(false);
  });
});

describe('parseOrganizerPasswords', () => {
  const good = `scrypt:16384:8:1:${'A'.repeat(22)}:${'A'.repeat(43)}`;

  it('reads address=hash entries, lower-cased, with blanks dropped', () => {
    const parsed = parseOrganizerPasswords(` Pat@Example.com=${good}, ,lee@example.com=${good},`);
    expect(parsed).toMatchObject({ ok: true });
    if (parsed.ok) expect([...parsed.value.keys()]).toEqual(['pat@example.com', 'lee@example.com']);
  });

  it('is empty, not an error, when unset', () => {
    expect(parseOrganizerPasswords(undefined)).toEqual({ ok: true, value: new Map() });
  });

  it('names the address for a bad hash, and never the hash', () => {
    const bad = `scrypt:16384:8:1:${'A'.repeat(22)}:secret-looking-value!`;
    const parsed = parseOrganizerPasswords(`pat@example.com=${bad}`);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.problems.join('\n')).toContain('pat@example.com');
      expect(parsed.problems.join('\n')).not.toContain('secret-looking-value');
    }
  });

  it('refuses an entry with no =, one with no address, and a duplicate', () => {
    for (const raw of [good, `=${good}`, `pat@example.com=${good},PAT@example.com=${good}`]) {
      expect(parseOrganizerPasswords(raw).ok).toBe(false);
    }
  });
});

describe('scripts/hash-password.mjs', () => {
  const script = path.resolve(import.meta.dirname, '../../scripts/hash-password.mjs');

  it('prints one hash line for a piped password, which verifies here', async () => {
    const out = execFileSync('node', [script], { input: `${PASSWORD}\n`, encoding: 'utf8' });
    expect(out.trim().split('\n')).toHaveLength(1);
    expect(out).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, out.trim())).toBe(true);
  }, 30_000);

  it('refuses a password under 14 characters, printing no hash', () => {
    const run = spawnSync('node', [script], { input: 'short\n', encoding: 'utf8' });
    expect(run.status).not.toBe(0);
    expect(run.stdout).toBe('');
  });
});
