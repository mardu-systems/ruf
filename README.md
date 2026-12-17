<div align="center">

<img src="apps/desktop/src-tauri/icons/128x128.png" alt="" width="80" height="80">

# Ruf

**An open-source SIP softphone for macOS, Windows and Linux.**

[Download Ruf 0.3.0](#download-ruf-030) · [Getting started](#getting-started) · [Watch the demo](#ui-demo) · [Report a bug](https://github.com/mardu-systems/ruf/issues/new?template=bug_report.yml) · [Discussions](https://github.com/mardu-systems/ruf/discussions)

</div>

Use your existing SIP account to make and receive calls on your computer.
When a caller asks for a colleague, find their extension beside the call controls.
You can transfer the call immediately or speak to your colleague first.

<p align="center">
  <img src="docs/screenshots/expanded.png" alt="Ruf on macOS with Anna on the line and Ben selected from Contacts for a direct transfer or consultation" width="800">
</p>

## Download Ruf 0.3.0

| Platform                  | Download                                                                                                                                                                                                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| macOS 14+ · Apple Silicon | [DMG](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_aarch64.dmg)                                                                                                                                                                                                     |
| macOS 14+ · Intel         | [DMG](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_x64.dmg)                                                                                                                                                                                                         |
| Windows 11 · x64          | [Setup EXE](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_x64-setup.exe)                                                                                                                                                                                             |
| Linux · x64               | [DEB](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_amd64.deb) · [RPM](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf-0.3.0-1.x86_64.rpm) · [AppImage](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_amd64.AppImage)    |
| Linux · ARM64             | [DEB](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_arm64.deb) · [RPM](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf-0.3.0-1.aarch64.rpm) · [AppImage](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/Ruf_0.3.0_aarch64.AppImage) |

[Release notes](https://github.com/mardu-systems/ruf/releases/tag/v0.3.0) · [SHA256SUMS](https://github.com/mardu-systems/ruf/releases/download/v0.3.0/SHA256SUMS) · [Installation and verification](docs/testing-preview.md) · [Linux requirements](docs/linux.md)

The macOS apps are ad hoc signed and lack Apple
notarization. The Windows installer is unsigned. Use an isolated test network
and keep another way to make important calls. Hardware and provider testing
is still in progress.

## What you can do with Ruf

- **Choose a line.** Save up to eight SIP accounts and choose which one to call from.
  Return missed calls through the account that received them.
- **Dial by name or number.** Open a `tel:` link and review the number before calling.
  On macOS, search contacts by name, company or number with your permission.
- **See who is available.** Monitor up to 32 extensions per account if your
  phone system supports busy lamp fields (BLF).
- **Manage a call.** Mute, hold, send keypad tones or start a consultation.
  Use the compact window or keep contacts and history one click away in the expanded view.
- **Choose where Ruf rings.** Hear the ringtone through your speakers while
  keeping the conversation on your headset.
- **Control local history.** Choose how long to keep completed calls or
  turn history off. Hide caller details in desktop notifications.

Ruf runs in German and English. Press **⌘K** on macOS or **Ctrl+K** on Windows
and Linux to search. You can keep Ruf in the system tray between calls.

## UI demo

![Ruf walkthrough showing contact search, a transfer, a missed call and audio settings](docs/screenshots/demo.gif)

This 30-second walkthrough uses fictional accounts and simulated calls.
[How we captured the interface](docs/screenshots/README.md)

<details>
<summary>View individual screenshots</summary>

| Dial by name                                            | Contacts on macOS                                        | Transfer a call                                            |
| ------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| ![Two extensions for Anna](docs/screenshots/dialer.png) | ![Contacts and favorites](docs/screenshots/contacts.png) | ![Search for Ben during a call](docs/screenshots/call.png) |

[Expanded call window](docs/screenshots/expanded.png) · [Missed call and callback](docs/screenshots/history.png) · [Sound settings](docs/screenshots/settings.png)

</details>

## Getting started

1. Open **Settings → SIP accounts** and add the server and credentials for your test account.
2. Wait for **Registered**. In **Sound**, choose your microphone, speaker and ringtone output.
3. Call a test extension and check that both parties can hear each other.
4. In **General**, choose **Compact** or **Expanded** and set your dialing region.

The [setup guide](docs/testing-preview.md#connect-your-test-account) covers transport,
permissions and your first call. [Share a compatibility report](https://github.com/mardu-systems/ruf/issues/new?template=compatibility_report.yml)
with your platform and phone system.

### Open telephone links

Choose Ruf as the handler for `tel:` links after installation. Press **Call** to dial.

- **macOS** uses **Phone → Settings → General → Default for calls**. On older
  macOS versions, look for the same option in FaceTime.
- **Windows** uses **Settings → Apps → Default apps**. With the Ruf setup EXE
  installed, select Ruf for the **TEL** link type.
- **Linux** provides the handler through the DEB or RPM launcher. See
  [Linux setup](docs/linux.md#telephone-links) for the XDG setting and AppImage integration.

## Status and limitations

- See the [platform matrix](docs/platforms.md) for operating system requirements.
  Windows ARM64 builds are experimental and only available as CI artifacts.
  [Verification records](docs/verification/README.md) and the [release checklist](docs/release-checklist.md)
  describe remaining hardware and interoperability tests.
- Accounts support UDP, TCP and TLS, plus required SDES-SRTP with TLS.
  UDP/TCP and ordinary RTP are unencrypted. TLS verifies certificates and hosts
  through the operating system, with no automatic plaintext fallback. Call
  security indicators follow actual native observations. Protection to the
  telephone system is not end-to-end encryption.
- At most two related dialogs share one audible conversation. Passwords are
  stored in macOS Keychain, Windows Credential Manager or an encrypted Linux
  Secret Service provider such as GNOME Keyring or configured KDE Wallet.
- System contacts are currently macOS-only. Calendar integration and automatic
  updates are not available. Linux needs a graphical session, a Secret Service
  provider, desktop notifications and PulseAudio or pipewire-pulse; see the
  [Linux acceptance boundaries](docs/linux.md#manual-release-acceptance).

Ruf is free on GitHub and has no in-app purchases.
An optional paid Mac App Store release is planned.

## Run locally

[![CI](https://github.com/mardu-systems/ruf/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mardu-systems/ruf/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-15803d)](LICENSE)

Ruf uses Rust and Tauri 2 with a Svelte interface. Native calling and audio
use baresip. Original project code is [MIT licensed](LICENSE). Dependencies
retain their own licenses.

Use the Bun and Rust versions pinned in `.bun-version` and `rust-toolchain.toml`,
and install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).
The native SDK requires CMake and OpenSSL. On macOS, select an OpenSSL build
compatible with the macOS 14 deployment target before building; see the
[native build guide](native/README.md) for platform-specific setup.

```sh
bun install --frozen-lockfile
bun run native:build
bun run dev:native
```

A fresh installation starts without a SIP account. `bun run dev` starts Tauri
without native telephony; `bun run dev:web` runs the web interface only.

Build commands, toolchain setup and checks are in the
[development guide](docs/development.md). SIP/RTP integration tests use the
[optional Asterisk lab](tests/interop/asterisk/README.md).

Use `bun run clean` to remove local build and test outputs. Preview with
`bun run clean --dry-run`; add `--all` to also remove the native SDK and
workspace dependencies. See the [cleanup contract](docs/api/tooling.md#cleanup).

## Project layout

| Path                     | Responsibility                                     |
| ------------------------ | -------------------------------------------------- |
| `apps/desktop/src`       | Svelte interface                                   |
| `apps/desktop/src-tauri` | Tauri app, IPC, storage and desktop integration    |
| `crates/phone-core`      | Platform-independent Rust contracts and validation |
| `crates/baresip-adapter` | Native SIP and audio integration                   |
| `native`                 | Pinned SDK builds and license texts                |
| `tests/interop`          | SIP/RTP labs and Linux desktop checks              |
| `.github`                | CI, installers and draft releases                  |

## Documentation

- [Architecture](docs/architecture.md), [development](docs/development.md) and
  [API contracts](docs/api/README.md)
- [Unreleased changes](docs/releases/unreleased.md), [English changelog](CHANGELOG.md)
  and [German changelog](CHANGELOG.de.md)
- [CI/CD and signing](docs/ci-cd.md), [release checklist](docs/release-checklist.md)
  and [verification records](docs/verification/README.md)
- [License](LICENSE), [dependency attribution](docs/licensing.md) and
  [macOS privacy policy draft](docs/privacy-policy-ruf.en.md)
- [Code of conduct](CODE_OF_CONDUCT.md) and [security reports](SECURITY.md)

## Contributing

Linux and Windows physical headset tests, Intel/ARM64 platform reports,
FreeSWITCH interoperability and first-run feedback are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) and the
[compatibility guide](docs/testing-preview.md#help-test-compatibility).
Keep credentials and personal account, contact and call data out of reports.
