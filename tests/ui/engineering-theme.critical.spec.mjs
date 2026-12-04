import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PNG } from "playwright-core/lib/utilsBundle";
import { test, expect } from "./fixtures.mjs";
import {
  BUCK_LOSS_V2_ROUTE,
  LT83402_PROJECT_ROUTE,
  pageOverflow,
  settleVisualPage,
  LOSS_TOOL_SERVED,
} from "./site.mjs";

const pages = [
  ["home", "/"],
  ["about", "/about/"],
  ["project", "/projects/georgia-tech-noise-shaping-sar-adc/"],
  ["led", "/projects/georgia-tech-led-driver-dimming/"],
  ["y-flash", "/projects/technion-y-flash/"],
  ["op-amp", "/projects/bits-gmid-op-amp/"],
  ["ceeri", "/projects/bits-ceeri-image-processing/"],
  ["lt83402", LT83402_PROJECT_ROUTE],
  ["converter", "/tools/buck-converter/"],
  ["loss-entry", "/tools/buck-losses/"],
  ["loss-workspace", BUCK_LOSS_V2_ROUTE],
].filter(([, route]) => LOSS_TOOL_SERVED || !route.startsWith("/tools/buck-losses/"));

test("the homepage index keeps institution context and places publication links responsively", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await settleVisualPage(page);
  const index = page.getByRole("region", { name: "Projects", exact: true });
  const heading = index.getByRole("heading", { name: "Projects", exact: true });
  await expect(heading).toHaveCSS("position", "absolute");
  await expect(heading).toHaveCSS("height", "1px");
  await expect(index.locator(".list-item .item-meta")).toHaveText([
    "Analog Devices",
    "Georgia Tech",
    "Georgia Tech",
    "Technion",
    "BITS Pilani",
    "BITS Pilani / CSIR-CEERI",
    "Ideal-component model",
  ]);

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await index.evaluate((section) => {
      const hero = document.querySelector(".home-hero").getBoundingClientRect();
      const list = section.querySelector(".item-list");
      const rows = [...list.querySelectorAll(".list-item")];
      const publicationPositions = [...list.querySelectorAll(".project-publications")].map((citations) => {
        const group = citations.getBoundingClientRect();
        const title = citations.closest(".list-item").querySelector("h3").getBoundingClientRect();
        return {
          besideTitle: group.left >= title.right && group.top < title.bottom,
          belowTitle: group.top >= title.bottom,
        };
      });
      return {
        firstRowGap: rows[0].getBoundingClientRect().top - hero.bottom,
        listBorder: getComputedStyle(list).borderTopWidth,
        mobileOrder: rows.every((row) => row.querySelector(".item-meta").getBoundingClientRect().bottom
          <= row.querySelector("h3").getBoundingClientRect().top),
        publicationPositions,
      };
    });
    expect(Math.abs(layout.firstRowGap), `${width}px homepage index gap`).toBeLessThan(1);
    expect(layout.listBorder).toBe("0px");
    if (width <= 390) expect(layout.mobileOrder).toBe(true);
    expect(layout.publicationPositions).toHaveLength(3);
    for (const position of layout.publicationPositions) {
      expect(width <= 390 ? position.belowTitle : position.besideTitle).toBe(true);
    }
  }

  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  const zoomed = await pageOverflow(page);
  expect(zoomed.scrollWidth, `320px with enlarged text: ${JSON.stringify(zoomed.offenders)}`).toBeLessThanOrEqual(321);
  for (const date of await index.locator(".project-publications time").all()) {
    const lines = await date.evaluate((time) => {
      const text = document.createRange();
      text.selectNodeContents(time);
      return text.getClientRects().length;
    });
    expect(lines).toBe(1);
  }

  await page.goto("/projects/technion-y-flash/");
  await expect(page.locator(".project-header .eyebrow")).toHaveText("Technion · 2018–2020 · Nature Electronics 2019, DATE 2020");
});

for (const [systemPreference, widths] of [["light", [1440, 768, 320]], ["dark", [1000, 390, 640]]]) {
  for (const width of widths) {
    test(`engineering typography at ${width}px with a ${systemPreference} system preference`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: width === 640 ? 450 : 900 });
      await page.emulateMedia({ colorScheme: systemPreference });
      const fonts = [];
      page.on("request", (request) => {
        if (request.resourceType() === "font") fonts.push(request.url());
      });
      for (const [name, route] of pages) {
        await page.goto(route);
        await settleVisualPage(page);
        await expect(page.locator("html")).toHaveCSS("color-scheme", /^(only light|light( only)?)$/);
        if (name === "converter") {
          await expect(page.locator(".bc-schematic-reference a")).toHaveCSS("text-decoration-line", "underline");
        }
        if (name === "op-amp") {
          await expect(page.locator("h1")).toHaveText("gm/ID Op-Amp Sizing");
          await expect(page.locator("h1 var")).toHaveCount(2);
          await expect(page.locator(".project-body")).toContainText("sized a single-stage OTA");
        }
        if (name === "project") {
          await expect(page.locator(".project-body em").filter({ hasText: /^up$/ })).toHaveCSS("font-style", "italic");
        }
        const styles = await page.evaluate(() => {
          const style = (element) => {
            const s = getComputedStyle(element);
            return {
              family: s.fontFamily,
              size: s.fontSize,
              line: s.lineHeight,
              weight: s.fontWeight,
              numbers: s.fontVariantNumeric,
            };
          };
          const visible = (selector) =>
            [...document.querySelectorAll(selector)].filter(
              (el) => el.getClientRects().length,
            );
          return {
            heading: style(document.querySelector("h1")),
            navigation: visible(".site-nav .page-link").map(style),
            entries: visible("#projects .list-item h3").map(style),
            reading: visible(".post-content").map(style),
            metadata: visible(".item-meta, .project-publications, .post-meta").map(style),
            captions: visible(".source-figure figcaption").map(style),
            inputs: visible(
              'input[type="number"], input[type="text"], select',
            ).map(style),
            metrics: visible(
              ".bc-v, .blx-efficiency-value, .blx-summary-metric strong",
            ).map(style),
            equations: visible(".bc-equation, .project-equation").map((el) => ({
              family: style(el.querySelector("math")).family,
              overflow: el.scrollWidth - el.clientWidth,
            })),
            slantedSymbols: visible("var, var + :is(sub, sup), .math-inline, svg text")
              .filter((el) => getComputedStyle(el).fontStyle !== "normal")
              .map((el) => el.textContent),
            codeFamilies: [...new Set(visible(".post-content code, .post-content pre, .project-body code, .project-body pre")
              .filter((el) => [...el.childNodes].some((node) =>
                node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
              .map((el) => getComputedStyle(el).fontFamily))],
          };
        });
        const pageTitleSize = width <= 700 ? 31 : 38;
        expect(styles.heading, `${name} heading`).toMatchObject({
          size: `${pageTitleSize}px`,
          weight: "400",
        });
        expect(styles.heading.family).toContain("STIX Two Text");
        expect(parseFloat(styles.heading.line)).toBeCloseTo(pageTitleSize * (name === "home" ? 1.12 : 1.14), 1);
        for (const s of styles.navigation) {
          expect(s.family).toContain("Inter");
          expect(s.size).toBe("13.5px");
        }
        if (name === "home") expect(styles.entries).toHaveLength(7);
        for (const s of styles.entries) {
          const size = width <= 700 ? 18 : 19;
          expect(s).toMatchObject({
            size: `${size}px`,
            weight: "400",
          });
          expect(s.family).toContain("STIX Two Text");
          expect(parseFloat(s.line)).toBeCloseTo(size * 1.35, 1);
        }
        for (const s of styles.reading) {
          expect(s.family).toContain("STIX Two Text");
          expect(s.size).toBe(width <= 700 ? "18.5px" : "19px");
          expect(parseFloat(s.line)).toBeCloseTo(width <= 700 ? 30.34 : 31.54, 1);
        }
        for (const s of styles.metadata) {
          expect(s).toMatchObject({
            size: "13px",
            line: "19px",
            weight: "400",
          });
          expect(s.family).toContain("Inter");
        }
        for (const s of styles.captions) expect(s.family).toContain("Inter");
        for (const s of styles.inputs) {
          expect(s.size, `${name} input`).toBe("16px");
          expect(s.family).toContain("Inter");
        }
        for (const s of styles.equations) {
          expect(s.family).toContain("STIX Two Math");
          expect(s.overflow, `${name} equation`).toBeLessThanOrEqual(1);
        }
        expect(styles.slantedSymbols, `${name} technical symbols and chart labels`).toEqual([]);
        for (const s of styles.metrics)
          expect(s.numbers, `${name} numeric alignment`).toContain(
            "tabular-nums",
          );
        if (name === "loss-workspace") {
          const result = page.locator(".blx-primary-result");
          const value = result.locator(".blx-efficiency-value");
          await expect(value.locator(".blx-term-trigger")).toHaveCSS("font-size", "13px");
          const valueBox = await value.boundingBox();
          const metricsBox = await result.locator(".blx-summary-metrics").boundingBox();
          expect(valueBox.y + valueBox.height).toBeLessThanOrEqual(metricsBox.y);
          for (const metric of await result.locator(".blx-summary-metric strong").all()) {
            await expect(metric).toHaveCSS("white-space", "nowrap");
            const box = await metric.boundingBox();
            expect(box.height).toBeLessThanOrEqual(28);
            expect(box.x + box.width).toBeLessThanOrEqual(metricsBox.x + metricsBox.width + 1);
          }
          if (process.env.THEME_REVIEW_DIR && width <= 390) {
            await mkdir(process.env.THEME_REVIEW_DIR, { recursive: true });
            await result.screenshot({path: path.join(process.env.THEME_REVIEW_DIR,
              `${testInfo.project.name}-loss-summary-${width}.png`)});
          }
        }
        for (const family of styles.codeFamilies)
          expect(family, `${name} uses system monospace for code tokens`).toContain("monospace");
        const overflow = await pageOverflow(page);
        expect(
          overflow.scrollWidth,
          `${name}: ${JSON.stringify(overflow.offenders)}`,
        ).toBeLessThanOrEqual(width + 1);
        // Optional review captures never replace expected screenshots.
        if (
          process.env.THEME_REVIEW_DIR &&
          [1440, 1000, 390, 320].includes(width)
        ) {
          const dir = path.resolve(process.env.THEME_REVIEW_DIR);
          await mkdir(dir, { recursive: true });
          await page.evaluate(() => {
            document.activeElement?.blur();
            document.querySelectorAll(".project-table").forEach(table => { table.scrollLeft = 0; });
            window.scrollTo({ top: 0, behavior: "instant" });
          });
          await page.screenshot({
            path: path.join(
              dir,
              `${testInfo.project.name}-${name}-${width}.png`,
            ),
            fullPage: true,
            animations: "disabled",
          });
        }
      }
      const fontPaths = fonts.map((request) => {
        const url = new URL(request);
        expect(url.origin, "fonts are self-hosted").toBe(new URL(page.url()).origin);
        return url.pathname;
      });
      for (const font of ["STIXTwoText-Variable", "InterVariable", "STIXTwoMath-Regular"]) {
        expect(fontPaths.some((pathname) => pathname.endsWith(`/assets/fonts/${font}.woff2`)), `${font} loaded`).toBe(true);
      }
    });
  }
}

test.describe("native engineering notation", () => {
  test.use({ javaScriptEnabled: false });

  test("single-letter MathML identifiers remain upright and equations fit on narrow screens", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    for (const [route, equationCount] of [["/projects/bits-gmid-op-amp/", 1], ["/tools/buck-converter/", 3]]) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const equations = page.locator('math[display="block"]');
      await expect(equations).toHaveCount(equationCount);
      const identifiers = equations.locator("mi");
      expect(await identifiers.count()).toBeGreaterThan(5);
      const styledIdentifiers = await identifiers.evaluateAll((tokens) => tokens.map((token) => {
        const style = getComputedStyle(token);
        return { mode: token.getAttribute("mathvariant"), fontStyle: style.fontStyle, transform: style.textTransform };
      }));
      for (const identifier of styledIdentifiers) {
        expect(identifier, route).toEqual({ mode: "normal", fontStyle: "normal", transform: "none" });
      }
      expect(await equations.locator("mfrac").count()).toBeGreaterThan(0);
      for (const equation of await equations.all()) {
        const overflow = await equation.evaluate((math) => math.parentElement.scrollWidth - math.parentElement.clientWidth);
        expect(overflow, route).toBeLessThanOrEqual(1);
      }
    }
  });
});

test("the homepage and calculator keep their light appearance with a saved dark preference", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/tools/buck-converter/"]) {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto(route);
    await page.evaluate(() => localStorage.removeItem("vgmos-theme"));
    await page.reload();
    await settleVisualPage(page);
    const reference = PNG.sync.read(await page.screenshot({ animations: "disabled" }));

    await page.evaluate(() => localStorage.setItem("vgmos-theme", "dark"));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await settleVisualPage(page);
    const withLegacyPreference = PNG.sync.read(await page.screenshot({ animations: "disabled" }));
    expect([withLegacyPreference.width, withLegacyPreference.height]).toEqual([reference.width, reference.height]);

    // Chromium may round a few antialiased border pixels by one level after a reload.
    let largestChannelDelta = 0;
    let totalChannelDelta = 0;
    for (let i = 0; i < reference.data.length; i += 1) {
      const delta = Math.abs(reference.data[i] - withLegacyPreference.data[i]);
      largestChannelDelta = Math.max(largestChannelDelta, delta);
      totalChannelDelta += delta;
    }
    expect(largestChannelDelta, route).toBeLessThanOrEqual(1);
    expect(totalChannelDelta, route).toBeLessThanOrEqual(24);
    await expect(page.locator("html")).toHaveCSS("color-scheme", /^(only light|light( only)?)$/);
    await expect(page.getByRole("button", { name: /switch to .* mode/i })).toHaveCount(0);
  }
});

test("classic scrollbars do not reserve inline space in article tables", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/projects/georgia-tech-noise-shaping-sar-adc/", "/projects/bits-ceeri-image-processing/"]) {
      await page.goto(route);
      await settleVisualPage(page);
      // A non-overlay scrollbar reproduces the CI runner's reserved gutter.
      await page.addStyleTag({ content: ".project-table::-webkit-scrollbar { width: 15px; height: 15px; }" });
      for (const table of await page.locator(".project-table").all()) {
        const size = await table.evaluate(el => ({
          width: el.getBoundingClientRect().width,
          available: el.clientWidth,
          content: el.scrollWidth,
        }));
        expect(size.available).toBeCloseTo(size.width, 0);
        if (size.content > size.available + 1) {
          await table.focus();
          await table.press("ArrowRight");
          await expect.poll(() => table.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
        }
      }
      expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("forced colors retain visible controls, content and keyboard focus", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/tools/buck-converter/", ...(LOSS_TOOL_SERVED ? [BUCK_LOSS_V2_ROUTE] : [])]) {
    await page.goto(route);
    await settleVisualPage(page);
    const projects = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Projects" });
    await projects.focus();
    expect(
      await projects.evaluate((el) => getComputedStyle(el).outlineStyle),
    ).not.toBe("none");
    await expect(page.locator("h1")).toBeVisible();
    expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(391);
  }
});
