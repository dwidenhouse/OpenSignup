// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe.each([
  ['privacy', () => import('./privacy/page')],
  ['terms', () => import('./terms/page')],
])('%s page', (_name, load) => {
  it('shows the address by default', async () => {
    const Page = (await load()).default;
    const { container } = render(<Page />);
    expect(container.innerHTML).toContain('mailto:');
  });

  it('shows no address or mailto, and names the operator, when hidden', async () => {
    vi.stubEnv('NEXT_PUBLIC_HIDE_SUPPORT_EMAIL', 'true');
    vi.stubEnv('NEXT_PUBLIC_OPERATOR_NAME', 'Acme Co.');
    const Page = (await load()).default;
    const { container } = render(<Page />);
    expect(container.innerHTML).not.toContain('mailto:');
    expect(container.textContent).not.toMatch(/\S+@\S+/);
    expect(container.textContent).toContain('Acme Co.');
  });
});
