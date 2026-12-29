import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PageContainer from './PageContainer';

describe('PageContainer', () => {
  it('defaults to the app width and padding', () => {
    render(
      <PageContainer>
        <span>default</span>
      </PageContainer>,
    );

    const container = screen.getByText('default').parentElement;
    expect(container?.className).toContain('max-w-app');
    expect(container?.className).toContain('px-4');
    expect(container?.className).toContain('py-8');
  });

  it('applies the width scale, padding and centering', () => {
    render(
      <PageContainer width="form" paddingY="lg">
        <span>content</span>
      </PageContainer>,
    );

    const container = screen.getByText('content').parentElement;
    expect(container?.className).toContain('max-w-2xl');
    expect(container?.className).toContain('mx-auto');
    expect(container?.className).toContain('px-4');
    expect(container?.className).toContain('py-8');
  });

  it('keeps the narrow `wide` width for content pages', () => {
    render(
      <PageContainer width="wide">
        <span>narrow</span>
      </PageContainer>,
    );

    const container = screen.getByText('narrow').parentElement;
    expect(container?.className).toContain('max-w-5xl');
  });

  it('supports full-bleed immersive pages', () => {
    render(
      <PageContainer width="immersive" paddingY="none" paddingX={false}>
        <span>map</span>
      </PageContainer>,
    );

    const container = screen.getByText('map').parentElement;
    expect(container?.className).not.toContain('max-w');
    expect(container?.className).not.toContain('px-4');
    expect(container?.className).not.toContain('py-');
  });
});
