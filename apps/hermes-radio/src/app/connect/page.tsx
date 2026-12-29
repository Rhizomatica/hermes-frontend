'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight, Headphones, Headset, Mic } from 'lucide-react';
import { AppNavbar, useAppUrl, useAuthGuard } from '@hermes/shared-auth';
import { LoadingSpinner, PageContainer, PageShell, Surface } from '@hermes/ui';
import { useAudioPreference, type AudioMode } from '@/hooks/useAudioPreference';
import AudioDevicePicker from '@/components/AudioDevicePicker';

interface ChoiceProps {
  title: string;
  hint: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

function Choice({ title, hint, icon, active, onClick }: ChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
        active ? 'border-primary bg-brand-soft' : 'border-border hover:border-primary'
      }`}
      style={{ minHeight: '96px' }}
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-foreground"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/**
 * Connect — the audio setup screen.
 *
 * The operator chooses how they hear and speak: browser audio over WebRTC, or
 * the station headset (control-only). Browser mode also enables the microphone
 * (a one-time permission grant) and picks the input/output devices here. The
 * operating page uses that choice when the operator starts WebRTC.
 */
export default function ConnectPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const router = useRouter();
  const shellUrl = useAppUrl('shell', '/', '/');
  const {
    mode,
    micEnabled,
    micDeviceId,
    outputDeviceId,
    setMode,
    setMicEnabled,
    setMicDeviceId,
    setOutputDeviceId,
  } = useAudioPreference();
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState(false);
  // Bumped after the mic permission is granted so the device pickers re-run
  // `enumerateDevices` and surface the now-labelled device names.
  const [devicesVersion, setDevicesVersion] = useState(0);

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  const operator = user.role === 'operator' || user.role === 'admin';

  function choose(next: AudioMode) {
    setMode(next);
  }

  function start() {
    // "Start operating" is the commit point: it records the current selection
    // (browser is the highlighted default) so the operating page's
    // `configured` guard does not bounce the operator back here.
    setMode(mode);
    router.replace('/');
  }

  async function grantMic() {
    setGranting(true);
    setGrantError(false);
    try {
      // Grant the permission and surface the device labels; the live stream is
      // created on the operating page.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicEnabled(true);
      setDevicesVersion((v) => v + 1);
    } catch {
      setMicEnabled(false);
      setGrantError(true);
    } finally {
      setGranting(false);
    }
  }

  return (
    <PageShell className="h-screen min-h-0 overflow-hidden">
      <AppNavbar
        variant="app"
        width="wide"
        backHref={shellUrl}
        backLabel={tc('backToHermes')}
        title={t('audioSetupTitle')}
      />

      <PageContainer width="wide" paddingY="sm" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        <p className="text-sm text-muted-foreground">{t('audioSetupHint')}</p>

        <Surface className="space-y-3">
          <Choice
            title={t('audioBrowser')}
            hint={t('audioBrowserHint')}
            icon={<Headphones className="h-5 w-5" />}
            active={mode === 'browser'}
            onClick={() => choose('browser')}
          />
          <Choice
            title={t('audioHeadset')}
            hint={t('audioHeadsetHint')}
            icon={<Headset className="h-5 w-5" />}
            active={mode === 'headset'}
            onClick={() => choose('headset')}
          />
        </Surface>

        {mode === 'browser' && (
          <>
            {operator && (
              <Surface className="space-y-4">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  {t('microphone')}
                </h2>

                {micEnabled ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      {t('micEnabled')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMicEnabled(false)}
                      className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-primary"
                      style={{ minHeight: '44px' }}
                    >
                      {t('disableMic')}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={granting}
                      onClick={() => void grantMic()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:bg-elevated disabled:text-disabled"
                      style={{ minHeight: '44px' }}
                    >
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      {granting ? t('micRequesting') : t('enableMic')}
                    </button>
                    {grantError && (
                      <p role="alert" className="text-sm text-error">
                        {t('audioMicError')}
                      </p>
                    )}
                  </div>
                )}

                {micEnabled && (
                  <AudioDevicePicker
                    key={`input-${devicesVersion}`}
                    kind="audioinput"
                    label={t('micDevice')}
                    value={micDeviceId}
                    onChange={setMicDeviceId}
                  />
                )}
              </Surface>
            )}

            <Surface>
              <AudioDevicePicker
                key={`output-${devicesVersion}`}
                kind="audiooutput"
                label={t('audioOutput')}
                value={outputDeviceId}
                onChange={setOutputDeviceId}
              />
            </Surface>
          </>
        )}

        <button
          type="button"
          onClick={start}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
          style={{ minHeight: '48px' }}
        >
          {t('audioStart')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </PageContainer>
    </PageShell>
  );
}
