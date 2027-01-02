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

  it('uses the wide variant when size="lg"', () => {
    const { container } = render(
      <Modal open title="T" size="lg" onClose={() => {}}>
        <p>x</p>
      </Modal>,
    );

    expect(container.querySelector('dialog')?.className).toContain('max-w-4xl');
  });

  it('closes on a backdrop click but not on a panel click', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open title="T" onClose={onClose}>
        <p>content</p>
      </Modal>,
    );
    const dialog = container.querySelector('dialog')!;
    const content = container.querySelector('p')!;

    fireEvent.click(content);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
