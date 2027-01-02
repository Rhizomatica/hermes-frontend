import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RigControlInfo, RigValues } from '@hermes/api';
import type { WsTopicEvent } from '@hermes/shared-auth';
import { useRigControls } from './useRigControls';

type SendMock = ReturnType<typeof vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>>;
type SubscribeHandler = (event: WsTopicEvent) => void;

const CAPABILITIES: RigControlInfo[] = [
  { name: 'AF', kind: 'level', type: 'float', get: true, set: true, min: 0, max: 1, step: 0.01 },
  { name: 'NB', kind: 'func', type: 'bool', get: true, set: true, min: null, max: null, step: null },
];

const INITIAL_VALUES: RigValues = { levels: { AF: 0.5 }, funcs: { NB: true } };

interface SetupOptions {
  connectionState?: 'connected' | 'disconnected';
  enabled?: boolean;
  send?: SendMock;
}

function defaultSend(): SendMock {
  return vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
    const a = args as { names?: string[]; name?: string; value?: number | boolean };
    if (cmd === 'rig.controls') return { controls: CAPABILITIES };
    if (cmd === 'rig.get') return INITIAL_VALUES;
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
  it('discovers controls via rig.controls, reads initial values, then watches', async () => {
    const { result, send } = setup();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.controls.map((c) => c.name)).toEqual(['AF', 'NB']);
    expect(send).toHaveBeenCalledWith('rig.controls', {});
    expect(send).toHaveBeenCalledWith('rig.get', { names: ['AF', 'NB'] });
    expect(send).toHaveBeenCalledWith('rig.watch', { names: ['AF', 'NB'] });
  });

  it('reports unsupported when rig.controls is unavailable', async () => {
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async () => {
      throw new Error('not_supported');
    });
    const { result } = setup({ send });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.unsupported).toBe(true);
    expect(result.current.controls).toEqual([]);
    expect(send).not.toHaveBeenCalledWith('rig.watch', expect.anything());
  });

  it('reports unsupported when the rig has no controls', async () => {
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd) => {
      if (cmd === 'rig.controls') return { controls: [] };
      return {};
    });
    const { result } = setup({ send });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.unsupported).toBe(true);
    expect(result.current.controls).toEqual([]);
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
      if (cmd === 'rig.controls') return { controls: CAPABILITIES };
      if (cmd === 'rig.get') return INITIAL_VALUES;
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

  it('ignores set for a non-settable control', async () => {
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd) => {
      if (cmd === 'rig.controls') return { controls: [{ ...CAPABILITIES[1], name: 'TUNER', set: false }] };
      if (cmd === 'rig.get') return INITIAL_VALUES;
      if (cmd === 'rig.watch') return {};
      return {};
    });
    const { result } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.set('TUNER', true));

    expect(send).not.toHaveBeenCalledWith('rig.set', expect.anything());
  });

  it('ignores set with a mismatched value type', async () => {
    const { result, send } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.set('AF', true); // level expects a number
      result.current.set('NB', 1); // func expects a boolean
    });

    expect(send).not.toHaveBeenCalledWith('rig.set', expect.anything());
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

  it('merges a snapshot event without dropping other buckets', async () => {
    const { result, fireRigEvent } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Even a snapshot (whose watch read can arrive empty) must not wipe the
    // values rig.get already fetched: it merges, keeping the other buckets.
    fireRigEvent({ levels: { AF: 0.9 } }, true);

    const af = result.current.controls.find((c) => c.name === 'AF');
    const nb = result.current.controls.find((c) => c.name === 'NB');
    expect(af?.value).toBe(0.9);
    expect(nb).toBeDefined();
    expect(nb?.value).toBe(true);
  });

  it('keeps a newer pending value when an earlier set reply lands', async () => {
    let resolveFirst: ((v: RigValues) => void) | undefined;
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      const a = args as { names?: string[]; name?: string; value?: number | boolean };
      if (cmd === 'rig.controls') return { controls: CAPABILITIES };
      if (cmd === 'rig.get') return INITIAL_VALUES;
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

  it('reads only the first 32 controls on discovery and the rest on demand', async () => {
    const capabilities: RigControlInfo[] = Array.from({ length: 35 }, (_, i) => ({
      name: `L${i}`,
      kind: 'level',
      type: 'float',
      get: true,
      set: true,
      min: 0,
      max: 1,
      step: 0.01,
    }));
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      const a = args as { names?: string[] };
      if (cmd === 'rig.controls') return { controls: capabilities };
      if (cmd === 'rig.get') {
        const values: Record<string, number> = {};
        for (const name of a.names ?? []) values[name] = 0.5;
        return { levels: values };
      }
      if (cmd === 'rig.watch') return { names: a.names, interval_ms: 1000 };
      return {};
    });
    const { result } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // The bounded watch covers only the first 32; the tail is still unknown.
    const getCalls = send.mock.calls.filter(([c]) => c === 'rig.get');
    expect(getCalls).toHaveLength(1);
    expect((getCalls[0][1] as { names: string[] }).names).toHaveLength(32);
    expect(result.current.controls.find((c) => c.name === 'L33')?.value).toBeNull();

    await act(async () => {
      await result.current.readRemaining();
    });

    const callsAfter = send.mock.calls.filter(([c]) => c === 'rig.get');
    expect(callsAfter).toHaveLength(2);
    expect((callsAfter[1][1] as { names: string[] }).names).toEqual(['L32', 'L33', 'L34']);
    expect(result.current.controls.find((c) => c.name === 'L33')?.value).toBe(0.5);
  });

  it('isolates a failing CAT read so working controls keep their values', async () => {
    const capabilities: RigControlInfo[] = [
      { name: 'AF', kind: 'level', type: 'float', get: true, set: true, min: 0, max: 1, step: 0.01 },
      { name: 'RF', kind: 'level', type: 'float', get: true, set: true, min: 0, max: 1, step: 0.01 },
      { name: 'VOX', kind: 'func', type: 'bool', get: true, set: true, min: null, max: null, step: null },
    ];
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      const a = args as { names?: string[] };
      if (cmd === 'rig.controls') return { controls: capabilities };
      if (cmd === 'rig.get') {
        if ((a.names ?? []).includes('RF')) throw new Error('RF: read error');
        const values: RigValues = { levels: {}, funcs: {} };
        for (const name of a.names ?? []) {
          if (name === 'VOX') values.funcs![name] = true;
          else values.levels![name] = 0.5;
        }
        return values;
      }
      if (cmd === 'rig.watch') return { names: a.names };
      return {};
    });
    const { result } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const af = result.current.controls.find((c) => c.name === 'AF');
    const vox = result.current.controls.find((c) => c.name === 'VOX');
    const rf = result.current.controls.find((c) => c.name === 'RF');
    expect(af?.value).toBe(0.5);
    expect(vox?.value).toBe(true);
    expect(rf?.value).toBeNull();
    expect(rf?.unavailable).toBe(true);
    expect(send).toHaveBeenCalledWith('rig.watch', { names: ['AF', 'VOX'] });

    send.mockResolvedValueOnce({ levels: { RF: 0.6 } });
    await act(async () => result.current.readRemaining());
    expect(send).toHaveBeenCalledWith('rig.get', { names: ['RF'] });
    expect(send).toHaveBeenLastCalledWith('rig.watch', { names: ['AF', 'RF', 'VOX'] });
    expect(result.current.controls[1].value).toBe(0.6);
    expect(result.current.controls[1].unavailable).toBeFalsy();
  });

  it('drops failed watch values and accepts recovery at the same value', async () => {
    const { result, fireRigEvent } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    fireRigEvent({ unavailable: ['AF'], funcs: { NB: false } });
    expect(result.current.controls[0]).toMatchObject({ unavailable: true, value: null });
    expect(result.current.controls[1].value).toBe(false);
    fireRigEvent({ levels: { AF: 0.5 } });
    expect(result.current.controls[0].value).toBe(0.5);
    expect(result.current.controls[0].unavailable).toBeFalsy();
  });

  it('stops CAT retries and watch setup after disconnect', async () => {
    let reject!: (err: Error) => void;
    const send = defaultSend();
    send.mockResolvedValueOnce({ controls: CAPABILITIES });
    send.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    const { result, rerender } = setup({ send });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    rerender({ connectionState: 'disconnected' });
    await waitFor(() => expect(result.current.controls).toEqual([]));
    await act(async () => reject(new Error('closed')));
    expect(send.mock.calls.map(([cmd]) => cmd)).toEqual(['rig.controls', 'rig.get']);
  });

  it('ignores a previous session’s late on-demand read after reconnect', async () => {
    const controls = Array.from({ length: 33 }, (_, i) => ({ ...CAPABILITIES[0], name: 'L' + i }));
    let finish!: (values: RigValues) => void;
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      if (cmd === 'rig.controls') return { controls };
      if (cmd === 'rig.get') {
        const { names } = args as { names: string[] };
        return { levels: Object.fromEntries(names.map((name) => [name, 0.9])) };
      }
      return {};
    });
    const { result, rerender } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));
    send.mockImplementationOnce(() => new Promise<RigValues>((resolve) => { finish = resolve; }));
    const pending = result.current.readRemaining();
    rerender({ connectionState: 'disconnected' });
    await waitFor(() => expect(result.current.controls).toEqual([]));
    rerender({ connectionState: 'connected' });
    await waitFor(() => expect(result.current.controls[0]?.value).toBe(0.9));
    await act(async () => result.current.readRemaining());
    expect(result.current.controls[32].value).toBe(0.9);
    await act(async () => {
      finish({ levels: { L32: 0.1 } });
      await pending;
    });
    expect(result.current.controls[32].value).toBe(0.9);
  });

  it('clears previous-session values on reconnect', async () => {
    const { result, rerender } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.controls.find((c) => c.name === 'AF')?.value).toBe(0.5);

    rerender({ connectionState: 'disconnected' });

    await waitFor(() => expect(result.current.controls).toEqual([]));
  });

  it('discards an in-flight rig.set reply that lands after a reconnect', async () => {
    let resolveSet: ((v: RigValues) => void) | undefined;
    const send = vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async (cmd, args) => {
      const a = args as { names?: string[]; name?: string; value?: number | boolean };
      if (cmd === 'rig.controls') return { controls: CAPABILITIES };
      if (cmd === 'rig.get') return INITIAL_VALUES;
      if (cmd === 'rig.watch') return { names: a.names, interval_ms: 1000 };
      if (cmd === 'rig.set') {
        return new Promise<RigValues>((resolve) => {
          resolveSet = resolve;
        });
      }
      return {};
    });
    const { result, rerender } = setup({ send });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // A write goes in flight and does not resolve until after the reconnect.
    act(() => {
      result.current.set('AF', 0.8);
      result.current.commit('AF');
    });

    // Drop and restore the connection; the new session re-reads AF = 0.5.
    rerender({ connectionState: 'disconnected' });
    rerender({ connectionState: 'connected' });
    await waitFor(() =>
      expect(result.current.controls.find((c) => c.name === 'AF')?.value).toBe(0.5),
    );

    // The stale reply lands; it must not overwrite the fresh read.
    await act(async () => {
      resolveSet?.({ levels: { AF: 0.8 } });
    });

    expect(result.current.controls.find((c) => c.name === 'AF')?.value).toBe(0.5);
  });
});
