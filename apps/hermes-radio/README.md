# Radio and ALE panel

Use the station's certificate hostname on the local network. The shell on
HTTPS port 4000 handles sign-in. Open **Radio** from the dashboard or go to
HTTPS port 4003 on the same host. Both apps need their own same-origin
`/ws` proxy to the station's `/api/v2/ws`. Keep the port in the upstream
Host header. See the templates in `deploy/nginx`.

Choose **Browser audio** for WebRTC. **Listen** opens receive audio.
**Enable microphone** in setup also requests an audio sender. The browser
mutes that track until the station acknowledges PTT. Choosing a local
headset instead keeps audio at the station. The station must have its audio
bridge running, and the browser must be able to reach the station's ICE
candidates. On loss of the socket, reconnect audio explicitly through setup.

Expand **ALE** above the dial to see link status and recent events. The
panel subscribes to `ale.state` and `ale.events` on the existing connection.
A disabled engine requires station configuration. An operator can switch a
configured station to Listen or Scan, choose 2G or 4G, and request a voice or
Mercury handoff. Starting active modes can cause automatic RF responses
depending on station settings. **Return to monitor** releases the radio.
Incoming calls open the panel. When the station provides a call ID the
answer, reject and end actions are bound to that ID.

PTT is available across radio profiles. The status line above PTT shows
the active profile, dial, mode and drive. In browser mode use **Enable
microphone** on the operating page to connect or reconnect the microphone.
The station controls permissions, radio protection and ALE ownership.

## Tuning and waterfalls

Scroll on a frequency digit to tune by its place value, down to 1 Hz.
The arrows and the wheel outside the digits use the selected step.
Click the readout for direct entry. Open **Rig controls** beside the drive
percentage above PTT to change drive. **Set** applies it to the displayed
profile. The browser silences its speaker on PTT press before waiting for
the station to grant microphone transmission. Disconnect WebRTC releases
the browser microphone and receive audio. The Voice selector changes the
active profile between SSB and the configured digital voice codec.

The RF passband shows the daemon's demodulated FFT in ascending RF order.
The audio waterfall independently analyzes the received WebRTC track, in
Hz. Each display tracks its own peak over a 42 dB range. These are relative
levels. The RF view covers only the tuned passband.

During PTT the displays switch to TX audio in Hz. The station side
uses `radio.spectrum.tx`, the audio tapped by radiod, with LSB reversal
undone. The other side shows this browser's microphone before Opus
encoding and its sample peak in dBFS, only while this client holds PTT.
Neither is a measurement of radiated RF. The station tap can be absent
for a local hardware microphone or modem that bypasses the audio bridge.

Use the frame's sample rate by default. On older sBitx deployments where
the FFT taps the native 96 kHz speaker path but the frame advertises a
different ring rate, build with `NEXT_PUBLIC_SBITX_SPECTRUM_RATE=96000`.
Remove that override when the daemon resamples before the FFT.
