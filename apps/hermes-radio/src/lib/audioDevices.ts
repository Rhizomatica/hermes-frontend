/** A class of audio device to enumerate. */
export type AudioDeviceKind = 'audioinput' | 'audiooutput';

/**
 * Select the devices an `AudioDevicePicker` should list for `kind`.
 *
 * Filters to real devices only: it drops the synthetic default device
 * (`deviceId === "default"`) and any empty id, because the picker renders its
 * own "Default" sentinel (`<option value="">`). Listing the default device as
 * well would show "Default" twice. A single-device rig therefore still yields
 * its one real device here (not zero), so the picker keeps rendering.
 */
export function selectAudioDevices(
  all: MediaDeviceInfo[],
  kind: AudioDeviceKind,
): MediaDeviceInfo[] {
  return all.filter(
    (device) => device.kind === kind && !!device.deviceId && device.deviceId !== 'default',
  );
}
