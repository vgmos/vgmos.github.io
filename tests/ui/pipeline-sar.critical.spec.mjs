import { test, expect } from "./fixtures.mjs";
import { PIPELINE_PROJECT_ROUTE, settlePage } from "./site.mjs";

test("the fine code wraps at the coarse boundary without skipping an output code", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(`#projects a[href="${PIPELINE_PROJECT_ROUTE}"]`).click();
  await settlePage(page);
  const slider = page.getByRole("slider", { name: "Input voltage" });
  await expect(slider).toHaveAttribute("aria-valuetext", "262.35 mV, coarse 38, fine 127, output 4991");
  await expect(page.locator("[data-residue]")).toHaveText("+1.191 V");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "262.65 mV, coarse 39, fine 0, output 4992");
  await expect(page.locator("[data-residue]")).toHaveText("−1.191 V");

  const words = await slider.evaluate(control => {
    const output = control.closest("figure").querySelector("[data-code]");
    return Array.from({ length: 256 }, (_, step) => {
      control.valueAsNumber = step;
      control.dispatchEvent(new Event("input", { bubbles: true }));
      return Number(output.textContent);
    });
  });
  expect(words).toEqual(Array.from({ length: 256 }, (_, step) => 4864 + step));

  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goForward();
  await expect(slider).toBeVisible();
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "225.15 mV, coarse 38, fine 0, output 4864");
});

test.describe("the static transfer curve", () => {
  test.use({ javaScriptEnabled: false });

  test("the graph and worked example remain available without a slider", async ({ page }) => {
    await page.goto(PIPELINE_PROJECT_ROUTE);
    const figure = page.locator("[data-sar-transfer]");
    await expect(figure.getByRole("img", { name: /Amplified residue/ })).toBeVisible();
    await expect(figure.locator("input")).toBeHidden();
    await expect(figure.locator("dd")).toHaveText(["38", "127", "4991"]);
    await expect(page.locator("#sar-caption")).toContainText("4991 to 4992");
  });
});
