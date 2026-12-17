# Native audio diagnostics and ringtone preferences

These local Tauri IPC commands use `PhoneError`, not HTTP status codes. They do
not read account metadata or passwords to inspect microphone authorization.

| Command                         | Required input                                        | Result                                                                                                                                                                                                 |
| ------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `get_microphone_permission`     | none                                                  | `MicrophonePermission`; read-only, never prompts or opens an input stream.                                                                                                                             |
| `request_microphone_permission` | none                                                  | `MicrophonePermission`; explicit user action only. Prompts only while undecided; denied/restricted permission must be changed in OS settings.                                                          |
| `open_microphone_settings`      | none                                                  | No result (`void`). Opens the fixed macOS microphone privacy pane or Windows microphone privacy settings; never accepts a caller-supplied URL.                                                         |
| `start_audio_test`              | `{ kind: "microphone" \| "speaker", device: string }` | Opaque owner token (`string`) for the accepted native test. Empty device follows the system default. Other IDs are unchanged native inventory IDs, at most 127 UTF-8 bytes without control characters. |
| `stop_audio_test`               | `{ id: string }`                                      | No result (`void`). Idempotent for a valid stale token; never stops another test, call audio or an incoming ringtone.                                                                                  |

`MicrophonePermission` is `notDetermined`, `restricted`, `denied`, `authorized`
or `unsupported`. macOS uses AVFoundation authorization metadata independently
of SIP linkage, credential-store state and saved accounts. Reads and explicit
requests run on blocking workers while the application main loop runs. A native
read failure, unknown native status or authorization timeout returns
`nativeFailure`; consumers must display an unknown/error state, never infer
denial. Other platforms currently return `unsupported`; this does not establish
that microphone access is available. Opening a settings page never captures
samples or automatically requests permission. Unsupported settings opening returns
`engineUnavailable`; failure to open the OS pane returns `nativeFailure`.

Tests require the idle call slot and exclusive native test/preview ownership.
Where authorization metadata is supported, the microphone test requires already-authorized
access and never requests it implicitly. When the platform reports `unsupported`,
the explicit test attempts native capture; the audio backend determines whether
access succeeds. A failed/unknown permission read still rejects the test. It captures through the existing baresip `ausrc` backend for at most
ten seconds. The meter is the peak absolute signed-16-bit amplitude, normalized
to 0..1 and updated at most ten times per second. Samples are discarded in the
capture callback: there is no recording, file, upload, browser microphone access
or second audio pipeline. The two-second speaker tone uses the existing baresip
player and the requested call-output device. It is separate from the existing
ringtone preview, which uses the independent ringtone output.

`EngineSnapshot.audioTest` is null while idle or `{ id, kind, level }` for an
active diagnostic. All three nested fields are required. `level` is zero for
speaker tests. `EngineSnapshot.audioTestError` is null or a safe `PhoneError`,
separate from call/registration failures, reset by the next accepted test start.
Both fields are memory-only. Incoming and outgoing calls stop and release test
resources first. Navigation/closing settings must send `stop_audio_test` with
the owned token; engine shutdown also releases all resources. Tokens are opaque
canonical nonzero decimal strings, unique across engine recreation in the
process; clients must not manufacture or numerically interpret them.

On manual stop, the settings window clears the running status immediately.
It shows completion after `stop_audio_test` succeeds or a stop error on failure.
A late response cannot overwrite the status of a newer test.

Missing required arguments and unknown test kinds are rejected by IPC
deserialization. Invalid devices or malformed owner tokens return `invalidInput`.
Both test commands use the existing phone session and can restore saved accounts;
unlike permission queries, they can read local metadata and saved credentials.
Starting a test needs no configured account: it lazily initializes the existing
baresip engine with the saved audio mode and sound settings, just like ringtone
preview. Invalid device syntax is rejected before lazy engine initialization.
Starting does not create an account, change settings or save credentials.
After normal session restoration, stopping a valid stale token succeeds even
when no engine exists; stopping itself never initializes a diagnostic engine.
Malformed tokens still return `invalidInput` in that case. A shutting-down session
returns `invalidState`; local metadata access failures return `storageFailure`. Concurrent calls/tests or
ringtone previews return `busy`; a real incoming call winning after validation
can yield `nativeFailure` from the repeated native guard. Unlinked builds return
`engineUnavailable`. Missing/ambiguous/unavailable hardware, capture/playback
errors and missing authorization return `nativeFailure`. An accepted start does
not prove that physical speakers are audible or that microphone input contains
speech. The ten-second capture bound remains in force during device recovery.

On Windows, a successful start waits for WASAPI `IAudioClient::Start`, rather
than merely accepting a worker thread. The startup handshake allows five seconds
before cancellation; cleanup still joins the worker, so a blocked OS/driver call
can delay return. Access denial and other terminal startup errors return
`nativeFailure`. Silent Windows capture packets produce zero samples even when
Windows supplies no readable sample pointer.

An active Windows stream retries device/resource invalidation or a stopped audio
service for up to five seconds, with 100 ms between attempts. Fixed routes reopen
the same endpoint ID. Default routes resolve the current **communications**
endpoint independently for each direction; active default streams also check for
role changes every 250 ms. No settings are rewritten during recovery. If recovery
fails, microphone/speaker tests stop and report `audioTestError`; failed ringtone
output stops and reports `lastError`. Terminal conversation-output failure reports
the owning call's error and ends that dialog through the existing native hangup
path. Source errors are delivered on the native loop through baresip's existing
error handler. A denied endpoint is not retried indefinitely.

These Windows worker regressions are tested with injected OS responses. They do
not replace the [physical Windows acceptance matrix](../windows-audio-acceptance.md).

`SoundSettings` adds `ringtone: "classic" | "soft" | "short"` and
`ringtoneVolume: number` (integer 0..100). Both fields have deserialization
defaults for legacy metadata: `classic` and `100`. The default reproduces the
original 48 kHz 440/480 Hz two-pulse PCM amplitude exactly. `soft` uses quieter
pulses with gentler edges; `short` uses one quarter-second pulse. Zero volume
produces silence; percentages scale ringtone PCM only, without changing system
volume, call audio, speaker-test amplitude, or SIP media. `ringtoneEnabled`
retains its existing incoming-alert meaning. Existing `save_sound_settings`,
`preview_ringtone` and `stop_ringtone_preview` routes remain compatible. Previews
can use the draft tone, volume and output device without changing the applied
settings. Omit `ringtone` or `ringtoneVolume` to audition the corresponding
applied value. An incoming call continues to use the applied ringtone.

Synthetic native tests use the existing `ausine` source and `aufile` player in
lab mode, never physical microphone capture. Automated evidence covers exact
PCM defaults/scaling, peak normalization, exclusive ownership, stale stop
requests, two-/ten-second limits, incoming preemption and shutdown. Physical
macOS capture/playback and Windows runtime behavior require explicit local
verification; synthetic success does not establish either.

## Linux audio

Native Linux builds use baresip's `pulse` backend, with the same audio commands,
required device IDs, owner tokens and DTOs. PulseAudio or pipewire-pulse is
required. Inventory enumerates source/sink names without capturing audio, omits
monitor sources and returns `nativeFailure` after a three-second failure
deadline. IDs longer than the existing 127-byte backend limit are not offered.
Invalid/missing device selections continue to reject without replacing settings.

The microphone permission query returns `unsupported`, which never proves
capture access. Explicit diagnostic capture determines actual availability.
Connection/stream startup waits for native acceptance with a three-second bound.
Explicit source/sink IDs pin their streams to the selected device. Removing that
device terminates capture/playback with an error instead of moving the stream
to another microphone or speaker. Empty/default routes retain the audio server's
normal routing policy. Neither failure nor recovery rewrites saved routing.

Terminal audio-server/stream errors are observed on the SIP event loop and end
active tests/calls with an error. Once all old test, ringtone and call owners have
been released, that loop clears the backend failure only if the PulseAudio
connection is ready, checking it under the existing main-loop lock. The existing
baresip timer owns the bounded server reconnect attempts. A reappearing selected
device or recovered server can then serve a new test/call in the same Ruf process;
failed calls are not resumed. Stale test tokens cannot stop a new capture.

Teardown retains the owning connection and disables callbacks under its lock;
workers never destroy/join themselves and output teardown does not wait
indefinitely for a flush. Test-tone/file interoperability remains independent
of system-audio availability.
