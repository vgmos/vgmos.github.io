import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE } from "./site.mjs";

const bottomPins = {
  1: [0.91, 0.06],
  2: [0.94, 0.375],
  3: [0.94, 0.625],
  4: [0.91, 0.94],
  5: [0.71, 0.92],
  6: [0.50, 0.85],
  7: [0.29, 0.92],
  8: [0.09, 0.94],
  9: [0.06, 0.625],
  10: [0.06, 0.375],
  11: [0.09, 0.06],
  12: [0.25, 0.075],
  13: [0.416, 0.075],
  14: [0.584, 0.075],
  15: [0.75, 0.075],
  16: [0.50, 0.47],
};

async function expectUnderside(chip) {
  await expect.poll(() => chip.evaluate(el => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return m.m11 < -0.99999 && m.m22 > 0.99999 && m.m33 < -0.99999;
  })).toBe(true);
}

test("package underside follows the data-sheet pin numbering and highlights selected contacts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  const model = page.locator("#package");
  const bottom = model.locator('[data-package-face="bottom"]');
  const selector = model.getByRole("combobox", { name: "Inspect pin" });
  const detail = model.locator("[data-package-detail]");
  const view = model.getByRole("button", { name: "Underside" });
  await expect(model.locator(".lt-package__mark")).toHaveText("LHWR");
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  const pins = await bottom.evaluate((face, locations) => {
    const box = face.getBoundingClientRect();
    return Object.values(locations).map(([x, y]) =>
      document.elementFromPoint(box.left + x * box.width, box.top + y * box.height)?.dataset.packagePin
    );
  }, bottomPins);
  expect(pins).toEqual(Object.keys(bottomPins));

  await selector.selectOption("13");
  await expect(bottom.locator("[data-selected]")).toHaveAttribute("data-package-pin", "13");
  await expect(detail).toContainText("Pin 13 · SET");
  await expect(detail).toContainText("100µA");
  await selector.selectOption("input-loops");
  const highlighted = bottom.locator("[data-selected]");
  await expect(highlighted).toHaveCount(4);
  expect(await highlighted.evaluateAll(pads => pads.map(pad => pad.dataset.packagePin))).toEqual(["4", "5", "7", "8"]);
  await expect(detail).toContainText("Pins 4–5 and 8–7");
});

test("the package can be dragged, rotated from the keyboard, and reset to either face", async ({ page }) => {
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  const model = page.locator("#package");
  const chip = model.locator("[data-package-chip]");
  const stage = model.locator("[data-package-stage]");
  await stage.scrollIntoViewIfNeeded();
  const initial = await chip.evaluate(el => getComputedStyle(el).transform);
  const box = await chip.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2 - 28, { steps: 5 });
  await page.mouse.up();
  const dragged = await chip.evaluate(el => getComputedStyle(el).transform);
  expect(dragged).not.toBe(initial);
  await stage.press("ArrowRight");
  expect(await chip.evaluate(el => getComputedStyle(el).transform)).not.toBe(dragged);
  await model.getByRole("button", { name: "Underside" }).press("Enter");
  await expectUnderside(chip);
  const top = model.getByRole("button", { name: "Top", exact: true });
  await top.press("Enter");
  await expect.poll(() => chip.evaluate(el => getComputedStyle(el).transform)).toBe(initial);
  await expect(top).toHaveAttribute("aria-pressed", "true");
});

test("grabbing a package mid-turn continues from its visible orientation", async ({ page }) => {
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  const model = page.locator("#package");
  const chip = model.locator("[data-package-chip]");
  await chip.scrollIntoViewIfNeeded();
  const before = await chip.evaluate(async el => {
    el.closest("figure").querySelector('[data-package-view="bottom"]').click();
    // Hold a real in-between pose so the pointer can grab it on a busy browser.
    const [turn] = el.getAnimations();
    turn.pause();
    await turn.ready;
    turn.currentTime = 140;
    return [...new DOMMatrix(getComputedStyle(el).transform).toFloat64Array()];
  });
  const box = await chip.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y);
  await page.mouse.up();
  const after = await chip.evaluate(el => ({
    matrix: [...new DOMMatrix(getComputedStyle(el).transform).toFloat64Array()],
    animations: el.getAnimations().length,
  }));
  const difference = Math.max(...after.matrix.map((value, i) => Math.abs(value - before[i])));
  expect(difference).toBeGreaterThan(0.015);
  expect(difference).toBeLessThan(0.14);
  expect(after.animations).toBe(0);
  await expect(model.locator('[data-package-view][aria-pressed="true"]')).toHaveCount(0);
});

test.describe("package touch interaction", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 820 } });

  test("tapping the exposed pad works at 320px with enlarged text", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE + "#package");
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const model = page.locator("#package");
    await model.getByRole("button", { name: "Underside" }).tap();
    await expectUnderside(model.locator("[data-package-chip]"));
    await model.locator("[data-package-stage]").scrollIntoViewIfNeeded();
    const bottom = model.locator('[data-package-face="bottom"]');
    const box = await bottom.boundingBox();
    await page.touchscreen.tap(box.x + box.width * bottomPins[16][0], box.y + box.height * bottomPins[16][1]);
    await expect(model.getByRole("combobox", { name: "Inspect pin" })).toHaveValue("16");
    await expect(model.locator("[data-package-detail]")).toContainText("Pin 16 · GND pad");
    await expect(bottom.locator("[data-selected]")).toHaveAttribute("data-package-pin", "16");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test.describe("package fallback", () => {
  test.use({ javaScriptEnabled: false });

  test("the manufacturer illustration and drawing links remain accessible", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE + "#package");
    const model = page.locator("#package");
    await expect(model.getByRole("img", { name: /marked top and the contacts underneath/ })).toBeVisible();
    await expect(model.getByRole("button", { name: "Underside" })).toHaveCount(0);
    await expect(model.getByRole("link", { name: "pin map" })).toHaveAttribute("href", /lt83401-lt83402\.pdf#page=8$/);
    await expect(model.getByRole("link", { name: "package outline" })).toHaveAttribute("href", /lt83401-lt83402\.pdf#page=42$/);
  });
});
