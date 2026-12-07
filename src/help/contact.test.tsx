// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe('HelpContact', () => {
  it('links the address by default', async () => {
    const { HelpContact } = await import('./contact');
    const { container } = render(<HelpContact locale="en" />);
    expect(container.querySelector('a[href^="mailto:"]')).not.toBeNull();
  });

  it.each(['en', 'de', 'sv'] as const)(
    'shows no address or mailto when hidden (%s)',
    async (locale) => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_SUPPORT_EMAIL', 'true');
      vi.stubEnv('NEXT_PUBLIC_OPERATOR_NAME', 'Acme Co.');
      const { HelpContact } = await import('./contact');
      const { container } = render(<HelpContact locale={locale} />);
      expect(container.innerHTML).not.toContain('mailto:');
      expect(container.textContent).not.toContain('@');
      expect(container.textContent).toContain('Acme Co.');
    },
  );
});
