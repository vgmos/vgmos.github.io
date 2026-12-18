import { test, expect } from "./fixtures.mjs";

test.describe("article sidenotes without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const [project, id] of [
    ["georgia-tech-noise-shaping-sar-adc", "unit-delay"],
    ["georgia-tech-pipeline-sar-adc", "interval"],
  ]) {
    test(`${project} keeps its note with the passage and links back to it`, async ({ page }) => {
      await page.goto(`/projects/${project}/`);
      const reference = page.locator("a[role='doc-noteref']");
      const note = page.getByRole("note");
      const passage = page.locator(".sidenote-group > p");
      await expect(reference).toHaveAttribute("href", `#${id}-note`);
      await expect(reference).toHaveAccessibleName(/Read sidenote 1/);
      await expect(note).toHaveAccessibleName(/Sidenote 1/);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const text = await passage.boundingBox();
        const aside = await note.boundingBox();
        if (width === 1440) {
          expect(aside.x).toBeGreaterThan(text.x + text.width);
          expect(Math.abs(aside.y - text.y)).toBeLessThan(1);
        } else {
          expect(aside.y).toBeGreaterThanOrEqual(text.y + text.height);
        }
      }
      await reference.press("Enter");
      await expect(page).toHaveURL(new RegExp(`#${id}-note$`));
      await expect(note).toBeFocused();
      const back = note.getByRole("link", { name: /Return to the/ });
      await back.press("Enter");
      await expect(page).toHaveURL(new RegExp(`#${id}-ref$`));
      await expect(reference).toBeFocused();
    });
  }
});
