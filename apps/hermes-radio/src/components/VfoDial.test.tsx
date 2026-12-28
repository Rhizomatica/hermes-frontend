import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../messages/en.json';
import VfoDial from './VfoDial';

function mount(disabled = false) {
  const step = vi.fn();
  const { container } = render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    <VfoDial frequency={14_205_678} mode="USB" stepHz={5000} disabled={disabled}
      onStep={step} onSet={vi.fn()} onStepChange={vi.fn()} />
  </NextIntlClientProvider>);
  return { step, digits: [...container.querySelectorAll('[data-tune-hz]')] };
}

it('tunes the digit under the pointer independently of the arrow step', () => {
  const { step, digits } = mount();
  expect(digits.map(d => d.textContent).join('')).toBe('14205678');
  digits.forEach((digit, index) => {
    fireEvent.wheel(digit, { deltaY: -100 });
    expect(step).toHaveBeenLastCalledWith(10 ** (7 - index));
    fireEvent.wheel(digit, { deltaY: 100 });
    expect(step).toHaveBeenLastCalledWith(-(10 ** (7 - index)));
  });
  fireEvent.wheel(screen.getByRole('button', { name: 'Direct frequency entry' }), { deltaY: -100 });
  expect(step).toHaveBeenLastCalledWith(5000);
});

it('leaves browser zoom alone', () => {
  const { step, digits } = mount();
  expect(fireEvent.wheel(digits[0], { deltaY: 100, ctrlKey: true })).toBe(true);
  expect(step).not.toHaveBeenCalled();
});

it('ignores the wheel while tuning is disabled', () => {
  const { step, digits } = mount(true);
  fireEvent.wheel(digits[0], { deltaY: -100 });
  expect(step).not.toHaveBeenCalled();
});
