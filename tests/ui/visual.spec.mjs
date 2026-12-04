import { test, expect } from "./fixtures.mjs";
import { CRITICAL_VISUAL_ROUTES, settleVisualPage } from "./site.mjs";

const VISUAL_VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 }
];

test.describe("approved Chromium visual baselines", () => {
  test.skip(
    process.env.PLAYWRIGHT_LIVE === "1",
    "Live audits collect failure screenshots but compare approved visual baselines only in local and PR builds."
  );

  for (const route of CRITICAL_VISUAL_ROUTES) {
    for (const viewport of VISUAL_VIEWPORTS) {
      test(`${route.name} is visually stable at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(route.path, { waitUntil: "domcontentloaded" });
        await settleVisualPage(page);

        await expect(page).toHaveScreenshot(`${route.name}-light-${viewport.name}.png`, {
          fullPage: true
        });
      });
    }
  }

  for (const viewport of VISUAL_VIEWPORTS) {
    test(`the inline copper view is visually stable at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await settleVisualPage(page);

      await page.getByRole("button", { name: "PCB", exact: true }).click();
      await page.getByRole("radio", { name: "Inner 3", exact: true }).check();
      const layer = page.getByRole("img", { name: /Inner 3 copper layer/ });
      await expect(layer).toBeVisible();
      await layer.evaluate((image) => image.decode());
      await page.mouse.move(0, 0);

      await expect(page.locator(".home-hero")).toHaveScreenshot(`home-copper-${viewport.name}.png`);
    });
  }
});

test.describe("approved figure-inspector visual baselines", () => {
  test.skip(
    process.env.PLAYWRIGHT_LIVE === "1",
    "Live audits collect failure screenshots but compare approved visual baselines only in local and PR builds."
  );

  for (const viewport of VISUAL_VIEWPORTS) {
    test(`the figure inspector is visually stable at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/projects/georgia-tech-noise-shaping-sar-adc/", { waitUntil: "domcontentloaded" });
      await settleVisualPage(page);

      const triggers = page.locator("[data-figure-inspect]");
      await expect(triggers).toHaveCount(2);
      await triggers.first().click();
      await expect(page.locator("[data-figure-inspector]")).toHaveAttribute("data-figure-inspector-state", "open");

      await expect(page).toHaveScreenshot(`figure-inspector-light-${viewport.name}.png`, {
        fullPage: false
      });
    });
  }
});
