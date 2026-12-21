import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RigValues } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';
import { useRigControls } from './useRigControls';
import type { RigControlSeed } from '@/lib/rigControls';

type SendMock = ReturnType<typeof vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>>;
type SubscribeHandler = (event: WsTopicEvent) => void;

const seed: readonly RigControlSeed[] = [
  { name: 'AF', kind: 'level', range: { float: true, min: 0, max: 1, step: 0.01 }, core: true },
  { name: 'NB', kind: 'func', core: true },
  { name: 'MISSING', kind: 'level' },
];

interface SetupOptions {
  connectionState?: 'connected' | 'disconnected';
  enabled?: boolean;
  send?: SendMock;
}

function defaultSend(): SendMock {
  return vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
    const a = args as { names?: string[]; name?: string; value?: number | boolean };
    if (cmd === 'rig.get') {
      const name = a.names?.[0];
      if (name === 'AF') return { levels: { AF: 0.5 } } satisfies RigValues;
      if (name === 'NB') return { funcs: { NB: true } } satisfies RigValues;
      throw new Error('this rig has no such control');
    }
    if (cmd === 'rig.watch') return { names: a.names, interval_ms: 1000 };
    if (cmd === 'rig.set') {
      const value = a.value;
      if (typeof value === 'boolean') return { funcs: { [a.name as string]: value } };
      return { levels: { [a.name as string]: value } };
    }
    return {};
  });
}

function setup(options: SetupOptions = {}) {
  const send = options.send ?? defaultSend();
  let handler: SubscribeHandler | null = null;
  const subscribe = vi.fn((_topic: string, h: SubscribeHandler) => {
    handler = h;
    return () => {
      handler = null;
    };
  });

  const initial = {
    send,
    subscribe,
    connectionState: options.connectionState ?? 'connected',
    enabled: options.enabled ?? true,
    seed,
  };

  const hook = renderHook((props: typeof initial) => useRigControls(props), {
    initialProps: initial,
  });

  return {
    send,
    subscribe,
    result: hook.result,
    rerender: (patch: Partial<typeof initial>) => hook.rerender({ ...initial, ...patch }),
    fireRigEvent: (data: RigValues, snapshot = false) => {
      act(() =>
        handler?.({ topic: 'radio.rig', seq: 1, ts: '', snapshot, data }),
      );
    },
  };
}

describe('useRigControls', () => {
  it('discovers controls by probing, then watches the found union', async () => {
    const { result, send } = setup();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.controls.map((c) => c.name)).toEqual(['AF', 'NB']);
    expect(send).toHaveBeenCalledWith('rig.watch', { names: ['AF', 'NB'] });
    expect(send).toHaveBeenCalledWith('rig.get', { names: ['AF'] });
    expect(send).toHaveBeenCalledWith('rig.get', { names: ['NB'] });
    expect(send).toHaveBeenCalledWith('rig.get', { names: ['MISSING'] });
  });

  it('reports unsupported when no seed control exists on the rig', async () => {
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async () => {
      throw new Error('no such control');
    });
    const { result } = setup({ send });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.unsupported).toBe(true);
    expect(result.current.controls).toEqual([]);
    expect(send).not.toHaveBeenCalledWith('rig.watch', expect.anything());
  });

  it('does not discover while disconnected', async () => {
    const { result, send } = setup({ connectionState: 'disconnected' });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(send).not.toHaveBeenCalled();
    expect(result.current.controls).toEqual([]);
  });

  it('applies radio.rig events to the confirmed values', async () => {
    const { result, fireRigEvent } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    fireRigEvent({ levels: { AF: 0.9 }, funcs: { NB: false } });

    const af = result.current.controls.find((c) => c.name === 'AF');
    expect(af?.value).toBe(0.9);
    const nb = result.current.controls.find((c) => c.name === 'NB');
    expect(nb?.value).toBe(false);
  });

  it('optimistically updates on set and flushes a single rig.set on commit', async () => {
    const { result, send } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.set('AF', 0.6);
      result.current.set('AF', 0.7);
    });

    // Optimistic: the displayed value moves immediately.
    const af = result.current.controls.find((c) => c.name === 'AF');
    expect(af?.value).toBe(0.7);

    send.mockClear();
    act(() => result.current.commit('AF'));
    await act(async () => {});

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('rig.set', { name: 'AF', value: 0.7 });
  });

  it('sends a coalesced rig.set after the debounce without a commit', async () => {
    const { result, send } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.set('NB', false);
    });

    send.mockClear();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });

    expect(send).toHaveBeenCalledWith('rig.set', { name: 'NB', value: false });
  });

  it('reverts to the confirmed value and surfaces the error on a failed set', async () => {
    const send = defaultSend();
    const { result } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    send.mockImplementation(async (cmd, args) => {
      const a = args as { name?: string };
      if (cmd === 'rig.set' && a.name === 'AF') throw new Error('AF: the rig did not answer');
      if (cmd === 'rig.get') {
        const name = (args as { names?: string[] }).names?.[0];
        if (name === 'AF') return { levels: { AF: 0.5 } };
        if (name === 'NB') return { funcs: { NB: true } };
        throw new Error('no such control');
      }
      return {};
    });

    act(() => result.current.set('AF', 0.99));
    act(() => result.current.commit('AF'));
    await act(async () => {});

    const af = result.current.controls.find((c) => c.name === 'AF');
    expect(af?.value).toBe(0.5);
    expect(result.current.error).toBe('AF: the rig did not answer');
  });

  it('ignores set while disabled', async () => {
    const { result, send } = setup({ enabled: false });
    act(() => result.current.set('AF', 0.9));
    expect(send).not.toHaveBeenCalled();
  });

  it('merges partial radio.rig events without dropping other buckets', async () => {
    const { result, fireRigEvent } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    // A partial (non-snapshot) event carries only the changed bucket.
    fireRigEvent({ levels: { AF: 0.25 } });

    const af = result.current.controls.find((c) => c.name === 'AF');
    const nb = result.current.controls.find((c) => c.name === 'NB');
    expect(af?.value).toBe(0.25);
    expect(nb).toBeDefined();
    expect(nb?.value).toBe(true);
  });

  it('replaces confirmed with a snapshot event', async () => {
    const { result, fireRigEvent } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    fireRigEvent({ levels: { AF: 0.9 } }, true);

    const nb = result.current.controls.find((c) => c.name === 'NB');
    expect(nb).toBeUndefined();
  });

  it('keeps a newer pending value when an earlier set reply lands', async () => {
    let resolveFirst: ((v: RigValues) => void) | undefined;
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      const a = args as { names?: string[]; name?: string; value?: number | boolean };
      if (cmd === 'rig.get') {
        const name = a.names?.[0];
        if (name === 'AF') return { levels: { AF: 0.5 } } satisfies RigValues;
        if (name === 'NB') return { funcs: { NB: true } } satisfies RigValues;
        throw new Error('this rig has no such control');
      }
      if (cmd === 'rig.watch') return { names: a.names, interval_ms: 1000 };
      if (cmd === 'rig.set') {
        if (a.name === 'AF' && a.value === 0.6) {
          return new Promise<RigValues>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return { levels: { [a.name as string]: a.value as number } } satisfies RigValues;
      }
      return {};
    });
    const { result } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.set('AF', 0.6);
      result.current.commit('AF');
    });

    // While the 0.6 set is in flight, the user drags further.
    act(() => result.current.set('AF', 0.7));

    // The 0.6 reply lands; it must not clear the newer 0.7 pending value.
    await act(async () => {
      resolveFirst?.({ levels: { AF: 0.6 } });
    });

    const af = result.current.controls.find((c) => c.name === 'AF');
    expect(af?.value).toBe(0.7);

    // The newer value is still flushed by its own coalesce timer.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });
    expect(send).toHaveBeenCalledWith('rig.set', { name: 'AF', value: 0.7 });
  });
});
