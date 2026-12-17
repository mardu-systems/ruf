// Reuse real UI components and the existing isolated screenshot fixture.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { installAppStoreFixtures } from "../tests/ui/browser/app-store-fixtures.ts";

const root = resolve(import.meta.dir, "..");
const manifest: typeof import("../package.json") = await Bun.file(
  join(root, "package.json"),
).json();
const version = manifest.version;
const output = join(root, "docs/screenshots");
const scratch = join(root, "output/playwright/repository");
const media = join(root, "artifacts/release-preparation/media");
if (process.argv.length > 2) throw new Error("No arguments are supported.");
execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
for (const directory of [output, scratch, media])
  mkdirSync(directory, { recursive: true });
const cache = join(homedir(), "Library/Caches/ms-playwright");
const executablePath =
  process.env.SIP_UI_BROWSER_EXECUTABLE ??
  (existsSync(chromium.executablePath())
    ? chromium.executablePath()
    : existsSync(cache)
      ? [
          ...new Bun.Glob(
            "chromium-*/chrome-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
          ).scanSync({ cwd: cache, absolute: true }),
        ]
          .sort()
          .reverse()[0]
      : undefined);
const reservation = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch: () => new Response(),
});
const port = reservation.port;
reservation.stop(true);
const server = Bun.spawn(
  [
    "bun",
    "run",
    "--cwd",
    "apps/desktop",
    "dev",
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ],
  { cwd: root, stdout: "ignore", stderr: "pipe" },
);
const serverErrors = new Response(server.stderr).text();
const url = `http://127.0.0.1:${port}`;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let passed = false;
try {
  const deadline = Date.now() + 30000;
  while (true) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) break;
    } catch {}
    if (Date.now() > deadline)
      throw new Error("Repository preview server did not start.");
    await Bun.sleep(100);
  }
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  const context = await browser.newContext({
    viewport: { width: 360, height: 560 },
    deviceScaleFactor: 2,
    locale: "en-GB",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
  });
  await context.clock.setFixedTime(new Date("2026-12-17T13:32:00Z"));
  await context.addInitScript({
    content: `window.__rufTestLanguage = "en"; (${installAppStoreFixtures.toString()})(${JSON.stringify(version)});`,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Block all off-origin traffic, including optional online changelogs.
  await context.route("**/*", (route) => {
    const requested = new URL(route.request().url());
    return requested.origin === url || requested.protocol === "data:"
      ? route.continue()
      : route.abort();
  });
  const frames: {
    name: string;
    heading: string;
    detail: string;
    image: string;
  }[] = [];
  const capture = async (name: string, heading: string, detail: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
    });
    await page.mouse.move(0, 0);
    await page.waitForTimeout(250);
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
    )
      throw new Error(`Horizontal overflow in ${name}`);
    const commands = await page.evaluate(() =>
      window.__appStoreFixture.commands.map((item) => item.command),
    );
    if (
      commands.some(
        (command) =>
          command.startsWith("request_") ||
          [
            "dial",
            "answer",
            "transfer_call",
            "start_consultation",
            "start_audio_test",
          ].includes(command),
      )
    )
      throw new Error(`Unexpected permission/call/audio action in ${name}`);
    const png = await page.screenshot({
      path: join(output, `${name}.png`),
      animations: "disabled",
    });
    frames.push({
      name,
      heading,
      detail,
      image: `data:image/png;base64,${png.toString("base64")}`,
    });
  };
  await page.goto(url);
  await page.getByText("Registered", { exact: true }).waitFor();
  await page
    .getByRole("textbox", { name: "Number or extension", exact: true })
    .fill("Anna");
  await page.locator(".dial-suggestions").waitFor();
  await capture(
    "dialer",
    "Dial by name.",
    "Type a name and pick a number from your macOS contacts.",
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  await page
    .getByRole("button", { name: "Details for Anna Beispiel", exact: true })
    .waitFor();
  await capture(
    "contacts",
    "Find a colleague.",
    "Search by company or keep your favorite contacts at the top.",
  );
  await page.goto(url);
  await page.getByText("Registered", { exact: true }).waitFor();
  await page.evaluate(() => window.__appStoreFixture.setCall("active"));
  await page.getByText("Call in progress", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Transfer …", exact: true }).click();
  await page.getByRole("textbox", { name: "Destination number" }).fill("Ben");
  await page.locator(".dest-results").getByText("Ben Beispiel").waitFor();
  await capture(
    "call",
    "Find the right extension.",
    "Open Transfer during a call to search for a colleague.",
  );
  await page.setViewportSize({ width: 800, height: 560 });
  await page.locator(".wide .switcher").waitFor();
  await page
    .getByRole("button", { name: "Transfer destination Ben Beispiel · 1202" })
    .click();
  await page.getByRole("button", { name: "Start consultation" }).waitFor();
  await page
    .locator(".dest-summary")
    .getByText("Ben Beispiel", { exact: true })
    .waitFor();
  await capture(
    "expanded",
    "Transfer the call.",
    "Send Anna’s call to Ben directly or speak to Ben first.",
  );
  await page.setViewportSize({ width: 360, height: 560 });
  await page.goto(url);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByText("Anna Beispiel", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Missed", exact: true }).click();
  await page.getByText("Ben Beispiel", { exact: true }).click();
  await page.locator(".history-details").waitFor();
  await capture(
    "history",
    "Return a missed call.",
    "Call back from history using the same SIP account.",
  );
  await page.setViewportSize({ width: 900, height: 780 });
  await page.goto(`${url}/?window=settings&section=audio`);
  await page.getByRole("heading", { name: "Sound", exact: true }).waitFor();
  await page
    .getByLabel("Ringtone output", { exact: true })
    .selectOption("speakers");
  await capture(
    "settings",
    "Choose where Ruf rings.",
    "Use your speakers for the ringtone and your headset for the call.",
  );
  if (errors.length) throw new Error(errors.join("\n"));

  const stage = await browser.newPage({
    viewport: { width: 960, height: 640 },
    deviceScaleFactor: 1,
  });
  const font = Buffer.from(
    await Bun.file(
      join(root, "apps/desktop/public/fonts/IBMPlexSans-Regular.ttf"),
    ).arrayBuffer(),
  ).toString("base64");
  const semibold = Buffer.from(
    await Bun.file(
      join(root, "apps/desktop/public/fonts/IBMPlexSans-SemiBold.ttf"),
    ).arrayBuffer(),
  ).toString("base64");
  const icon = Buffer.from(
    await Bun.file(join(root, "apps/desktop/public/ruf.svg")).arrayBuffer(),
  ).toString("base64");
  const css = `
    @font-face{font-family:Plex;src:url(data:font/ttf;base64,${font})}
    @font-face{font-family:Plex;font-weight:600;src:url(data:font/ttf;base64,${semibold})}
    *{box-sizing:border-box}
    body{margin:0;color:#f0f6fc;background:radial-gradient(ellipse at 86% 16%,#173b66,transparent 65%),#0b1421;font-family:Plex,sans-serif}
    main{height:640px;display:grid;grid-template-columns:1fr 360px;align-items:center;gap:46px;padding:36px 64px}
    section{height:100%;display:flex;flex-direction:column;justify-content:center;position:relative}
    header{position:absolute;top:8px;display:flex;align-items:center;gap:12px;font-size:30px;font-weight:600}
    header img{width:56px;margin-left:-5px}
    h1{font-size:42px;font-weight:600;line-height:1.1;letter-spacing:-.025em;margin:16px 0}
    p{font-size:20px;line-height:1.45;color:#d0dfef;margin:0;text-wrap:pretty}
    footer{position:absolute;bottom:10px;font-size:13px;line-height:1.6;color:#a6bad1}
    .screen{display:block;width:100%;outline:1px solid #405065;border-radius:12px;box-shadow:0 20px 46px #0006}
    .wide{grid-template-columns:260px 1fr;gap:28px;padding:36px}
    .wide h1{font-size:34px}
    .wide p{font-size:18px}
    .social{grid-template-columns:405px 1fr;gap:44px;padding:60px}
    .social header{font-size:46px;top:20px}
    .social header img{width:80px}
    .social h1{font-size:52px;margin:0 0 22px}
    .social p{font-size:24px;color:#90c7ff}
    .social footer{font-size:17px;bottom:22px}
  `;
  const render = async (
    layout: string,
    image: string,
    copy: string,
    footer: string,
    path: string,
  ) => {
    await stage.setContent(`<style>${css}</style>
      <main class="${layout}">
        <section>
          <header><img src="data:image/svg+xml;base64,${icon}" alt="">Ruf</header>
          ${copy}
          <footer>${footer}</footer>
        </section>
        <img class="screen" src="${image}" alt="Ruf interface">
      </main>`);
    await stage.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (image) => image.decode()));
      if (
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight
      )
        throw new Error("Repository artwork exceeds the canvas");
    });
    await stage.screenshot({ path, animations: "disabled" });
  };
  for (const [index, frame] of frames.entries()) {
    await render(
      frame.name === "settings" || frame.name === "expanded" ? "wide" : "",
      frame.image,
      `<h1>${frame.heading}</h1><p>${frame.detail}</p>`,
      "Sample data · No live calls or audio",
      join(scratch, `frame-${String(index).padStart(2, "0")}.png`),
    );
  }
  await stage.setViewportSize({ width: 1280, height: 640 });
  await render(
    "social",
    frames.find((frame) => frame.name === "expanded")!.image,
    "<h1>An open-source<br>SIP softphone</h1><p>macOS, Windows and Linux</p>",
    "github.com/mardu-systems/ruf",
    join(output, "social-preview.png"),
  );
  const secondsPerFrame = 5;
  const input = [
    "-y",
    "-framerate",
    `1/${secondsPerFrame}`,
    "-i",
    join(scratch, "frame-%02d.png"),
    "-t",
    String(frames.length * secondsPerFrame),
  ];
  execFileSync(
    "ffmpeg",
    [
      ...input,
      "-filter_complex",
      "split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse",
      "-loop",
      "0",
      join(output, "demo.gif"),
    ],
    { stdio: "pipe" },
  );
  execFileSync(
    "ffmpeg",
    [
      ...input,
      "-c:v",
      "libx264",
      "-r",
      "15",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      join(media, `ruf-${version}-ui-demo.mp4`),
    ],
    { stdio: "pipe" },
  );
  await Bun.write(
    join(scratch, "capture-report.json"),
    JSON.stringify(
      {
        sampleData: true,
        locale: "en",
        errors,
        frames: frames.map(({ name, heading }) => ({ name, heading })),
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`REPOSITORY_MEDIA_OK ${output}`);
  passed = true;
} finally {
  await browser?.close();
  server.kill();
  await server.exited;
  const messages = await serverErrors;
  if (!passed && messages) console.error(messages);
}
