<script lang="ts">
  import { t } from "../i18n";
  import { onMount } from "svelte";
  let {
    disabled,
    onsend,
  }: { disabled: boolean; onsend: (digit: string) => void } = $props();
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
  let highlighted = $state("");
  let timer: ReturnType<typeof setTimeout>;
  function tone(key: string) {
    if (disabled) return;
    highlighted = key;
    clearTimeout(timer);
    timer = setTimeout(() => (highlighted = ""), 180);
    onsend(key);
  }
  onMount(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        disabled ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest("input,textarea,select")))
      )
        return;
      if (/^[0-9*#]$/.test(event.key)) {
        event.preventDefault();
        tone(event.key);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", keydown);
    };
  });
</script>

<div class="dtmf-panel">
  <p class="number-hint">
    {$t("phone.dtmf.hint")}
  </p>
  <div class="keypad dtmf-keypad" aria-label={$t("phone.dtmf.keypad")}>
    {#each keys as digit}<button
        type="button"
        class="dial-key"
        {disabled}
        aria-label={$t("phone.dtmf.tone", { digit })}
        class:lit={digit === highlighted}
        onclick={() => tone(digit)}
      >
        <span class="key-digit">{digit}</span>
      </button>{/each}
  </div>
</div>
