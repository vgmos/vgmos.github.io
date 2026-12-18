import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE, settlePage } from "./site.mjs";

const sar = "/projects/georgia-tech-noise-shaping-sar-adc/";

test("direct links reveal the original article section inside its folded material", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, id] of [
    [LT83402_PROJECT_ROUTE, "lt83205-noise-spectrum"],
    ["/projects/georgia-tech-led-driver-dimming/", "where-energy-goes-in-each-dimming-method"],
    [sar, "results"],
    ["/projects/technion-y-flash/", "bringing-the-device-into-cadence"],
  ]) {
    await page.goto(path);
    await settlePage(page);
    const settings = page.locator(".project-settings");
    await expect(settings).not.toHaveAttribute("open", "");
    await expect(page.locator("#" + id)).toBeHidden();
    await page.goto(path + "#" + id);
    await expect(settings).toHaveAttribute("open", "");
    await expect(page.locator("#" + id)).toBeInViewport();
    if (path === LT83402_PROJECT_ROUTE) await expect(page.locator("#design-notes")).toHaveAttribute("open", "");
  }
});
