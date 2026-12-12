import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE, openDesignNotes, settlePage } from "./site.mjs";

const sheetsPath = /\/lt83402-pcb-sheet-[\w-]+\.webp$/;
const stackFigure = page => page.locator("#pcb-stack");

test("PCB layers load on demand, open smoothly, and follow the slider and direct drag", async ({ page }) => {
  const requests = [];
  page.on("request", request => { if (sheetsPath.test(request.url())) requests.push(request.url()); });
  await page.goto(LT83402_PROJECT_ROUTE + "#pcb-stack");
  const stack = stackFigure(page);
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  const slider = stack.getByRole("slider");
  const stage = stack.locator("[data-pcb-stage]");
  const board = stack.locator("[data-pcb-assembly]");
  await expect(opener).toBeVisible();
  expect(requests).toEqual([]);
  await opener.press("Enter");
  await expect(slider).toBeFocused();
  await expect(slider).toHaveAttribute("aria-valuetext", "Fully separated");
  await expect(stage.locator("[data-pcb-sheets] img")).toHaveCount(4);
  expect(new Set(requests).size).toBe(4);
  const last = await board.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42);
  expect(last).toBeLessThan(0);

  await slider.fill("76");
  const labels = stage.locator("[data-pcb-labels]");
  await expect(labels).toHaveCSS("opacity", "1");
  const centers = await labels.evaluate(group => {
    const frame = group.getBoundingClientRect();
    return Array.from(group.children, label => {
      const box = label.getBoundingClientRect();
      return (box.top + box.height / 2 - frame.top) / frame.height;
    });
  });
  const travel = [-0.197665, -0.083756, 0.003350, 0.090457, 0.177564];
  expect(centers).toHaveLength(travel.length);
  centers.forEach((center, i) => expect(center).toBeCloseTo(0.561425 + 0.76 * travel[i], 3));

  await slider.fill("58");
  await expect(slider).toHaveAttribute("aria-valuetext", "58%");
  await expect.poll(() => board.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42 / el.clientHeight))
    .toBeCloseTo(-0.197665 * 0.58, 4);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await expect(slider).toHaveAttribute("aria-valuetext", "58%");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Assembled");
  const box = await stage.boundingBox();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.65);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.4, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => slider.inputValue()).toBe("50");
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Fully separated");
  await stack.getByRole("button", { name: "Back to board" }).press("Enter");
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(slider).toBeHidden();
});

test("at 320px reduced motion uses a still until the reader scrubs the physical layers", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LT83402_PROJECT_ROUTE + "#pcb-stack");
  const stack = stackFigure(page);
  await stack.getByRole("button", { name: "Explore PCB" }).click();
  const slider = stack.getByRole("slider");
  await expect(stack.getByRole("img", { name: /four separated copper layers/ })).toBeVisible();
  await expect(stack.locator("[data-pcb-sheets] img")).toHaveCount(0);
  await expect(stack.locator("[data-pcb-order]")).toBeVisible();
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "99%");
  await expect(stack.locator("[data-pcb-sheets] img")).toHaveCount(4);
  await expect(stack.locator("[data-pcb-separated]")).toBeHidden();
  expect(await stack.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
});

test("a failed layer request falls back to the separated rendering and a later open retries", async ({ page }) => {
  await page.route(sheetsPath, route => route.abort());
  await page.goto(LT83402_PROJECT_ROUTE);
  await openDesignNotes(page);
  const stack = stackFigure(page);
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  await opener.click();
  await expect(stack.getByRole("img", { name: /four separated copper layers/ })).toBeVisible();
  await expect(stack.getByRole("slider")).toBeDisabled();
  await expect(stack.getByRole("status")).toContainText("Showing the separated board");
  await stack.getByRole("button", { name: "Back to board" }).click();
  await page.unroute(sheetsPath);
  await opener.click();
  await expect(stack.locator("[data-pcb-sheets] img")).toHaveCount(4);
  await expect(stack.getByRole("slider")).toBeEnabled();
  await expect(stack.getByRole("slider")).toHaveAttribute("aria-valuetext", "Fully separated");
});

test("soft navigation releases the moving board and remounts the article in its closed state", async ({ page }) => {
  await page.goto("/");
  await settlePage(page);
  await page.getByRole("link", { name: "LT83402: 42V Low-Noise Buck Regulator", exact: true }).click();
  await openDesignNotes(page);
  const stack = stackFigure(page);
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  await opener.click();
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(stack).toHaveCount(0);
  await page.goBack();
  await expect(opener).toBeVisible();
  await expect(stack.locator("[data-pcb-sheets] img")).toHaveCount(0);
});

test.describe("PCB stack without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("shows the board and exposes the static exploded view", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE);
    await openDesignNotes(page);
    const stack = stackFigure(page);
    await expect(stack.getByRole("img", { name: /populated EVAL-LT83402/ })).toBeVisible();
    await expect(stack.getByRole("button", { name: "Explore PCB" })).toHaveCount(0);
    await expect(stack.getByRole("link", { name: "View the separated layers" })).toHaveAttribute(
      "href", /\/lt83402-pcb-stack-separated\.webp(?:\?v=[\da-f]+)?$/
    );
    await expect(stack.getByRole("link", { name: "View the top copper beneath U1" })).toHaveAttribute(
      "href", /\/lt83402-bypass-copper\.webp$/
    );
  });
});
