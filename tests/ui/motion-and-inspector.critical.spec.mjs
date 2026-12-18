import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures.mjs";
import { INDEX_ROUTES, LT83402_PROJECT_ROUTE, PIPELINE_PROJECT_ROUTE, openDesignNotes, pageOverflow, settlePage } from "./site.mjs";

const SAR_PROJECT = "/projects/georgia-tech-noise-shaping-sar-adc/";
const BOARD_VIDEO = /lt83402-board-turntable\.mp4(?:\?v=[\da-f]+)?$/;
const BOARD_ANGLE = /lt83402-board-poster\.webp$/;
const BOARD_OVERHEAD = /lt83402-board-overhead\.webp$/;
const BOARD_SOURCE = "View the LT83402 evaluation board at Analog Devices";
const PLAYBACK_LABEL = /(?:play|pause|replay) LT83402 board rotation/i;
const BOARD_FRAME = "[data-board-turntable]";
const BOARD_SELECTOR = `${BOARD_FRAME} video`;
const BOARD_STILL = `${BOARD_FRAME} picture img`;
const PCB_ART = "[data-board-copper] img";
const COPPER_ASSET = /lt83402-copper-(top|inner-2|inner-3|bottom)\.webp$/;
const INSPECTOR_TEMPLATE = "template[data-figure-inspector-template]";

const INDEX_PUBLICATIONS = [
  {
    project: "/projects/georgia-tech-led-driver-dimming/",
    papers: [["IEEE IECON · Oct 2021", "2021-10", "10.1109/IECON48115.2021.9589840"]],
  },
  {
    project: SAR_PROJECT,
    papers: [
      ["IEEE ISSCC · Feb 2021", "2021-02", "10.1109/ISSCC42613.2021.9365990"],
      ["IEEE JSSC · Dec 2021", "2021-12", "10.1109/JSSC.2021.3108620"],
    ],
  },
  {
    project: "/projects/technion-y-flash/",
    papers: [
      ["Nature Electronics · Dec 2019", "2019-12", "10.1038/s41928-019-0331-1"],
      ["DATE · Mar 2020", "2020-03", "10.23919/DATE48585.2020.9116354"],
    ],
  },
];

async function expectHomepageIndexLinks(index) {
  const titleLinks = index.locator("h3 > a");
  await expect(titleLinks).toHaveCount(INDEX_ROUTES.length);
  expect(await titleLinks.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(INDEX_ROUTES);
  const paperCount = INDEX_PUBLICATIONS.flatMap(({ papers }) => papers).length;
  await expect(index.locator(".project-publications").getByRole("link")).toHaveCount(paperCount);
  await expect(index.getByRole("link")).toHaveCount(INDEX_ROUTES.length + paperCount);

  for (const { project, papers } of INDEX_PUBLICATIONS) {
    const row = index.locator(`.list-item:has(> h3 > a[href="${project}"])`);
    const publications = row.locator(".project-publications").getByRole("link");
    await expect(publications).toHaveText(papers.map(([label]) => label));
    for (const [label, month, doi] of papers) {
      const link = row.getByRole("link", { name: label, exact: true });
      await expect(link).toHaveAttribute("href", `https://doi.org/${doi}`);
      await expect(link.locator("time")).toHaveAttribute("datetime", month);
    }
  }
}

test.describe("immediately visible homepage", () => {
  for (const motion of ["no-preference", "reduce"]) {
    test(`all entries are visible with ${motion} motion`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto("/");
      await settlePage(page);
      await expect(page.locator(".home-title")).toHaveText("Analog and power IC design");
      await expect(page.locator(".hero-lede")).toContainText("low-noise buck converters");
      await expect(page.locator("[data-signal-path], [data-reveal], .page-exit-layer")).toHaveCount(0);
      await expect(page.locator("dialog[data-figure-inspector]")).toHaveCount(0);
      await expect(page.locator(INSPECTOR_TEMPLATE)).toHaveCount(0);
      const index = page.getByRole("region", { name: "Projects" });
      await expect(index.getByRole("list")).toHaveCount(1);
      await expect(index.getByRole("listitem")).toHaveCount(INDEX_ROUTES.length);
      await expectHomepageIndexLinks(index);
      await expect(index.getByRole("link", { name: "A Working Notebook", exact: true })).toHaveCount(0);
      await expect(page.getByRole("main").getByRole("region")).toHaveCount(2);
      await expect(index.locator("#technical, #tools, #notebook, #writing")).toHaveCount(4);
      await expect(page.getByRole("link", { name: "Browse all notes" })).toHaveCount(0);
      expect(await page.locator(".list-item").evaluateAll(items => items.every(item => {
        const style = getComputedStyle(item);
        return style.visibility === "visible" && style.opacity === "1" && style.transform === "none";
      }))).toBe(true);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.locator(`#projects a[href="${LT83402_PROJECT_ROUTE}"]`).click();
      await expect(page).toHaveURL(LT83402_PROJECT_ROUTE);
      await settlePage(page);
      await page.goBack();
      await settlePage(page);
      await expect(page.locator(".list-item")).toHaveCount(INDEX_ROUTES.length);
      await expect(page.locator("dialog[data-figure-inspector]")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    });
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const motion of ["no-preference", "reduce"]) {
    test(`homepage shows only the overhead board still with ${motion} motion`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      const mediaRequests = [];
      page.on("request", request => {
        const url = request.url();
        if (BOARD_VIDEO.test(url) || BOARD_ANGLE.test(url) || COPPER_ASSET.test(url)) mediaRequests.push(url);
      });
      await page.goto("/");
      const index = page.getByRole("region", { name: "Projects" });
      await expectHomepageIndexLinks(index);
      for (const item of await index.getByRole("listitem").all()) await expect(item).toBeVisible();
      await expect(page.locator("[data-signal-path], [data-reveal]")).toHaveCount(0);
      await expect(page.locator(".home-hero__figure figcaption")).toHaveCount(0);
      await expect(page.locator("dialog[data-figure-inspector]")).toHaveCount(0);
      const video = page.locator(BOARD_SELECTOR);
      const poster = page.locator(BOARD_STILL);
      await expect(poster).toBeVisible();
      await expect.poll(() => poster.evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
      await expect.poll(() => poster.evaluate(img => [img.naturalWidth, img.naturalHeight])).toEqual([960, 640]);
      await expect(video).toBeHidden();
      await expect(video).not.toHaveAttribute("src");
      await expect(page.getByRole("button", { name: PLAYBACK_LABEL, includeHidden: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "PCB", exact: true })).toHaveCount(0);
      await expect(page.getByRole("group", { name: "Copper layer" })).toHaveCount(0);
      expect(mediaRequests).toEqual([]);
      const boardSource = page.getByRole("link", { name: BOARD_SOURCE, exact: true });
      await expect(boardSource).toBeVisible();
      await expect(boardSource).toHaveAttribute("href", /^https:\/\/www\.analog\.com\/.*eval-lt83401-az-eval-lt83402-az\.html$/);
      await expect(boardSource).not.toHaveAttribute("target");
    });
  }

  test("published article figures keep their originals and source links", async ({ page }) => {
    await page.goto(SAR_PROJECT);
    await expect(page.locator("[data-figure-inspect]")).toHaveCount(0);
    await expect(page.locator(".source-figure img")).toHaveCount(2);
    await expect(page.locator(".source-figure img").first()).toBeVisible();
    await page.goto(LT83402_PROJECT_ROUTE);
    await openDesignNotes(page);
    await expect(page.locator("[data-figure-inspect]")).toHaveCount(0);
    await expect(page.locator(".source-figure img")).toHaveCount(5);
    await expect(page.locator(".source-figure figcaption a")).toHaveCount(5);
    await expect(page.locator("#package [data-package-fallback]")).toBeVisible();
    const publishedFigure = page.locator(".source-figure").filter({
      has: page.locator('img[src$="lt83402-rev1-p38-fig59-application.png"]'),
    });
    await expect(publishedFigure.locator("img")).toHaveAttribute("width", "1042");
    await expect(publishedFigure.locator("img")).toHaveAttribute("height", "540");
    await expect(publishedFigure.locator("figcaption a")).toHaveAttribute("href", /lt83401-lt83402\.pdf#page=38$/);
  });
});

for (const [input, width, activate] of [
  ["pointer", 1440, (link) => link.click({ timeout: 5000 })],
  ["touch", 390, (link) => link.tap({ timeout: 5000 })],
  ["keyboard", 320, (link) => link.press("Enter")],
]) {
  test.describe(`homepage publication links with ${input} input`, () => {
    test.use({
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
      hasTouch: input === "touch",
      javaScriptEnabled: input !== "keyboard",
    });

    test("each link navigates to its publisher DOI independently of the project title", async ({ page, context }) => {
      await context.route("https://doi.org/**", (route) => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Publisher DOI test response</title>",
      }));

      for (const { papers } of INDEX_PUBLICATIONS) {
        for (const [label, , doi] of papers) {
          await page.goto("/");
          const index = page.getByRole("region", { name: "Projects", exact: true });
          const link = index.getByRole("link", { name: label, exact: true });
          const href = `https://doi.org/${doi}`;
          await Promise.all([
            page.waitForURL(href, { waitUntil: "load", timeout: 8000 }),
            activate(link),
          ]);
          await expect(page).toHaveTitle("Publisher DOI test response");
        }
      }
    });
  });
}

test.describe("homepage board rotation", () => {
  test.use({ hasTouch: true });

  test("plays once in view, pauses offscreen, and leaves only PCB when it settles", async ({ page }) => {
    // A landscape phone can scroll the board fully offscreen, even with a short index.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");
    const video = page.locator(BOARD_SELECTOR);
    const pcb = page.getByRole("button", { name: "PCB", exact: true });
    await expect(video).toHaveAttribute("src", BOARD_VIDEO);
    await expect(video).toHaveAttribute("playsinline", "");
    await expect(video).not.toHaveAttribute("controls");
    await expect(video).toHaveJSProperty("muted", true);
    await expect(video).toHaveJSProperty("loop", false);
    await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(0.05);
    await expect(video).toHaveAttribute("data-board-frame", "");
    await expect(page.getByRole("button", { name: PLAYBACK_LABEL, includeHidden: true })).toHaveCount(0);
    await expect(pcb).toBeHidden();
    expect(await video.evaluate(el => [el.videoWidth, el.videoHeight])).toEqual([960, 640]);
    expect(await video.evaluate(el => el.duration)).toBeCloseTo(5, 2);
    await expect(video).toHaveJSProperty("playbackRate", 1);
    await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_ANGLE);
    await expect(page.locator("[data-figure-inspect]")).toHaveCount(0);

    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect(video).not.toBeInViewport({ ratio: 0.25 });
    await expect(video).toHaveJSProperty("paused", true);
    const pausedAt = await video.evaluate(el => el.currentTime);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(pausedAt);

    await video.evaluate(el => { el.currentTime = el.duration - 0.2; });
    await expect(video).toHaveJSProperty("ended", true);
    await expect(pcb).toBeVisible();
    await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
    await expect(video).not.toHaveAttribute("data-board-frame");
    await expect(page.locator(BOARD_FRAME).getByRole("button")).toHaveText(["PCB"]);
  });

  test("uses the overhead still immediately with reduced motion", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 650 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mediaRequests = [];
    page.on("request", request => {
      if (BOARD_VIDEO.test(request.url()) || BOARD_ANGLE.test(request.url())) mediaRequests.push(request.url());
    });
    await page.goto("/");
    await settlePage(page);
    const video = page.locator(BOARD_SELECTOR);
    const poster = page.locator(BOARD_STILL);
    await expect.poll(() => poster.evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
    const posterBox = await poster.boundingBox();
    expect(posterBox.width / posterBox.height).toBeCloseTo(1.5, 2);
    expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
    await expect(page.locator(BOARD_FRAME).getByRole("button")).toHaveText(["PCB"]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await settlePage(page);
    await expect(video).toBeHidden();
    await expect(video).not.toHaveAttribute("src");
    expect(mediaRequests).toEqual([]);
  });

  for (const finish of ["during", "after"]) {
    test(`Back restores the overhead board after leaving ${finish} the animation`, async ({ page }) => {
      let videoRequests = 0;
      page.on("request", request => { if (BOARD_VIDEO.test(request.url())) videoRequests += 1; });
      await page.goto("/");
      const video = page.locator(BOARD_SELECTOR);
      await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(0.05);
      if (finish === "after") {
        await video.evaluate(el => { el.currentTime = el.duration - 0.2; });
        await expect(video).toHaveJSProperty("ended", true);
      }
      const firstVideo = await video.elementHandle();
      await page.locator(`#projects a[href="${LT83402_PROJECT_ROUTE}"]`).click();
      await expect(page).toHaveURL(LT83402_PROJECT_ROUTE);
      expect(await firstVideo.evaluate(el => [el.isConnected, el.paused, el.hasAttribute("src")])).toEqual([false, true, false]);
      const requestsBeforeBack = videoRequests;
      await page.goBack();
      await expect(page).toHaveURL(url => url.pathname === "/");
      await settlePage(page);
      await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
      await expect(page.locator(BOARD_FRAME).getByRole("button")).toHaveText(["PCB"]);
      await expect(video).not.toHaveAttribute("src");
      expect(videoRequests).toBe(requestsBeforeBack);
    });
  }

  test("switching Reduce Motion on during the move settles immediately", async ({ page }) => {
    await page.goto("/");
    const video = page.locator(BOARD_SELECTOR);
    await expect(video).toHaveAttribute("data-board-frame");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(video).not.toHaveAttribute("src");
    await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
    await expect(page.getByRole("button", { name: "PCB", exact: true })).toBeVisible();
  });

  test("autoplay permission and stalled loading cannot trap PCB access", async ({ page, context }) => {
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
    });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "PCB", exact: true })).toBeVisible();
    await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);

    const stalled = await context.newPage();
    let releaseRequest;
    const held = new Promise(resolve => { releaseRequest = resolve; });
    await stalled.route(BOARD_VIDEO, async route => { await held; await route.abort(); });
    try {
      await stalled.goto("/", { waitUntil: "domcontentloaded" });
      const pcb = stalled.getByRole("button", { name: "PCB", exact: true });
      await expect(pcb).toBeVisible();
      await pcb.click();
      await expect(stalled.getByRole("img", { name: /^Top copper layer/ })).toBeVisible();
    } finally {
      releaseRequest();
    }
  });

  test("recovers the official board link if the video cannot load", async ({ page }) => {
    await page.route(BOARD_VIDEO, route => route.abort());
    await page.goto("/");
    await expect(page.getByRole("link", { name: BOARD_SOURCE, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: PLAYBACK_LABEL, includeHidden: true })).toHaveCount(0);
    await expect(page.locator(BOARD_SELECTOR)).toBeHidden();
    await expect.poll(() => page.locator(BOARD_STILL).evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
  });

  test("keeps the last movie frame when the overhead still cannot load", async ({ page }) => {
    await page.route(BOARD_OVERHEAD, route => route.abort());
    await page.goto("/");
    const video = page.locator(BOARD_SELECTOR);
    await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(0.05);
    const stillFailed = page.waitForEvent("requestfailed", request => BOARD_OVERHEAD.test(request.url()));
    await video.evaluate(el => { el.currentTime = el.duration - 0.2; });
    await expect(video).toHaveJSProperty("ended", true);
    await stillFailed;
    await expect(video).toHaveAttribute("data-board-frame", "");
    await expect(page.getByRole("button", { name: "PCB", exact: true })).toBeVisible();
  });
});

test.describe("released PCB copper layers", () => {
  test.use({ hasTouch: true });

  test("shows the four registered layers and returns to Board with keyboard focus", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const mediaRequests = [];
    page.on("request", request => {
      if (COPPER_ASSET.test(request.url()) || BOARD_VIDEO.test(request.url())) mediaRequests.push(request.url());
    });
    await page.goto("/");
    await settlePage(page);
    const pcb = page.getByRole("button", { name: "PCB", exact: true });
    const board = page.getByRole("button", { name: "Board", exact: true });
    const group = page.getByRole("group", { name: "Copper layer" });
    const radio = name => group.getByRole("radio", { name, exact: true });
    const photo = page.locator(BOARD_STILL);
    await expect(pcb).toBeVisible();
    await expect(board).toBeHidden();
    await expect(group).toBeHidden();
    expect(mediaRequests).toEqual([]);
    await pcb.scrollIntoViewIfNeeded();
    const photoBox = await photo.boundingBox();
    const scrollY = await page.evaluate(() => window.scrollY);

    await pcb.press("Enter");
    await expect(radio("Top")).toBeChecked();
    await expect(radio("Top")).toBeFocused();
    await expect(group.getByRole("radio")).toHaveCount(4);
    await expect(pcb).toBeHidden();
    await expect(page.getByRole("button", { name: PLAYBACK_LABEL, includeHidden: true })).toHaveCount(0);
    const layers = [["Top", "top"], ["Inner 2", "inner-2"], ["Inner 3", "inner-3"], ["Bottom", "bottom"]];
    const buttonBox = await board.boundingBox();
    expect(buttonBox.width).toBeGreaterThanOrEqual(44);
    expect(buttonBox.height).toBeGreaterThanOrEqual(44);
    expect(await board.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBe(13);
    for (const [label] of layers) {
      const target = await radio(label).boundingBox();
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.y).toBeCloseTo(buttonBox.y, 0);
      expect(target.y).toBeGreaterThanOrEqual(photoBox.y + photoBox.height - 0.5);
    }

    for (const [label, file] of layers) {
      const choice = radio(label);
      if (label === "Inner 2") {
        await page.keyboard.press("ArrowRight");
        await expect(choice).toBeFocused();
        expect(await choice.evaluate(el => getComputedStyle(el.nextElementSibling).outlineStyle)).toBe("solid");
      }
      else if (label !== "Top") await choice.tap();
      await expect(choice).toBeChecked();
      expect(await choice.evaluate(input => {
        const marker = input.labels[0].querySelector(".home-hero__layer-marker");
        return marker?.getBoundingClientRect().width > 0 && marker.getAnimations().length === 0;
      })).toBe(true);
      const image = page.getByRole("img", { name: `${label} copper layer of the LT83402 evaluation board, viewed from above.` });
      await expect(image).toHaveAttribute("src", new RegExp(`lt83402-copper-${file}\\.webp$`));
      await expect.poll(() => image.evaluate(img => [img.naturalWidth, img.naturalHeight])).toEqual([960, 640]);
      expect(await image.boundingBox()).toEqual(photoBox);
      await expect(page.getByRole("img", { name: /^LT83402 evaluation board with a green PCB/ })).toHaveCount(0);
    }
    expect(mediaRequests.map(url => new URL(url).pathname.split("/").at(-1))).toEqual(layers.map(([, file]) => `lt83402-copper-${file}.webp`));

    await radio("Bottom").focus();
    await page.keyboard.press("Tab");
    await expect(board).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(radio("Bottom")).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(pcb).toBeFocused();
    await expect(group).toBeHidden();
    await expect(page.getByRole("img", { name: /^LT83402 evaluation board with a green PCB/ })).toBeVisible();
    await expect.poll(() => photo.evaluate(img => img.currentSrc)).toMatch(BOARD_OVERHEAD);
    await expect(page.locator(BOARD_FRAME).getByRole("button")).toHaveText(["PCB"]);
    await expect(page.locator(BOARD_SELECTOR)).not.toHaveAttribute("src");
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    expect((await pageOverflow(page)).scrollWidth).toBe(320);
  });

  test("soft Back remembers the copper view and never autoplays in it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const pcb = page.getByRole("button", { name: "PCB", exact: true });
    const radio = name => page.getByRole("radio", { name, exact: true });
    const board = page.getByRole("button", { name: "Board", exact: true });
    const video = page.locator(BOARD_SELECTOR);
    await pcb.tap();
    await radio("Inner 3").tap();
    await expect(page.locator(PCB_ART)).toHaveAttribute("src", /lt83402-copper-inner-3\.webp$/);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await settlePage(page);
    await expect(video).not.toHaveAttribute("src");

    await page.evaluate(() => { window.copperVisitMarker = true; });
    await page.locator(`#projects a[href="${LT83402_PROJECT_ROUTE}"]`).click();
    await expect(page).toHaveURL(LT83402_PROJECT_ROUTE);
    expect(await page.evaluate(() => window.copperVisitMarker)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(url => url.pathname === "/");
    await expect(page.locator(PCB_ART)).toHaveAttribute("src", /lt83402-copper-inner-3\.webp$/);
    await expect(radio("Inner 3")).toBeChecked();
    await expect(video).not.toHaveAttribute("src");
    await board.tap();
    await expect(pcb).toBeFocused();
    await expect(page.locator(BOARD_FRAME).getByRole("button")).toHaveText(["PCB"]);
    await expect(video).not.toHaveAttribute("src");
  });

  test("keeps the last valid image when copper requests finish late or fail", async ({ page }) => {
    const slowLayer = /lt83402-copper-inner-2\.webp$/;
    let notifySlowRequest;
    let releaseSlowRequest;
    const requested = new Promise(resolve => { notifySlowRequest = resolve; });
    const release = new Promise(resolve => { releaseSlowRequest = resolve; });
    await page.route(slowLayer, async route => {
      notifySlowRequest();
      await release;
      await route.continue();
    });
    await page.route(/lt83402-copper-inner-3\.webp$/, route => route.abort());
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "PCB", exact: true }).tap();

    const radio = name => page.getByRole("radio", { name, exact: true });
    const art = page.locator(PCB_ART);
    const copper = page.locator("[data-board-copper]");
    await expect(art).toHaveAttribute("src", /lt83402-copper-top\.webp$/);
    try {
      await radio("Inner 2").tap();
      await requested;
      await expect(copper).toHaveAttribute("aria-busy", "true");
      await expect(art).toHaveAttribute("src", /lt83402-copper-top\.webp$/);
      await radio("Bottom").tap();
      await expect(art).toHaveAttribute("src", /lt83402-copper-bottom\.webp$/);
      const slowResponse = page.waitForResponse(slowLayer);
      releaseSlowRequest();
      await (await slowResponse).finished();
      await settlePage(page);
      await expect(art).toHaveAttribute("src", /lt83402-copper-bottom\.webp$/);

      await radio("Inner 3").tap();
      await expect(page.getByRole("status")).toHaveText("Copper layer unavailable.");
      await expect(radio("Bottom")).toBeChecked();
      await expect(art).toHaveAttribute("src", /lt83402-copper-bottom\.webp$/);
      await expect(copper).not.toHaveAttribute("aria-busy");
    } finally {
      releaseSlowRequest();
    }
  });

  test("the assembled board stays opaque throughout the copper reveal", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const pcb = page.getByRole("button", { name: "PCB", exact: true });
    const board = page.getByRole("button", { name: "Board", exact: true });
    const overlay = page.locator("[data-board-copper]");
    await pcb.click();
    await expect(overlay).toHaveCSS("opacity", "1");
    await board.click();
    await expect(overlay).toHaveCSS("opacity", "0");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Sample a real transition halfway through, independent of browser frame scheduling.
    await overlay.evaluate(layer => {
      layer.addEventListener("transitionrun", () => {
        const fade = layer.getAnimations().find(animation => animation.transitionProperty === "opacity");
        fade.pause();
        fade.currentTime = fade.effect.getComputedTiming().duration / 2;
      }, { once: true });
    });
    await pcb.click();
    await expect.poll(() => overlay.evaluate(layer => layer.getAnimations()[0]?.playState)).toBe("paused");
    const opacity = await overlay.evaluate(layer => Number(getComputedStyle(layer).opacity));
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);
    await expect(page.locator(`${BOARD_FRAME} picture`)).toHaveCSS("opacity", "1");
    const paper = await page.locator("body").evaluate(body => getComputedStyle(body).backgroundColor);
    await expect(overlay).toHaveCSS("background-color", paper);
    await board.click();
    await expect(overlay).toHaveCSS("opacity", "0");
  });

  test("a new layer interrupts the selection marker and starts as soon as the artwork decodes", async ({ page }) => {
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      window.copperFades = [];
      window.selectionMoves = [];
      Element.prototype.animate = function (frames, options) {
        const animation = animate.call(this, frames, options);
        if (this.matches("[data-board-copper] img")) {
          animation.pause();
          animation.currentTime = 70;
          window.copperFades.push(animation);
        } else if (this.matches(".home-hero__layer-marker")) {
          animation.pause();
          animation.currentTime = options.duration / 2;
          window.selectionMoves.push(animation);
        }
        return animation;
      };
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "PCB", exact: true }).tap();
    const art = page.locator(PCB_ART);
    const copper = page.locator("[data-board-copper]");
    await expect(art).toHaveAttribute("src", /lt83402-copper-top\.webp$/);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await settlePage(page);

    await page.getByRole("radio", { name: "Inner 2", exact: true }).tap();
    const marker = page.locator(".home-hero__layer-marker");
    expect(await marker.evaluate(el => el.getBoundingClientRect().left < el.parentElement.getBoundingClientRect().left)).toBe(true);
    await expect(art).toHaveCount(2);
    await expect(art.first()).toHaveAttribute("aria-hidden", "true");
    const opacities = await art.evaluateAll(images => images.map(image => Number(getComputedStyle(image).opacity)));
    expect(opacities[0]).toBe(1);
    expect(opacities[1]).toBeGreaterThan(0);
    expect(opacities[1]).toBeLessThan(1);
    await expect(page.getByRole("img", { name: /copper layer of the LT83402/ })).toHaveCount(1);

    await page.getByRole("radio", { name: "Inner 3", exact: true }).tap();
    await expect(page.getByRole("img", { name: /^Inner 3 copper layer/ })).toBeVisible();
    await page.getByRole("radio", { name: "Bottom", exact: true }).tap();
    await expect(page.getByRole("img", { name: /^Bottom copper layer/ })).toBeVisible();
    await expect(copper).not.toHaveAttribute("aria-busy");
    expect(await page.evaluate(() => window.selectionMoves.map(motion => motion.playState))).toEqual(["idle", "idle", "paused"]);
    await page.evaluate(() => window.selectionMoves.at(-1).finish());
    expect(await marker.evaluate(el => Math.abs(el.getBoundingClientRect().left - el.parentElement.getBoundingClientRect().left))).toBeLessThan(1);
    await expect(art).toHaveCount(4);
    await expect(page.getByRole("img", { name: /copper layer of the LT83402/ })).toHaveCount(1);
    // Finishing an earlier animation must leave the most recent selection in front.
    await page.evaluate(() => window.copperFades[0].finish());
    await expect(art).toHaveCount(3);
    await expect(art.last()).toHaveAttribute("src", /lt83402-copper-bottom\.webp$/);

    await page.getByRole("button", { name: "Board", exact: true }).tap();
    await expect(page.getByRole("button", { name: "PCB", exact: true })).toBeFocused();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(art).toHaveCount(1);
    await expect(copper).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByRole("img", { name: /^LT83402 evaluation board with a green PCB/ })).toBeVisible();
    await expect(page.locator(BOARD_SELECTOR)).not.toHaveAttribute("src");
  });

  test("a layer that finishes after returning to Board cannot replace the overhead still", async ({ page }) => {
    const topAsset = /lt83402-copper-top\.webp$/;
    let recordRequest;
    let releaseRequest;
    const requested = new Promise(resolve => { recordRequest = resolve; });
    const release = new Promise(resolve => { releaseRequest = resolve; });
    await page.route(topAsset, async route => {
      recordRequest();
      await release;
      await route.continue();
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const pcb = page.getByRole("button", { name: "PCB", exact: true });
    const photo = page.getByRole("img", { name: /^LT83402 evaluation board with a green PCB/ });
    try {
      await pcb.tap();
      await requested;
      await expect(page.locator(BOARD_STILL)).toBeVisible();
      await expect(photo).toHaveCount(0);
      await page.getByRole("button", { name: "Board", exact: true }).tap();
      const response = page.waitForResponse(topAsset);
      releaseRequest();
      await (await response).finished();
      await settlePage(page);
      await expect(pcb).toBeFocused();
      await expect(page.getByRole("group", { name: "Copper layer" })).toBeHidden();
      await expect(page.locator(PCB_ART)).toHaveCount(0);
      await expect(photo).toBeVisible();
    } finally {
      releaseRequest();
    }
  });
});

test.describe("published display equations", () => {
  test.use({ javaScriptEnabled: false });

  test("native fractions fit a narrow article without JavaScript", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const [route, equationCount, fractionCount] of [
      [PIPELINE_PROJECT_ROUTE, 1, 1],
      ["/tools/buck-converter/", 3, 4]
    ]) {
      await page.goto(route);
      await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loaded");
      const equations = page.locator('math[display="block"]');
      await expect(equations).toHaveCount(equationCount);
      await expect(equations.locator("mfrac")).toHaveCount(fractionCount);
      for (const equation of await equations.all()) {
        await expect(equation).toBeVisible();
        const fits = await equation.evaluate((math) => {
          const box = math.parentElement.getBoundingClientRect();
          return [...math.children].every((term) => {
            const bounds = term.getBoundingClientRect();
            return bounds.left >= box.left - 1 && bounds.right <= box.right + 1;
          });
        });
        expect(fits, `${route} equation stays within the article column`).toBe(true);
      }
    }
  });
});

test.describe("LT83402 noise traces", () => {
  const originalPlot = /lt83402-rev1-p11-fig4-noise-load\.png$/;
  const measurements = ["0A 3.31µV RMS", "1A 3.32µV RMS", "2.5A 2.80µV RMS"];
  const plotSource = "https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11";

  test("selects the printed trace without changing the axes or the inspectable original", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(LT83402_PROJECT_ROUTE);
    await openDesignNotes(page);
    const figure = page.locator(".noise-figure");
    const group = figure.getByRole("group", { name: "Integrated noise (10Hz–100kHz)" });
    const choices = measurements.map(name => group.getByRole("button", { name, exact: true }));
    const image = figure.locator("img");
    const highlight = figure.locator("canvas");
    const reset = figure.getByRole("button", { name: "Show all" });
    await image.scrollIntoViewIfNeeded();
    await expect(choices[0]).toBeEnabled();
    await expect(highlight).toHaveCount(0);
    await expect(reset).toBeDisabled();

    // Sample the original legend, one plotted point per trace, a grid line and the white margin.
    const samples = [
      { at: [150, 73], trace: 0, original: [138, 43, 65], muted: 139 },
      { at: [150, 101], trace: 1, original: [71, 152, 199], muted: 183 },
      { at: [150, 130], trace: 2, original: [50, 115, 111], muted: 161 },
      { at: [250, 340], trace: 0, original: [129, 42, 61], muted: 137 },
      { at: [250, 350], trace: 1, original: [61, 151, 201], muted: 181 },
      { at: [530, 373], trace: 2, original: [39, 95, 84], muted: 149 },
      { at: [29, 243], original: [70, 67, 88] },
      { at: [204, 502], original: [126, 117, 100] },
      { at: [110, 300], original: [2, 2, 2] },
      { at: [5, 5], original: [255, 255, 255] },
    ];
    for (const [index, choice] of choices.entries()) {
      await choice.press("Space");
      await expect(choice).toHaveAttribute("aria-pressed", "true");
      await expect(group.locator('[aria-pressed="true"]')).toHaveCount(1);
      for (const readout of choices) await expect(readout).toBeVisible();
      const pixels = await highlight.evaluate((canvas, points) => {
        const context = canvas.getContext("2d");
        return points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]);
      }, samples.map(sample => sample.at));
      expect(pixels).toEqual(samples.map(({ trace, original, muted }) =>
        trace === undefined || trace === index ? [...original, 255] : [muted, muted, muted, 255]));
      expect(await highlight.boundingBox()).toEqual(await image.boundingBox());
    }

    const inspect = figure.getByRole("button", { name: "Inspect figure: Output noise density" });
    await inspect.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Figure inspector" });
    await expect(dialog.locator("img")).toHaveAttribute("src", originalPlot);
    await expect(dialog.locator("img")).toBeVisible();
    await expect(dialog.locator("canvas")).toHaveCount(0);
    await expect(dialog.getByRole("link", { name: "Rev. 1, Figure 4" })).toHaveAttribute("href", plotSource);
    await page.keyboard.press("Escape");
    await expect(inspect).toBeFocused();

    await choices[2].press("Enter");
    await expect(highlight).toBeHidden();
    await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
    await choices[1].press("Space");
    await reset.press("Enter");
    await expect(highlight).toBeHidden();
    await expect(image).toBeVisible();
    await expect(choices[1]).toBeFocused();
    await expect(figure.getByRole("status")).toHaveText("Showing all three load traces.");
  });

  test.describe("touch input", () => {
    test.use({ hasTouch: true });

    test("restores the selected trace on soft Back and keeps a fresh entry unfiltered", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 780 });
      await page.goto(LT83402_PROJECT_ROUTE);
      await openDesignNotes(page);
      const figure = page.locator(".noise-figure");
      const selected = figure.getByRole("button", { name: measurements[2] });
      await figure.locator("img").scrollIntoViewIfNeeded();
      await selected.tap();
      await expect(selected).toHaveAttribute("aria-pressed", "true");
      const targets = await figure.locator(".noise-figure__choice, .noise-figure__reset").evaluateAll(buttons =>
        buttons.map(button => [button.getBoundingClientRect().width, button.getBoundingClientRect().height]));
      expect(targets).toHaveLength(4);
      for (const [width, height] of targets) {
        expect(width).toBeGreaterThanOrEqual(44);
        expect(height).toBeGreaterThanOrEqual(44);
      }
      expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);

      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(figure).not.toBeInViewport();
      await page.getByRole("link", { name: "Vasu Gupta", exact: true }).tap();
      await expect(page.getByRole("heading", { level: 1, name: "Analog and power IC design" })).toBeVisible();
      await expect(figure).toHaveCount(0);
      await page.goBack();
      await expect(selected).toHaveAttribute("aria-pressed", "true");
      await expect(figure.getByRole("status")).toHaveText("2.5A load trace emphasized.");
      await expect(figure.locator("canvas")).toHaveCount(0);
      await figure.locator("img").scrollIntoViewIfNeeded();
      await expect(figure.locator("canvas")).toBeVisible();
      await page.goForward();
      await expect(page.getByRole("heading", { level: 1, name: "Analog and power IC design" })).toBeVisible();
      await expect(figure).toHaveCount(0);

      await page.getByRole("link", { name: "LT83402: 42V Low-Noise Buck Regulator", exact: true }).tap();
      await openDesignNotes(page);
      await expect(selected).toHaveAttribute("aria-pressed", "false");
      await expect(figure.locator("canvas")).toHaveCount(0);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await figure.locator("img").scrollIntoViewIfNeeded();
      await selected.tap();
      await expect(figure.locator("canvas")).toBeVisible();
      await expect(selected).toHaveCSS("transition-duration", "0s");

      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await page.evaluate(() => document.fonts.ready);
      const bandFits = await figure.locator(".noise-figure__band").evaluate(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        const toolbar = label.closest(".noise-figure__toolbar").getBoundingClientRect();
        return range.getClientRects().length === 1 && range.getBoundingClientRect().right <= toolbar.right;
      });
      expect(bandFits).toBe(true);
      expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("a bookmark exposes the original chart, three readings, and ADI credit", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 780 });
      await page.goto(`${LT83402_PROJECT_ROUTE}#noise-across-load`);
      const figure = page.locator("#noise-across-load");
      const toolbar = figure.locator(".noise-figure__toolbar");
      await expect(toolbar).toBeInViewport();
      await expect.poll(() => toolbar.evaluate(element =>
        element.getBoundingClientRect().top - document.querySelector(".site-header").getBoundingClientRect().bottom
      )).toBeGreaterThanOrEqual(0);
      for (const name of measurements) {
        const reading = figure.getByRole("button", { name, exact: true });
        await expect(reading).toBeVisible();
        await expect(reading).toBeDisabled();
      }
      const image = figure.locator("img");
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute("src", originalPlot);
      await image.evaluate(element => element.decode());
      await expect(image).toBeVisible();
      await expect(figure.getByRole("link", { name: "Rev. 1, Figure 4" })).toHaveAttribute("href", plotSource);
      await expect(figure.getByRole("button", { name: "Show all" })).toHaveCount(0);
      await expect(figure.locator("canvas")).toHaveCount(0);
    });
  });

  test("leaves the original usable if canvas readback is blocked", async ({ page }) => {
    await page.addInitScript(() => {
      CanvasRenderingContext2D.prototype.getImageData = () => { throw new Error("Readback blocked"); };
    });
    await page.goto(LT83402_PROJECT_ROUTE);
    await openDesignNotes(page);
    const figure = page.locator(".noise-figure");
    const choice = figure.getByRole("button", { name: measurements[0] });
    await figure.locator("img").scrollIntoViewIfNeeded();
    await expect(choice).toBeEnabled();
    await choice.press("Enter");
    await expect(choice).toBeDisabled();
    await expect(figure.getByRole("status")).toHaveText("Trace selection unavailable. Showing all three load traces.");
    await expect(figure.locator("canvas")).toHaveCount(0);
    await expect(figure.locator("img")).toBeVisible();
    await expect(figure.getByRole("button", { name: "Inspect figure: Output noise density" })).toBeFocused();
  });
});

test.describe("project figure inspector", () => {
  test("LT83402 figures preserve public sources and the comparison keeps its conditions", async ({ page }) => {
    // Sum the capacitors on VOUT in LT83402 Figure 59 and LT83205 Figure 60.
    const lt83402OutputUF = 4 * 22;
    const lt83205OutputUF = 2 * 2.2 + 10 + 22 + 47 + 100;
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(LT83402_PROJECT_ROUTE);
      await settlePage(page);
      await openDesignNotes(page);
      await expect(page.locator("h1")).toHaveText("LT83402: 42V Low-Noise Buck Regulator");
      await expect(page.locator(".project-facts")).toHaveCount(0);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://vgmos.github.io/assets/projects/lt83402/lt83402-package.png");
      const triggers = page.locator("[data-figure-inspect]");
      await expect(triggers).toHaveCount(5);
      const extraPlots = page.locator("#noise-data");
      if ((await extraPlots.getAttribute("open")) === null) await extraPlots.locator("summary").press("Enter");
      await expect(extraPlots).toHaveAttribute("open", "");
      const figureSources = [
        ...[38, 11, 16].map(number => `https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=${number}`),
        "https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11",
        "https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16",
      ];
      for (const [index, sourceURL] of figureSources.entries()) {
        const trigger = triggers.nth(index);
        const source = await trigger.locator("img").getAttribute("src");
        await trigger.focus();
        await expect(trigger).toBeFocused();
        await expect(trigger.locator(".figure-inspect__hint")).toHaveText("Inspect figure");
        const clearance = await trigger.evaluate(element => {
          const stage = element.querySelector(".figure-inspect__stage").getBoundingClientRect();
          const hint = element.querySelector(".figure-inspect__hint").getBoundingClientRect();
          return { gap: hint.top - stage.bottom, height: hint.height, right: hint.right - stage.right };
        });
        expect(clearance.gap, "Inspection control must sit cleanly below the figure frame").toBeGreaterThanOrEqual(7.5);
        expect(clearance.height).toBeGreaterThanOrEqual(44);
        expect(clearance.right).toBeLessThanOrEqual(0.5);
        await page.keyboard.press("Enter");
        const dialog = page.locator("[data-figure-inspector]");
        await expect(dialog).toBeVisible();
        await expect(dialog.locator("img")).toHaveAttribute("src", source);
        await expect(dialog.locator("[data-figure-inspector-caption] a")).toHaveAttribute("href", sourceURL);
        await page.keyboard.press("Shift+Tab");
        expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
      }
      const comparison = page.getByRole("region", { name: "LT83402 and LT83205 integrated noise with 2MHz switching" });
      await expect(comparison.getByRole("columnheader")).toHaveCount(3);
      for (const row of [
        "Noise at 0A 3.31µV RMS 4.42µV RMS",
        "Noise at 1A 3.32µV RMS 4.51µV RMS",
        "Noise at rated load 2.80µV RMS at 2.5A 5.64µV RMS at 5A",
        "Input voltage 12V 12V",
        "Output voltage 3.3V 1V",
        "Switching frequency 2MHz 2MHz",
        "Inductance 2.2µH 0.47µH",
        `Nominal output capacitance ${lt83402OutputUF}µF ${lt83205OutputUF}µF`,
        "SET capacitor 1µF 2.2µF",
        "Compensation RC 1kΩ 1.82kΩ",
        "Compensation CC 4.7nF 2.2nF",
      ]) await expect(comparison.getByRole("row", { name: row, exact: true })).toBeVisible();
      await expect(page.locator("#bench-comp-note")).toContainText(`${lt83205OutputUF}µF`);
      await expect(comparison).not.toContainText("1.93");
      await expect(comparison).not.toContainText("6MHz");
      await expect(page.locator(".project-body")).toContainText("Even at 1A, the two measurements compare a 3.3V output with a 1V output");
      await expect(page.locator(".project-body")).toContainText("neither figure specifies switching frequency");
      expect(await comparison.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expect(page.locator("#noise-comparison-hint")).toBeHidden();
      expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(width + 1);
    }
  });

  test("preserves figure content, traps focus, closes with Escape, and restores focus", async ({ page }) => {
    await page.goto(SAR_PROJECT, { waitUntil: "domcontentloaded" });
    await settlePage(page);

    const triggers = page.locator("[data-figure-inspect]");
    await expect(triggers).toHaveCount(2);
    const trigger = triggers.first();
    const sourceImage = trigger.locator("img");
    const sourceAlt = await sourceImage.getAttribute("alt");
    const sourceSrc = await sourceImage.getAttribute("src");
    await trigger.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    await expect(trigger).toHaveAccessibleName("Inspect figure: Gain tolerance");
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.locator("[data-figure-inspector]");
    const close = page.locator("[data-figure-inspector-close]");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("open", "");
    await expect(dialog).toHaveAttribute("aria-labelledby", "figure-inspector-title");
    expect(await dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
    await expect(close).toBeFocused();
    await expect(dialog.locator("[data-figure-inspector-image]")).toHaveAttribute("alt", sourceAlt);
    await expect(dialog.locator("[data-figure-inspector-image]")).toHaveAttribute("src", sourceSrc);
    await expect(dialog.locator("[data-figure-inspector-caption]")).toContainText("Gain tolerance");
    await expect(dialog).toHaveAttribute("data-figure-inspector-state", "open");

    for (let index = 0; index < 3; index += 1) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    }

    const axe = await new AxeBuilder({ page }).include("[data-figure-inspector]").analyze();
    const severe = axe.violations.filter((violation) => ["critical", "serious"].includes(violation.impact));
    expect(severe).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);

    await trigger.click();
    await expect(dialog).toBeVisible();
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator(".figure-inspector__flight")).toHaveCount(0);
  });

  test.describe("touch figure inspection", () => {
    test.use({ hasTouch: true });

    test("fits a small phone and keeps the source credit reachable", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto("/projects/georgia-tech-led-driver-dimming/", { waitUntil: "domcontentloaded" });
      await settlePage(page);

      await page.locator("#driver-details > summary").tap();
      const trigger = page.getByRole("button", { name: /Inspect figure: Fig\. 13\. Power loss at equal light output/ });
      const figure = page.locator("figure.source-figure").filter({ has: trigger });
      const source = figure.getByRole("link", { name: "IECON 2021", exact: true });
      const sourceUrl = await source.getAttribute("href");
      expect(sourceUrl).toMatch(/iecon21dim\.pdf#page=3$/);
      await trigger.locator(".figure-inspect__hint").tap();

      const dialog = page.getByRole("dialog", { name: "Figure inspector" });
      const close = dialog.getByRole("button", { name: "Close figure inspector" });
      await expect(dialog).toHaveAttribute("data-figure-inspector-state", "open");
      await dialog.locator("[data-figure-inspector-image]").evaluate(image => image.decode());
      const geometry = await dialog.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const closeRect = element.querySelector("[data-figure-inspector-close]").getBoundingClientRect();
        const imageRect = element.querySelector("[data-figure-inspector-image]").getBoundingClientRect();
        return {
          fits: bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight,
          closeWidth: closeRect.width,
          closeHeight: closeRect.height,
          imageWidth: imageRect.width
        };
      });
      expect(geometry.fits).toBe(true);
      expect(geometry.closeWidth).toBeGreaterThanOrEqual(44);
      expect(geometry.closeHeight).toBeGreaterThanOrEqual(44);
      expect(geometry.imageWidth).toBeGreaterThan(0);
      const overflow = await pageOverflow(page);
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

      const credit = dialog.getByRole("link", { name: "IECON 2021", exact: true });
      await expect(credit).toHaveAttribute("href", sourceUrl);
      await page.keyboard.press("Shift+Tab");
      await expect(credit).toBeFocused();
      await expect(credit).toBeInViewport();
      await close.tap();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  });

  test("soft navigation keeps the LT83402 metadata and inspector with the article", async ({ page }) => {
    const readMetadata = () => page.evaluate(() => ({
      title: document.title,
      structuredData: JSON.parse(document.querySelector("head script[type='application/ld+json']").textContent),
      previewDetails: [...document.querySelectorAll("meta[property^='og:image:'], meta[name='twitter:image:alt']")]
        .map(meta => meta.content),
      preview: document.querySelector("meta[property='og:image']").content,
      twitterImage: document.querySelector("meta[property='twitter:image']").content,
      published: document.querySelector("meta[property='article:published_time']")?.content ?? null
    }));
    await page.goto(LT83402_PROJECT_ROUTE);
    const articleMetadata = await readMetadata();
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settlePage(page);
    const homeMetadata = await readMetadata();
    expect(homeMetadata.title).toBe("Vasu Gupta | Analog and power IC design");
    expect(homeMetadata.preview).toBe(homeMetadata.twitterImage);
    expect(homeMetadata.previewDetails).toEqual(expect.arrayContaining(["1200", "630", expect.stringContaining("LT83402")]));
    expect(articleMetadata.previewDetails).toEqual([]);
    const dialog = page.locator("dialog[data-figure-inspector]");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(INSPECTOR_TEMPLATE)).toHaveCount(0);
    await page.getByRole("link", { name: "LT83402: 42V Low-Noise Buck Regulator", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === LT83402_PROJECT_ROUTE);
    await openDesignNotes(page);

    const triggers = page.locator("[data-figure-inspect]");
    await expect(triggers).toHaveCount(5);
    await expect(page.locator("#package").getByRole("button", { name: "Underside" })).toBeVisible();
    expect(await readMetadata()).toEqual(articleMetadata);
    await expect(dialog).toHaveCount(1);
    await expect(page.locator(INSPECTOR_TEMPLATE)).toHaveCount(1);
    await triggers.first().click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-describedby", "figure-inspector-caption");

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(INSPECTOR_TEMPLATE)).toHaveCount(0);
    await expect(page.locator("body > main.page-content")).toBeFocused();
    expect(await readMetadata()).toEqual(homeMetadata);

    await page.goForward();
    await expect(page).toHaveURL((url) => url.pathname === LT83402_PROJECT_ROUTE);
    await expect(triggers).toHaveCount(5);
    await expect(page.locator("#package").getByRole("button", { name: "Underside" })).toBeVisible();
    await triggers.first().click();
    await page.locator("[data-figure-inspector-close]").click();
    await page.goBack();

    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(INSPECTOR_TEMPLATE)).toHaveCount(0);
  });

  test("reduced motion opens and closes without transient flight layers", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(SAR_PROJECT, { waitUntil: "domcontentloaded" });
    await settlePage(page);

    const triggers = page.locator("[data-figure-inspect]");
    await expect(triggers).toHaveCount(2);
    const trigger = triggers.first();
    await trigger.click();

    const dialog = page.locator("[data-figure-inspector]");
    await expect(dialog).toHaveAttribute("data-figure-inspector-state", "open");
    await expect(page.locator(".figure-inspector__flight")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
  });
});
