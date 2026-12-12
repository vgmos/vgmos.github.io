import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE, pageOverflow, settlePage } from "./site.mjs";

const video = "/projects/bits-ceeri-image-processing/";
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

test("the Sobel scan follows the keyboard, pauses, finishes and replays", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(video);
  await settlePage(page);
  const figure = page.locator("#sobel-scan");
  const slider = figure.getByRole("slider");
  const button = figure.getByRole("button");
  const cursor = figure.locator("[data-scan-window]");
  await expect(button).toHaveText("Run scan");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Row 1 of 10, column 1 of 16");
  await expect(cursor).toHaveAttribute("transform", "translate(1 1)");
  await button.press("Enter");
  await expect(button).toHaveText("Pause");
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0);
  await button.press("Space");
  await expect(button).toHaveText("Run scan");
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Row 10 of 10, column 16 of 16");
  await expect(cursor).toHaveAttribute("transform", "translate(16 10)");
  await expect(button).toHaveText("Replay");
  await slider.press("ArrowLeft");
  await button.press("Enter");
  await expect(button).toHaveText("Replay");
  await button.press("Enter");
  await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(159);
  await slider.press("Home");
  await expect(button).toHaveText("Run scan");
  await expect(slider).toHaveValue("0");
  const chart = page.locator(".stage-times");
  await expect(chart.locator("dd")).toHaveText([/CPU\s*36.2ms/, /GPU\s*8.1ms/, /CPU\s*9ms/, /GPU\s*10ms/]);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  const size = await pageOverflow(page);
  expect(size.scrollWidth).toBeLessThanOrEqual(size.clientWidth + 1);
});

test.describe("video illustration with scripts disabled", () => {
  test.use({ javaScriptEnabled: false });
  test("shows complete figures and no inactive player", async ({ page }) => {
    await page.goto(video);
    const figure = page.locator("#sobel-scan");
    await expect(figure.getByRole("img", { name: /Sobel filter/ })).toBeVisible();
    await expect(figure.locator("[data-unprocessed]")).not.toHaveAttribute("d");
    await expect(figure.locator("[data-scan-window]")).toBeHidden();
    await expect(figure.locator(".scan-example__controls")).toBeHidden();
  });
});
