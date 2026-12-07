import { describe, expect, it } from 'vitest';
import { parseSiteConfig } from './site-config';

const base = {
  NEXT_PUBLIC_INSTANCE_NAME: 'Acme',
  NEXT_PUBLIC_SOURCE_URL: 'https://example.com/src',
  NEXT_PUBLIC_GOVERNING_LAW: 'England and Wales',
};

describe('NEXT_PUBLIC_HIDE_SUPPORT_EMAIL', () => {
  it('keeps the address by default', () => {
    const c = parseSiteConfig({ ...base, NEXT_PUBLIC_SUPPORT_EMAIL: 'pat@example.com' });
    expect(c.HIDE_SUPPORT_EMAIL).toBe(false);
    expect(c.SUPPORT_EMAIL).toBe('pat@example.com');
  });

  it('drops the address when true, and no longer requires it', () => {
    const c = parseSiteConfig({ ...base, NEXT_PUBLIC_HIDE_SUPPORT_EMAIL: 'true' });
    expect(c.HIDE_SUPPORT_EMAIL).toBe(true);
    expect(c.SUPPORT_EMAIL).toBeNull();
    const withEmail = parseSiteConfig({
      ...base,
      NEXT_PUBLIC_HIDE_SUPPORT_EMAIL: 'true',
      NEXT_PUBLIC_SUPPORT_EMAIL: 'pat@example.com',
    });
    expect(withEmail.SUPPORT_EMAIL).toBeNull();
  });

  it('still requires the address when false', () => {
    expect(() => parseSiteConfig({ ...base, NEXT_PUBLIC_HIDE_SUPPORT_EMAIL: 'false' })).toThrow(
      /NEXT_PUBLIC_SUPPORT_EMAIL/,
    );
  });
});
