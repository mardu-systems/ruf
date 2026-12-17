<script lang="ts">
  import { t, text, locale, type MessageValue } from "../i18n";
  import { onMount, tick, type Snippet } from "svelte";
  import { insertDigit, removeDigit, MAX_NUMBER_LENGTH } from "../dialing";
  import { defaultNumberRegion, dialSuggestions } from "../contacts";
  import { normalizeDialNumber } from "../dialing";
  import type { Contact } from "../generated/AppInfo";
  import Icon from "./Icon.svelte";

  let {
    value = $bindable(""),
    canCall,
    busy,
    registered,
    connectionHint,
    setupLabel,
    setupEnabled,
    favoritesFirst = true,
    contacts = [],
    numberRegion = defaultNumberRegion,
    oncall,
    onsetup,
    children,
  }: {
    value?: string;
    canCall: boolean;
    busy: boolean;
    registered: boolean;
    connectionHint: MessageValue;
    setupLabel: MessageValue;
    setupEnabled: boolean;
    favoritesFirst?: boolean;
    contacts?: readonly Contact[];
    numberRegion?: string | null;
    oncall: () => void;
    onsetup: () => void;
    children?: Snippet;
  } = $props();
  let input: HTMLInputElement;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let holdPointer: number | null = null;
  let plusInserted = false;
  let expanded = $state(true);
  const nameSearch = $derived(/\p{L}/u.test(value));
  const invalidNumber = $derived(
    !nameSearch &&
      value.trim().length > 0 &&
      value.trim() !== "+" &&
      normalizeDialNumber(value) === null,
  );
  const suggestions = $derived(
    dialSuggestions(contacts, value, numberRegion, $locale, favoritesFirst),
  );
  const keys = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "*",
    "0",
    "#",
  ] as const;

  onMount(() => {
    // A call can end while the user is still typing in the adjacent directory.
    if (document.activeElement === document.body) input.focus();
    return cancelHold;
  });
  function cancelHold(event?: PointerEvent) {
    if (event && event.pointerId !== holdPointer) return;
    clearTimeout(holdTimer);
    holdPointer = null;
  }
  function resetHold(event?: PointerEvent) {
    if (event && event.pointerId !== holdPointer) return;
    cancelHold();
    plusInserted = false;
  }
  async function edit(digit: string | null, focus: boolean) {
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? value.length;
    const change =
      digit === null
        ? removeDigit(value, start, end)
        : insertDigit(value, digit, start, end);
    value = change.value;
    await tick();
    if (focus) input.focus();
    input.setSelectionRange(change.caret, change.caret);
  }
  function beginHold(event: PointerEvent, digit: string) {
    if (!event.isPrimary || event.button !== 0 || holdPointer !== null) return;
    cancelHold();
    plusInserted = false;
    if (digit === "0") {
      holdPointer = event.pointerId;
      holdTimer = setTimeout(() => {
        plusInserted = true;
        void edit("+", true);
      }, 550);
    }
  }
</script>

<svelte:window onblur={() => resetHold()} />

<form
  class="dial-view"
  onsubmit={(event) => {
    event.preventDefault();
    if (canCall && !busy) oncall();
  }}
>
  <div class="dial-title">
    <h1><label for="ruf-dial">{$t("phone.dial.call")}</label></h1>
    <button
      class="pad-toggle"
      type="button"
      aria-expanded={expanded}
      aria-controls="ruf-pad"
      onclick={() => (expanded = !expanded)}
    >
      <Icon name="keypad" size={15} />{$t("phone.dial.keypad")}
    </button>
  </div>
  <div class="number-block">
    <div class="number-entry">
      <button
        type="button"
        class="icon-button compact-pad"
        aria-expanded={expanded}
        aria-controls="ruf-pad"
        aria-label={$t("phone.dial.keypad")}
        onclick={() => (expanded = !expanded)}
      >
        <Icon name="keypad" size={17} />
      </button>
      <input
        bind:this={input}
        bind:value
        aria-label={$t("phone.dial.number")}
        type="tel"
        inputmode="text"
        id="ruf-dial"
        autocapitalize="none"
        onkeydown={(event) => {
          if (event.key !== "Enter" || event.isComposing) return;
          if (event.repeat || nameSearch) event.preventDefault();
          if (nameSearch && !event.repeat && !busy && suggestions.length === 1)
            value = suggestions[0]!.phone.destination ?? value;
        }}
        onbeforeinput={(event) => {
          if (
            event.inputType === "insertText" &&
            event.data &&
            /\p{L}/u.test(event.data) &&
            normalizeDialNumber(value) &&
            input.selectionStart === input.selectionEnd
          )
            event.preventDefault();
        }}
        autocomplete="off"
        spellcheck="false"
        placeholder={$t("phone.dial.placeholder")}
        maxlength={MAX_NUMBER_LENGTH * 2}
        aria-invalid={invalidNumber}
        aria-describedby={invalidNumber ? "number-hint" : undefined}
        disabled={busy}
      />
      <button
        class="icon-button"
        type="button"
        aria-label={$t("phone.dial.plus")}
        title={$t("phone.dial.plus")}
        disabled={busy}
        onclick={() => edit("+", true)}
      >
        +
      </button>
      <button
        class="icon-button erase-number"
        type="button"
        aria-label={$t("phone.dial.erase")}
        title={$t("phone.dial.erase")}
        disabled={!value || busy}
        onclick={(event) => edit(null, event.detail > 0)}
      >
        <Icon name="backspace" size={19} />
      </button>
    </div>
  </div>
  <div class="dial-context">
    {#if invalidNumber}<p id="number-hint" class="number-hint" role="status">
        {$t("phone.dial.invalid")}
      </p>
    {:else if !registered && setupLabel}<button
        type="button"
        class="text-button"
        disabled={!setupEnabled}
        onclick={onsetup}
      >
        {$text(setupLabel)}
      </button>
    {:else if connectionHint}<p class="number-hint" role="status">
        {$text(connectionHint)}
      </p>
    {:else if nameSearch && !suggestions.length}<span role="status">
        {$t("phone.call.no_contact")}
      </span>
    {:else if suggestions.length}<ul
        class="dial-suggestions"
        aria-label={$t("phone.dial.suggestions")}
      >
        {#each suggestions as suggestion (`${suggestion.contact.id}:${suggestion.phone.destination}`)}<li
          >
            <button
              class="secondary-button"
              aria-label={`${suggestion.contact.name} · ${suggestion.phone.label} · ${suggestion.phone.number}`}
              title={`${suggestion.contact.name} · ${suggestion.phone.label} · ${suggestion.phone.number}`}
              type="button"
              disabled={busy}
              onclick={() => {
                if (suggestion.phone.destination)
                  value = suggestion.phone.destination;
                input.focus();
              }}
            >
              <strong>{suggestion.contact.name}</strong><span>
                {suggestion.phone.number}
              </span>
            </button>
          </li>{/each}
      </ul>
    {:else if !value.trim()}<p class="number-hint">
        {$t("phone.dial.hint")}
      </p>{/if}
  </div>
  <div
    id="ruf-pad"
    hidden={!expanded}
    class="keypad"
    aria-label={$t("phone.dial.keypad")}
  >
    {#each keys as digit}
      <button
        class="dial-key"
        class:symbol-key={digit === "*" || digit === "#"}
        type="button"
        aria-label={digit === "0" ? $t("phone.dial.zero") : digit}
        disabled={busy}
        onpointerdown={(event) => beginHold(event, digit)}
        onpointerup={cancelHold}
        onpointerleave={resetHold}
        onpointercancel={resetHold}
        onclick={(event) => {
          if (!plusInserted) void edit(digit, event.detail > 0);
          plusInserted = false;
        }}
      >
        <span class="key-digit">{digit}</span><span
          class="key-letters"
          aria-hidden="true"
        >
          {["+", " ", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"][
            Number(digit)
          ] ?? " "}
        </span>
      </button>
    {/each}
  </div>
  <button
    class="primary-button call-button"
    type="submit"
    disabled={!canCall || busy}
  >
    <Icon name="phone" size={18} />{$t("phone.dial.call")}
  </button>
  {@render children?.()}
</form>
