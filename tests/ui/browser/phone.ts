import type { EnglishSmoke } from "./english-smoke";
import type { Page } from "playwright-core";
import type {
  FixtureSnapshot,
  FixtureAccount,
  FixtureCallback,
  FixtureListener,
  FixtureCommand,
  FixtureResult,
} from "./types";
export default async function phoneRegressions(
  page: Page,
  _baseUrl?: string,
  _capture = false,
  englishSmoke?: EnglishSmoke,
) {
  const origin = new URL(page.url()).origin;
  page = await page.context().newPage();
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => {
    const callbacks = new Map<number, FixtureCallback>();
    const listeners = new Map<number, FixtureListener>();
    let nextId = 1;
    const account: FixtureAccount = {
      id: 1,
      name: "Büro",
      transport: "udp",
      mediaSecurity: "disabled",
      authUsername: null,
      outboundProxy: null,
      registrar: "pbx.example.test",
      username: "1000",
      registration: "registered",
      lastError: null,
      removing: false,
    };
    const state: FixtureSnapshot = {
      revision: 1,
      callConnectedAtMs: null,
      callEvents: [],
      callEventsDropped: 0,
      caller: null,
      callerContact: null,
      historyError: null,
      registration: "registered",
      call: "idle",
      callId: null,
      lastError: null,
      accounts: [
        account,
        { ...account, id: 2, name: "Privat", username: "2000" },
      ],
      selectedAccountId: 1,
      callAccountId: null,
      audioMode: "system",
      soundSettings: {
        inputDevice: "",
        outputDevice: "",
        ringDevice: "",
        ringtoneEnabled: true,
      },
      ringtonePlaying: false,
    };
    if (location.search.includes("first-run-empty")) {
      state.accounts = [];
      state.selectedAccountId = null;
      state.registration = "unconfigured";
    } else if (location.search.includes("first-run-disabled")) {
      state.accounts[0]!.enabled = false;
      state.accounts[0]!.registration = "unconfigured";
      state.registration = "unconfigured";
    }
    if (location.search.includes("restored-")) {
      Object.assign(state, {
        call: location.search.includes("restored-held") ? "held" : "active",
        callId: "restored-call",
        callAccountId: 2,
        callConnectedAtMs: Date.now() - 125000,
        caller: { name: "Remote <img src=x>", number: "+4930123456" },
        callerContact: { id: "contact", source: "macos", name: "Ada <Büro>" },
      });
    }
    const fixture: Window["__phoneFixture"] = {
      state,
      commands: [] as FixtureCommand[],
      permission: "authorized",
      notificationsEnabled: true,
      failPermission: false,
      holdPermission: false,
      resolvePermission: null,
      failSnapshot: location.search.includes("snapshot-error"),
      failSelect: false,
      holdSnapshot: false,
      rejectSnapshot: null,
      resolveSnapshot: null,
      holdSelect: false,
      resolveSelect: null,
      failCallCommand: null,
      nextCall: 1,
      emit(payload) {
        if (!payload) state.revision++;

        for (const [id, listener] of listeners)
          if (listener.event === "phone-state-changed")
            callbacks.get(listener.handler)!({
              id,
              event: listener.event,
              payload: structuredClone(
                window.__rufTestSyncDialogs(payload ?? state),
              ),
            });
      },
    };
    window.__phoneFixture = fixture;
    window.isTauri = true;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
      unregisterListener(_event: string, id: number) {
        listeners.delete(id);
      },
    };
    window.__TAURI_INTERNALS__ = {
      transformCallback(fn) {
        const id = nextId++;
        callbacks.set(id, fn);
        return id;
      },
      async invoke(command, args) {
        if (command === "get_localization")
          return {
            preference: "system",
            locale: window.__rufTestLanguage,
            revision: 0,
          };
        fixture.commands.push({ command, args });
        if (command === "get_desktop_settings")
          return {
            notificationsEnabled: fixture.notificationsEnabled,
            autostartEnabled: false,
            autostartAvailable: false,
            notificationPermission: "authorized",
            notificationsGranted: true,
          };
        if (command === "get_notification_permission") {
          if (fixture.failPermission)
            throw new Error("Synthetic permission read failure");
          const captured = fixture.permission;
          if (fixture.holdPermission) {
            fixture.holdPermission = false;
            return new Promise((resolve) => {
              fixture.resolvePermission = () => resolve(captured);
            });
          }
          return captured;
        }
        if (command === "plugin:event|listen") {
          const id = nextId++;
          listeners.set(id, { event: args.event!, handler: args.handler! });
          return id;
        }
        if (command === "plugin:event|unlisten" || command === "open_settings")
          return;
        if (command === "get_contacts" || command === "refresh_contacts")
          return { permission: "authorized", contacts: [] };
        if (command === "get_preferences")
          return {
            language: "system",
            phoneWindow: "compact",
            startHidden: true,
            showCallerInNotifications: true,
            contacts: {
              favoritesFirst: true,
              showOrganization: true,
              matchGermanNumbers: true,
              numberRegion: "DE",
            },
            history: { recordingEnabled: true, retentionDays: null },
          };
        if (command === "get_app_info")
          return {
            version: "0.1.0",
            telephony: location.search.includes("first-run-unlinked")
              ? "notLinked"
              : "linked",
          };
        if (command === "get_engine_snapshot") {
          state.revision++;
          if (fixture.holdSnapshot) {
            const captured = structuredClone(
              window.__rufTestSyncDialogs(state),
            );
            return new Promise((resolve, reject) => {
              fixture.rejectSnapshot = reject;
              fixture.resolveSnapshot = () => resolve(captured);
            });
          }
          if (fixture.failSnapshot)
            throw {
              code: "nativeFailure",
              message: "Synthetic snapshot failure",
            };
          return structuredClone(window.__rufTestSyncDialogs(state));
        }
        if (command === "select_account") {
          if (fixture.failSelect)
            throw {
              code: "nativeFailure",
              message: "Synthetic account failure",
            };
          state.selectedAccountId = args.id as number;
          state.revision++;
          const captured = structuredClone(window.__rufTestSyncDialogs(state));
          if (fixture.holdSelect)
            return new Promise((resolve) => {
              fixture.resolveSelect = () => resolve(captured);
            });
          return captured;
        }
        if (command === "dial") {
          if (state.call !== "idle")
            throw { code: "busy", message: "Call already in progress" };
          state.revision++;
          Object.assign(state, {
            destination: args.destination!,
            call: "calling",
            callId: `outgoing-${fixture.nextCall++}`,
            callAccountId: state.selectedAccountId,
            caller: null,
            callerContact: null,
            callConnectedAtMs: null,
          });
          return structuredClone(window.__rufTestSyncDialogs(state));
        }
        if (["answer", "hangup", "reject"].includes(command)) {
          if (!args.callId || args.callId !== state.callId)
            throw { code: "invalidState", message: "Stale call" };
          if (command !== "hangup" && state.call !== "incoming")
            throw { code: "invalidState", message: "No incoming call" };
          if (fixture.failCallCommand === command)
            throw { code: "nativeFailure", message: "Synthetic call failure" };
          state.revision++;
          state.call = command === "answer" ? "answering" : "idle";
          if (command !== "answer") {
            state.callId = null;
            state.callAccountId = null;
            state.caller = null;
            state.callerContact = null;
            state.callConnectedAtMs = null;
          }
          return structuredClone(window.__rufTestSyncDialogs(state));
        }
        throw new Error("Unexpected synthetic IPC: " + command);
      },
    };
    if (location.search.includes("first-run"))
      localStorage.removeItem("sip.introduction.v1");
    else localStorage.setItem("sip.introduction.v1", "seen");
  });
  if (englishSmoke) return englishSmoke(page, "phone", origin);
  const results: FixtureResult[] = [];
  async function check(name: string, test: () => Promise<void>) {
    try {
      await test();
      results.push({ name, passed: true });
    } catch (error) {
      results.push({
        name,
        passed: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  async function fresh(search = "") {
    await page.goto(origin + "/" + search);
    await page.getByRole("button", { name: "Anrufen", exact: true }).waitFor();
    await page
      .getByText(search ? "Status nicht verfügbar" : "Angemeldet", {
        exact: true,
      })
      .waitFor();
  }
  async function offerCall(call: FixtureSnapshot["call"]) {
    await page.evaluate((call) => {
      const f = window.__phoneFixture;
      Object.assign(f.state, {
        call,
        callId: "offered-call",
        callAccountId: 2,
        caller: { name: "Current caller", number: "1002" },
      });
      f.emit();
    }, call);
    await page.getByRole("region", { name: "Aktuelles Gespräch" }).waitFor();
  }
  async function dialNextCall() {
    await page.getByRole("button", { name: "Anrufen", exact: true }).waitFor();
    await page
      .getByRole("textbox", { name: "Nummer oder Nebenstelle" })
      .fill("1003");
    await page.getByRole("button", { name: "Anrufen", exact: true }).click();
    await page
      .getByText("Verbindung wird aufgebaut …", { exact: true })
      .waitFor();
    await page.getByRole("heading", { name: "1003", exact: true }).waitFor();
    await page.getByRole("button", { name: "Auflegen", exact: true }).click();
    await page.getByRole("button", { name: "Anrufen", exact: true }).waitFor();
  }
  await page.setViewportSize({ width: 340, height: 500 });
  await check(
    "32 BLF targets and the call button remain reachable at minimum window size",
    async () => {
      await page.setViewportSize({ width: 320, height: 440 });
      await fresh();
      await page.evaluate(() => {
        const fixture = window.__phoneFixture;
        fixture.state.accounts[0]!.monitoredExtensions = Array.from(
          { length: 32 },
          (_, index) => ({
            extension: String(1000 + index),
            name: "W".repeat(64),
            state: "unknown" as const,
          }),
        );
        fixture.emit();
      });
      const last = page
        .locator(".monitored-extensions li")
        .last()
        .getByRole("button");
      await last.scrollIntoViewIfNeeded();
      await last.focus();
      const reachable = await last.evaluate((button) => {
        const bounds = button.getBoundingClientRect();
        const hit = document.elementFromPoint(
          bounds.left + bounds.width / 2,
          bounds.top + bounds.height / 2,
        );
        return (
          bounds.left >= 0 &&
          bounds.right <= innerWidth &&
          bounds.top >= 0 &&
          bounds.bottom <= innerHeight &&
          hit !== null &&
          button.contains(hit)
        );
      });
      if (!reachable)
        throw new Error(
          "Last BLF target is clipped or overflows the compact phone",
        );
      const call = page.getByRole("button", { name: "Anrufen", exact: true });
      await call.scrollIntoViewIfNeeded();
      if (!(await call.isVisible()))
        throw new Error("BLF list hid the call button");
      await last.click();
      const hangup = page.getByRole("button", {
        name: "Auflegen",
        exact: true,
      });
      await hangup.scrollIntoViewIfNeeded();
      const hangupReachable = await hangup.evaluate((button) => {
        const bounds = button.getBoundingClientRect();
        const hit = document.elementFromPoint(
          bounds.left + bounds.width / 2,
          bounds.top + bounds.height / 2,
        );
        return hit !== null && button.contains(hit);
      });
      if (!hangupReachable)
        throw new Error("32 BLF targets hid the active call controls");
      await hangup.click();
      await page.setViewportSize({ width: 340, height: 500 });
    },
  );
  await check(
    "BLF live updates show per-extension state and call through the existing guard",
    async () => {
      await fresh();
      await page.evaluate(() => {
        const fixture = window.__phoneFixture;
        fixture.state.accounts[0]!.monitoredExtensions = [
          { extension: "1001", name: "Empfang", state: "idle" },
          { extension: "1002", name: "Büro", state: "unknown" },
        ];
        fixture.emit();
      });
      await page
        .getByRole("button", {
          name: "Empfang anrufen, Nebenstelle 1001, Frei",
          exact: true,
        })
        .waitFor();
      await page.evaluate(() => {
        const fixture = window.__phoneFixture;
        fixture.state.accounts[0]!.monitoredExtensions![0]!.state = "ringing";
        fixture.emit();
      });
      await page
        .getByRole("button", {
          name: "Empfang anrufen, Nebenstelle 1001, Klingelt",
          exact: true,
        })
        .waitFor();
      if (_capture) {
        await page
          .locator(".monitored-extensions li")
          .last()
          .scrollIntoViewIfNeeded();
        await page.screenshot({ path: "output/playwright/blf-phone.png" });
      }
      await page
        .getByRole("button", {
          name: "Büro anrufen, Nebenstelle 1002, Unbekannt",
          exact: true,
        })
        .click();
      await page.getByRole("heading", { name: "1002", exact: true }).waitFor();
      const dial = await page.evaluate(() =>
        window.__phoneFixture.commands
          .slice()
          .reverse()
          .find((item) => item.command === "dial"),
      );
      if (dial?.args.destination !== "1002")
        throw new Error("BLF call lost its extension");
      if (
        !(await page
          .getByRole("button", {
            name: /Empfang.*1001.*Klingelt/,
          })
          .isDisabled())
      )
        throw new Error("BLF calling was not disabled during an active call");
      await page.getByRole("button", { name: "Auflegen", exact: true }).click();
      await page
        .getByRole("button", { name: "Anrufen", exact: true })
        .waitFor();
      await page.evaluate(() => {
        const fixture = window.__phoneFixture;
        fixture.state.registration = "failed";
        fixture.state.accounts[0]!.registration = "failed";
        fixture.emit();
      });
      const monitored = page.getByRole("button", {
        name: "Empfang anrufen, Nebenstelle 1001, Klingelt",
        exact: true,
      });
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLButtonElement>(
            '[aria-label="Empfang anrufen, Nebenstelle 1001, Klingelt"]',
          )?.disabled,
      );
      if (!(await monitored.isDisabled()))
        throw new Error("Unregistered BLF call remained enabled");
    },
  );
  await check(
    "notification hint refreshes independently and links to notification settings without prompts",
    async () => {
      await fresh("?snapshot-error");
      await page.evaluate(() => {
        window.__phoneFixture.permission = "denied";
        window.dispatchEvent(new Event("focus"));
      });
      await page
        .getByRole("button", { name: "Mitteilungen prüfen", exact: true })
        .waitFor();
      await page
        .getByRole("button", { name: "Mitteilungen prüfen", exact: true })
        .click();
      const linked = await page.evaluate(() =>
        window.__phoneFixture.commands.some(
          (item) =>
            item.command === "open_settings" &&
            item.args?.section === "notifications",
        ),
      );
      if (!linked) throw new Error("Hint did not open notification settings");
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.failPermission = true;
        window.dispatchEvent(new Event("focus"));
      });
      await page.waitForFunction(
        () => !document.querySelector(".notification-hint"),
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.failPermission = false;
        f.notificationsEnabled = false;
        window.dispatchEvent(new Event("focus"));
      });
      await page.waitForTimeout(100);
      if (await page.locator(".notification-hint").count())
        throw new Error("Disabled application notices must not show hint");
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.notificationsEnabled = true;
        f.holdPermission = true;
        window.dispatchEvent(new Event("focus"));
      });
      await page.waitForFunction(
        () => typeof window.__phoneFixture.resolvePermission === "function",
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.permission = "authorized";
        window.dispatchEvent(new Event("focus"));
      });
      await page.waitForTimeout(100);
      await page.evaluate(() => window.__phoneFixture.resolvePermission!());
      await page.waitForTimeout(100);
      if (await page.locator(".notification-hint").count())
        throw new Error("Late denied read replaced newer authorization");
      if (
        await page.evaluate(() =>
          window.__phoneFixture.commands.some(
            (item) => item.command === "request_notification_permission",
          ),
        )
      )
        throw new Error(
          "Opening/focusing main phone prompted for OS permission",
        );
    },
  );

  await check(
    "invalid number exposes its correction to assistive technology",
    async () => {
      await fresh();
      const input = page.getByRole("textbox", {
        name: "Nummer oder Nebenstelle",
      });
      await input.fill("12++3");
      const described = await input.evaluate((e) =>
        (e.getAttribute("aria-describedby") ?? "")
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" "),
      );
      if (!described.includes("Ziffern") || !described.includes("+"))
        throw new Error("Invalid number has no associated correction hint");
    },
  );
  await check("initial snapshot error offers retry and recovers", async () => {
    await fresh("?snapshot-error");
    const retry = page.getByRole("button", {
      name: "Status erneut laden",
      exact: true,
    });
    if (!(await retry.count()))
      throw new Error(
        "Missing retry after get_app_info succeeded and get_engine_snapshot failed",
      );
    await page.evaluate(() => (window.__phoneFixture.failSnapshot = false));
    await retry.click();
    await page.getByText("Angemeldet", { exact: true }).waitFor();
    if (await page.getByRole("alert").count())
      throw new Error("Recovered load still shows error");
  });
  await check(
    "dismissed initial status error remains recoverable",
    async () => {
      await fresh("?snapshot-error");
      await page
        .getByRole("button", { name: "Fehlermeldung schließen", exact: true })
        .click();
      const retry = page.getByRole("button", {
        name: "Status erneut laden",
        exact: true,
      });
      if (!(await retry.count()))
        throw new Error(
          "Dismissing the status error also removed its only retry action",
        );
      await page.evaluate(() => (window.__phoneFixture.failSnapshot = false));
      await retry.click();
      await page.getByText("Angemeldet", { exact: true }).waitFor();
    },
  );
  await check(
    "failed account switch preserves authoritative outgoing identity",
    async () => {
      await fresh();
      await page.evaluate(() => (window.__phoneFixture.failSelect = true));
      const picker = page.getByRole("combobox", {
        name: "Konto für ausgehende Anrufe",
      });
      await picker.selectOption("2");
      await page.getByRole("alert").waitFor();
      if ((await picker.inputValue()) !== "1")
        throw new Error(
          "Picker shows account 2 although native selection remains account 1",
        );
      await page.evaluate(() => (window.__phoneFixture.failSelect = false));
      await picker.selectOption("2");
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLSelectElement>("#outgoing-account")
            ?.value === "2" &&
          !document.querySelector<HTMLSelectElement>("#outgoing-account")
            ?.disabled,
      );
    },
  );
  await check(
    "first run opens real account setup without requesting permissions",
    async () => {
      await page.setViewportSize({ width: 320, height: 440 });
      await page.goto(`${origin}/?first-run-empty`);
      await page
        .getByRole("heading", { name: "Verbinde dein SIP-Konto", exact: true })
        .waitFor();
      if (_capture)
        await page.screenshot({
          path: "output/playwright/onboarding-first-start.png",
        });
      await page
        .getByRole("button", { name: "SIP-Konto einrichten", exact: true })
        .click();
      const commands = await page.evaluate(
        () => window.__phoneFixture.commands,
      );
      if (
        !commands.some(
          (c) => c.command === "open_settings" && c.args.section === "accounts",
        )
      )
        throw Error("Onboarding did not open account setup");
      if (commands.some((c) => c.command.startsWith("request_")))
        throw Error("Onboarding requested an unsolicited system permission");
    },
  );
  await check(
    "portable build help explains the limitation and opens diagnostics",
    async () => {
      await page.goto(`${origin}/?first-run-unlinked`);
      await page
        .getByRole("heading", {
          name: "Telefonie nicht eingebunden",
          exact: true,
        })
        .waitFor();
      if (_capture)
        await page.screenshot({
          path: "output/playwright/onboarding-portable.png",
        });
      await page
        .getByRole("button", { name: "Diagnose öffnen", exact: true })
        .click();
      const commands = await page.evaluate(
        () => window.__phoneFixture.commands,
      );
      if (
        !commands.some(
          (c) =>
            c.command === "open_settings" && c.args.section === "diagnostics",
        )
      )
        throw Error(
          "Portable onboarding opened account setup instead of diagnostics",
        );
      if (commands.some((c) => c.command === "get_engine_snapshot"))
        throw Error("Portable onboarding attempted native engine access");
    },
  );
  await check(
    "saved disabled accounts skip first-run onboarding and explain activation on demand",
    async () => {
      await page.goto(`${origin}/?first-run-disabled`);
      await page
        .getByRole("button", { name: "Anrufen", exact: true })
        .waitFor();
      await page.getByText("Konto deaktiviert", { exact: true }).waitFor();
      if (await page.locator(".getting-started").count())
        throw Error(
          "A returning user with a saved account was sent through first-run setup",
        );
      await page
        .getByRole("button", { name: "Starthilfe", exact: true })
        .click();
      await page
        .getByRole("heading", {
          name: "Dein SIP-Konto ist deaktiviert",
          exact: true,
        })
        .waitFor();
      if (_capture)
        await page.screenshot({
          path: "output/playwright/onboarding-disabled-account.png",
        });
    },
  );
  await check(
    "getting started retries an unavailable snapshot instead of offering setup",
    async () => {
      await fresh("?snapshot-error");
      await page
        .getByRole("button", { name: "Starthilfe", exact: true })
        .click();
      await page
        .getByRole("heading", {
          name: "Telefonstatus nicht verfügbar",
          exact: true,
        })
        .waitFor();
      if (_capture)
        await page.screenshot({
          path: "output/playwright/onboarding-status-error.png",
        });
      await page.evaluate(() => (window.__phoneFixture.failSnapshot = false));
      await page
        .locator(".start-actions")
        .getByRole("button", { name: "Status erneut laden", exact: true })
        .click();
      await page.getByText("Angemeldet", { exact: true }).waitFor();
      if (
        await page.evaluate(() =>
          window.__phoneFixture.commands.some(
            (c) => c.command === "open_settings",
          ),
        )
      )
        throw Error("Status retry opened account setup");
    },
  );
  await check("call help returns to the active conversation", async () => {
    await fresh();
    await offerCall("active");
    await page.getByRole("button", { name: "Starthilfe", exact: true }).click();
    await page
      .locator(".start-actions")
      .getByRole("button", { name: "Zum Gespräch", exact: true })
      .click();
    if (await page.locator(".getting-started,.compact-call").count())
      throw Error("Call help did not restore the full call view");
    await page.getByRole("button", { name: "Auflegen", exact: true }).waitFor();
  });
  for (const registration of ["failed", "registering", "unconfigured"] as const)
    await check(
      "onboarding explains " + registration + " saved account",
      async () => {
        await fresh();
        await page.evaluate((registration) => {
          const f = window.__phoneFixture;
          f.state.registration = registration;
          f.state.accounts[0]!.registration = registration;
          f.emit();
        }, registration);
        await page
          .getByRole("button", { name: "Starthilfe", exact: true })
          .click();
        const action = page.getByRole("button", {
          name:
            registration === "failed"
              ? "Verbindung prüfen"
              : "Kontoeinstellungen öffnen",
          exact: true,
        });
        if (!(await action.count()))
          throw new Error(
            "Existing " + registration + " account is presented as new setup",
          );
      },
    );
  await check(
    "manual introduction navigation survives unchanged native snapshots",
    async () => {
      await fresh();
      await page
        .getByRole("button", { name: "Starthilfe", exact: true })
        .click();
      await page.evaluate(() => window.__phoneFixture.emit());
      if (
        !(await page
          .getByRole("heading", {
            name: "Dein SIP-Konto ist angemeldet",
            exact: true,
          })
          .count())
      )
        throw new Error(
          "Unchanged native snapshot closed manually opened introduction",
        );
    },
  );
  await check("zero hold is canceled when the window loses focus", async () => {
    await fresh();
    const zero = page.getByRole("button", {
      name: "0, gedrückt halten für Plus",
      exact: true,
    });
    await zero.dispatchEvent("pointerdown", {
      pointerId: 1,
      isPrimary: true,
      button: 0,
    });
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.waitForTimeout(650);
    if (
      (await page
        .getByRole("textbox", { name: "Nummer oder Nebenstelle" })
        .inputValue()) !== ""
    )
      throw new Error("Canceled zero hold inserted a plus after blur");
  });
  await check("secondary pointer cannot start a zero hold", async () => {
    await fresh();
    await page
      .getByRole("button", { name: "0, gedrückt halten für Plus", exact: true })
      .dispatchEvent("pointerdown", {
        pointerId: 2,
        isPrimary: false,
        button: 0,
      });
    await page.waitForTimeout(650);
    if (
      (await page
        .getByRole("textbox", { name: "Nummer oder Nebenstelle" })
        .inputValue()) !== ""
    )
      throw new Error("Secondary pointer inserted a plus");
  });
  await check(
    "pointer cancellation leaves the next keyboard zero responsive",
    async () => {
      await fresh();
      const zero = page.getByRole("button", {
        name: "0, gedrückt halten für Plus",
        exact: true,
      });
      await zero.dispatchEvent("pointerdown", {
        pointerId: 1,
        isPrimary: true,
        button: 0,
      });
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLInputElement>("input[type=tel]")?.value ===
          "+",
      );
      await zero.dispatchEvent("pointercancel", { pointerId: 1 });
      await zero.focus();
      await page.keyboard.press("Enter");
      if (
        (await page
          .getByRole("textbox", { name: "Nummer oder Nebenstelle" })
          .inputValue()) !== "+0"
      )
        throw new Error("Canceled hold swallowed next keyboard activation");
    },
  );
  await check(
    "newer native state supersedes an older polling failure",
    async () => {
      await fresh();
      await page.evaluate(() => {
        window.__phoneFixture.holdSnapshot = true;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await page.waitForFunction(
        () => window.__phoneFixture.rejectSnapshot !== null,
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.state.call = "incoming";
        f.state.callId = "new-call";
        f.state.callAccountId = 2;
        f.emit();
        f.rejectSnapshot!({ code: "nativeFailure", message: "Stale poll" });
      });
      await page
        .getByRole("button", { name: "Annehmen", exact: true })
        .waitFor();
      await page.evaluate(
        () => new Promise((resolve) => setTimeout(resolve, 0)),
      );
      if (await page.getByRole("alert").count())
        throw new Error(
          "Obsolete polling failure overrides newer native state",
        );
      await page.getByRole("button", { name: "Ablehnen", exact: true }).click();
    },
  );
  await check(
    "incoming answer active and hangup remain reachable in every destination",
    async () => {
      await fresh();
      for (const view of ["Kontakte", "Verlauf", "Starthilfe"]) {
        await page.getByRole("button", { name: view, exact: true }).click();
        await page.evaluate(() => {
          const f = window.__phoneFixture;
          Object.assign(f.state, {
            call: "incoming",
            callId: "synthetic-call",
            callAccountId: 2,
            caller: { name: "Ada Weber", number: "+4930123456" },
          });
          f.emit();
        });
        await page.getByText("Ada Weber", { exact: true }).waitFor();
        await page.getByText("+4930123456", { exact: true }).waitFor();
        await page
          .getByRole("button", { name: "Annehmen", exact: true })
          .click();
        await page.getByText("Wird angenommen …", { exact: true }).waitFor();
        if (
          await page
            .getByRole("button", { name: "Annehmen", exact: true })
            .count()
        )
          throw new Error("Answer offered twice");
        await page.evaluate(() => {
          const f = window.__phoneFixture;
          f.state.call = "active";
          f.emit();
        });
        await page.getByText("Gespräch läuft", { exact: true }).waitFor();
        await page
          .getByRole("button", { name: "Auflegen", exact: true })
          .click();
        await page
          .getByRole("region", { name: "Aktuelles Gespräch" })
          .waitFor({ state: "detached" });
        if (view === "Starthilfe")
          await page
            .getByRole("button", { name: "Starthilfe", exact: true })
            .click();
      }
      await page.getByRole("button", { name: "Tastatur", exact: true }).click();
      await page.setViewportSize({ width: 320, height: 440 });
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        throw new Error("Horizontal overflow at minimum window");
    },
  );
  for (const restoredState of ["active", "held"])
    await check(
      "restores caller and native duration in " + restoredState,
      async () => {
        await page.goto(origin + "/?restored-" + restoredState);
        await page.getByText("Ada <Büro>", { exact: true }).waitFor();
        const timer = page.getByLabel("Gesprächsdauer");
        await timer.waitFor();
        const duration = await timer.textContent();
        if (!/^02:[0-5][0-9]$/.test(duration!.trim()))
          throw new Error("Native connection timestamp was lost: " + duration);
        if (await page.locator(".call-peer img").count())
          throw new Error("Caller markup was interpreted as HTML");
        await page.evaluate(() => {
          const f = window.__phoneFixture;
          f.state.call = "held";
          f.emit();
          f.state.call = "active";
          f.state.calls![0]!.remoteHeld = false;
          f.emit();
        });
        await page.getByText("Gespräch läuft", { exact: true }).waitFor();
        if (!(await timer.textContent())!.trim().startsWith("02:"))
          throw new Error("Hold/resume reset the duration");
      },
    );
  await check("stale event cannot replace a newer snapshot", async () => {
    await fresh();
    await page.evaluate(() => {
      const f = window.__phoneFixture;
      const stale = structuredClone(f.state);
      f.holdSnapshot = true;
      Object.assign(f.state, {
        call: "incoming",
        callId: "new-call",
        callAccountId: 2,
        caller: { name: "Latest caller", number: "1002" },
      });
      f.emit();
      f.emit(stale);
    });
    await page.getByText("Latest caller", { exact: true }).waitFor();
  });
  await check("older poll success cannot replace a newer event", async () => {
    await fresh();
    await page.evaluate(() => {
      window.__phoneFixture.holdSnapshot = true;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(
      () => window.__phoneFixture.resolveSnapshot !== null,
    );
    await page.evaluate(() => {
      const f = window.__phoneFixture;
      Object.assign(f.state, {
        call: "incoming",
        callId: "new-call",
        callAccountId: 2,
      });
      f.emit();
      f.resolveSnapshot!();
    });
    await page.getByRole("button", { name: "Annehmen", exact: true }).waitFor();
  });
  await check(
    "newer poll success wins over an event delivered during its read",
    async () => {
      await fresh();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        const older = structuredClone(f.state);
        Object.assign(f.state, {
          call: "incoming",
          callId: "new-call",
          callAccountId: 2,
        });
        f.holdSnapshot = true;
        f.older = older;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await page.waitForFunction(
        () => window.__phoneFixture.resolveSnapshot !== null,
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.emit(f.older);
        f.resolveSnapshot!();
      });
      await page
        .getByRole("button", { name: "Annehmen", exact: true })
        .waitFor();
    },
  );
  await check(
    "newer command success wins over a delayed older event",
    async () => {
      await fresh();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.older = structuredClone(f.state);
        f.holdSelect = true;
      });
      await page
        .getByRole("combobox", { name: "Konto für ausgehende Anrufe" })
        .selectOption("2");
      await page.waitForFunction(
        () => window.__phoneFixture.resolveSelect !== null,
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.emit(f.older);
        f.resolveSelect!();
      });
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLSelectElement>("#outgoing-account")
            ?.value === "2",
      );
    },
  );
  await check(
    "older command success cannot replace a newer event",
    async () => {
      await fresh();
      await page.evaluate(() => {
        window.__phoneFixture.holdSelect = true;
      });
      await page
        .getByRole("combobox", { name: "Konto für ausgehende Anrufe" })
        .selectOption("2");
      await page.waitForFunction(
        () => window.__phoneFixture.resolveSelect !== null,
      );
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.holdSnapshot = true;
        Object.assign(f.state, {
          call: "incoming",
          callId: "newer-command-call",
          callAccountId: 1,
          caller: { name: "Newer than command", number: "1001" },
        });
        f.emit();
        f.resolveSelect!();
      });
      await page.getByText("Newer than command", { exact: true }).waitFor();
      await page
        .getByRole("button", { name: "Annehmen", exact: true })
        .waitFor();
    },
  );
  await check(
    "read failure keeps a connected call and its native duration",
    async () => {
      await page.goto(origin + "/?restored-active");
      await page.getByText("Gespräch läuft", { exact: true }).waitFor();
      await page.evaluate(() => {
        window.__phoneFixture.failSnapshot = true;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await page.getByRole("alert").waitFor();
      if (
        !(await page.getByLabel("Gesprächsdauer").textContent())!
          .trim()
          .startsWith("02:")
      )
        throw new Error("Read failure cleared the valid connected call");
    },
  );
  await check(
    "early media and received DTMF survive complete event-buffer delivery",
    async () => {
      await fresh();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        Object.assign(f.state, {
          call: "earlyMedia",
          callId: "media-call",
          callAccountId: 1,
        });
        f.emit();
      });
      await page
        .getByText("Verbindung wird vorbereitet …", { exact: true })
        .waitFor();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        Object.assign(f.state, {
          call: "held",
          callConnectedAtMs: Date.now() - 65000,
          callEvents: [
            {
              sequence: 1,
              callId: "previous-call",
              event: { kind: "dtmfStart", digit: "9" },
            },
            {
              sequence: 1,
              callId: "media-call",
              event: { kind: "dtmfStart", digit: "#" },
            },
            { sequence: 2, callId: "media-call", event: { kind: "dtmfEnd" } },
          ],
        });
        f.emit();
      });
      await page
        .getByText("Gegenstelle hält das Gespräch", { exact: true })
        .waitFor();
      await page
        .getByText("Empfangene Wähltaste: #", { exact: true })
        .waitFor();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.state.call = "idle";
        f.state.callId = null;
        f.state.lastError = {
          code: "sipBusy",
          sipStatus: 486,
          message: "<script>secret remote reason</script>",
        };
        f.emit();
      });
      const alert = await page.getByRole("alert").textContent();
      if (!alert!.includes("besetzt") || alert!.includes("secret"))
        throw new Error("Remote SIP reason reached the error UI: " + alert);
    },
  );
  await check(
    "stale visible reject preserves a call answered by another surface",
    async () => {
      await fresh();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.holdSnapshot = true;
        Object.assign(f.state, {
          call: "incoming",
          callId: "external-answer-call",
          callAccountId: 1,
        });
        f.emit();
      });
      await page
        .getByRole("button", { name: "Ablehnen", exact: true })
        .waitFor();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.state.call = "active";
        f.state.revision++;
      });
      await page.getByRole("button", { name: "Ablehnen", exact: true }).click();
      const actual = await page.evaluate(
        () => window.__phoneFixture.state.call,
      );
      if (actual !== "active")
        throw new Error(
          "Stale Ablehnen terminated externally answered call: " + actual,
        );
      await page.getByRole("alert").waitFor();
      await page.evaluate(() => window.__phoneFixture.emit());
      await page.getByRole("button", { name: "Auflegen", exact: true }).click();
      await dialNextCall();
    },
  );
  for (const call of [
    "incoming",
    "answering",
    "calling",
    "ringing",
    "earlyMedia",
    "active",
    "held",
  ] as const)
    await check(
      `ending ${call} releases controls for the next call`,
      async () => {
        await fresh();
        await offerCall(call);
        await page
          .getByRole("button", {
            name: call === "incoming" ? "Ablehnen" : "Auflegen",
            exact: true,
          })
          .click();
        await dialNextCall();
      },
    );
  for (const [command, call, action] of [
    ["answer", "incoming", "Annehmen"],
    ["reject", "incoming", "Ablehnen"],
    ["hangup", "active", "Auflegen"],
  ] as const)
    await check(
      `failed ${command} leaves controls usable for retry and another call`,
      async () => {
        await fresh();
        await offerCall(call);
        await page.evaluate(
          (command) => (window.__phoneFixture.failCallCommand = command),
          command,
        );
        const button = page.getByRole("button", { name: action, exact: true });
        await button.click();
        await page.getByRole("alert").waitFor();
        await page.waitForFunction(
          (action) =>
            [
              ...document.querySelectorAll<HTMLButtonElement>(
                ".call-actions button",
              ),
            ].some(
              (button) =>
                (button.querySelector("span") ?? button).textContent.trim() ===
                  action && !button.disabled,
            ),
          action,
        );
        await page.evaluate(
          () => (window.__phoneFixture.failCallCommand = null),
        );
        await button.click();
        if (command === "answer") {
          await page.getByText("Wird angenommen …", { exact: true }).waitFor();
          await page
            .getByRole("button", { name: "Auflegen", exact: true })
            .click();
        }
        await dialNextCall();
      },
    );
  for (const [call, action] of [
    ["incoming", "Annehmen"],
    ["incoming", "Ablehnen"],
    ["active", "Auflegen"],
  ] as const)
    await check(
      `stale ${action} for call A preserves replacement call B`,
      async () => {
        await fresh();
        await offerCall(call);
        await page.evaluate(() => {
          const f = window.__phoneFixture;
          f.holdSnapshot = true;
          Object.assign(f.state, {
            call: "incoming",
            callId: "replacement-call",
          });
          f.state.revision++;
        });
        await page.getByRole("button", { name: action, exact: true }).click();
        await page.getByRole("alert").waitFor();
        await page.evaluate(() => window.__phoneFixture.emit());
        await page
          .getByRole("button", { name: "Annehmen", exact: true })
          .waitFor();
        const actual = await page.evaluate(() => ({
          call: window.__phoneFixture.state.call,
          token: window.__phoneFixture.state.callId,
        }));
        if (actual.call !== "incoming" || actual.token !== "replacement-call")
          throw new Error(
            "Stale control changed replacement call: " + JSON.stringify(actual),
          );
        await page
          .getByRole("button", { name: "Ablehnen", exact: true })
          .click();
        await dialNextCall();
      },
    );
  await check(
    "incoming call on another account can be answered while selected account has failed",
    async () => {
      await fresh();
      await offerCall("incoming");
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.state.registration = "failed";
        f.state.accounts[0]!.registration = "failed";
        f.emit();
      });
      await page.getByRole("button", { name: "Annehmen", exact: true }).click();
      await page.getByText("Wird angenommen …", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Auflegen", exact: true }).click();
      await page.evaluate(() => {
        const f = window.__phoneFixture;
        f.state.registration = "registered";
        f.state.accounts[0]!.registration = "registered";
        f.emit();
      });
      await dialNextCall();
    },
  );
  await page.close();
  return { results, passed: results.every((result) => result.passed) };
}
