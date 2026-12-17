<script lang="ts">
  import { t, text, message, locale, type MessageValue } from "../i18n";
  import { onMount, tick } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { listen, type UnlistenFn } from "@tauri-apps/api/event";
  import type {
    CallSnapshot,
    CallState,
    AccountSnapshot,
    ContactReference,
    ContactsSnapshot,
  } from "../generated/AppInfo";
  import { errorMessage } from "../api";
  import { getContacts } from "../contacts-api";
  import { defaultNumberRegion, searchContacts } from "../contacts";
  import DtmfPad from "./DtmfPad.svelte";
  import { normalizeDialNumber } from "../dialing";
  import Icon from "./Icon.svelte";
  import { phoneActions, shortcutLabel, type CallAction } from "../shortcuts";
  const hint = (id: CallAction) =>
    shortcutLabel(phoneActions.find((action) => action.id === id)!);
  let {
    call,
    calls = [call],
    callerContact = null,
    accounts = [],
    elapsed,
    busy,
    compact,
    testAudio = false,
    audioUnknown = false,
    receivedDtmf = null,
    numberRegion = defaultNumberRegion,
    onsenddtmf = () => {},
    favoritesFirst = true,
    onexpand,
    onanswer,
    onhangup,
    onmute,
    onhold,
    ontransfer,
    onconsult,
    onswitch,
    oncancelconsult,
    oncompletetransfer,
  }: {
    call: CallSnapshot;
    calls?: readonly CallSnapshot[];
    callerContact?: ContactReference | null;
    accounts?: readonly AccountSnapshot[];
    elapsed: string;
    busy: boolean;
    compact: boolean;
    testAudio?: boolean;
    audioUnknown?: boolean;
    receivedDtmf?: string | null;
    numberRegion?: string | null;
    onsenddtmf?: (id: string, digit: string) => void;
    favoritesFirst?: boolean;
    onexpand: () => void;
    onanswer: (id: string) => void;
    onhangup: (id: string) => void;
    onmute: (id: string, muted: boolean) => Promise<boolean>;
    onhold: (id: string, held: boolean) => void;
    ontransfer: (id: string, destination: string) => void;
    onconsult: (id: string, destination: string) => void;
    onswitch: (id: string) => void;
    oncancelconsult: (id: string) => void;
    oncompletetransfer: (id: string) => void;
  } = $props();
  const labels = $derived<Record<CallState, string>>({
    idle: $t("phone.call.idle"),
    calling: $t("phone.call.calling"),
    ringing: $t("phone.call.ringing"),
    earlyMedia: $t("phone.call.early_media"),
    incoming: $t("phone.call.incoming"),
    answering: $t("phone.call.answering"),
    active: $t("phone.call.active"),
    held: $t("phone.call.remote_held"),
  });
  const established = (item: CallSnapshot) =>
    item.state === "active" || item.state === "held";
  const peer = (item: CallSnapshot) =>
    item.contact?.name ??
    item.destination ??
    item.caller?.name ??
    item.caller?.number ??
    $t("phone.call.unknown_caller");
  const selectedPeer = $derived(
    call.contact?.name ?? callerContact?.name ?? peer(call),
  );
  const pending = $derived(
    calls.some((item) => item.holdPending || item.transfer === "pending"),
  );
  const child = $derived(calls.find((item) => item.consultation));
  const canChange = $derived(!busy && !audioUnknown && !pending);
  const securityLabel = $derived.by(() => {
    const security = call.security;
    if (!security.signalingTransport)
      return $t("phone.call.security_unconfirmed");
    let signaling = security.signalingTransport.toUpperCase();
    if (security.signalingTransport === "tls")
      signaling = security.tlsPeerVerified
        ? $t("phone.call.tls_verified")
        : $t("phone.call.tls_unconfirmed");
    let media = $t("phone.call.media_unknown");
    if (security.media === "sdesSrtp") media = "SRTP";
    else if (security.media === "unprotected")
      media = $t("phone.call.media_unprotected");
    return `${signaling} · ${media}`;
  });
  let muteRequest = $state<{
    id: string;
    desired: boolean;
    priorError: string;
  } | null>(null);
  const mutePending = $derived(muteRequest?.id === call.id);
  $effect(() => {
    const request = muteRequest;
    if (
      request &&
      (call.id !== request.id ||
        call.muted === request.desired ||
        (call.lastError !== null &&
          JSON.stringify(call.lastError) !== request.priorError))
    )
      muteRequest = null;
  });
  async function toggleMute() {
    if (busy || audioUnknown || mutePending) return;
    const request = {
      id: call.id,
      desired: !call.muted,
      priorError: JSON.stringify(call.lastError),
    };
    muteRequest = request;
    if (
      !(await onmute(request.id, request.desired)) &&
      muteRequest?.id === request.id
    )
      muteRequest = null;
  }
  let tonesOpen = $state(false);
  let tonesFor: string | undefined;
  $effect(() => {
    if (tonesFor !== call.id) {
      tonesFor = call.id;
      tonesOpen = false;
    }
  });
  const canSendTone = $derived(
    !busy &&
      !audioUnknown &&
      call.state === "active" &&
      !call.localHeld &&
      !call.remoteHeld &&
      !pending,
  );
  let transferOpen = $state(false);
  let target = $state("");
  let targetError = $state<MessageValue>("");
  let targetInput = $state<HTMLInputElement>();
  let transferButton = $state<HTMLButtonElement>();

  let contacts = $state<ContactsSnapshot | null>(null);
  let contactsLoading = $state(false);
  let contactsError = $state<MessageValue>("");
  let mounted = false;
  let contactsRequest = 0;
  const results = $derived(
    searchContacts(
      contacts?.permission === "authorized" ? contacts.contacts : [],
      target,
      false,
      favoritesFirst,
      numberRegion,
      $locale,
    ).slice(0, 30),
  );
  async function refreshContacts() {
    const request = ++contactsRequest;
    contactsLoading = true;
    contactsError = "";
    try {
      const next = await getContacts();
      if (mounted && request === contactsRequest)
        contacts =
          next.permission === "authorized" ? next : { ...next, contacts: [] };
    } catch {
      if (mounted && request === contactsRequest) {
        contacts = null;
        contactsError = message("phone.call.contacts_error");
      }
    } finally {
      if (mounted && request === contactsRequest) contactsLoading = false;
    }
  }
  onMount(() => {
    mounted = true;
    let unlisten: UnlistenFn | undefined;
    const refresh = () => {
      if (transferOpen) {
        contacts = null;
        void refreshContacts();
      }
    };
    window.addEventListener("focus", refresh);
    if (isTauri())
      void listen("contacts-changed", refresh)
        .then((next) => {
          if (mounted) unlisten = next;
          else next();
        })
        .catch(() => {
          /* Focus refresh also revalidates OS authorization. */
        });
    return () => {
      mounted = false;
      ++contactsRequest;
      unlisten?.();
      window.removeEventListener("focus", refresh);
    };
  });

  const owner = $derived(accounts.find((a) => a.id === call.accountId));
  const other = $derived(calls.find((c) => c.id !== call.id));
  const active = $derived(established(call));
  const incoming = $derived(call.state === "incoming");
  let lastDestination = $state("");
  let changedAfterError = $state(false);
  const failed = $derived(calls.find((c) => c.transfer === "failed"));
  const showError = $derived(failed && !changedAfterError);
  function editTarget() {
    targetError = "";
    if (failed) changedAfterError = true;
  }

  const held = $derived(
    call.localHeld || call.remoteHeld || call.state === "held",
  );
  const protectedMedia = $derived(
    call.security.signalingTransport === "tls" &&
      call.security.media === "sdesSrtp" &&
      call.security.tlsPeerVerified,
  );
  const ownNumber = $derived(call.destination ?? call.caller?.number);
  const normal = $derived(normalizeDialNumber(target));
  const exact = $derived.by(() => {
    if (!normal || contacts?.permission !== "authorized") return;
    const matches = contacts.contacts.filter((c) =>
      c.phones.some((p) => p.destination === normal),
    );
    return matches.length === 1 ? matches[0] : undefined;
  });
  const extension = $derived(
    owner?.monitoredExtensions?.find((item) => item.extension === normal),
  );
  const transferPending = $derived(calls.some((c) => c.transfer === "pending"));
  let toneButton = $state<HTMLButtonElement>();
  let security = $state<HTMLDetailsElement>();
  let list = $state<HTMLDivElement>();
  const outgoing = $derived(!call.caller);
  const accountLabel = (item: CallSnapshot) =>
    accounts.find((a) => a.id === item.accountId)?.name ??
    $t("phone.call.account");
  const holdLabel = (item: CallSnapshot) =>
    item.localHeld && item.remoteHeld
      ? $t("phone.call.both_held")
      : item.localHeld
        ? $t("phone.call.local_held")
        : item.remoteHeld || item.state === "held"
          ? $t("phone.call.remote_held")
          : labels[item.state];
  const blfLabels = $derived({
    unknown: $t("phone.blf.unknown"),
    idle: $t("phone.blf.idle"),
    ringing: $t("phone.blf.ringing"),
    busy: $t("phone.blf.busy"),
  });
  function chooseNumber(number: string) {
    target = number;
    editTarget();
    void tick().then(() => {
      targetInput?.focus({ preventScroll: true });
      targetInput?.select();
    });
  }
  export function chooseTarget(number: string) {
    if (!availableActions().transfer) return;
    target = number;
    editTarget();
    openTransfer();
  }
  function openTransfer() {
    if (!availableActions().transfer) return;
    if (compact) onexpand();
    list?.scrollTo(0, 0);
    if (security) security.open = false;
    tonesOpen = false;
    transferOpen = true;
    targetError = "";
    void refreshContacts();
    void tick().then(() => {
      targetInput?.focus({ preventScroll: true });
      targetInput?.select();
    });
  }
  function closeTransfer() {
    list?.scrollTo(0, 0);
    transferOpen = false;
    targetError = "";
    void tick().then(() => transferButton?.focus({ preventScroll: true }));
  }
  function escape(event: KeyboardEvent) {
    if (
      event.key !== "Escape" ||
      event.isComposing ||
      event.defaultPrevented ||
      document.querySelector("dialog[open]")
    )
      return;
    if (security?.open) {
      security.open = false;
      security.querySelector("summary")?.focus();
    } else if (transferOpen && !other && !compact) closeTransfer();
    else if (tonesOpen && !compact) {
      tonesOpen = false;
      toneButton?.focus();
    } else return;
    event.preventDefault();
  }
  $effect(() => {
    if (compact) {
      transferOpen = false;
      tonesOpen = false;
    }
  });
  $effect(() => {
    if (failed || transferPending || targetError || pending || other)
      list?.scrollTo(0, 0);
  });
  /** The menu, action search and keyboard reuse the visible controls' guards. */
  export function availableActions(): Record<CallAction, boolean> {
    return {
      answer: call.state === "incoming" && !busy && !audioUnknown,
      end: call.state !== "idle" && !busy,
      mute: established(call) && !busy && !audioUnknown && !mutePending,
      hold: established(call) && canChange,
      transfer: established(call) && canChange && calls.length === 1,
      tones: established(call),
    };
  }
  function toggleTones() {
    if (!active) return;
    if (compact) onexpand();
    list?.scrollTo(0, 0);
    if (security) security.open = false;
    tonesOpen = !tonesOpen;
    if (tonesOpen) {
      transferOpen = false;
    }
    void tick().then(() => toneButton?.focus({ preventScroll: true }));
  }
  export function runAction(action: CallAction) {
    if (!availableActions()[action]) return;
    switch (action) {
      case "answer":
        onanswer(call.id);
        break;
      case "end":
        onhangup(call.id);
        break;
      case "mute":
        void toggleMute();
        break;
      case "hold":
        onhold(call.id, !call.localHeld);
        break;
      case "transfer":
        transferOpen ? closeTransfer() : openTransfer();
        break;
      case "tones":
        toggleTones();
        break;
    }
  }
  function submitTarget(consult: boolean) {
    if (!canChange || !established(call) || calls.length !== 1) return;
    const normalized = normalizeDialNumber(target);
    if (!normalized) {
      targetError = message("phone.call.target_invalid");
      targetInput?.focus();
      return;
    }
    targetError = "";
    changedAfterError = false;
    lastDestination = normalized;
    // Keep the draft until the native transfer outcome is known.
    (consult ? onconsult : ontransfer)(call.id, normalized);
  }
</script>

<!-- Consume Escape before the adjacent directory handles the same key. -->
<svelte:window onkeydowncapture={escape} />
<section
  class="call-panel"
  class:compact-call={compact}
  class:incoming
  class:held
  aria-label={$t("phone.call.current")}
>
  <header class="caller">
    <div class="state-line">
      <span class="live-state" role="status">
        <Icon
          name={held
            ? "pause"
            : incoming
              ? "incoming"
              : outgoing && !active
                ? "outgoing"
                : "phone"}
          size={14}
        />
        {#if held}{holdLabel(call)}{:else if child && active}{call.consultation
            ? $t("phone.call.consultation")
            : $t("phone.call.first")}{:else}{labels[call.state]}{/if}
      </span>
      <span class="line-name">· {accountLabel(call)}</span>
      {#if active}<time aria-label={$t("phone.call.duration")}>
          {elapsed}
        </time>{/if}
    </div>
    <div class="id-line">
      <h1
        id="current-peer"
        class="call-peer"
        aria-live="polite"
        dir="auto"
        title={selectedPeer}
      >
        {selectedPeer}
      </h1>
      {#if call.muted}<span class="mute-state">
          <Icon name="micOff" size={14} />{$t("phone.call.muted")}
        </span>{/if}
    </div>
    <div class="meta-line">
      {#if ownNumber && selectedPeer !== ownNumber}<span
          dir="ltr"
          title={ownNumber}
        >
          {ownNumber}
        </span>{/if}
      <details
        class="call-security"
        class:warning={!protectedMedia}
        bind:this={security}
        ontoggle={(event) => {
          if (event.currentTarget.open && compact) onexpand();
        }}
      >
        <summary>
          <Icon
            name={protectedMedia ? "secure" : "unsecured"}
            size={13}
          />{securityLabel}<Icon name="chevronDown" size={12} />
        </summary>
        <div>
          <p>{$t("phone.call.security_hint")}</p>
          <button
            class="text-button"
            type="button"
            onclick={() => {
              if (security) {
                security.open = false;
                security.querySelector("summary")?.focus();
              }
            }}
          >
            {$t("phone.call.close")}
          </button>
        </div>
      </details>
    </div>
  </header>
  <div class="call-controls">
    <div
      class="call-actions"
      class:offer={incoming}
      class:alone={!active && !incoming}
    >
      {#if incoming}
        <button
          type="button"
          class="take"
          disabled={!availableActions().answer}
          onclick={() => runAction("answer")}
          title={$t("phone.call.answer_shortcut", { shortcut: hint("answer") })}
        >
          <span>
            <Icon name="phone" size={18} />{$t("phone.call.answer")}
          </span><kbd aria-hidden="true">{hint("answer")}</kbd>
        </button>
      {:else if active}
        <button
          type="button"
          class="mic"
          aria-label={call.muted
            ? $t("phone.call.unmute")
            : $t("phone.call.mute")}
          aria-pressed={call.muted}
          disabled={!availableActions().mute}
          aria-busy={mutePending}
          title={$t("phone.call.mute_shortcut", { shortcut: hint("mute") })}
          onclick={() => runAction("mute")}
        >
          <Icon name={call.muted ? "micOff" : "mic"} size={18} />{call.muted
            ? $t("phone.call.unmute_short")
            : $t("phone.call.mute_short")}
        </button>
        <button
          type="button"
          aria-pressed={call.localHeld}
          disabled={!availableActions().hold}
          aria-busy={call.holdPending}
          title={$t("phone.call.hold_shortcut", { shortcut: hint("hold") })}
          onclick={() => runAction("hold")}
        >
          <Icon
            name={call.localHeld ? "play" : "pause"}
            size={18}
          />{call.localHeld ? $t("phone.call.resume") : $t("phone.call.hold")}
        </button>
      {/if}
      <button
        type="button"
        class="end"
        disabled={!availableActions().end}
        title={$t("phone.call.end_shortcut", { shortcut: hint("end") })}
        aria-describedby={other ? "current-peer" : undefined}
        onclick={() => runAction("end")}
      >
        {#if incoming}<span>
            <Icon name="endCall" size={19} />{$t("phone.call.reject")}
          </span><kbd aria-hidden="true">{hint("end")}</kbd>
        {:else}<Icon name="endCall" size={19} />{$t("phone.call.hang_up")}{/if}
      </button>
    </div>
    {#if active}
      <div class="tool-keys">
        {#if other}
          <button
            type="button"
            title={$t("phone.call.switch_to", { name: peer(other) })}
            disabled={!canChange || !established(other)}
            aria-label={$t("phone.call.switch_to", { name: peer(other) })}
            onclick={() => onswitch(other.id)}
          >
            <Icon name="swap" size={16} />{$t("phone.call.switch")}
          </button>
        {:else}
          <button
            type="button"
            bind:this={transferButton}
            aria-label={transferOpen && !other
              ? $t("phone.call.close_transfer")
              : $t("phone.call.transfer")}
            aria-expanded={transferOpen}
            aria-controls={transferOpen ? "ruf-destination" : undefined}
            disabled={!transferOpen && !availableActions().transfer}
            title={$t("phone.call.transfer_shortcut", {
              shortcut: hint("transfer"),
            })}
            onclick={() => (transferOpen ? closeTransfer() : openTransfer())}
          >
            <Icon name={transferOpen ? "close" : "transfer"} size={16} />{$t(
              "phone.call.transfer",
            )}
          </button>
        {/if}
        <button
          type="button"
          class="tone-toggle"
          bind:this={toneButton}
          aria-label={$t(
            tonesOpen ? "phone.call.hide_tones" : "phone.call.show_tones",
          )}
          aria-expanded={tonesOpen}
          aria-controls={tonesOpen ? "ruf-tones" : undefined}
          title={$t("phone.call.tones_shortcut", { shortcut: hint("tones") })}
          onclick={toggleTones}
        >
          <Icon name={tonesOpen ? "close" : "keypad"} size={16} />{$t(
            "phone.call.keypad",
          )}
        </button>
      </div>
    {/if}
  </div>
  <div class="work-area" bind:this={list}>
    {#if pending || mutePending}
      <p class="notice" role="status">
        {pending
          ? transferPending
            ? $t("phone.call.transfer_pending")
            : $t("phone.call.change_pending")
          : $t("phone.call.mute_pending")}
      </p>
    {/if}
    {#if showError && failed}
      <div class="notice problem" role="alert">
        <strong>
          {#if other}{peer(failed)} ·
          {/if}{$t("phone.call.failed")}{lastDestination
            ? " · " + lastDestination
            : ""}
        </strong>
        <p>
          {$t(
            failed.lastError?.code === "sipBusy"
              ? "phone.call.busy_kept"
              : "phone.call.kept",
          )}
        </p>
        {#if failed.lastError && failed.lastError.code !== "sipBusy"}<p>
            {$text(errorMessage(failed.lastError))}
          </p>{/if}
        {#if !transferOpen && !other}<button
            type="button"
            class="text-button"
            onclick={openTransfer}
          >
            {$t("phone.call.change_target")}
          </button>{/if}
      </div>
    {/if}
    {#each calls as item}
      {#if item.lastError && item !== failed}<p
          class="notice problem"
          role="alert"
        >
          {other ? peer(item) + " · " : ""}{$text(errorMessage(item.lastError))}
        </p>{/if}
    {/each}
    {#if call.transfer === "succeeded"}<p class="notice" role="status">
        {$t("phone.call.transfer_succeeded")}
      </p>{/if}
    {#if audioUnknown}<p class="notice problem" role="alert">
        {$t("phone.call.audio_unknown")}
      </p>{/if}
    {#if testAudio}<p class="notice">{$t("phone.call.test_audio")}</p>{/if}
    {#if receivedDtmf}<p class="notice">
        {$t("phone.call.received_dtmf", { digit: receivedDtmf })}
      </p>{/if}
    {#if !compact}
      {#if active && tonesOpen}
        <div id="ruf-tones" class:blocked={held}>
          {#if !canSendTone && held}<p class="tone-hint" role="status">
              {$t("phone.call.tones_paused")}
            </p>{/if}
          <DtmfPad
            disabled={!canSendTone}
            onsend={(digit) => onsenddtmf(call.id, digit)}
          />
        </div>
      {:else if transferOpen && !other}
        <form id="ruf-destination" onsubmit={(event) => event.preventDefault()}>
          <label class="sr-only" for="transfer-target">
            {$t("phone.call.target")}
          </label>
          <div class="dest-field">
            <Icon name="search" size={15} />
            <input
              id="transfer-target"
              type="text"
              bind:this={targetInput}
              bind:value={target}
              maxlength="128"
              placeholder={$t("phone.call.search_placeholder")}
              disabled={!canChange}
              autocapitalize="off"
              spellcheck="false"
              autocomplete="off"
              aria-invalid={!!targetError}
              aria-describedby={targetError ? "dest-error" : "dest-help"}
              oninput={editTarget}
            />
            {#if target}<button
                class="icon-button"
                disabled={!canChange}
                type="button"
                aria-label={$t("phone.call.clear_target")}
                onclick={() => chooseNumber("")}
              >
                <Icon name="close" size={16} />
              </button>{/if}
          </div>
          {#if targetError}<p class="field-error" role="alert" id="dest-error">
              {$text(targetError)}
            </p>{/if}
          {#if contactsError}<p role="status">{$text(contactsError)}</p>
          {:else if contactsLoading}<p role="status">
              {$t("phone.call.contacts_loading")}
            </p>
          {:else if contacts?.permission !== "authorized"}<p role="status">
              {$t("phone.call.contacts_denied")}
            </p>
          {:else if exact || extension}
            <p class="dest-summary" role="status">
              {exact?.name ?? extension?.name}
              {#if extension}
                · {blfLabels[extension.state]}{/if}
            </p>
          {:else if results.length}
            <ul class="dest-results">
              {#each results as contact (contact.id)}
                {#each contact.phones as phone}
                  <li>
                    <button
                      type="button"
                      disabled={!canChange || !phone.destination}
                      onclick={() => {
                        if (phone.destination) chooseNumber(phone.destination);
                      }}
                    >
                      <strong>{contact.name}</strong><span>
                        {phone.label} · {phone.number}
                      </span>
                    </button>
                  </li>
                {/each}
              {/each}
            </ul>
          {:else if target.trim() && !normal}<p role="status">
              {$t("phone.call.no_contact")}
            </p>
          {/if}
          <p
            id="dest-help"
            class:sr-only={!!showError || pending || !!targetError}
          >
            {$t("phone.call.transfer_hint")}
          </p>
          <div class="join-actions">
            <button
              type="button"
              class="secondary-button"
              disabled={!canChange ||
                !target.trim() ||
                (!normal && results.length > 0)}
              onclick={() => submitTarget(false)}
            >
              {$t("phone.call.direct_transfer")}
            </button>
            <button
              type="button"
              class="primary-button"
              disabled={!canChange ||
                !target.trim() ||
                (!normal && results.length > 0)}
              onclick={() => submitTarget(true)}
            >
              {$t("phone.call.start_consultation")}
            </button>
          </div>
        </form>
      {:else if other && child}
        {@const otherNum = other.destination ?? other.caller?.number}
        <div class="second">
          <div class="sub-heading">
            {other.consultation
              ? $t("phone.call.consultation")
              : $t("phone.call.original")} · {accountLabel(other)}
          </div>
          <div class="second-line">
            <strong dir="auto">
              {peer(other)}
            </strong>{#if otherNum && otherNum !== peer(other)}<span>
                {otherNum}
              </span>{/if}
          </div>
          <p>
            {holdLabel(other)}{other.muted
              ? " · " + $t("phone.call.muted")
              : ""}
          </p>
        </div>
        <div class="pair-actions">
          <button
            class="primary-button"
            type="button"
            disabled={!canChange || !calls.every(established)}
            onclick={() => oncompletetransfer(child.id)}
          >
            <Icon name="link" size={16} />{$t("phone.call.complete_transfer")}
          </button>
          <button
            class="secondary-button"
            type="button"
            disabled={!canChange}
            onclick={() => oncancelconsult(child.id)}
          >
            {$t("phone.call.cancel_consultation")}
          </button>
        </div>
      {:else if owner?.monitoredExtensions?.length}
        <div class="sub-heading ext-heading">
          <span>{$t("phone.blf.title")}</span>
          {#if active}<span>{$t("phone.call.as_target")}</span>{/if}
        </div>
        <ul class="team">
          {#each owner.monitoredExtensions as ext (ext.extension)}
            <li>
              <button
                type="button"
                disabled={!availableActions().transfer}
                onclick={() => chooseTarget(ext.extension)}
              >
                <span class="presence" data-value={ext.state}></span>
                <strong>{ext.name || ext.extension}</strong>
                {#if ext.name}<span>{ext.extension}</span>{/if}
                <span class="reach">{blfLabels[ext.state]}</span>
                {#if active}<Icon name="chevronRight" size={14} />{/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </div>
</section>
