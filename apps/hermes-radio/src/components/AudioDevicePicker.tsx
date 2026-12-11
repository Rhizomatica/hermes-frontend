'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

interface AudioDevicePickerProps {
  value: string;
  onChange: (deviceId: string) => void;
}

/**
 * AudioDevicePicker — chooses the output device for the station's audio.
 *
 * A controlled `<select>` of the browser's `audiooutput` devices; the caller
 * persists the choice and applies it to the live `<audio>` element. Only shown
 * when more than one output exists; capability-detected, never user-agent
 * sniffed.
 */
export default function AudioDevicePicker({ value, onChange }: AudioDevicePickerProps) {
  const t = useTranslations('radio');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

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

  if (devices.length <= 1) return null;

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {t('audioOutput')}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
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
