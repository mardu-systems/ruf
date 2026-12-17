<script lang="ts">
  import {
    t,
    text,
    message,
    locale,
    refreshLocalization,
    type MessageValue,
  } from "./lib/i18n";
  import { onMount, tick } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { listen, type UnlistenFn } from "@tauri-apps/api/event";
  import {
    errorMessage,
    getAppInfo,
    getEngineSnapshot,
    saveAccount,
    removeAccount,
    reconnectAccount,
    getAudioDevices,
    saveSoundSettings,
    previewRingtone,
    stopRingtonePreview,
    getDesktopSettings,
    saveDesktopSettings,
    getPreferences,
    savePreferences,
    selectAccount,
    setAccountEnabled,
    quitApp,
    settingsReady,
    type SettingsSection,
  } from "./lib/api";
  import type {
    AccountConfig,
    AccountSnapshot,
    AppInfo,
    EngineSnapshot,
    SoundSettings,
    AudioDevices,
    DesktopSettings,
    AppPreferences,
  } from "./lib/generated/AppInfo";
  import AccountSetup from "./lib/components/AccountSetup.svelte";
  import SoundPanel from "./lib/components/SoundPanel.svelte";
  import AboutPanel from "./lib/components/AboutPanel.svelte";
  import GeneralSettings from "./lib/components/GeneralSettings.svelte";
  import NotificationSettings from "./lib/components/NotificationSettings.svelte";
  import PrivacySettings from "./lib/components/PrivacySettings.svelte";
  import DiagnosticsSettings from "./lib/components/DiagnosticsSettings.svelte";
  import DataSettings from "./lib/components/DataSettings.svelte";
  import AudioDiagnostics from "./lib/components/AudioDiagnostics.svelte";
  import { settingsSections, searchSettings } from "./lib/settings-navigation";
  import { isMac } from "./lib/shortcuts";
  import Icon from "./lib/components/Icon.svelte";
  import { defaultNumberRegion } from "./lib/contacts";

  type Section = SettingsSection;
  let section = $state<Section>("accounts");
  let query = $state("");
  let menu = $state(false);
  let audioChecksOpen = $state(false);
  let menuButton: HTMLButtonElement;
  let searchInput: HTMLInputElement;
  function clearSearch() {
    query = "";
    searchInput.focus();
  }
  function focusSearch() {
    menu = !!menuButton.offsetWidth;
    void tick().then(() => searchInput.focus());
  }
  let snapshot = $state<EngineSnapshot | null>(null);
  let info = $state<AppInfo | null>(null);
  let loading = $state(true);
  let busy = $state(false);
  let browser = $state(false);
  let error = $state<MessageValue | null>(null);
  let audioError = $state<MessageValue | null>(null);
  let feedback = $state<MessageValue>("");
  $effect(() => {
    if (dirty) feedback = "";
  });
  let partialSave = $state<MessageValue | null>(null);
  let settingsScroll: HTMLDivElement;
  let editedId = $state<number | null>(null);
  let name = $state("");
  let account = $state<AccountConfig>({
    transport: "udp",
    mediaSecurity: "disabled",
    authUsername: null,
    outboundProxy: null,
    monitoredExtensions: [],
    registrar: "",
    username: "",
    password: "",
    audioMode: "system",
  });
  const defaultSound = (): SoundSettings => ({
    inputDevice: "",
    outputDevice: "",
    ringDevice: "",
    ringtoneEnabled: true,
    ringtone: "classic",
    ringtoneVolume: 100,
  });
  let sound = $state<SoundSettings>(defaultSound());
  let soundBaseline = $state(JSON.stringify(defaultSound()));
  const soundDirty = $derived(JSON.stringify(sound) !== soundBaseline);
  const defaultPreferences = (): AppPreferences => ({
    language: "system",
    phoneWindow: "compact",
    startHidden: true,
    showCallerInNotifications: true,
    contacts: {
      favoritesFirst: true,
      showOrganization: true,
      matchGermanNumbers: true,
      numberRegion: defaultNumberRegion,
    },
    history: { recordingEnabled: true, retentionDays: null },
  });
  let preferences = $state<AppPreferences | null>(null);
  let preferenceDraft = $state<AppPreferences>(defaultPreferences());
  let preferencesLoading = $state(false);
  let preferencesError = $state<MessageValue | null>(null);
  let confirmRetention = $state(false);
  const preferencesDirty = $derived(
    preferences !== null &&
      JSON.stringify(preferenceDraft) !== JSON.stringify(preferences),
  );
  let helpOverlay = $state<Section | null>(null);
  const activeSection = $derived(helpOverlay ?? section);
  const readOnlySections: Section[] = ["privacy", "diagnostics", "about"];
  let desktopSettings = $state<DesktopSettings | null>(null);
  const unknownPreferences = $derived(
    preferences
      ? null
      : message(
          loading || preferencesLoading
            ? "settings.saved_values_loading"
            : "settings.saved_values_unavailable",
        ),
  );
  const unknownDesktopValues = $derived(
    unknownPreferences ??
      (desktopSettings
        ? null
        : message(
            loading
              ? "settings.saved_values_loading"
              : "settings.saved_values_unavailable",
          )),
  );
  let autostartEnabled = $state(false);
  let notificationsEnabled = $state(false);
  let desktopBaseline = $state("");
  const desktopDirty = $derived(
    desktopBaseline !== "" &&
      JSON.stringify({ autostartEnabled, notificationsEnabled }) !==
        desktopBaseline,
  );
  let devices = $state<AudioDevices | null>(null);
  let devicesLoading = $state(false);
  let devicesError = $state<MessageValue | null>(null);
  let baseline = $state("");
  type PendingAction =
    | {
        kind: "navigate";
        section: Section;
        id: number | null;
        target?: string | undefined;
      }
    | { kind: "close" | "quit" };
  let pendingNavigation = $state<PendingAction | null>(null);
  let ownsPreview = false;
  let closing = false;
  let mounted = false;
  let registerWindowGuard: (() => Promise<void>) | null = null;
  let epoch = 0;
  let firstLoad = true;
  let discardNotice = $state<HTMLDivElement>();
  let keepEditing = $state<HTMLButtonElement>();
  let editedControl: HTMLInputElement | HTMLSelectElement | null = null;
  let errorNotice = $state<HTMLDivElement>();
  $effect(() => {
    if (error)
      void tick().then(() => errorNotice?.scrollIntoView({ block: "nearest" }));
  });
  const existing = $derived(
    snapshot?.accounts.find((a) => a.id === editedId) ?? null,
  );
  const accounts = $derived(snapshot?.accounts ?? []);
  const removedDraft = $derived(
    editedId !== null && snapshot !== null && !existing,
  );
  const callIdle = $derived(!snapshot || snapshot.call === "idle");
  const recordingDirty = $derived(
    preferences !== null &&
      preferenceDraft.history.recordingEnabled !==
        preferences.history.recordingEnabled,
  );
  const disabled = $derived(
    loading || !info || info.telephony !== "linked" || !snapshot || !callIdle,
  );
  const accountDirty = $derived(
    baseline !== "" && baseline !== accountDraftKey(),
  );
  const dirty = $derived.by((): boolean => {
    switch (section) {
      case "audio":
        return soundDirty;
      case "general":
      case "notifications":
      case "contacts":
        return desktopDirty || preferencesDirty;
      case "accounts":
        return accountDirty;
      default:
        return false;
    }
  });
  const needle = $derived(query.trim().toLocaleLowerCase($locale));
  const sections = settingsSections;
  const searchResults = $derived(searchSettings(query, $locale));
  const visibleSections = $derived(
    sections.filter(
      (s) =>
        !needle ||
        $text(s.label).toLocaleLowerCase($locale).includes(needle) ||
        searchResults.some((result) => result.section === s.id),
    ),
  );
  const navSections = $derived(
    visibleSections.filter(
      (item) =>
        item.id !== "accounts" &&
        (!needle ||
          $text(item.label).toLocaleLowerCase($locale).includes(needle)),
    ),
  );
  const visibleAccounts = $derived(
    accounts.filter(
      (a) =>
        !needle ||
        `${a.name} ${a.username} ${a.registrar}`
          .toLocaleLowerCase($locale)
          .includes(needle) ||
        $t("settings.sip_accounts").toLocaleLowerCase($locale).includes(needle),
    ),
  );

  function accountDraftKey(): string {
    return JSON.stringify({
      name,
      registrar: account.registrar,
      username: account.username,
      password: account.password,
      transport: account.transport,
      mediaSecurity: account.mediaSecurity,
      authUsername: account.authUsername,
      outboundProxy: account.outboundProxy,
      monitoredExtensions: account.monitoredExtensions,
    });
  }
  function edit(id: number | null) {
    const saved = accounts.find((a) => a.id === id);
    editedId = saved?.id ?? null;
    name = saved?.name ?? "";
    account = {
      transport: saved?.transport ?? "udp",
      mediaSecurity: saved?.mediaSecurity ?? "disabled",
      authUsername: saved?.authUsername ?? null,
      outboundProxy: saved?.outboundProxy ?? null,
      monitoredExtensions: (saved?.monitoredExtensions ?? []).map(
        ({ extension, name }) => ({ extension, name }),
      ),
      registrar: saved?.registrar ?? "",
      username: saved?.username ?? "",
      password: "",
      audioMode: snapshot?.audioMode ?? account.audioMode,
    };
    baseline = accountDraftKey();
    feedback = "";
  }
  function navigate(
    next: Section,
    id: number | null = editedId,
    target?: string,
  ) {
    menu = false;
    if (busy) {
      if (readOnlySections.includes(next) && next !== activeSection) {
        helpOverlay = next;
        settingsScroll.scrollTop = 0;
      }
      return;
    }
    if (helpOverlay && next === section && id === editedId && !target) {
      helpOverlay = null;
      settingsScroll.scrollTop = 0;
      return;
    }
    if (next === section && id === editedId && !target && !helpOverlay) {
      query = "";
      pendingNavigation = null;
      return;
    }
    if (dirty && next !== section) {
      showDiscard({ kind: "navigate", section: next, id, target });
      return;
    }
    if (dirty && next === "accounts" && id !== editedId) {
      showDiscard({ kind: "navigate", section: next, id, target });
      return;
    }
    applyNavigation(next, id, target);
  }
  function showDiscard(action: PendingAction) {
    pendingNavigation = action;
    void tick().then(() => {
      discardNotice?.scrollIntoView({ block: "nearest" });
      keepEditing?.focus({ preventScroll: true });
    });
  }
  function continueEditing() {
    helpOverlay = null;
    pendingNavigation = null;
    void tick().then(() => {
      if (editedControl?.isConnected && !editedControl.disabled)
        editedControl.focus();
      else if (menuButton.offsetWidth) menuButton.focus();
      else searchInput.focus();
    });
  }
  async function stopOwnedPreview() {
    if (!ownsPreview) return;
    ownsPreview = false;
    if (!callIdle) return;
    const result = await stopRingtonePreview();
    if (mounted) applySnapshot(result);
  }
  async function finishWindowAction(kind: "close" | "quit") {
    if (busy) return;
    busy = true;
    try {
      await stopOwnedPreview();
      if (kind === "quit") await quitApp();
      else {
        closing = true;
        await getCurrentWindow().destroy();
      }
    } catch (reason) {
      closing = false;
      if (mounted) error = errorMessage(reason);
    } finally {
      if (mounted) busy = false;
    }
  }
  function requestWindowAction(kind: "close" | "quit") {
    if (busy) {
      error = message("settings.save_pending");
    } else if (dirty) showDiscard({ kind });
    else void finishWindowAction(kind);
  }
  function discardChanges() {
    if (busy) return;
    const action = pendingNavigation;
    pendingNavigation = null;
    if (!action) return;
    if (action.kind === "navigate")
      applyNavigation(action.section, action.id, action.target);
    else void finishWindowAction(action.kind);
  }
  function applyNavigation(next: Section, id: number | null, target?: string) {
    const resetScroll =
      next !== activeSection || (next === "accounts" && id !== editedId);
    helpOverlay = null;
    const leaving =
      next !== section || (next === "accounts" && id !== editedId);
    if (leaving && section === "audio")
      void stopOwnedPreview().catch((reason) => {
        if (mounted) error = errorMessage(reason);
      });
    if (leaving && section === "audio" && soundDirty)
      resetSound(snapshot?.soundSettings ?? defaultSound());
    if (leaving && ["general", "notifications", "contacts"].includes(section))
      discardPreferences();
    if (leaving) account.password = "";
    if (leaving) {
      feedback = "";
      if (section === "accounts") edit(editedId);
    }
    menu = false;
    section = next;
    if (!target && menuButton.offsetWidth)
      void tick().then(() => menuButton.focus());
    if (resetScroll) settingsScroll.scrollTop = 0;
    if (next === "accounts" && (id !== editedId || !accountDirty)) edit(id);
    pendingNavigation = null;
    if (target) {
      query = "";
      void tick().then(() => {
        let el = document.getElementById(target);
        if (target === "phone-window")
          el =
            settingsScroll.querySelector("input[name=window-mode]:checked") ??
            el;
        if (target === "start-hidden" && !autostartEnabled)
          el = document.getElementById("autostart-enabled");
        for (
          let ancestor = el?.parentElement;
          ancestor;
          ancestor = ancestor.parentElement
        ) {
          if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
        }
        el?.scrollIntoView({ block: "center" });
        el?.focus({ preventScroll: true });
        el?.classList.add("settings-search-target");
        setTimeout(() => el?.classList.remove("settings-search-target"), 1800);
      });
    }
  }
  function applySnapshot(result: EngineSnapshot) {
    if (snapshot && result.revision < snapshot.revision) return;
    if (!soundDirty) resetSound(result.soundSettings);
    snapshot = result;
    if (firstLoad) {
      firstLoad = false;
      edit(result.selectedAccountId ?? result.accounts[0]?.id ?? null);
    } else if (!accountDirty && editedId !== null) {
      const updated = result.accounts.find((a) => a.id === editedId);
      if (!updated) edit(result.accounts[0]?.id ?? null);
      else if (
        name !== updated.name ||
        account.registrar !== updated.registrar ||
        account.username !== updated.username ||
        account.transport !== updated.transport ||
        account.mediaSecurity !== updated.mediaSecurity ||
        account.authUsername !== updated.authUsername ||
        account.outboundProxy !== updated.outboundProxy ||
        JSON.stringify(account.monitoredExtensions) !==
          JSON.stringify(
            (updated.monitoredExtensions ?? []).map(({ extension, name }) => ({
              extension,
              name,
            })),
          )
      )
        edit(updated.id);
    }
    if (result.audioMode) account.audioMode = result.audioMode;
  }
  async function refresh() {
    if (browser) return;
    loading = true;
    error = null;
    const current = epoch;
    const revision = snapshot?.revision;
    try {
      await registerWindowGuard?.();
      if (!mounted || current !== epoch) return;
      const result = await getAppInfo();
      if (!mounted || current !== epoch) return;
      info = result;
      const [state, desktop] = await Promise.allSettled([
        result.telephony === "linked" ? getEngineSnapshot() : null,
        getDesktopSettings(),
      ]);
      if (!mounted || current !== epoch) return;
      if (state.status === "fulfilled") {
        if (state.value) applySnapshot(state.value);
        else if (!state.value && !accountDirty) edit(null);
      } else if (revision === snapshot?.revision)
        error = errorMessage(state.reason);
      if (desktop.status === "fulfilled") {
        if (!desktopDirty) resetDesktop(desktop.value);
        else desktopSettings = desktop.value;
      } else error = errorMessage(desktop.reason);
      if (section === "audio") void loadDevices();
    } catch (reason) {
      if (mounted && current === epoch) error = errorMessage(reason);
    } finally {
      if (mounted && current === epoch) loading = false;
    }
  }
  $effect(() => {
    document.title = $t("settings.window_title");
  });
  onMount(() => {
    mounted = true;
    void loadPreferences();

    browser = !isTauri();
    const requested = new URLSearchParams(window.location.search).get(
      "section",
    );
    const initialSection = sections.find((item) => item.id === requested)?.id;
    if (initialSection) section = initialSection;
    const unlisteners: UnlistenFn[] = [];
    if (isTauri())
      void listen("settings-find-requested", () => {
        if (mounted) focusSearch();
      })
        .then(retain)
        .catch(() => {});

    function retain(unlisten: UnlistenFn) {
      if (mounted) unlisteners.push(unlisten);
      else unlisten();
    }
    let closeGuardInstalled = false;
    let quitGuardInstalled = false;
    registerWindowGuard = async () => {
      await Promise.all([
        closeGuardInstalled
          ? Promise.resolve()
          : getCurrentWindow()
              .onCloseRequested((event) => {
                if (closing) return;
                event.preventDefault();
                requestWindowAction("close");
              })
              .then((unlisten) => {
                closeGuardInstalled = true;
                retain(unlisten);
              }),
        quitGuardInstalled
          ? Promise.resolve()
          : listen("settings-quit-requested", () => {
              if (mounted) requestWindowAction("quit");
            }).then((unlisten) => {
              quitGuardInstalled = true;
              retain(unlisten);
            }),
      ]);
      if (mounted) await settingsReady();
    };
    if (browser) {
      loading = false;
      edit(null);
    } else
      void Promise.allSettled([
        listen<EngineSnapshot>("phone-state-changed", ({ payload }) => {
          if (!mounted) return;
          applySnapshot(payload);
        }).then(retain),
        listen<string>("settings-section", ({ payload }) => {
          if (!mounted) return;
          const target = sections.find((item) => item.id === payload)?.id;
          if (target) navigate(target);
        }).then(retain),
      ]).then(() => {
        if (mounted) void refresh();
      });
    let polling = false;
    const poll = () => {
      if (
        !mounted ||
        document.visibilityState === "hidden" ||
        loading ||
        busy ||
        polling ||
        info?.telephony !== "linked"
      )
        return;
      polling = true;
      const current = epoch;
      const revision = snapshot?.revision;
      void getEngineSnapshot()
        .then((result) => {
          if (mounted) applySnapshot(result);
        })
        .catch((reason) => {
          if (
            mounted &&
            current === epoch &&
            revision === snapshot?.revision &&
            !busy
          )
            error = errorMessage(reason);
        })
        .finally(() => {
          polling = false;
        });
    };
    const timer = setInterval(poll, 2000);
    const refreshAuthorization = () => void refreshDesktopState();
    window.addEventListener("focus", refreshAuthorization);
    document.addEventListener("visibilitychange", poll);
    return () => {
      mounted = false;
      registerWindowGuard = null;
      clearInterval(timer);
      for (const unlisten of unlisteners) unlisten();
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", refreshAuthorization);
      account.password = "";
      void stopOwnedPreview().catch(() => {});
    };
  });
  function resetDesktop(value: DesktopSettings) {
    desktopSettings = value;
    autostartEnabled = value.autostartEnabled;
    notificationsEnabled = value.notificationsEnabled;
    desktopBaseline = JSON.stringify({
      autostartEnabled,
      notificationsEnabled,
    });
  }
  async function saveDesktop() {
    if (
      busy ||
      browser ||
      (!desktopDirty && !preferencesDirty) ||
      (desktopDirty && !desktopSettings) ||
      (!callIdle && recordingDirty)
    )
      return;
    const current = ++epoch;
    busy = true;
    error = null;
    feedback = "";
    partialSave = null;
    const savingNotifications = section === "notifications";
    // Commit caller privacy before an operation that can enable notifications.
    const privacyFirst =
      savingNotifications &&
      notificationsEnabled &&
      !preferenceDraft.showCallerInNotifications;
    const languageChanged = preferences?.language !== preferenceDraft.language;
    let savedPreferences = false;
    let savedDesktop = false;
    async function persistPreferences() {
      const result = await savePreferences(
        $state.snapshot(preferenceDraft),
        confirmRetention,
      );
      if (!mounted || current !== epoch) return;
      preferences = result;
      preferenceDraft = structuredClone(result);
      confirmRetention = false;
      savedPreferences = true;
    }
    try {
      if (privacyFirst && preferencesDirty) await persistPreferences();
      if (!mounted || current !== epoch) return;
      if (desktopDirty) {
        const result = await saveDesktopSettings(
          autostartEnabled,
          notificationsEnabled,
        );
        if (!mounted || current !== epoch) return;
        resetDesktop(result);
        savedDesktop = true;
      }
      if (preferencesDirty && !savedPreferences) await persistPreferences();
      if (!mounted || current !== epoch) return;
      feedback = message("settings.saved");
      if (savedPreferences && languageChanged)
        await refreshLocalization().catch(() => {
          if (mounted && current === epoch)
            feedback = message("settings.language_saved_refresh_failed");
        });
    } catch (reason) {
      if (mounted && current === epoch) {
        if (savedPreferences)
          partialSave = message("settings.caller_details_saved_partial");
        else if (savedDesktop)
          partialSave = message(
            savingNotifications
              ? "settings.notifications_saved_partial"
              : "settings.autostart_saved_partial",
          );
        error = errorMessage(reason);
      }
    } finally {
      if (mounted && current === epoch) busy = false;
    }
  }
  async function refreshDesktopState() {
    if (browser || !mounted || loading || busy || !desktopSettings) return;
    const current = ++epoch;
    try {
      const result = await getDesktopSettings();
      if (!mounted || current !== epoch) return;
      if (!desktopDirty) resetDesktop(result);
      else desktopSettings = result;
    } catch (reason) {
      if (mounted && current === epoch) error = errorMessage(reason);
    }
  }
  async function loadPreferences() {
    if (preferencesLoading || !isTauri()) return;
    preferencesLoading = true;
    preferencesError = null;
    try {
      const result = await getPreferences();
      if (mounted) {
        if (!preferencesDirty) preferenceDraft = structuredClone(result);
        preferences = result;
      }
    } catch {
      if (mounted)
        preferencesError = message("settings.preferences_load_failed");
    } finally {
      if (mounted) preferencesLoading = false;
    }
  }
  function discardPreferences() {
    if (desktopSettings) resetDesktop(desktopSettings);
    if (preferences)
      preferenceDraft = structuredClone($state.snapshot(preferences));
    confirmRetention = false;
    partialSave = null;
  }
  async function chooseAccount(id: number) {
    if (busy || !callIdle) return;
    busy = true;
    try {
      applySnapshot(await selectAccount(id));
    } catch (e) {
      error = errorMessage(e);
    } finally {
      if (mounted) busy = false;
    }
  }
  async function toggleAccount(id: number, enabled: boolean) {
    if (busy || !callIdle) return;
    busy = true;
    try {
      applySnapshot(await setAccountEnabled(id, enabled));
    } catch (e) {
      error = errorMessage(e);
    } finally {
      if (mounted) busy = false;
    }
  }
  function resetSound(value: SoundSettings) {
    sound = { ...defaultSound(), ...value };
    soundBaseline = JSON.stringify(sound);
  }
  async function loadDevices() {
    if (devicesLoading || info?.telephony !== "linked") return;
    devicesLoading = true;
    devicesError = null;
    try {
      const result = await getAudioDevices();
      if (mounted) devices = result;
    } catch {
      if (mounted) devicesError = message("settings.devices_load_failed");
    } finally {
      if (mounted) devicesLoading = false;
    }
  }
  async function soundOperation(
    operation: () => Promise<EngineSnapshot>,
    saved: boolean,
  ) {
    if (busy || disabled) return;
    epoch++;
    busy = true;
    error = null;
    feedback = "";
    try {
      const result = await operation();
      if (!mounted) return;
      applySnapshot(result);
      if (saved) {
        resetSound(snapshot?.soundSettings ?? result.soundSettings);
        feedback = message("settings.sound_saved");
      }
    } catch (reason) {
      if (mounted) {
        error = errorMessage(reason);
        audioError = error;
      }
    } finally {
      if (mounted) busy = false;
    }
  }
  async function save(config: AccountConfig, label: string) {
    if (busy || disabled || removedDraft || existing?.removing) return;
    busy = true;
    epoch++;
    error = null;
    feedback = "";
    const before = new Set(accounts.map((a) => a.id));
    try {
      const result = await saveAccount(editedId, label, config);
      if (!mounted) return;
      applySnapshot(result);
      edit(
        editedId ?? result.accounts.find((a) => !before.has(a.id))?.id ?? null,
      );
      feedback = message(
        existing?.enabled === false
          ? "settings.account_saved_disabled"
          : existing?.registration === "registering"
            ? "settings.account_saved"
            : "settings.account_saved_generic",
      );
      if (result.lastError) error = errorMessage(result.lastError);
    } catch (reason) {
      if (mounted) error = errorMessage(reason);
    } finally {
      if (mounted) busy = false;
    }
  }
  async function reconnect() {
    const target = existing;
    if (
      busy ||
      disabled ||
      removedDraft ||
      !target ||
      target.removing ||
      target.registration !== "failed" ||
      target.enabled === false ||
      target.lastError?.code === "credentialMissing" ||
      target.lastError?.code === "storageFailure"
    )
      return;
    const current = ++epoch;
    busy = true;
    error = null;
    feedback = "";
    try {
      const result = await reconnectAccount(target.id);
      if (!mounted || current !== epoch) return;
      applySnapshot(result);
      const updated = snapshot?.accounts.find((item) => item.id === target.id);
      if (updated?.lastError) error = errorMessage(updated.lastError);
      else feedback = message("settings.reconnecting");
    } catch (reason) {
      if (mounted && current === epoch) error = errorMessage(reason);
    } finally {
      if (mounted && current === epoch) busy = false;
    }
  }
  async function remove() {
    if (busy || disabled || editedId === null) return;
    busy = true;
    epoch++;
    error = null;
    try {
      const result = await removeAccount(editedId);
      if (mounted) {
        applySnapshot(result);
        edit(accounts.find((a) => !a.removing)?.id ?? null);
        feedback = result.accounts.some((item) => item.removing)
          ? message("settings.account_removing")
          : message("settings.account_removed_notice");
        if (result.lastError) error = errorMessage(result.lastError);
      }
    } catch (reason) {
      if (mounted) error = errorMessage(reason);
    } finally {
      if (mounted) busy = false;
    }
  }
  function keyboard(event: KeyboardEvent) {
    if (
      event.isComposing ||
      event.defaultPrevented ||
      event.altKey ||
      event.shiftKey
    )
      return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (dirty && !pendingNavigation)
        settingsScroll
          .querySelector<HTMLButtonElement>(
            ".settings-save-bar .primary-button",
          )
          ?.click();
      return;
    }
    if (event.key === "Enter" && event.target === searchInput && needle) {
      event.preventDefault();
      document
        .querySelector<HTMLButtonElement>(
          ".settings-sidebar nav button:not(:disabled)",
        )
        ?.click();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
      event.preventDefault();
      focusSearch();
    }
    if (event.key === "Escape") {
      if (pendingNavigation) continueEditing();
      else if (query) clearSearch();
      else if (menu && menuButton.offsetWidth) {
        menu = false;
        menuButton.focus();
      }
    }
  }
</script>

<svelte:window onkeydown={keyboard} />
<div
  class="settings-shell"
  class:menu-open={menu}
  class:question={!!pendingNavigation}
  data-section={activeSection}
>
  <button
    type="button"
    class="section-menu"
    bind:this={menuButton}
    aria-expanded={menu}
    aria-controls="prefs-menu"
    onclick={() => (menu = !menu)}
  >
    <Icon name="menu" size={17} />{$text(
      sections.find((s) => s.id === activeSection)?.label,
    )}
    <Icon name="chevronDown" size={14} />
  </button>
  <aside
    id="prefs-menu"
    class="settings-sidebar"
    aria-label={$t("settings.navigation")}
  >
    <search class="settings-search">
      <Icon name="search" size={15} /><input
        id="settings-search"
        bind:this={searchInput}
        autocapitalize="none"
        autocorrect="off"
        aria-label={$t("settings.search_accounts_sections")}
        bind:value={query}
        placeholder={$t("settings.search_placeholder")}
        autocomplete="off"
        spellcheck="false"
      />{#if query}<button
          class="icon-button"
          type="button"
          aria-label={$t("settings.clear_search")}
          onclick={clearSearch}
        >
          <Icon name="close" size={13} />
        </button>{/if}
      {#if !query}<kbd aria-hidden="true">
          {isMac() ? "⌘F" : $t("settings.find_shortcut")}
        </kbd>{/if}
    </search>
    {#if needle}<span class="sr-only" role="status">
        {searchResults.length + visibleAccounts.length + navSections.length}
        {$t("settings.results")}
      </span>{/if}
    {#if query.trim() && searchResults.length}<nav
        class="settings-results"
        aria-label={$t("settings.search_results")}
      >
        {#each searchResults as result}<button
            type="button"
            disabled={busy && !readOnlySections.includes(result.section)}
            onclick={() => navigate(result.section, editedId, result.target)}
          >
            <span>{result.label}</span><small>
              {$text(sections.find((s) => s.id === result.section)?.label)}
            </small>
          </button>{/each}
      </nav>{/if}
    <nav class="settings-navigation" aria-label={$t("settings.sections")}>
      {#each navSections as item}
        {#if !needle && item.id === "diagnostics"}<hr />{/if}<button
          type="button"
          class:current={activeSection === item.id}
          aria-current={activeSection === item.id ? "page" : undefined}
          disabled={busy && !readOnlySections.includes(item.id)}
          onclick={() => navigate(item.id)}
        >
          <Icon name={item.icon} size={16} /><span>{$text(item.label)}</span>
        </button>{/each}
    </nav>
    {#if visibleAccounts.length || !needle || $t("settings.sip_accounts")
        .toLocaleLowerCase($locale)
        .includes(needle)}<div class="accounts-heading">
        <h2>
          <button
            class="accounts-link"
            aria-current={activeSection === "accounts" ? "page" : undefined}
            type="button"
            disabled={busy}
            onclick={() => navigate("accounts")}
          >
            {$t("settings.sip_accounts")} <span>{accounts.length}</span>
          </button>
        </h2>
        <button
          class="icon-button"
          type="button"
          aria-label={$t("settings.add_sip_account")}
          title={accounts.length >= 8
            ? $t("settings.account_limit")
            : $t("settings.add_account")}
          disabled={busy || disabled || accounts.length >= 8}
          onclick={() => navigate("accounts", null, "name")}
        >
          <Icon name="plus" size={16} />
        </button>
      </div>
      <nav class="accounts-list" aria-label={$t("settings.sip_accounts")}>
        {#each visibleAccounts as item}<button
            type="button"
            class:current={section === "accounts" && editedId === item.id}
            disabled={busy || item.removing}
            aria-current={section === "accounts" && editedId === item.id
              ? "page"
              : undefined}
            onclick={() => navigate("accounts", item.id, "name")}
          >
            <span class="account-list-name">
              <span
                class="status-dot"
                class:connected={item.registration === "registered"}
                class:failed={item.registration === "failed"}
                aria-hidden="true"
              ></span><span>
                {item.name}
              </span>{#if item.id === snapshot?.selectedAccountId}<small
                  class="standard"
                >
                  {$t("settings.default_short")}
                </small>{/if}
            </span><small>{item.username}@{item.registrar}</small><span
              class="registration"
            >
              {item.enabled === false
                ? $t("settings.disabled")
                : item.registration === "registered"
                  ? $t("settings.registered")
                  : item.registration === "failed"
                    ? $t("settings.registration_failed")
                    : $t("settings.not_registered")}
            </span>
          </button>{/each}
        {#if snapshot && !accounts.length}<p class="accounts-empty">
            {$t("settings.no_accounts")}<br />{$t("settings.first_account")}
          </p>{/if}
      </nav>
      {#if accounts.length >= 8}<p class="accounts-empty accounts-limit">
          {$t("settings.account_limit_notice")}
        </p>{/if}
    {:else if !visibleSections.length}<p class="accounts-empty" role="status">
        {$t("settings.no_search_results", { query })}
      </p>{/if}
    <div class="settings-sidebar-footer">
      <span>Ruf</span><span>
        {info ? `v${info.version}` : $t("settings.title")}
      </span>
    </div>
  </aside>
  <main class="settings-main">
    <div
      class="settings-scroll"
      bind:this={settingsScroll}
      onfocusin={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLSelectElement
        )
          editedControl = target;
      }}
    >
      {#if activeSection === "general"}
        <GeneralSettings
          bind:windowMode={preferenceDraft.phoneWindow}
          bind:autostart={autostartEnabled}
          bind:startHidden={preferenceDraft.startHidden}
          bind:language={preferenceDraft.language}
          available={desktopSettings?.autostartAvailable ?? false}
          unknownValues={unknownDesktopValues}
          disabled={busy ||
            loading ||
            browser ||
            !desktopSettings ||
            !preferences}
          dirty={desktopDirty || preferencesDirty}
          onsave={() => void saveDesktop()}
          ondiscard={discardPreferences}
        />
      {:else if activeSection === "notifications"}
        <NotificationSettings
          bind:enabled={notificationsEnabled}
          bind:showCaller={preferenceDraft.showCallerInNotifications}
          dirty={desktopDirty || preferencesDirty}
          {busy}
          canSave={!loading && !browser && !!desktopSettings && !!preferences}
          savedEnabled={desktopSettings?.notificationsEnabled ?? null}
          savedShowCaller={preferences?.showCallerInNotifications ?? null}
          unknownValues={unknownDesktopValues}
          onsave={() => void saveDesktop()}
          ondiscard={discardPreferences}
        />
      {:else if activeSection === "contacts"}
        <DataSettings
          bind:value={preferenceDraft}
          bind:confirmRetention
          dirty={preferencesDirty}
          disabled={busy || browser || !preferences}
          clearDisabled={busy || browser}
          callActive={!callIdle}
          {recordingDirty}
          savedRetentionDays={preferences?.history.retentionDays ?? null}
          unknownValues={unknownPreferences}
          onsave={() => void saveDesktop()}
          ondiscard={discardPreferences}
        />
      {:else if activeSection === "privacy"}
        <PrivacySettings />
      {:else if activeSection === "diagnostics"}
        <DiagnosticsSettings />
        <details class="settings-lab sound-developer">
          <summary id="developer-audio">
            {$t("settings.developer_audio")}
          </summary>
          <div class="setting-row">
            <div class="setting-description">
              <label for="audio-mode">{$t("settings.audio_source")}</label>
              <p>
                {snapshot?.audioMode
                  ? $t("settings.audio_session_fixed")
                  : $t("settings.audio_start_applied")}
              </p>
            </div>
            <div class="setting-control">
              <select
                id="audio-mode"
                bind:value={account.audioMode}
                disabled={!!snapshot?.audioMode || busy || loading}
              >
                <option value="system">
                  {$t("settings.microphone_speaker")}
                </option><option value="testTone">
                  {$t("settings.developer_tone")}
                </option>
              </select>
            </div>
          </div>
          <p>
            {$t("settings.developer_tone_description")}
          </p>
        </details>
      {:else if activeSection === "accounts"}
        <div class="account-toolbar">
          <h1>{$t("settings.sip_accounts")}</h1>
          {#if existing}
            <div class="settings-actions">
              <button
                type="button"
                class="text-button"
                disabled={busy ||
                  accountDirty ||
                  !callIdle ||
                  existing.removing ||
                  snapshot?.selectedAccountId === existing.id}
                aria-label={$t("settings.make_default_named", {
                  name: existing.name,
                })}
                onclick={() => void chooseAccount(existing.id)}
              >
                {$t("settings.make_default")}
              </button><button
                type="button"
                class="secondary-button"
                disabled={busy ||
                  accountDirty ||
                  !callIdle ||
                  existing.removing ||
                  existing.enabledChanging}
                aria-label={$t(
                  existing.enabled === false
                    ? "settings.enable_named"
                    : "settings.disable_named",
                  { name: existing.name },
                )}
                onclick={() =>
                  void toggleAccount(existing.id, existing.enabled === false)}
              >
                {existing.enabled === false
                  ? $t("settings.enable")
                  : $t("settings.disable")}
              </button>
            </div>
          {/if}
        </div>
        {#if removedDraft}<div class="settings-feedback error" role="alert">
            <p>
              {$t("settings.removed_draft")}
            </p>
            <button
              class="text-button"
              type="button"
              onclick={() => navigate("accounts", accounts[0]?.id ?? null)}
            >
              {$t("settings.choose_other_account")}
            </button>
          </div>{/if}
        {#key editedId}<AccountSetup
            embedded
            draft={accountDirty}
            revert={() => edit(editedId)}
            bind:account
            bind:name
            {existing}
            removed={removedDraft}
            {busy}
            disabled={disabled || removedDraft}
            onconfigure={save}
            onreconnect={() => {
              void reconnect();
            }}
            onremove={() => {
              void remove();
            }}
          />{/key}
      {:else if activeSection === "audio"}
        <SoundPanel
          bind:value={sound}
          {devices}
          {devicesLoading}
          {devicesError}
          {disabled}
          nativeAvailable={info?.telephony === "linked"}
          {busy}
          dirty={soundDirty}
          playing={callIdle && (snapshot?.ringtonePlaying ?? false)}
          testAudio={snapshot?.audioMode === "testTone"}
          onrefresh={() => {
            void loadDevices();
          }}
          ondiscard={() =>
            resetSound(snapshot?.soundSettings ?? defaultSound())}
          onsave={() => {
            const selected = { ...sound };
            void soundOperation(() => saveSoundSettings(selected), true);
          }}
          onpreview={() => {
            const { ringDevice, ringtone, ringtoneVolume } = sound;
            ownsPreview = true;
            void soundOperation(
              () => previewRingtone(ringDevice, ringtone, ringtoneVolume),
              false,
            );
          }}
          onstop={() => {
            ownsPreview = false;
            void soundOperation(stopRingtonePreview, false);
          }}
        />
        <details class="audio-checks" bind:open={audioChecksOpen}>
          <summary id="audio-tests">{$t("settings.audio_tests")}</summary>
          {#if audioChecksOpen}<AudioDiagnostics
              {sound}
              disabled={disabled || busy}
              onprivacy={() => navigate("privacy")}
            />{/if}
        </details>
      {:else}
        <AboutPanel {info} />
      {/if}
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The scrollable status area needs keyboard access to long messages.) -->
    <section
      class="settings-notices"
      tabindex={error ||
      loading ||
      feedback ||
      preferencesError ||
      pendingNavigation ||
      !callIdle
        ? 0
        : undefined}
      aria-label={$t("settings.status_messages")}
    >
      {#if browser || info?.telephony === "notLinked"}<p
          class="settings-feedback"
        >
          {browser
            ? $t("settings.browser_preview")
            : $t("settings.native_required")}
        </p>{/if}
      {#if loading}<p class="settings-feedback" role="status">
          {$t("settings.loading")}
        </p>{/if}
      {#if error}<div
          bind:this={errorNotice}
          class="settings-feedback error"
          role="alert"
        >
          <p>
            {#if partialSave}<strong>{$text(partialSave)}</strong><br />{/if}
            {$text(error)}{#if error === audioError}
              {$t("settings.audio_error_help")}{/if}
          </p>
          {#if !partialSave}<button
              class="text-button"
              type="button"
              disabled={busy || loading}
              onclick={() => {
                void refresh();
                void loadPreferences();
              }}
            >
              {$t("settings.reload_status")}
            </button>{/if}
        </div>{/if}
      {#if preferencesError && ["general", "notifications", "contacts"].includes(activeSection)}
        <div class="settings-feedback error" role="alert">
          <p>{$text(preferencesError)}</p>
          <button
            type="button"
            class="text-button"
            disabled={preferencesLoading}
            onclick={() => void loadPreferences()}
          >
            {$t("settings.reload_settings")}
          </button>
        </div>
      {/if}
      {#if !callIdle && (section === "accounts" || section === "audio")}<p
          class="settings-feedback"
          role="status"
        >
          {$t("settings.call_active")}
        </p>{/if}
      {#if pendingNavigation}<div
          bind:this={discardNotice}
          class="settings-feedback discard-note"
          role="group"
          aria-label={$t("settings.unsaved_changes")}
        >
          <p>{$t("settings.unsaved_notice")}</p>
          <div>
            <button
              class="secondary-button"
              type="button"
              bind:this={keepEditing}
              onclick={continueEditing}
            >
              {$t("settings.keep_editing")}
            </button><button
              class="secondary-button"
              type="button"
              disabled={busy}
              onclick={discardChanges}
            >
              {$t("settings.discard_changes")}
            </button>
          </div>
        </div>{/if}
      {#if feedback && !dirty}<p class="settings-feedback" role="status">
          {$text(feedback)}
        </p>{/if}
    </section>
  </main>
</div>
