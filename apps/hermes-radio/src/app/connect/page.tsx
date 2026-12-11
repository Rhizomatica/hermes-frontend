'use client';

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
 * the station headset (control-only). Browser mode also picks the output
 * device here. Listen and transmit are controlled on the operating page.
 */
export default function ConnectPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const router = useRouter();
  const shellUrl = useAppUrl('shell', '/', '/');
  const { mode, micDeviceId, outputDeviceId, setMode, setMicDeviceId, setOutputDeviceId } =
    useAudioPreference();

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  function choose(next: AudioMode) {
    setMode(next);
  }

  return (
    <PageShell className="h-screen min-h-0 overflow-hidden">
      <AppNavbar
        variant="app"
        backHref={shellUrl}
        backLabel={tc('backToHermes')}
        title={t('audioSetupTitle')}
      />

      <PageContainer paddingY="sm" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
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
          <Surface className="space-y-4">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Mic className="h-4 w-4" aria-hidden="true" />
              {t('audioDevices')}
            </h2>
            <AudioDevicePicker
              kind="audioinput"
              label={t('microphone')}
              value={micDeviceId}
              onChange={setMicDeviceId}
            />
            <AudioDevicePicker
              kind="audiooutput"
              label={t('audioOutput')}
              value={outputDeviceId}
              onChange={setOutputDeviceId}
            />
          </Surface>
        )}

        <button
          type="button"
          onClick={() => router.replace('/')}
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
