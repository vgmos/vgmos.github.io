import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE } from "./site.mjs";

test("the letter loads figure code only when a reader opens the notes", async ({ page }) => {
  const figures = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/js/figures/lt83402-")) figures.push(path);
  });
  await page.goto(LT83402_PROJECT_ROUTE);
  expect(figures).toEqual([]);
  const toggle = page.locator("#design-notes > summary");
  await toggle.press("Enter");
  await expect(page.locator("[data-package-stage]")).toBeVisible();
  await expect(page.locator("[data-bypass-open]")).toBeVisible();
  await toggle.press("Enter");
  await toggle.press("Enter");
  await expect(page.locator("[data-package-stage]")).toBeVisible();
  expect(figures).toHaveLength(3);
});

test("a deep link focuses the input loops, including on a second visit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (let visit = 0; visit < 2; visit++) {
    await page.evaluate(url => window.vgmosNavigation.navigate(url), LT83402_PROJECT_ROUTE + "#pcb-input-loops");
    const panel = page.locator("[data-bypass-panel]");
    await expect(panel).toBeVisible();
    await expect(panel).toBeFocused();
    await expect(panel.locator("#bypass-title")).toBeInViewport();
    await expect(panel.locator("[data-bypass-stage]")).toHaveAttribute("data-loop", "input-loops");
    await page.goBack();
    await expect(page.locator("h1")).toHaveText("Analog and power IC design");
  }
});

test("shared links land below the header after fonts and figures load", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["pcb-input-loops", "before-dropping-the-ldo", "switch-rising-edges"]) {
    await page.goto("about:blank");
    await page.goto(LT83402_PROJECT_ROUTE + "#" + id);
    await expect(page.locator("[data-package-stage]")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const target = page.locator(id === "pcb-input-loops" ? "#bypass-title" : "#" + id);
    await expect.poll(() => target.evaluate(node => {
      const top = node.getBoundingClientRect().top;
      return top >= document.querySelector(".site-header").getBoundingClientRect().bottom && top < innerHeight / 2;
    }), { message: id }).toBe(true);
  }
});

test("the letter stands alone and its package link reveals the design notes", async ({ page }) => {
  await page.goto(LT83402_PROJECT_ROUTE);
  const letter = page.locator(".project-letter");
  const notes = page.locator("#design-notes");
  await expect(letter).toBeVisible();
  await expect(letter).toContainText("first chip release");
  await expect(letter.locator("p").last()).toHaveText("Vasu");
  await expect(notes).not.toHaveAttribute("open", "");
  await expect(notes.locator("#package")).toBeHidden();
  await letter.locator('a[href="#package"]').press("Enter");
  await expect(page.locator("#package")).toBeInViewport();
  await expect(notes).toHaveAttribute("open", "");
  const toggle = notes.locator(":scope > summary");
  await toggle.press("Enter");
  await expect(notes).not.toHaveAttribute("open", "");
  await expect(letter).toBeVisible();
  await toggle.press("Space");
  await expect(notes.locator("#package")).toBeVisible();
});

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

async function expectUnderside(model) {
  await expect.poll(() => model.locator(".lt-package__top").evaluate(el => {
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
  const numbers = bottom.locator(".lt-package__number");
  await expect(numbers.first()).toBeHidden();
  await view.click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await expect(numbers).toHaveText(Object.keys(bottomPins));
  await numbers.filter({ hasText: /^4$/ }).click();
  await expect(selector).toHaveValue("4");
  await expect(detail).toContainText("Pin 4 · VIN");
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
  const colors = await highlighted.evaluateAll(pads => pads.map(pad => getComputedStyle(pad).backgroundImage));
  expect(colors[0]).toBe(colors[1]);
  expect(colors[2]).toBe(colors[3]);
  expect(colors[0]).not.toBe(colors[2]);
  await expect(detail).toContainText("Pins 4–5 and 8–7");
});

test("the package can be dragged, rotated from the keyboard, and reset to either face", async ({ page }) => {
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  const model = page.locator("#package");
  const chip = model.locator(".lt-package__top");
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
  await expectUnderside(model);
  const top = model.getByRole("button", { name: "Top", exact: true });
  await top.press("Enter");
  await expect.poll(() => chip.evaluate(el => getComputedStyle(el).transform)).toBe(initial);
  await expect(top).toHaveAttribute("aria-pressed", "true");
});

test("grabbing a package mid-turn continues from its visible orientation", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(LT83402_PROJECT_ROUTE + "#package");
  const model = page.locator("#package");
  const chip = model.locator("[data-package-chip]");
  const top = chip.locator(".lt-package__top");
  const bottom = chip.locator(".lt-package__bottom");
  await chip.scrollIntoViewIfNeeded();
  await page.clock.pauseAt(new Date("2026-01-01T01:00:00Z"));
  const orientation = () => top.evaluate(el =>
    [...new DOMMatrix(getComputedStyle(el).transform).toFloat64Array()].slice(0, 12));
  const initial = await orientation();
  await model.getByRole("button", { name: "Underside" }).press("Enter");
  await page.clock.runFor(80);
  await expect(top).toBeVisible();
  await expect(bottom).toBeHidden();
  expect(await orientation()).not.toEqual(initial);
  await page.clock.runFor(144);
  await expect(top).toBeHidden();
  await expect(bottom).toBeVisible();
  await expect(bottom.locator(".lt-package__number").first()).toBeHidden();
  const before = await orientation();
  const box = await chip.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y);
  await page.mouse.up();
  const after = await orientation();
  await page.clock.runFor(500);
  expect(await orientation()).toEqual(after);
  const difference = Math.max(...after.map((value, i) => Math.abs(value - before[i])));
  expect(difference).toBeGreaterThan(0.015);
  expect(difference).toBeLessThan(0.14);
  await expect(model.locator('[data-package-view][aria-pressed="true"]')).toHaveCount(0);
});

test.describe("package touch interaction", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 820 } });

  test("tapping the exposed pad works at 320px with enlarged text", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE + "#package");
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const model = page.locator("#package");
    await model.getByRole("button", { name: "Underside" }).tap();
    await expectUnderside(model);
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
