import { test, expect } from "./fixtures.mjs";
import { LT83402_PROJECT_ROUTE, settlePage } from "./site.mjs";

const filmPath = /\/lt83402-pcb-stack\.mp4$/;

test("the article opens the PCB stack on demand and supports frame-by-frame inspection", async ({ page }) => {
  const mediaRequests = [];
  page.on("request", request => {
    if (filmPath.test(request.url())) mediaRequests.push(request.url());
  });
  await page.goto(LT83402_PROJECT_ROUTE);
  const stack = page.getByRole("figure", { name: "Inside the EVAL-LT83402-AZ board." });
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  const slider = stack.getByRole("slider", { name: "Layer separation" });
  const film = stack.locator("video");
  const separated = stack.getByRole("img", { name: /four separated copper layers/ });
  await expect(opener).toBeVisible();
  await expect(film).not.toHaveAttribute("src");
  await expect(stack.locator("[data-pcb-separated]")).toHaveCount(0);
  expect(mediaRequests).toHaveLength(0);

  await opener.press("Enter");
  await expect(slider).toBeFocused();
  await expect.poll(() => film.evaluate(video => video.ended)).toBe(true);
  await expect(separated).toBeVisible();
  await expect(slider).toHaveAttribute("aria-valuetext", "Fully separated");
  expect(mediaRequests.length).toBeGreaterThan(0);

  await slider.fill("58");
  await expect(film).toBeVisible();
  await expect(slider).toHaveAttribute("aria-valuetext", "58%");
  await expect(film).toHaveJSProperty("paused", true);
  await expect.poll(() => film.evaluate(video => video.currentTime)).toBeCloseTo(1.015, 2);

  await slider.press("Home");
  await expect(stack.getByRole("img", { name: /viewed from above/ })).toBeVisible();
  await expect(slider).toHaveAttribute("aria-valuetext", "Assembled");
  await slider.press("End");
  await expect(separated).toBeVisible();
  await stack.getByRole("button", { name: "Back to board" }).press("Enter");
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(slider).toBeHidden();
});

test("at 320px reduced motion opens the still and fetches the film only for scrubbing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LT83402_PROJECT_ROUTE);
  const stack = page.locator("#pcb-stack");
  await stack.getByRole("button", { name: "Explore PCB" }).click();
  const film = stack.locator("video");
  const slider = stack.getByRole("slider", { name: "Layer separation" });
  await expect(stack.getByRole("img", { name: /four separated copper layers/ })).toBeVisible();
  await expect(film).not.toHaveAttribute("src");
  await expect(film).toHaveJSProperty("paused", true);
  await expect(stack.locator("[data-pcb-order]")).toBeVisible();
  expect(await stack.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(
    await stack.evaluate(element => element.clientWidth)
  );

  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "99%");
  await expect(film).toBeVisible();
  await expect(film).toHaveJSProperty("paused", true);
});

test("the separated still remains usable when the animation request fails", async ({ page }) => {
  await page.route(filmPath, route => route.abort());
  await page.goto(LT83402_PROJECT_ROUTE);
  const stack = page.locator("#pcb-stack");
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  await opener.click();
  await expect(stack.getByRole("img", { name: /four separated copper layers/ })).toBeVisible();
  await expect(stack.getByRole("status")).toHaveText("Video unavailable. Showing the four separated copper layers.");
  await expect(stack.getByRole("slider")).toBeDisabled();
  await stack.getByRole("button", { name: "Back to board" }).click();
  await expect(opener).toBeFocused();
  await page.unroute(filmPath);
  await opener.click();
  await expect(stack.locator("video")).toHaveJSProperty("ended", true);
  await expect(stack.getByRole("slider")).toBeEnabled();
});

test("soft navigation mounts the article viewer and releases its playback on exit", async ({ page }) => {
  await page.goto("/");
  await settlePage(page);
  await expect(page.locator("[data-board-turntable]")).toHaveCount(1);
  await expect(page.locator("#pcb-stack")).toHaveCount(0);
  await page.getByRole("link", { name: "LT83402: 42V Low-Noise Buck Regulator", exact: true }).click();
  const stack = page.locator("#pcb-stack");
  const opener = stack.getByRole("button", { name: "Explore PCB" });
  await opener.click();
  await stack.locator("video").evaluate(element => { window.articleStackFilm = element; });
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  expect(await page.evaluate(() => [window.articleStackFilm.paused, window.articleStackFilm.hasAttribute("src")])).toEqual([true, false]);
  await page.goBack();
  await expect(opener).toBeVisible();
  await expect(stack.locator("video")).not.toHaveAttribute("src");
});

test.describe("PCB stack without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the board and exposes the static exploded view", async ({ page }) => {
    await page.goto(LT83402_PROJECT_ROUTE);
    const stack = page.locator("#pcb-stack");
    await expect(stack.getByRole("img", { name: /viewed from above/ })).toBeVisible();
    await expect(stack.getByRole("button", { name: "Explore PCB" })).toHaveCount(0);
    await expect(stack.getByRole("link", { name: "View the separated layers" })).toHaveAttribute(
      "href", /\/lt83402-pcb-stack-separated\.webp$/
    );
  });
});
