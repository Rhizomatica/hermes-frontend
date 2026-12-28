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

## Local dummy-load preview

For the specific low-drive sBitx bench, build with
`NEXT_PUBLIC_RADIO_BENCH=true npm run build -w hermes-radio`. This client
setting is applied at build time. It locks ALE actions, disables latched
PTT, and limits hold-to-talk to 10 seconds on profile 0, 6978 kHz LSB,
analog voice, and 1–5% drive. During TX it releases on missing forward
power or SWR, forward power at or above 10 W, or SWR at or above 2.
The preset button only sets frequency and mode. No automatic tuning occurs.

The preview guard only acts on this browser's PTT. Telemetry and commands
can be delayed. Keep independent station protection in place and verify
the dummy load before use. The normal build leaves the station in charge
of its operating limits.
