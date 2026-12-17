# Ruf 0.3.0 screenshots and demo

The screenshots show the English Svelte interface using the existing
`installAppStoreFixtures` initializer and a fixed clock. All accounts, contacts,
calls and devices are fictional. The browser never opens a native SIP connection,
reads system contacts or uses the microphone.

- `expanded.png` shows the 800×560 phone window with a call in progress.
  The user has chosen a colleague from the macOS contact list and can either
  transfer the call directly or start a consultation.
- `dialer.png`, `contacts.png`, `call.png` and `history.png` show the 360×560
  compact phone. `settings.png` shows the 900×780 Sound settings.
  All six interface captures use 2× pixel density.
- `demo.gif` shows six scenes lasting five seconds each. It uses the same
  captures and labels the simulated call states as sample data.
- `social-preview.png` combines the expanded view with the Ruf mark and bundled
  IBM Plex Sans at 1280×640.
- The generator also saves a silent MP4 outside Git in
  `artifacts/release-preparation/media/ruf-0.3.0-ui-demo.mp4`.

Regenerate from the repository root:

```sh
bun run media:repository
```

Requires the pinned Bun/dependencies, an existing Chromium installation and
`ffmpeg` on PATH. `SIP_UI_BROWSER_EXECUTABLE` optionally selects a browser.
On macOS the generator can reuse an installed Playwright Chromium cache; on
other hosts install the matching Chromium or specify its executable. No browser
or system package is installed by the command.

The generator starts and stops its own loopback Vite server, blocks off-origin
browser traffic, reuses the existing synthetic IPC contracts and writes scratch
frames/privacy report under ignored `output/playwright/repository`. It checks for
page errors, horizontal overflow and unexpected permission/call/audio commands.
Review the generated images before committing or uploading them. Changing these
assets does not update GitHub's Social preview setting or publish any media.
