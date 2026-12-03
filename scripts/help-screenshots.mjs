// Capture the Help Center's screenshots and GIFs from the local app.
//
//   node scripts/seed-demo-tenant.mjs      # the fictional "Kopi Senja" tenant
//   node scripts/help-screenshots.mjs      # every shot
//   node scripts/help-screenshots.mjs products crew   # only these articles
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

const OWNER = { email: "ayu@kopisenja.example", password: "demo-Kopi-2026" };
const CREW = { email: "rina-crew@kopi-senja.local", password: "demo-Kopi-2026" };

const ROOT = process.cwd();
const SHOTS_DIR = path.join(ROOT, "src/content/help/shots");
const OUT_DIR = path.join(ROOT, "public/help-media");
const TMP_DIR = path.join(ROOT, ".help-shots-tmp");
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
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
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

/** Hide dev-only chrome (the Next.js indicator, the perf badge) so it never lands in a picture. */
async function tidy(page) {
  await page.addStyleTag({
    content: "nextjs-portal, [data-nextjs-toast], [data-perf-badge] { display: none !important; } * { caret-color: transparent !important; }",
  });
}

async function capture(browser, shot, auth) {
  const isGif = shot.file.endsWith(".gif");
  const mobile = shot.viewport === "mobile";
  const context = await browser.newContext({
    ...(mobile ? MOBILE : DESKTOP),
    storageState: auth,
    ...(isGif ? { recordVideo: { dir: TMP_DIR, size: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 } } } : {}),
  });
  const page = await context.newPage();
  try {
    await page.goto(BASE + shot.path, { waitUntil: "networkidle", timeout: 60_000 });
    await tidy(page);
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
const needsCrew = manifests.some((m) => m.shots.some((s) => s.path.startsWith("/me")));
if (needsCrew) {
  const crewCtx = await browser.newContext(MOBILE);
  await signIn(crewCtx, CREW, "/me/login");
  crewAuth = await crewCtx.storageState();
  await crewCtx.close();
}

const failed = [];
for (const { slug, shots } of manifests) {
  for (const shot of shots) {
    const auth = shot.path.startsWith("/me") ? crewAuth : shot.public ? undefined : ownerAuth;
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
