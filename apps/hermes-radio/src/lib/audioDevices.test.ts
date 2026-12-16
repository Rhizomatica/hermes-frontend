import { describe, expect, it } from 'vitest';
import { selectAudioDevices } from './audioDevices';

function device(partial: Partial<MediaDeviceInfo> & { deviceId: string }): MediaDeviceInfo {
  return {
    kind: 'audioinput',
    label: '',
    groupId: '',
    toJSON: () => ({}),
    ...partial,
  } as MediaDeviceInfo;
}

describe('selectAudioDevices', () => {
  it('keeps real devices of the requested kind and drops the default device', () => {
    const all = [
      device({ deviceId: 'default', kind: 'audioinput', label: 'Default - Mic' }),
      device({ deviceId: 'mic-1', kind: 'audioinput', label: 'Mic' }),
      device({ deviceId: 'default', kind: 'audiooutput', label: 'Default - Speaker' }),
      device({ deviceId: 'spk-1', kind: 'audiooutput', label: 'Speaker' }),
    ];

    expect(selectAudioDevices(all, 'audioinput').map((d) => d.deviceId)).toEqual(['mic-1']);
    expect(selectAudioDevices(all, 'audiooutput').map((d) => d.deviceId)).toEqual(['spk-1']);
  });

  it('returns a single real device (not zero) so a one-device rig still renders', () => {
    const all = [
      device({ deviceId: 'default', kind: 'audioinput' }),
      device({ deviceId: 'mic-1', kind: 'audioinput' }),
    ];
    expect(selectAudioDevices(all, 'audioinput')).toHaveLength(1);
  });

  it('drops empty device ids', () => {
    const all = [
      device({ deviceId: '', kind: 'audioinput' }),
      device({ deviceId: 'mic-1', kind: 'audioinput' }),
    ];
    expect(selectAudioDevices(all, 'audioinput').map((d) => d.deviceId)).toEqual(['mic-1']);
  });

  it('returns an empty list when there is only a default device', () => {
    const all = [device({ deviceId: 'default', kind: 'audioinput' })];
    expect(selectAudioDevices(all, 'audioinput')).toEqual([]);
  });
});
