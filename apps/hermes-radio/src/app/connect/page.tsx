'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppNavbar, useAppUrl, useAuthGuard } from '@hermes/shared-auth';
import { LoadingSpinner, PageContainer, PageShell, Surface } from '@hermes/ui';
import { useAudioPreference, type AudioMode } from '@/hooks/useAudioPreference';

interface ChoiceProps {
  title: string;
  hint: string;
  active?: boolean;
  onClick: () => void;
}

function Choice({ title, hint, active, onClick }: ChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border px-4 py-4 text-left transition-colors ${
        active ? 'border-primary bg-brand-soft' : 'border-border hover:border-primary'
      }`}
      style={{ minHeight: '96px' }}
    >
      <span className="block text-base font-semibold">{title}</span>
      <span className="mt-1 block text-sm text-muted-foreground">{hint}</span>
    </button>
  );
}

/**
 * Connect — the first-run audio setup screen.
 *
 * The operator chooses how they hear and speak: browser audio over WebRTC, or
 * the station headset (control-only, no peer connection). The choice is
 * explicit and persisted per device.
 */
export default function ConnectPage() {
  const t = useTranslations('radio');
  const tc = useTranslations('common');
  const user = useAuthGuard();
  const router = useRouter();
  const shellUrl = useAppUrl('shell', '/', '/');
  const { mode, configured, setMode } = useAudioPreference();

  if (!user) {
    return (
      <PageShell className="items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </PageShell>
    );
  }

  function choose(next: AudioMode) {
    setMode(next);
    router.replace('/');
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
            active={configured && mode === 'browser'}
            onClick={() => choose('browser')}
          />
          <Choice
            title={t('audioHeadset')}
            hint={t('audioHeadsetHint')}
            active={configured && mode === 'headset'}
            onClick={() => choose('headset')}
          />
        </Surface>

        {configured && (
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-primary"
            style={{ minHeight: '44px' }}
          >
            {t('audioKeep')}
          </button>
        )}
      </PageContainer>
    </PageShell>
  );
}
