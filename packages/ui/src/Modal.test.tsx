import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import Modal from './Modal';

describe('Modal', () => {
  it('renders the title and children', () => {
    const { container } = render(
      <Modal open title="Rig controls" onClose={() => {}}>
        <p>AF gain</p>
      </Modal>,
    );
    expect(container.textContent).toContain('Rig controls');
    expect(container.textContent).toContain('AF gain');
  });

  it('opens and closes with the open prop', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close');

    const { rerender } = render(
      <Modal open={false} title="T" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(showModal).not.toHaveBeenCalled();

    rerender(
      <Modal open title="T" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(showModal).toHaveBeenCalledTimes(1);

    rerender(
      <Modal open={false} title="T" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(close).toHaveBeenCalledTimes(1);

    showModal.mockRestore();
    close.mockRestore();
  });

  it('calls onClose from the close button', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open title="Rig controls" onClose={onClose}>
        <p>AF gain</p>
      </Modal>,
    );

    const button = container.querySelector('button[aria-label="Close"]');
    expect(button).not.toBeNull();
    fireEvent.click(button!);

    expect(onClose).toHaveBeenCalled();
  });

  it('uses a custom close label', () => {
    const { container } = render(
      <Modal open title="T" closeLabel="Fechar" onClose={() => {}}>
        <p>x</p>
      </Modal>,
    );

    expect(container.querySelector('button[aria-label="Fechar"]')).not.toBeNull();
  });
});
