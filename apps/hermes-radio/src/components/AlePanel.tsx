'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Antenna, ChevronDown } from 'lucide-react';
import { useWebSocket } from '@hermes/shared-auth';
import {
  ALE_ADDRESS_MAX, ALE_ADDRESS_RE, ALE_AMD_MAX, normalizeAmd, renderAmd, useAle,
  type AleCallArgs, type AleGeneration, type AleWaveform,
} from '@hermes/ale';

const field = 'mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground';
const button = 'min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-elevated disabled:opacity-40';

export default function AlePanel({ locked = false }: { locked?: boolean }) {
  const t = useTranslations('ale');
  const ale = useAle();
  const { hello } = useWebSocket();
  const { state, events, role, connectionState } = ale;
  const [expanded, setExpanded] = useState(false);
  const [generation, setGeneration] = useState<AleGeneration | ''>('');
  const [waveform, setWaveform] = useState<AleWaveform>('deep');
  const [service, setService] = useState('ssb');
  const [peer, setPeer] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const waiting = state?.call_waiting || state?.state === 'RINGING';
  const open = expanded || !!waiting;
  const online = connectionState === 'connected';
  const disabled = locked || !online || !state?.running || pending ||
    (role !== 'operator' && role !== 'admin');
  const can = (command: string) => !disabled && !!hello?.commands?.includes('ale.' + command);
  const active = state?.mode === 'listen' || state?.mode === 'scan';
  const idle = state?.state === 'IDLE' || state?.state === 'SCANNING';
  const gen = generation || state?.calls_generation || '2g';
  const signal = gen === '4g' ? { generation: gen, waveform } : { generation: gen };
  const amd = normalizeAmd(message);
  const address = peer.trim().toUpperCase();
  const valid = ALE_ADDRESS_RE.test(address) && address.length <= ALE_ADDRESS_MAX;
  const callId = state?.call?.id;
  const summary = !online ? t('offline') : !state ? t('unavailable') :
    !state.running ? t('off') : [state.generation?.toUpperCase(), state.state, state.peer].filter(Boolean).join(' · ');

  async function run(action: () => Promise<unknown>, confirm?: string) {
    if (disabled || (confirm && !window.confirm(t('confirm', { action: confirm })))) return;
    setPending(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }

  function call() {
    if (!valid || !amd.ok) return;
    const args: AleCallArgs = { ...signal, to: address };
    if (amd.value) args.amd = amd.value;
    if (service === 'data') args.handoff = 'data';
    if (service === 'ssb' || service === 'rade') {
      args.handoff = 'voice';
      args.voice_mode = service;
    }
    void run(() => ale.call(args), t('call') + ' ' + address + ' · ' + gen.toUpperCase());
  }

  return (
    <section aria-label="ALE" className="rounded-xl border border-border bg-card px-4">
      <button type="button" className="flex min-h-12 w-full items-center gap-2 text-sm"
        aria-expanded={open} onClick={() => setExpanded(!expanded)}>
        <Antenna aria-hidden className="h-5 w-5 text-primary" />
        <strong>ALE</strong>
        <span className="ml-auto text-right font-mono text-xs">{summary}</span>
        <ChevronDown aria-hidden className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div className="space-y-3 border-t border-border py-3 text-sm">
        {state?.running && <>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
            <strong>{state.self}</strong>
            <span>{state.mode}</span>
            {state.transmitting && <strong className="text-error">TX</strong>}
            {!!state.frequency_hz && <span>{state.frequency_hz / 1000} kHz {state.sideband}</span>}
            <span>{t('channels', { count: state.channels ?? 0 })}</span>
            {state.handoff && state.handoff !== 'none' && <span>{state.handoff}</span>}
          </div>
          {waiting && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-warning-soft p-2">
            <strong>{t('incoming')} · {state.peer || state.call?.peer}</strong>
            <button type="button" className={button} disabled={!can('accept')}
              onClick={() => run(() => ale.accept(callId), t('accept'))}>{t('accept')}</button>
            <button type="button" className={button} disabled={!can('reject')}
              onClick={() => run(() => ale.reject(callId))}>{t('reject')}</button>
          </div>}
          <div className="flex flex-wrap gap-2">
            {(['listen', 'scan'] as const).map(mode =>
              <button type="button" key={mode} className={button} aria-pressed={state.mode === mode}
                disabled={!can('start') || state.mode === mode || (active && !idle) || (mode === 'scan' && !state.channels)}
                onClick={() => run(() => ale.start(mode), t(mode))}>{t(mode)}</button>)}
            <button type="button" className={button} disabled={!can('stop') || !active}
              onClick={() => run(ale.stop)}>{t('monitor')}</button>
            {active && !idle && !waiting && <button type="button" className={button} disabled={!can('terminate')}
              onClick={() => run(() => ale.terminate(callId), t('end'))}>{t('end')}</button>}
          </div>
          <fieldset disabled={disabled || !active || !idle || !!waiting} className="grid gap-3 sm:grid-cols-2 disabled:opacity-60">
            <label>{t('generation')}
              <select className={field} value={gen} onChange={e => setGeneration(e.target.value as AleGeneration)}>
                <option value="2g">2G · PC-ALE</option><option value="4g">4G · WALE</option>
              </select>
            </label>
            {gen === '4g' && <label>{t('waveform')}
              <select className={field} value={waveform} onChange={e => setWaveform(e.target.value as AleWaveform)}>
                <option value="deep">Deep</option><option value="fast">Fast</option>
              </select>
            </label>}
            <label>{t('service')}
              <select className={field} value={service} onChange={e => setService(e.target.value)}>
                <option value="ssb">{t('voice')} · SSB</option><option value="rade">{t('voice')} · RADE</option>
                <option value="data">{t('data')} · Mercury</option><option value="none">{t('link')}</option>
              </select>
            </label>
            <label>{t('address')}
              <input className={field} maxLength={ALE_ADDRESS_MAX} value={peer} autoComplete="off"
                aria-invalid={!!peer && !valid} onChange={e => setPeer(e.target.value)} />
            </label>
            <label>{t('message')}
              <input className={field} maxLength={ALE_AMD_MAX} value={message} aria-invalid={!amd.ok}
                onChange={e => setMessage(e.target.value)} />
            </label>
            {((peer && !valid) || !amd.ok) && <p role="alert">{!amd.ok ? amd.error : t('invalid')}</p>}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="button" className={button} disabled={!can('call') || !valid || !amd.ok} onClick={call}>{t('call')}</button>
              <button type="button" className={button} disabled={!can('sound')}
                onClick={() => run(() => ale.sound(signal), t('sound'))}>{t('sound')}</button>
            </div>
          </fieldset>
        </>}
        {error && <p role="alert" className="text-error">{error}</p>}
        <h3 className="font-semibold">{t('log')}</h3>
        <ol className="max-h-48 overflow-auto font-mono text-xs">
          {!events.length && <li>{t('empty')}</li>}
          {events.slice(-50).reverse().map(e => <li key={e.id} className="break-words border-t border-border py-1.5">
            <time dateTime={e.at}>{e.at?.slice(11, 19)} UTC</time> · {e.generation?.toUpperCase()} {e.kind} <strong>{e.peer}</strong>{' '}
            {!!e.frequency_hz && <span>{e.frequency_hz / 1000} kHz </span>}
            {e.kind === 'amd' ? renderAmd(e.text) : e.text}
          </li>)}
        </ol>
      </div>}
    </section>
  );
}
