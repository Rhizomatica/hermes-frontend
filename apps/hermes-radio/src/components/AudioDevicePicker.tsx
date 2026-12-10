'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useTranslations } from 'next-intl';

interface AudioDevicePickerProps {
  /** The `<audio>` element that plays the station's audio. */
  audioRef: RefObject<HTMLAudioElement | null>;
}

/**
 * AudioDevicePicker — chooses the output device for the station's audio.
 *
 * Only shown when the browser supports `setSinkId` and exposes more than one
 * output. Capability-detected, never user-agent sniffed.
 */
export default function AudioDevicePicker({ audioRef }: AudioDevicePickerProps) {
  const t = useTranslations('radio');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    let cancelled = false;
    navigator.mediaDevices
      .enumerateDevices()
      .then((all) => {
        if (!cancelled) setDevices(all.filter((device) => device.kind === 'audiooutput'));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function select(id: string) {
    setDeviceId(id);
    const element = audioRef.current;
    if (element && typeof element.setSinkId === 'function') {
      try {
        await element.setSinkId(id);
      } catch {
        // A denied sink is not fatal; the default output keeps playing.
      }
    }
  }

  if (devices.length <= 1) return null;

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {t('audioOutput')}
      <select
        value={deviceId}
        onChange={(event) => void select(event.target.value)}
        className="rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground"
        style={{ minHeight: '44px' }}
      >
        <option value="">{t('audioDefault')}</option>
        {devices.map((device) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label || device.deviceId}
          </option>
        ))}
      </select>
    </label>
  );
}
