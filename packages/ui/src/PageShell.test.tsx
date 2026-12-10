import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PageShell, { APP_BACKGROUND_CLASS } from './PageShell';

describe('PageShell', () => {
  it('renders a full-height main with the shared background', () => {
    render(
      <PageShell className="items-center justify-center">
        <span>content</span>
      </PageShell>,
    );

    const main = screen.getByText('content').closest('main');
    expect(main).toBeTruthy();
    expect(main?.className).toContain('min-h-screen');
    expect(main?.className).toContain(APP_BACKGROUND_CLASS);
    expect(main?.className).toContain('items-center');
  });
});
