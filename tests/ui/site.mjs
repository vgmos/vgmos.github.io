export const SITE_URL = process.env.SITE_URL || "http://127.0.0.1:4000";
export const LIVE_COMMIT = process.env.LIVE_COMMIT || process.env.GITHUB_SHA || "unknown";
export const BUCK_LOSS_V2_ROUTE = "/tools/buck-losses/?m=2&p=12v-to-3v3-pol&device=epc2090&i=2";
export const PIPELINE_PROJECT_ROUTE = "/projects/georgia-tech-pipeline-sar-adc/";
export const LT83402_PROJECT_ROUTE = "/projects/analog-devices-lt83402/";

// The Buck Converter Loss Tool is unpublished (`published: false` in
// tools/buck-losses.html). Local and CI runs serve it with --unpublished so its
// tests keep running; the live site does not have it.
export const LOSS_TOOL_SERVED = process.env.PLAYWRIGHT_LIVE !== "1";
export const LOSS_TOOL_SKIP = "The Buck Converter Loss Tool is unpublished on the live site.";

function served(route) {
  return LOSS_TOOL_SERVED || !route.startsWith("/tools/buck-losses/");
}

// Public projects in homepage order. The calculator follows the project list.
export const PROJECT_ROUTES = [
  LT83402_PROJECT_ROUTE,
  "/projects/georgia-tech-led-driver-dimming/",
  "/projects/georgia-tech-noise-shaping-sar-adc/",
  PIPELINE_PROJECT_ROUTE,
  "/projects/technion-y-flash/"
];
export const INDEX_ROUTES = [...PROJECT_ROUTES, "/tools/buck-converter/"];
export const HTML_ROUTES = ["/", ...INDEX_ROUTES, "/tools/buck-losses/"].filter(served);

export const AUDIT_ROUTES = [
  ...HTML_ROUTES.filter((route) => route !== "/tools/buck-losses/"),
  BUCK_LOSS_V2_ROUTE,
  "/404.html"
].filter(served);

export const CRITICAL_VISUAL_ROUTES = [
  { name: "home", path: "/" },
  { name: "buck-converter", path: "/tools/buck-converter/" },
  { name: "buck-loss-entry", path: "/tools/buck-losses/" },
  { name: "buck-losses", path: BUCK_LOSS_V2_ROUTE },
  { name: "sar-project", path: "/projects/georgia-tech-noise-shaping-sar-adc/" },
  { name: "pipeline-project", path: PIPELINE_PROJECT_ROUTE },
  { name: "not-found", path: "/404.html" }
].filter(({ path }) => served(path));

export const TARGET_VIEWPORTS = [
  { name: "desktop-wide", width: 1440, height: 900 },
  { name: "desktop", width: 1366, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
  { name: "mobile-narrow", width: 320, height: 568 },
  { name: "mobile-landscape", width: 844, height: 390 },
  { name: "zoom-200-percent", width: 640, height: 450 }
];

export function normalizePath(value) {
  const url = new URL(value, SITE_URL);
  return url.pathname.replace(/\/index\.html$/, "/");
}

export function htmlRoutesFromSitemap(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => normalizePath(match[1]))
    .filter((route) => route.endsWith("/") || route.endsWith(".html"))
    .sort();
}

export async function openDesignNotes(page) {
  // Reloading the same page can restore the reader's expanded notes.
  const notes = page.locator("#design-notes");
  if ((await notes.getAttribute("open")) === null) await notes.locator(":scope > summary").click();
}

export async function settlePage(page) {
  await page.locator("body > main.page-content").waitFor({ state: "visible" });
  // A Back/Forward URL can change while the departing main is still present.
  // Wait for navigation to release it before querying page-specific controls.
  await page.waitForFunction(() => {
    const main = document.querySelector("body > main.page-content");
    return main && !main.inert;
  });
  const lossExplorer = page.locator("#buck-loss-explorer");
  if (await lossExplorer.count()) {
    await lossExplorer.waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelector("#buck-loss-explorer")?.dataset.blxStatus === "ready");
    await page.waitForFunction(() => {
      const state = document.querySelector("[data-blx-catalog]")?.dataset.catalogState;
      return !state || state === "ready" || state === "error";
    });
  }
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

export async function settleVisualPage(page) {
  await settlePage(page);
  // A visual baseline captures the current reading state. The route audit
  // expands the supplementary material and checks every lazy image there.
  const images = page.locator("img:not(details:not([open]) img)");
  for (let index = 0; index < await images.count(); index += 1) {
    await images.nth(index).scrollIntoViewIfNeeded();
  }
  await page.waitForFunction(() => [...document.images].every((image) =>
    image.closest("details:not([open])") || (image.complete && image.naturalWidth > 0)));
  await images.evaluateAll((nodes) => Promise.all(nodes.map((image) => image.decode?.().catch(() => {}))));
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

export function observeRuntimeIssues(page) {
  const issues = [];
  page.on("console", (message) => {
    if (message.type() === "error") issues.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => issues.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText || "unknown failure";
    if (failure.includes("ERR_ABORTED") || failure.includes("NS_BINDING_ABORTED")) return;
    // releaseVideo() cancels the board's byte-range request on navigation.
    // WebKit classifies it as "other", even when the response is a video.
    if (failure === "cancelled" && request.headers().range &&
        new URL(request.url()).pathname.endsWith("/lt83402-board-turntable.mp4")) return;
    issues.push(`requestfailed: ${request.method()} ${request.url()} (${failure})`);
  });
  return issues;
}

export async function pageOverflow(page) {
  return page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    offenders: [...document.querySelectorAll("body *")]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.right > document.documentElement.clientWidth + 1 || rect.left < -1;
      })
      .slice(0, 8)
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        id: element.id,
        className: typeof element.className === "string" ? element.className : "",
        rect: element.getBoundingClientRect().toJSON()
      }))
  }));
}
