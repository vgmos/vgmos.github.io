import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE } from "./site.mjs";

test("Figure 59 traces follow the signal to its package contact and mounted position", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LT83402_PROJECT_ROUTE + "#lt83402-circuit");
  const circuit = page.locator("#lt83402-circuit");
  const link = circuit.locator("[data-circuit-pin]");
  const selector = page.locator("#lt-package-pin");
  const stage = page.locator("[data-bypass-stage]");
  await expect(link).toBeHidden();
  for (const [net, pin, x] of [["SET", "13", 130.16], ["OUTS", "14", 149.84], ["PGFB", "15", 169.53]]) {
    const button = circuit.getByRole("button", { name: net, exact: true });
    await button.press("Enter");
    await expect(circuit.locator("[data-wire][data-active]")).toHaveAttribute("data-wire", net);
    await expect(link).toHaveAttribute("href", "#package-" + pin);
    await link.press("Enter");
    await expect(selector).toBeFocused();
    await expect(selector).toHaveValue(pin);
    await expect(page.locator('[data-package-face="bottom"] [data-selected]')).toHaveAttribute("data-package-pin", pin);
    await page.getByRole("link", { name: "Locate " + net + " on the PCB" }).press("Enter");
    await expect(stage).toHaveAttribute("data-photo", "copper");
    await expect(stage.locator("[data-contact]")).toHaveCount(16);
    await expect(stage.locator("[data-contact][data-selected]")).toHaveAttribute("data-contact", pin);
    await expect(stage.locator("[data-contact-marker] text")).toHaveText(net);
    // The board view is in mils, with U1 mounted at (140,120). These pins
    // belong along the lower edge, mirrored vertically from the pin drawing.
    const [cx, cy] = await stage.locator("[data-contact-marker] circle").evaluate(dot =>
      [dot.cx.baseVal.value, dot.cy.baseVal.value]);
    expect(Math.abs(cx - x)).toBeLessThan(1);
    expect(Math.abs(cy - 153)).toBeLessThan(2);
    await page.locator("[data-bypass-to-package]").press("Enter");
    await expect(selector).toBeFocused();
    await expect(selector).toHaveValue(pin);
    await button.press("Enter");
    await expect(link).toBeHidden();
    await expect(circuit.locator("[data-wire][data-active]")).toHaveCount(0);
  }
});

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
  test("inspect a highlighted wire at reading size and return to the same selection", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE + "#lt83402-circuit");
    const figure = page.locator("#lt83402-circuit");
    const dialog = page.locator("[data-figure-inspector]");
    const trace = figure.getByRole("button", { name: "PGFB", exact: true });
    await trace.tap();
    await figure.locator("[data-figure-inspect]").tap();
    const wire = dialog.locator("[data-active]");
    await expect(wire).toHaveAttribute("data-wire", "PGFB");
    await expect(wire).toBeInViewport({ ratio: 0.95 });
    await expect(dialog.locator("img")).toHaveAttribute("src", await figure.locator("img").getAttribute("src"));
    expect((await dialog.locator("img").boundingBox()).width).toBeGreaterThan(500);
    await dialog.locator("[data-figure-inspector-close]").tap();
    await expect(trace).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-wire][data-active]")).toHaveCount(1);
  });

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
