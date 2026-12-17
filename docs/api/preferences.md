# Local application preferences

These local Tauri IPC commands use the existing `PhoneError` contract;
there are no HTTP status codes. No passwords, audio data or contact records are
contained in the preference object.

`get_preferences → AppPreferences` has no arguments and is allowed in the phone
and settings windows. Only the settings window may save. `save_preferences` requires
`{ preferences: AppPreferences }` and accepts optional
`confirmHistoryDeletion: boolean | null` (omitted/null means false). It returns
the complete saved `AppPreferences`. The read command accesses metadata directly without account
restoration, credential access, permission requests or SIP initialization. A
metadata failure does not prevent the separate permission commands or authorized
contacts from loading. Preference changes are explicit saves; unknown fields and
malformed/missing required boolean or nested object fields fail deserialization.
`history.retentionDays` may be omitted in input, which means `null`; it is always
present and nullable in output. The UI sends the complete generated contract.
Missing metadata returns the defaults below. Corrupt or unsupported metadata
returns `storageFailure` and is preserved.

| Output field                  | Default   | Meaning                                                                                                                                                                                              |
| ----------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `language`                    | `system`  | `system`, `de` or `en`; omitted legacy input defaults to `system`, always present in output. Applies to both windows and native texts after successful saving. See [localization](localization.md).  |
| `phoneWindow`                 | `compact` | `compact` or `wide`. Optional on input for legacy clients and stored metadata. Always present in output.                                                                                             |
| `startHidden`                 | `true`    | Keep the phone hidden on login launches only. Manual launches stay visible.                                                                                                                          |
| `showCallerInNotifications`   | `true`    | Include caller name/number in native notifications; false uses anonymous text. Does not change OS authorization or native ringing.                                                                   |
| `contacts.favoritesFirst`     | `true`    | Sort existing favorite contacts first.                                                                                                                                                               |
| `contacts.matchGermanNumbers` | `true`    | Enables matching national and international numbers for the configured dialing region. The existing field name is retained for compatibility. May be omitted in input and is present in output.      |
| `contacts.numberRegion`       | `"DE"`    | Dialing region for national contact numbers. A supported two-letter uppercase region code, for example `"GB"` or `"IT"`. May be omitted in input and is present in output. Does not rewrite dialing. |
| `contacts.showOrganization`   | `true`    | Show organization labels in contact lists. Does not fetch or change contacts.                                                                                                                        |
| `history.recordingEnabled`    | `true`    | Collect metadata for future calls. This is not audio recording. Changes require an idle phone and preserve existing rows.                                                                            |
| `history.retentionDays`       | `null`    | Unlimited, or exactly `30`, `90`, `365` days. Completed records are removed by start timestamp strictly before the UTC cutoff; in-progress records are always preserved.                             |

The phone starts at 340 × 500 logical pixels in compact mode or requests
900 × 648 in wide mode. A successful save that changes `phoneWindow` requests
the corresponding size for the main window. The OS may constrain the size.
A successful response confirms persistence only. Other saves preserve manual
resizing. The phone shows contacts or history alongside the dialer at widths of
660 CSS pixels or more. Resizing by hand never changes the saved preference.
An omitted mode resolves to `compact`. Null and unknown values fail deserialization
before the command runs.

Unsupported region codes, invalid retention values and shortening retention that would delete existing
completed records without `confirmHistoryDeletion: true` return `invalidInput`.
Changing history collection during a call returns `busy`. Shutdown returns
`invalidState`. Metadata/SQLite failures return `storageFailure`. Failure does
not stop SIP. These preferences remain separate from the compatible
`DesktopSettings` notification-enabled and actual OS autostart/permission fields.

During a call, Settings keep contact display, retention, and deletion of
completed history available. A pending recording change can be undone in place,
so other changes can be saved without waiting for the call to end. The
retention confirmation appears when the draft shortens the saved limit.

The history worker serializes policy changes with native call lifecycle events.
A call's collection choice is latched at its first start event: enabling later
never reconstructs a previously ignored call. Existing recorded calls can finish
normally. Retention runs at startup, on a saved history change, and daily.
Deletion and metadata persistence must both succeed; a metadata failure rolls
back deletion, and a failed SQLite commit attempts to restore the prior preferences;
failure to restore also returns an error. History storage warnings remain
independently visible in the existing history error DTOs.

The `accounts.json` metadata schema is version 2. Version 1 loads losslessly with
current-behavior defaults, unchanged credential keys, pending credential deletion
references and selected account. Each legacy account defaults to `enabled: true`.
Before the first v2 replacement, the exact original bytes are saved durably to
`accounts.v1.backup.json`; an existing different backup prevents migration rather
than being overwritten. Once the session is loaded, preference persistence clones
existing metadata without rotating keys or accessing credentials. Unlike the
direct read command, saving loads the phone session when necessary; this can
restore saved SIP accounts and initialize the engine, using the existing
noninteractive credential policy. Session initialization errors also propagate.
Replacement uses a synced temporary file in the same directory. Corrupt/unsupported metadata is
reported, never silently replaced. The backup contains account metadata and must
remain local user data.
