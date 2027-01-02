'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Headset, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AppNavbar, useAppUrl, useAuthGuard, useWebSocket } from '@hermes/shared-auth';
import { ErrorBanner, LoadingSpinner, PageContainer, PageShell } from '@hermes/ui';
import { useAle } from '@hermes/ale';
import AlePanel from '@/components/AlePanel';
import { useRadio } from '@/providers/RadioProvider';
import { useTune } from '@/hooks/useTune';
import { useTxReadings } from '@/hooks/useTxReadings';
import { usePtt } from '@/hooks/usePtt';
import { useHotkeys } from '@/hooks/useHotkeys';
import { useAudioPreference } from '@/hooks/useAudioPreference';
import { useRadioAudio } from '@/hooks/useRadioAudio';
import { useRigControls } from '@/hooks/useRigControls';
import { useStationSession } from '@/hooks/useStationSession';
import TxAlerts from '@/components/TxAlerts';
import StatusStrip from '@/components/StatusStrip';
import Spectrum from '@/components/Spectrum';
import VoiceSelector from '@/components/VoiceSelector';
import VfoDial from '@/components/VfoDial';
import BandModeBar from '@/components/BandModeBar';
import ProfilePicker from '@/components/ProfilePicker';
import PttButton from '@/components/PttButton';
import AudioControls from '@/components/AudioControls';
import LevelsStrip from '@/components/LevelsStrip';
import RigControlsModal from '@/components/RigControlsModal';

const CONNECTION_LABELS = {
  connecting: 'stateConnecting',
  connected: 'stateConnected',
  reconnecting: 'stateReconnecting',
  disconnected: 'stateDisconnected',
} as const;

/**
 * Radio operating page — tune, mode, profile, PTT, status and WebRTC audio
 * over `hermes.v1`. Audio uses `useRadioAudio` (Listen / Enable transmit).
 */
export default function RadioPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const shellUrl = useAppUrl('shell', '/', '/');
  const {
    state,
    profiles,
    settings,
    connectionState,
    role,
    loading,
    error: loadError,
    refresh,
    send,
  } = useRadio();

  const readings = useTxReadings(state);
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const stepHz = selectedStep ?? settings?.step_hz ?? 1_000;
  const [actionError, setActionError] = useState<string | null>(null);
  const toolsRef = useRef<HTMLElement>(null);
  const [rigOpen, setRigOpen] = useState(false);
  const [pttMode, setPttMode] = useState<'hold' | 'latch'>('hold');
  const { state: ale } = useAle();
  const operator = role === 'admin' || role === 'operator';
  const controls = operator && connectionState === 'connected' && state != null;
  const disabled = !controls || state.tx || !!ale?.call_waiting || (!!ale?.owner && ale.owner !== 'none');
  const tune = useTune({ send, state, disabled });
  useEffect(() => {
    if (ale?.call_waiting && toolsRef.current) toolsRef.current.scrollTop = 0;
  }, [ale?.call_waiting]);
  const pttEnabled = controls && !state.protection &&
    ale?.owner !== 'ale' && ale?.handoff !== 'data' && !ale?.call_waiting;
  const audioRef = useRef<HTMLAudioElement>(null);
  const ptt = usePtt({
    rxAudioRef: audioRef,
    send,
    tx: state?.tx ?? false,
    connectionState,
    enabled: pttEnabled,
  });

  const audioPref = useAudioPreference();
  const audio = useRadioAudio({
    send,
    connectionState,
    keyed: ptt.keyed,
    audioRef,
    micDeviceId: audioPref.micDeviceId,
  });
  const { txState } = audio;

  // Rig controls are discovered once here so the always-visible levels strip
  // can promote AF/RF beside the secondary controls in the collapsible panel.
  const { subscribe } = useWebSocket();
  const rig = useRigControls({
    send,
    subscribe,
    connectionState,
    enabled: operator && connectionState === 'connected',
  });
  const afControl = rig.controls.find((control) => control.name === 'AF');
  const rfControl = rig.controls.find((control) => control.name === 'RF');

  // The station may be keyed by another operator or a modem. Only this
  // client's acknowledged PTT can supply local microphone audio.
  const spectrumKind = ptt.keyed || state?.tx ? 4 : 3;
  const canTalk = pttEnabled && (audioPref.mode === 'headset' || (txState === 'ready' && audio.connected));
  const { release } = ptt;
  useEffect(() => {
    if (!canTalk) release({ send: connectionState === 'connected' });
  }, [canTalk, connectionState, release]);

  // Global operating shortcuts: arrows tune, PageUp/PageDown jump, Space is
  // hold-to-talk (latch-off), Escape releases TX.
  useHotkeys({
    onStep: (direction) => tune.step(direction * stepHz),
    onJump: (direction) => tune.step(direction * stepHz * 10),
    onPttPress: () => {
      if (pttMode === 'hold') void ptt.press('hold');
    },
    onPttRelease: () => ptt.release(),
    pttArmed: canTalk && pttMode === 'hold',
    keyed: ptt.keyed,
    // The rig-controls modal is a dialog outside the editable-target check, so
    // gate new tuning/PTT presses while it is open. Escape/keyup release are
    // handled before this flag, so an in-progress or latched TX stays stoppable.
    enabled:
      controls &&
      !state.tx &&
      !ale?.call_waiting &&
      (!ale?.owner || ale.owner === 'none') &&
      !rigOpen,
  });

  const router = useRouter();

  // Route to login when the station ends the session (1008).
  useStationSession();

  // Apply the output device chosen during setup to the live audio element.
  useEffect(() => {
    const element = audioRef.current;
    if (element && audioPref.outputDeviceId && typeof element.setSinkId === 'function') {
      element.setSinkId(audioPref.outputDeviceId).catch(() => { });
    }
  }, [audioPref.outputDeviceId]);

  // Apply the persisted browser volume to the live audio element. The element
  // only exists in browser mode; headset mode has no WebRTC playback to scale.
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = audioPref.volume;
  }, [audioPref.volume]);

  // First run: the operator must choose an audio mode before operating.
  useEffect(() => {
    if (user && !audioPref.configured) {
      router.replace('/connect');
    }
  }, [user, audioPref.configured, router]);

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  if (!audioPref.configured) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  const readonly = role != null && !operator;
  const disconnected = connectionState !== 'connected';

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  return (
    <PageShell className="radio-page overflow-hidden">
      <AppNavbar
        variant="app"
        backHref={shellUrl}
        backLabel={tc('backToHermes')}
        title={t('title')}
        status={
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${connectionState === 'connected'
                ? 'bg-success-soft text-success'
                : 'bg-warning-soft text-warning'
              }`}
            aria-live="polite"
          >
            <span
              className={`h-2 w-2 rounded-full ${connectionState === 'connected' ? 'bg-success' : 'bg-warning'
                }`}
              aria-hidden="true"
            />
            {t(CONNECTION_LABELS[connectionState])}
          </span>
        }
      />

      <PageContainer width="app" paddingY="sm" className="radio-console grid min-h-0 flex-1">
        <div className="radio-scroll flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto">
          {readonly && (
            <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
              {t('readOnly')}
            </p>
          )}
          {disconnected && (
            <p role="alert" className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
              {t('disconnectedHint')}
            </p>
          )}
          {loading && state == null && (
            <div className="flex justify-center py-4">
              <LoadingSpinner label={t('loading')} />
            </div>
          )}
          {loadError && <ErrorBanner message={loadError} />}
          {actionError && <ErrorBanner message={actionError} />}
          {tune.error && <ErrorBanner message={tune.error} />}

          <VfoDial
            frequency={tune.frequency}
            mode={state?.mode ?? null}
            stepHz={stepHz}
            disabled={disabled}
            onStep={tune.step}
            onSet={(hz) => void tune.setFrequency(hz)}
            onStepChange={setSelectedStep}
          />

          <StatusStrip
            state={state}
            swr={readings.swr}
            onResetProtection={
              disabled ? undefined : () => void run(() => send('radio.reset_protection'))
            }
          />

          <div className="radio-spectra grid grid-cols-2 gap-2">
            <Spectrum key={`radio-${spectrumKind}`} kind={spectrumKind} lsb={state?.mode === 'LSB'}
              nativeRate={state?.backend === 'sbitx' ? Number(process.env.NEXT_PUBLIC_SBITX_SPECTRUM_RATE) || 0 : 0} />
            <Spectrum key={`audio-${spectrumKind}`} kind={spectrumKind}
              audio={spectrumKind === 4 ? audio.transmittingStream : audio.receivedStream} />
          </div>
        </div>

        <div className="radio-footer min-w-0">
          <div className="space-y-1">
            {state && <TxAlerts state={state} />}
            {state?.tx && <div role="status" className="text-center font-mono text-sm font-bold text-error">
              TX · {state.frequency_hz / 1000} kHz · FWD {readings.forward}
              {' · '}REF {readings.reflected} · {t('swr')} {readings.swr}
            </div>}
            {state && <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold">
              <span>{t('profile')} {state.active_profile} · {(tune.frequency ?? state.frequency_hz) / 1000} kHz {state.mode}</span>
              <VoiceSelector state={state} disabled={disabled || ptt.keyed}
                onSelect={digital_voice => void run(() =>
                  send('radio.set', { profile: state.active_profile, digital_voice }))} />
            </div>}
            <PttButton
              ptt={{ ...ptt, canTransmit: ptt.canTransmit && canTalk }}
              micOff={pttEnabled && audioPref.mode === 'browser' && !canTalk}
              mode={pttMode}
              onToggleMode={() => setPttMode((m) => (m === 'hold' ? 'latch' : 'hold'))}
            />
          </div>
        </div>
        <aside ref={toolsRef} className="radio-tools min-h-0 min-w-0 space-y-2 overflow-y-auto overscroll-contain">

          {audioPref.mode === 'browser' ? (
            <>
              <audio ref={audioRef} autoPlay playsInline className="hidden" />
              <AudioControls
                audio={audio}
                canListen={!disconnected && (operator || role === 'user')}
                withMic={operator && audioPref.micEnabled}
                onOpenSetup={() => router.replace('/connect')}
              />
            </>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Headset className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('audioHeadsetHint')}
              </div>
              <button
                type="button"
                onClick={() => router.replace('/connect')}
                className="flex shrink-0 items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
                style={{ minHeight: '44px' }}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                {t('audioChange')}
              </button>
            </div>
          )}

          <BandModeBar
            mode={state?.mode ?? null}
            disabled={disabled}
            onSelect={(mode) => void run(() => send('radio.set', { mode }))}
          />

          <LevelsStrip
            power={state?.power ?? null}
            af={afControl}
            rf={rfControl}
            browserVolume={audioPref.volume}
            onSetPower={(power) => run(() => send('radio.set', { profile: state?.active_profile, power }))}
            onSetLevel={rig.set}
            onCommitLevel={rig.commit}
            onSetBrowserVolume={audioPref.setVolume}
            disabled={disabled || ptt.keyed}
          />

          {state && (
            <>
              <button
                type="button"
                disabled={ptt.keyed}
                onClick={() => setRigOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-elevated disabled:opacity-40"
                style={{ minHeight: '44px' }}
              >
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                {t('rigControls')}
              </button>
              <RigControlsModal
                rig={rig}
                disabled={disabled || ptt.keyed}
                open={rigOpen && !ptt.keyed}
                onClose={() => setRigOpen(false)}
              />
            </>
          )}

          <ProfilePicker
            profiles={profiles}
            activeProfile={state?.active_profile ?? null}
            disabled={disabled}
            onSelect={(profile) =>
              void run(() => send('radio.select_profile', { profile }))
            }
          />

          <AlePanel locked={!state || !!state.protection || ptt.keyed} />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-primary"
              style={{ minHeight: '44px' }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t('refresh')}
            </button>
          </div>
        </aside>
      </PageContainer>
    </PageShell>
  );
}
