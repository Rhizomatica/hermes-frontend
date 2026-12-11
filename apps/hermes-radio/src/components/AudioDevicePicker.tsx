'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

interface AudioDevicePickerProps {
  /** Which device class to list: `audioinput` (microphone) or `audiooutput`. */
  kind: 'audioinput' | 'audiooutput';
  label: string;
  value: string;
  onChange: (deviceId: string) => void;
}

/**
 * AudioDevicePicker — a controlled `<select>` of the browser's audio devices
 * for one class (input or output). The caller persists the choice and applies
 * it (input → `getUserMedia`, output → `setSinkId`). Only shown when more than
 * one device exists; capability-detected, never user-agent sniffed.
 */
export default function AudioDevicePicker({ kind, label, value, onChange }: AudioDevicePickerProps) {
  const t = useTranslations('radio');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    let cancelled = false;

    const enumerate = () => {
      navigator.mediaDevices
        .enumerateDevices()
        .then((all) => {
          if (!cancelled) setDevices(all.filter((device) => device.kind === kind));
        })
        .catch(() => {});
    };

    enumerate();
    // Re-enumerate when devices change — including when labels become
    // available after the mic permission is granted.
    navigator.mediaDevices.addEventListener?.('devicechange', enumerate);
    return () => {
      cancelled = true;
      navigator.mediaDevices.removeEventListener?.('devicechange', enumerate);
    };
  }, [kind]);

  if (devices.length <= 1) return null;

  return (
    <label className="block text-sm text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-input bg-elevated px-2 py-1.5 text-sm text-foreground"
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
