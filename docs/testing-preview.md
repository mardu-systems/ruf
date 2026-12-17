# Install and test Ruf 0.3.0

You need a SIP account on a test phone system. Use an isolated test network and
keep another way to make important calls. Hardware and provider testing is ongoing.

## Get Ruf

Choose the [installer for your computer](../README.md#download-ruf-030)
from [Ruf 0.3.0](https://github.com/mardu-systems/ruf/releases/tag/v0.3.0).
The source archives contain code for [building Ruf locally](../README.md#run-locally).

| System                              | Choose this file                                       | Installation                                      |
| ----------------------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| macOS 14+                           | `aarch64.dmg` for Apple Silicon or `x64.dmg` for Intel | Open the disk image and drag Ruf to Applications. |
| Windows 11 x64                      | `x64-setup.exe`                                        | Run the installer and follow the prompts.         |
| Debian or Ubuntu                    | `amd64.deb` or `arm64.deb`                             | Open with your package manager.                   |
| Fedora or openSUSE                  | `x86_64.rpm` or `aarch64.rpm`                          | Open with your package manager.                   |
| Other compatible GNU/Linux desktops | `amd64.AppImage` or `aarch64.AppImage`                 | Mark the file as executable and open it.          |

The macOS apps use ad hoc signatures without Apple notarization. Windows
installers are unsigned. Windows ARM64 is an experimental CI build only.
Check the [Linux setup guide](linux.md) for audio, keyring and desktop dependencies.
See the [platform matrix](platforms.md) for OS and CPU requirements.

## Verify the download

For release downloads, compare your installer with its matching line in
`SHA256SUMS`. On macOS use `shasum -a 256 <installer>.dmg`, on Linux
`sha256sum <installer>`, and on Windows
`Get-FileHash -Algorithm SHA256 .\<installer>.exe`. Compare the resulting digest
with the exact filename in `SHA256SUMS`; you do not need to download other
platforms' installers. CI artifacts instead include build manifests with their
installer/SBOM hashes. Checksums detect changes, not publisher identity.
Read the exact package's signing information. Do not disable Gatekeeper or other
system protection to test an untrusted package. No automatic updater is included.

## Connect your test account

1. Install and open Ruf. It starts without a configured account.
2. Open **Settings → SIP accounts**, add an account and enter the server,
   username and password supplied for your test PBX. A separate authentication
   username and outbound proxy are available when your PBX requires them.
3. Match the PBX's transport and media policy. TLS verifies the certificate and
   hostname. Required SRTP needs TLS and fails instead of falling back to
   plaintext. UDP/TCP with ordinary RTP is unencrypted. See
   [account security](api/account-security.md) for exact behavior.
4. Save, then wait for the account to show **Registered**. Registration alone
   does not prove that audio works.
5. In **Sound**, choose the microphone, call output and ringtone output. Grant
   microphone access when explicitly requested by the OS. Linux uses the desktop
   audio service rather than a macOS-style permission dialog. Contacts are
   available only on macOS and access is optional;
   you can dial a test extension manually.
6. Call a known echo extension or a consenting test peer. Confirm outgoing and
   incoming audio independently before trying any other actions.

The German equivalents are **Einstellungen → SIP-Konten**, **Angemeldet** and
**Ton**. The app follows the system language or your saved German/English choice.

## Help test compatibility

Run only scenarios available in your controlled test environment. Record each
as passed, failed or not tested; never turn an untested row into a passing claim.

| Scenario                 | What to observe                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Registration and restart | Correct identity restores, failures remain visible and secrets are not printed.                                                       |
| Incoming/outgoing audio  | Both peers can hear one another; answer, decline and hangup complete on both sides.                                                   |
| Mute and hold            | The other peer confirms mute, hold and restored audio after resume.                                                                   |
| Keypad                   | A known IVR/echo service receives digits, star and hash.                                                                              |
| Direct/attended transfer | The destination and original peer remain connected after Ruf hands the call over.                                                     |
| Extension status / BLF   | Configure a PBX-supported extension, observe ringing/busy/idle transitions, then loss/recovery; unknown is not proof of availability. |
| Two accounts             | Incoming identity and selected outgoing identity remain correct.                                                                      |
| Background/recovery      | Hide/reopen, permission denial, sleep/wake and network recovery are observed separately.                                              |
| Audio hardware           | Record headset/output model, removal/reconnection and a longer test call.                                                             |
| Security                 | Record the negotiated transport/media status; test certificate rejection only on your own test server.                                |

Submit a [compatibility report](https://github.com/mardu-systems/ruf/issues/new?template=compatibility_report.yml)
with app version, OS/architecture, PBX version, transport, codec, media protection
and network topology. See the [qualification matrix](release-checklist.md#supported-beta-qualification)
for the larger supported-beta acceptance scope. One successful call does not
qualify every PBX, network or platform.

Windows testers should use the [Windows 11 x64 physical audio acceptance
matrix](windows-audio-acceptance.md), including communications-device routing,
microphone privacy, device removal and installed-app behavior. Its rows start as
not tested; record exact versions and sanitized evidence for each result.

Linux testers should record their distribution, CPU, desktop/session type,
PulseAudio or pipewire-pulse, credential provider and package format. Follow the
[manual Linux acceptance list](linux.md#manual-release-acceptance), especially
physical headset removal/reconnection and routing afterward. VM speech echo and
virtual endpoint recovery are recorded separately from physical device results.

Reports are public. Use fictional identities and sanitized results; exclude
passwords, real phone numbers, contact lists, addresses and raw SIP/SDP captures.
Use [SECURITY.md](../SECURITY.md) for security-sensitive findings.

## First contributions

- Review the setup instructions on a fresh Mac and report the missing step.
- Exercise the Linux or Windows test matrix with a real microphone/headset.
- Check Intel macOS and ARM64 targets on the corresponding hardware.
- Exercise the FreeSWITCH matrix with the exact server version and settings.
- Improve reproducible examples and German/English wording after discussing scope.

Follow [CONTRIBUTING.md](../CONTRIBUTING.md) and check the
[current issues](https://github.com/mardu-systems/ruf/issues) before starting.
