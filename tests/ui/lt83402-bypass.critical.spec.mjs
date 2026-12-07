import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE } from "./site.mjs";

test("VIN and GND contacts link to their actual capacitors and back to both package pads", async ({ page }) => {
  const packageFigure = page.locator("#package");
  const selector = packageFigure.getByRole("combobox", { name: "Inspect pin" });
  const board = page.locator("#pcb-stack");
  const detail = board.locator("[data-bypass-panel]");
  const requests = [];
  page.on("request", req => {
    if (/lt83402-bypass-.*\.webp/.test(req.url())) requests.push(req.url());
  });
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  await expect(selector).toBeVisible();
  expect(requests).toEqual([]);
  for (const [pin, ref] of [["4", "C7"], ["5", "C7"], ["8", "C9"], ["7", "C9"]]) {
    await selector.selectOption(pin);
    await expect(packageFigure.getByRole("link", { name: "Trace " + ref + " on the PCB" })).toHaveAttribute("href", "#pcb-" + ref.toLowerCase());
  }
  await selector.selectOption("4");
  await packageFigure.getByRole("link", { name: "Trace C7 on the PCB" }).press("Enter");
  await expect(page).toHaveURL(/#pcb-c7$/);
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("button", { name: "Highlight C7, VIN 4 and GND 5" })).toHaveAttribute("aria-pressed", "true");
  await expect(detail.locator("[data-bypass-stage]")).toHaveAttribute("data-photo", "assembly");
  await detail.getByRole("button", { name: "Top copper" }).click();
  await expect(detail.locator("[data-bypass-stage]")).toHaveAttribute("data-photo", "copper");
  await detail.getByRole("button", { name: "Highlight C9, VIN 8 and GND 7" }).click();
  await expect(detail).toContainText("C9 · VIN 8 / GND 7");
  await detail.getByRole("link", { name: "Inspect pins 8–7 on the package" }).press("Enter");
  await expect(page).toHaveURL(/#package-c9$/);
  await expect(selector).toBeFocused();
  await expect(detail).toBeHidden();
  const pads = packageFigure.locator('[data-package-face="bottom"] [data-selected]');
  expect(await pads.evaluateAll(nodes => nodes.map(n => n.dataset.packagePin))).toEqual(["7", "8"]);
  await page.goBack();
  await expect(page).toHaveURL(/#pcb-c9$/);
  await expect(detail).toBeVisible();
  await detail.getByRole("link", { name: "Board layers" }).click();
  const locator = board.locator("[data-bypass-locator]");
  await expect(locator).toHaveText("C9");
  await expect(locator).toHaveAttribute("href", "#pcb-c9");
  await locator.click();
  await expect(detail).toBeVisible();
  expect(new Set(requests).size).toBe(2);
});

test.describe("touch bypass paths", () => {
  test.use({ viewport: { width: 320, height: 820 }, hasTouch: true });
  test("a linked pair opens directly and the physical capacitor bodies work as touch targets", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE + "#pcb-c7");
    const board = page.locator("#pcb-stack");
    const stage = board.locator("[data-bypass-stage]");
    await expect(stage).toHaveAttribute("data-photo", "assembly");
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await stage.scrollIntoViewIfNeeded();
    const box = await stage.boundingBox();
    await page.touchscreen.tap(box.x + box.width * 96 / 280, box.y + box.height * 55 / 200);
    await expect(stage).toHaveAttribute("data-loop", "c9");
    await board.getByRole("button", { name: "Both loops" }).tap();
    await expect(stage).toHaveAttribute("data-loop", "input-loops");
    await expect(page.locator("#lt-package-pin")).toHaveValue("input-loops");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
