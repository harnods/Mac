// Capture the Help Center's screenshots and GIFs from the local app.
//
//   node scripts/seed-demo-tenant.mjs      # the fictional "Central Perk" tenant
//   node scripts/help-screenshots.mjs      # every shot
//   node scripts/help-screenshots.mjs products crew   # only these articles
//   SHOTS_MANIFESTS=src/content/landing-shots SHOTS_OUT=public/landing node scripts/help-screenshots.mjs
//
// What to capture is listed per article in src/content/help/shots/<slug>.json:
//   file         name in public/help-media/ (.png, or .gif for a short recording)
//   path         app route to open (/me/... routes use the crew login)
//   description  what the picture must show (for people; not executed)
//   steps        optional actions before the capture, in order:
//                  { "click": "New product" }            visible text, button/link first
//                  { "clickRole": ["button", "Save"] }   by ARIA role + name
//                  { "fill": ["Name", "Kopi Susu Aren"] } by field label
//                  { "press": "Escape" } | { "hover": "text" } | { "wait": 800 }
//                  { "scrollTo": "text" }                 bring some text into view
//                  { "waitFor": "text" }                  wait until some text is visible
//                  { "clickSelector": "css" }             any CSS selector (first match)
//                  { "openFirst": "/hr/crew/" }           open the first link whose href starts with this
//                  { "select": ["Label", "Option"] }      pick an option in a native <select>
//                  { "type": "text" }                     type into the focused field
//                  { "hide": "text" }                     remove the block that contains this text
//                  { "upload": ["Label or css", "file"] } attach a file from scripts/help-assets/ to a file input
//   public       true for pages opened signed out (sign-in, sign-up)
//   highlight    optional visible text of the control to outline
//   viewport     "mobile" for phone-sized shots (default: 1440x900)
//   fullPage     true to capture the whole scrollable page
//
// Only ever run against the local stack with the demo tenant: screenshots are
// public, so they must never show a real cafe's data.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const BASE = process.env.HELP_SHOTS_BASE_URL ?? "http://localhost:3006";
if (!/\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE)) {
  console.error(`Refusing to run against ${BASE}: help screenshots come from the local demo tenant only.`);
  process.exit(1);
}

const OWNER = { email: "ayu@centralperk.example", password: "demo-Perk-2026" };
const CREW = { email: "rina-crew@central-perk.local", password: "demo-Perk-2026" };

const ROOT = process.cwd();
// SHOTS_MANIFESTS / SHOTS_OUT point the same capture at another set, e.g. the
// superp.app landing page: src/content/landing-shots -> public/landing.
const SHOTS_DIR = path.join(ROOT, process.env.SHOTS_MANIFESTS ?? "src/content/help/shots");
const OUT_DIR = path.join(ROOT, process.env.SHOTS_OUT ?? "public/help-media");
// Per run, so two runs at once do not delete each other's recordings.
const TMP_DIR = path.join(ROOT, `.help-shots-tmp-${process.pid}`);
mkdirSync(OUT_DIR, { recursive: true });

const only = new Set(process.argv.slice(2));
const manifests = readdirSync(SHOTS_DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ slug: f.replace(/\.json$/, ""), shots: JSON.parse(readFileSync(path.join(SHOTS_DIR, f), "utf8")) }))
  .filter((m) => only.size === 0 || only.has(m.slug));

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

async function signIn(context, who, loginPath) {
  const page = await context.newPage();
  await page.goto(BASE + loginPath, { waitUntil: "networkidle" });
  await page.locator('input[type="email"]').first().fill(who.email);
  await page.locator('input[type="password"]').first().fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30_000 });
  await page.close();
}

async function runStep(page, step) {
  if (step.wait) return page.waitForTimeout(step.wait);
  if (step.press) return page.keyboard.press(step.press);
  if (step.click) {
    const byRole = page.getByRole("button", { name: step.click, exact: true }).or(page.getByRole("link", { name: step.click, exact: true }));
    const target = (await byRole.count()) > 0 ? byRole.first() : page.getByText(step.click, { exact: true }).first();
    return target.click();
  }
  if (step.clickRole) return page.getByRole(step.clickRole[0], { name: step.clickRole[1] }).first().click();
  if (step.fill) return page.getByLabel(step.fill[0]).first().fill(step.fill[1]);
  if (step.hover) return page.getByText(step.hover, { exact: true }).first().hover();
  if (step.scrollTo) return page.getByText(step.scrollTo).first().scrollIntoViewIfNeeded();
  if (step.waitFor) return page.getByText(step.waitFor).first().waitFor({ state: "visible", timeout: 15_000 });
  if (step.clickSelector) return page.locator(step.clickSelector).first().click();
  if (step.openFirst) {
    await page.locator(`a[href^="${step.openFirst}"]`).first().click();
    return page.waitForLoadState("networkidle");
  }
  if (step.select) return page.getByLabel(step.select[0]).first().selectOption({ label: step.select[1] });
  if (step.type) return page.keyboard.type(step.type, { delay: 40 });
  if (step.upload) {
    const input = page.locator(step.upload[0].startsWith("input") ? step.upload[0] : 'input[type="file"]').first();
    return input.setInputFiles(path.join(ROOT, "scripts/help-assets", step.upload[1]));
  }
  if (step.hide) {
    return page.getByText(step.hide, { exact: true }).first().evaluate((el) => {
      // The nearest block that holds the text and little else.
      (el.parentElement ?? el).style.display = "none";
    });
  }
  throw new Error(`Unknown step ${JSON.stringify(step)}`);
}

async function highlight(page, text) {
  const target = page.getByRole("button", { name: text, exact: true }).or(page.getByRole("link", { name: text, exact: true })).or(page.getByText(text, { exact: true }));
  if ((await target.count()) === 0) return;
  await target.first().evaluate((el) => {
    el.style.outline = "3px solid #E0245E";
    el.style.outlineOffset = "4px";
    el.style.borderRadius = "8px";
  });
}

/**
 * Keep development-only chrome out of every picture and recording: the Next.js
 * indicator and error overlay, the "nav 123ms" / "server 45ms" timing labels,
 * and the non-production "Clear all data" menu item. Runs in the page from the
 * first frame and keeps watching, so it also covers GIFs and later navigations.
 */
function devChromeGuard() {
  const hide = () => {
    if (!document.documentElement) return;
    if (!document.getElementById("help-shots-style")) {
      const style = document.createElement("style");
      style.id = "help-shots-style";
      style.textContent = "nextjs-portal, [data-nextjs-toast] { display: none !important; } * { caret-color: transparent !important; }";
      document.documentElement.appendChild(style);
    }
    for (const el of document.querySelectorAll("body div, body p, body span, body button, body li")) {
      const text = (el.textContent || "").trim();
      if (/^(nav \d+ms)?\s*(server \d+ms)?$/.test(text) && text && getComputedStyle(el).position === "fixed") el.style.display = "none";
      else if (text === "Clear all data" && el.children.length === 0) (el.closest("button, li, [role=menuitem]") || el).style.display = "none";
    }
  };
  hide();
  setInterval(hide, 150);
}

async function capture(browser, shot, auth) {
  const isGif = shot.file.endsWith(".gif");
  const mobile = shot.viewport === "mobile";
  const context = await browser.newContext({
    ...(mobile ? MOBILE : DESKTOP),
    storageState: auth,
    ...(isGif ? { recordVideo: { dir: TMP_DIR, size: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 } } } : {}),
  });
  await context.addInitScript(devChromeGuard);
  const page = await context.newPage();
  try {
    await page.goto(BASE + shot.path, { waitUntil: "networkidle", timeout: 60_000 });
    await page.waitForTimeout(isGif ? 800 : 400);
    for (const step of shot.steps ?? []) {
      await runStep(page, step);
      await page.waitForTimeout(isGif ? 900 : 350);
    }
    if (shot.highlight) await highlight(page, shot.highlight);
    await page.waitForTimeout(isGif ? 1200 : 250);
    if (!isGif) await page.screenshot({ path: path.join(OUT_DIR, shot.file), fullPage: !!shot.fullPage });
  } finally {
    const video = isGif ? page.video() : null;
    await context.close();
    if (video) {
      const webm = await video.path();
      const out = path.join(OUT_DIR, shot.file);
      const width = mobile ? 390 : 1100;
      execFileSync("ffmpeg", [
        "-y", "-loglevel", "error", "-i", webm,
        "-vf", `fps=10,scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`,
        out,
      ]);
    }
  }
}

const browser = await chromium.launch();
rmSync(TMP_DIR, { recursive: true, force: true });
mkdirSync(TMP_DIR, { recursive: true });

// One sign-in per app, reused by every shot.
const ownerCtx = await browser.newContext(DESKTOP);
await signIn(ownerCtx, OWNER, "/login");
const ownerAuth = await ownerCtx.storageState();
await ownerCtx.close();

let crewAuth = null;
/** The crew app lives under /me (not /menu-book, which only shares the prefix). */
const isCrewPath = (p) => p === "/me" || p.startsWith("/me/");
const needsCrew = manifests.some((m) => m.shots.some((s) => isCrewPath(s.path)));
if (needsCrew) {
  const crewCtx = await browser.newContext(MOBILE);
  await signIn(crewCtx, CREW, "/me/login");
  crewAuth = await crewCtx.storageState();
  await crewCtx.close();
}

const failed = [];
for (const { slug, shots } of manifests) {
  for (const shot of shots) {
    const auth = isCrewPath(shot.path) ? crewAuth : shot.public ? undefined : ownerAuth;
    try {
      await capture(browser, shot, auth);
      console.log(`ok    ${shot.file}`);
    } catch (err) {
      failed.push(shot.file);
      console.log(`FAIL  ${shot.file}  (${slug}): ${String(err.message).split("\n")[0]}`);
    }
  }
}

await browser.close();
rmSync(TMP_DIR, { recursive: true, force: true });
if (failed.length) {
  console.log(`\n${failed.length} shot(s) failed.`);
  process.exit(1);
}
