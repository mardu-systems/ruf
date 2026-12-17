<script lang="ts">
  import Icon from "./Icon.svelte";
  import { t, text, type MessageValue } from "../i18n";
  import type {
    LanguagePreference,
    PhoneWindowMode,
  } from "../generated/AppInfo";
  let {
    windowMode = $bindable("compact"),
    autostart = $bindable(),
    startHidden = $bindable(),
    language = $bindable("system"),
    available,
    unknownValues = null,
    disabled,
    dirty,
    onsave,
    ondiscard,
  }: {
    windowMode?: PhoneWindowMode;
    autostart: boolean;
    startHidden: boolean;
    language: LanguagePreference;
    available: boolean;
    unknownValues?: MessageValue | null;
    disabled: boolean;
    dirty: boolean;
    onsave: () => void;
    ondiscard: () => void;
  } = $props();
</script>

<div class="settings-title">
  <div>
    <h1>{$t("settings.general")}</h1>
    <p>{$t("settings.general_description")}</p>
  </div>
</div>
{#if unknownValues}
  <p class="settings-footnote">{$text(unknownValues)}</p>
{:else}<fieldset {disabled}>
    <fieldset class="window-picker">
      <legend>{$t("settings.phone_window")}</legend>
      <div class="window-options">
        {#each ["compact", "wide"] as const as variant}
          {@const wide = variant === "wide"}
          <label class="window-option">
            <svg viewBox="0 0 124 72" aria-hidden="true" fill="none">
              <g transform={wide ? "translate(8 3)" : "translate(39 3)"}>
                <rect
                  width={wide ? 108 : 46}
                  height="66"
                  fill="var(--surface-panel)"
                  stroke="currentColor"
                />
                <path d="M0 10h46M0 55h46" stroke="var(--border-strong)" />
                <path
                  d="M5 5h4M12 5h12M37 5h4M12 17h22"
                  stroke="currentColor"
                  stroke-width="2"
                />
                {#each [23, 29, 35, 41] as y}<path
                    d={"M10 " + y + "h6m4 0h6m4 0h6"}
                    stroke="var(--text-secondary)"
                    stroke-width="3"
                  />{/each}
                <path
                  d="M8 49h30"
                  stroke="var(--accent-fill)"
                  stroke-width="5"
                />
                <path
                  d="M4 61h10m4 0h10m4 0h10"
                  stroke="currentColor"
                  stroke-width="2"
                />
                {#if wide}
                  <path d="M46 0v66M46 10h62" stroke="currentColor" />
                  <path
                    d="M51 5h20m5 0h16"
                    stroke="currentColor"
                    stroke-width="2"
                  />
                  <path
                    d="M52 17h50"
                    stroke="var(--surface-hover)"
                    stroke-width="6"
                  />
                  {#each [27, 38, 49, 60] as y}
                    <path
                      d={"M52 " + y + "h6"}
                      stroke="currentColor"
                      stroke-width="6"
                    />
                    <path
                      d={"M63 " + (y - 2) + "h25m-25 4h16"}
                      stroke="var(--text-secondary)"
                      stroke-width="1.6"
                    />
                  {/each}
                {/if}
              </g>
            </svg>
            <span class="option-title">
              <input
                type="radio"
                name="window-mode"
                id={wide ? "wide-window" : "phone-window"}
                value={variant}
                bind:group={windowMode}
              />
              {$t(wide ? "settings.wide" : "settings.compact")}
            </span>
            <span class="option-note">
              {$t(wide ? "settings.wide_note" : "settings.compact_note")}
            </span>
          </label>
        {/each}
      </div>
    </fieldset>
    <div class="setting-row">
      <div class="setting-description">
        <label for="language-preference">{$t("settings.language")}</label>
        <p id="language-help">{$t("settings.language_help")}</p>
      </div>
      <div class="setting-control">
        <select
          id="language-preference"
          bind:value={language}
          aria-describedby="language-help"
        >
          <option value="system">{$t("settings.language_system")}</option>
          <option value="de">Deutsch</option>
          <option value="en">English</option>
        </select>
      </div>
    </div>
    <h2 class="settings-group sound-group">
      {$t("settings.startup_background")}
    </h2>
    <div class="setting-row">
      <div class="setting-description">
        <label for="autostart-enabled">{$t("settings.autostart")}</label>
        {#if !available}<p>
            {$t("settings.autostart_unavailable")}
          </p>{/if}
      </div>
      <div class="setting-control sound-toggle">
        <input
          id="autostart-enabled"
          type="checkbox"
          bind:checked={autostart}
          disabled={!available}
        /><span aria-hidden="true">
          {autostart ? $t("settings.on") : $t("settings.off")}
        </span>
      </div>
    </div>
    <div class="setting-row">
      <div class="setting-description">
        <label for="start-hidden">{$t("settings.start_hidden")}</label>
        <p id="start-hidden-help">
          {$t(
            autostart
              ? "settings.start_hidden_help"
              : "settings.enable_start_first",
          )}
        </p>
      </div>
      <div class="setting-control sound-toggle">
        <input
          id="start-hidden"
          disabled={!available || !autostart}
          aria-describedby="start-hidden-help"
          type="checkbox"
          checked={startHidden && autostart}
          onchange={(event) => (startHidden = event.currentTarget.checked)}
        /><span aria-hidden="true">
          {startHidden ? $t("settings.on") : $t("settings.off")}
        </span>
      </div>
    </div>
    <div class="behavior-note">
      <Icon name="info" size={16} />
      <p>{$t("settings.stay_available_help")}</p>
    </div>
    <div class="settings-form-actions settings-save-bar">
      <p>
        {dirty ? $t("settings.unsaved_notice") : ""}
      </p>
      <div class="settings-actions">
        <button
          class="text-button"
          type="button"
          disabled={!dirty}
          onclick={ondiscard}
        >
          {$t("settings.discard")}
        </button><button
          class="primary-button"
          type="button"
          disabled={!dirty}
          onclick={onsave}
        >
          {$t("settings.save_general")}
        </button>
      </div>
    </div>
  </fieldset>{/if}
