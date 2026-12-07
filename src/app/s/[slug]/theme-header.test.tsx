// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHRISTMAS_VERSE, CHRISTMAS_VERSE_REF, ThemeHeader } from './theme-header';

afterEach(cleanup);

describe('ThemeHeader', () => {
  it('shows the verse as real text, with its reference, for christmas', () => {
    const { container } = render(<ThemeHeader theme="christmas" />);
    expect(screen.getByText(new RegExp(CHRISTMAS_VERSE.slice(0, 30)))).toBeInTheDocument();
    expect(screen.getByText(CHRISTMAS_VERSE_REF)).toBeInTheDocument();
    // All art is hidden from assistive technology.
    const svgs = [...container.querySelectorAll('svg')];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(
        svg.getAttribute('aria-hidden') === 'true' || svg.closest('[aria-hidden="true"]'),
      ).toBeTruthy();
    }
  });

  it('is a decorative gold divider for church, with no verse', () => {
    const { container } = render(<ThemeHeader theme="church" />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container).not.toHaveTextContent('Luke');
  });

  it('renders nothing for classic', () => {
    const { container } = render(<ThemeHeader theme="classic" />);
    expect(container).toBeEmptyDOMElement();
  });
});
