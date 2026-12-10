import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingSpinner from './LoadingSpinner';

describe('LoadingSpinner', () => {
  it('announces the loading state and renders the HF signal waves', () => {
    render(<LoadingSpinner label="Loading map…" />);

    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('Loading map…')).toBeTruthy();

    expect(status.querySelectorAll('.hermes-signal-loader__ring')).toHaveLength(3);
    expect(status.querySelector('.hermes-signal-loader__core')).toBeTruthy();
  });
});
