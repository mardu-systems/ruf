# Menus, action search and keyboard navigation

Ruf provides window-local shortcuts, a searchable action list and native menus.

The magnifier in the phone header and **Cmd/Ctrl+K** open **Search Ruf**.
Menu and section names below are English descriptions of the current German UI.
The shared result list groups actions, contacts and local call history. Action
search matches all entered words against German labels and action synonyms.
Contact/history results start after two characters. No permission prompt or
telephone operation is caused by opening, typing into, or choosing a personal
search result. Individual contacts, history and settings searches remain available.

## Telephone links

On macOS, the bundle declares `tel` in `CFBundleURLTypes` and receives a native
open request. The Windows setup EXE adds Ruf to Default Apps and the Linux
desktop launcher declares `x-scheme-handler/tel`. Both pass
`--open-tel <URI>` to the executable. This form requires exactly one URI and
accepts no additional arguments. The existing single-instance plugin forwards
these arguments to a running Ruf. Ruf leaves the OS default selection to the user.
For example, `tel:+44-20-7946-0018` opens the phone and fills the dialer with
`+442079460018`.

Ruf accepts simple global and local numbers, including percent-encoded digits,
the leading plus and supported visual separators. The decoded dial target
contains at most 64 characters. The encoded path is bounded to 512 bytes.
Links with an authority, query, fragment, extension or phone context are
ignored. Ruf keeps the original dialing prefix and skips invalid links without
replacing a valid pending draft. During a call, the number stays in the dial
draft until the dialer is visible again.

`take_pending_tel_number → string | null` takes no input and is allowed only for
the main webview. A string is a validated dial draft and `null` means there is
no pending number. The command consumes the most recent valid pending number.
`tel-link-pending` is emitted only to that webview with a null payload. The
webview subscribes before reading so a cold-start link is retained. This
command and event never place, transfer or interrupt a call.

## Combined contacts and history search

- Contacts reuse the authorized in-memory `ContactsSnapshot` and `searchContacts`
  with current favorites, organization-display and regional number matching
  preferences. Names, companies and original phone numbers remain searchable;
  hidden company labels do not disable company search. Ambiguous owners stay
  separate. Each selection clears the contact filters and opens and focuses
  the contact's details, even when selecting the same result again.
- History reuses `get_history` with required `query` fields: `search`,
  `filter: "all"`, `offset: 0`, `limit: 8`, `contactNumbers: []`.
  Input is at most 200 characters.
  Formatted telephone input reuses `normalizeDialNumber`; other input follows
  existing literal native history matching by name, number and account. Requests
  are delayed 200 ms, and stale/unmounted responses are ignored.
- At most eight contacts and eight history rows appear initially. Extra matches
  expose **Show all …**, opening the existing full panel with its query
  preserved. Selecting a history result resets the history filter to **All**,
  opens the exact record's details and focuses its row after the matching page
  arrives. Selecting the same result again reopens its details. Deleted results
  cannot authorize a callback.
- Calling always requires the existing contact call or history callback button.
  Native callback account identity, idle/build/audio checks and token validation
  remain unchanged. Choosing a search result never dials automatically.
- `history-changed`, `contacts-changed`, contact-cache changes and window focus
  invalidate the in-memory history preview. Revoked/failed contact reads remove
  current contact projections; outstanding old responses cannot restore them.
  No personal search results are persisted or logged by the frontend.
- Loading, unavailable/denied contacts, empty matches, history read errors with
  retry and `recordingError` are explicit. A failed source does not disable other
  result groups. Browser preview explains that personal results need Desktop.

No new invoke command, DTO field, error code or HTTP status mapping is introduced.
See [contacts](contacts.md) and [history](history.md) for validation, permissions,
query matching and existing `PhoneError` classifications.

## Stable controls and feedback

The dialer's number entry, number keys and call action retain their positions
when suggestions or validation messages change. Up to three existing contact
suggestions share one fixed-height strip and use its full width. All remain in view
and keyboard-reachable; selecting one fills the destination and never
places a call. Enter on a single name match also fills the destination.
Invalid input keeps its existing accessible description and
normalization rules. Contact permission and availability remain visible in the
Contacts view instead of repeating a permission hint for every number entered.
When a call ends in wide mode, focus stays in the active contact or history
search so further typing and Enter cannot dial a number.

Primary call controls sit between caller information and the independently
scrollable in-call keypad, extension list or transfer tools. The controls reuse
the same native acknowledgment, busy, hold and token guards as before.
Escape closes the active call tool and preserves the adjacent contact search.

A focused tone key or transfer destination
must remain below those controls and above the bottom navigation. Long caller
names use a two-line visual limit and automatic script direction; their full
accessible text and title preserve the original name.

Settings put shared status and recovery messages in a bounded, independently
scrollable area below the form. Incoming calls and save feedback do not move
the fields. Errors retain their retry action; pending navigation retains the
existing continue/discard controls and restores focus to the edited field.
The phone's notification-permission indicator is a labeled header button opening
the existing notification settings. It never requests permission automatically.

## First-run help

If a window's UI module cannot load, the already-loaded entry point displays a
localized recovery view and focuses **Reload window**. That action reloads the
current window URL, retaining the requested settings section. It does not issue
account/call commands. The fallback uses the shared styles and translations and
does not expose the underlying exception text. This covers window-module loading
and initial mounting failures after the entry point/localization code has loaded.
The recovery text follows committed language changes from another window and
releases its translation subscription when the window unloads.

First-run help is shown automatically only when there is no saved account and the
local introduction has not been dismissed. Saved disabled accounts do not restart
onboarding. Explicit Help remains available and follows current runtime, account
activation and call state. Loading never implies missing configuration; missing
status offers `get_app_info` / `get_engine_snapshot` retry, not account creation.
Account actions open the existing SIP accounts section; audio/build diagnostics
open Diagnostics & Help. During a call, help returns to the current conversation
instead of offering a new call. Browser/portable previews never claim calling is
ready. Onboarding requests no system permission and introduces no new IPC/DTO.

## Shortcuts

| Shortcut (Cmd on macOS, Ctrl on Windows) | Action                                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| Cmd/Ctrl+1 / +2 / +3                     | Dialer / Contacts / History                                                         |
| Cmd/Ctrl+L                               | Focus number entry while idle                                                       |
| Cmd/Ctrl+F                               | Focus directory search (Contacts by default), or settings search in Settings.       |
| Cmd/Ctrl+K                               | Search actions, contacts and history; discover shortcuts                            |
| Cmd/Ctrl+,                               | Open Settings using existing draft guards                                           |
| Cmd/Ctrl+Enter                           | Answer the offered incoming call                                                    |
| Cmd/Ctrl+.                               | Reject incoming call or hang up current call                                        |
| Cmd/Ctrl+Shift+M                         | Toggle microphone mute                                                              |
| Cmd/Ctrl+Shift+H                         | Hold / resume selected conversation                                                 |
| Cmd/Ctrl+Shift+T                         | Toggle the transfer destination without submitting it                               |
| Cmd/Ctrl+Shift+D                         | Toggle in-call DTMF keypad                                                          |
| Enter in number entry                    | Dial the validated number                                                           |
| Cmd/Ctrl+S in Settings                   | Save an edited section when its save action is enabled                              |
| Enter in settings search                 | Select the first available match                                                    |
| Escape in Settings                       | Continue editing a pending draft, clear search or close the compact navigation menu |
| Escape during a call                     | Close security information, transfer tools or the tone keypad                       |
| Up / Down in action search               | Select result, including unavailable actions with an explanation                    |
| Enter in action search                   | Execute enabled selected action                                                     |
| Escape in action search                  | Close and return focus to previous connected control                                |

Plain M/H/T letters have no call-control meaning and remain available for typing.
Browser shortcuts ignore repetition, IME composition and extra Alt modifiers.
Desktop shortcuts use Tauri native accelerators; webview fallback handlers run
only in browser preview, preventing duplicate invocation. No system-wide shortcut
registration is introduced. Browser preview cannot place or control calls.

**View** exposes destinations, focused search and action search. **Call**
exposes state-dependent call controls with visible accelerators. Tray controls
reuse the conversation menu without accelerators. **Help** opens the action/
shortcut overview, first-run help and diagnostics. The Help submenu uses Tauri's
`HELP_SUBMENU_ID`, which registers the native macOS Help menu and its system menu
search. Windows uses the same menu entries and the cross-platform action search.
The full shortcut reference is also searchable in Settings → Diagnostics & Help.

## Internal native-to-window events

These events are shell requests, not new invoke commands or DTO objects. Primitive
payloads are required; there are no optional fields or HTTP status codes.

| Event                                                                                               | Target     | Payload                                                 | Behavior                                                                                                  |
| --------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `phone-dialer-requested`, `phone-contacts-requested`, `phone-history-requested`                     | `main`     | `null` (Rust unit)                                      | Select phone destination without removing current call controls.                                          |
| `phone-number-requested`                                                                            | `main`     | `null`                                                  | Focus idle number entry; ignore during a call.                                                            |
| `phone-find-requested`                                                                              | `main`     | `null`                                                  | Request scoped search focus, also after asynchronous contact loading. No contacts access request.         |
| `phone-search-requested`                                                                            | `main`     | `null`                                                  | Open action search.                                                                                       |
| `phone-start-requested`                                                                             | `main`     | `null`                                                  | Open existing getting-started view.                                                                       |
| `phone-mute-requested`, `phone-hold-requested`, `phone-transfer-requested`, `phone-tones-requested` | `main`     | Opaque call-token `string`, captured in the native menu | Ignore unless token matches selected live dialog; then reuse `CallPanel` availability and action handler. |
| `settings-find-requested`                                                                           | `settings` | `null`                                                  | Focus existing settings search when Settings owns Cmd/Ctrl+F.                                             |

The shell restores/focuses the phone before emitting phone requests. Navigation,
search and token-bound call-control events are ignored while action search is
open; `phone-start-requested` still selects the getting-started view underneath
the search dialog. Answer/reject/hangup menu actions
continue using existing captured-token Rust handlers. Action search uses the
same guarded UI handlers as buttons: busy and unknown-audio guards, confirmed
mute acknowledgment, native hold/transfer recovery and one-dialog transfer rules
still apply. Unavailable actions stay visible with a reason and cannot execute.
Pending native acknowledgment never fabricates mute/hold success. Race failures
from invoke commands use existing `PhoneError` rendering and snapshot delivery;
no new error code is added. Menu delivery/focus failures remain best-effort shell
operations; they do not perform a fallback telephone action.
