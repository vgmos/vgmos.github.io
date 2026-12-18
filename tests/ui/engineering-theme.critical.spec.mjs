import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PNG } from "playwright-core/lib/utilsBundle";
import { test, expect } from "./fixtures.mjs";
import {
  BUCK_LOSS_V2_ROUTE,
  INDEX_ROUTES,
  LT83402_PROJECT_ROUTE,
  PIPELINE_PROJECT_ROUTE,
  openDesignNotes,
  pageOverflow,
  settleVisualPage,
  LOSS_TOOL_SERVED,
} from "./site.mjs";

const pages = [
  ["home", "/"],
  ["project", "/projects/georgia-tech-noise-shaping-sar-adc/"],
  ["led", "/projects/georgia-tech-led-driver-dimming/"],
  ["y-flash", "/projects/technion-y-flash/"],
  ["pipeline", PIPELINE_PROJECT_ROUTE],
  ["lt83402", LT83402_PROJECT_ROUTE],
  ["converter", "/tools/buck-converter/"],
  ["loss-entry", "/tools/buck-losses/"],
  ["loss-workspace", BUCK_LOSS_V2_ROUTE],
].filter(([, route]) => LOSS_TOOL_SERVED || !route.startsWith("/tools/buck-losses/"));
const editorialFamily = /^"?ET Book"?(?:,|$)/;
const uprightHeadingTerms = {
  project: [
    ["what-i-modeled", ["SAR"]],
    ["why-sensitivity-beats-peak-sqnr", ["SQNR"]],
  ],
  "lt83402": [
    ["why-the-set-pin-path-stays-quiet", ["SET"]],
    ["comparing-published-2mhz-noise-against-lt83205", ["LT83205"]],
    ["lt83205-noise-spectrum", ["2MHz"]],
    ["before-dropping-the-ldo", ["ADC"]],
    ["lt83205-switch-node", ["5A"]],
  ],
  "y-flash": [["training-a-4-bit-dac-instead-of-matching-it", ["4-bit DAC"]]],
};

test("the reading index keeps titles, institutions and papers together at every width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await settleVisualPage(page);
  const index = page.getByRole("region", { name: "Projects", exact: true });
  const heading = index.getByRole("heading", { name: "Projects", exact: true });
  await expect(heading).toHaveCSS("position", "absolute");
  await expect(heading).toHaveCSS("height", "1px");
  await expect(index.locator(".project-note")).toHaveText(["Chip lead", "25MS/s simulation"]);
  await expect(index.locator(".list-item .item-meta")).toHaveText([
    "Analog Devices",
    "Georgia Tech",
    "Georgia Tech",
    "Georgia Tech",
    "Technion",
    "Ideal-component model",
  ]);

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await index.evaluate((section) => {
      const hero = document.querySelector(".home-hero").getBoundingClientRect();
      const list = section.querySelector(".item-list");
      const rows = [...list.querySelectorAll(".list-item")];
      return {
        firstRowGap: rows[0].getBoundingClientRect().top - hero.bottom,
        listBorder: getComputedStyle(list).borderTopWidth,
        lastBottom: rows.at(-1).getBoundingClientRect().bottom,
        titlesLead: rows.every((row) => {
          const heading = row.querySelector("h3");
          const title = heading.getBoundingClientRect();
          const affiliation = row.querySelector(".item-meta").getBoundingClientRect();
          if (heading !== row.firstElementChild || Math.abs(title.left - hero.left) >= 1) return false;
          if (innerWidth >= 1024) {
            return affiliation.left > title.right && affiliation.top < title.bottom;
          }
          return affiliation.top >= title.bottom && Math.abs(affiliation.left - title.left) < 1;
        }),
        papersGrouped: [...list.querySelectorAll(".project-publications")].every((papers) => {
          const affiliation = papers.previousElementSibling.getBoundingClientRect();
          const first = papers.querySelector("a").getBoundingClientRect();
          return first.left >= affiliation.right && first.top < affiliation.bottom &&
            [...papers.querySelectorAll("a")].every(link => {
              const box = link.getBoundingClientRect();
              return box.top < first.bottom || Math.abs(box.left - first.left) < 1;
            });
        }),
      };
    });
    expect(Math.abs(layout.firstRowGap), `${width}px homepage index gap`).toBeLessThan(1);
    expect(layout.listBorder).toBe("0px");
    expect(layout.titlesLead, `${width}px title and affiliation order`).toBe(true);
    expect(layout.papersGrouped, `${width}px institution and first publication`).toBe(true);
    if (width >= 1024) expect(layout.lastBottom, "the entire index fits on a laptop").toBeLessThanOrEqual(900);
  }

  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  const zoomed = await pageOverflow(page);
  expect(zoomed.scrollWidth, `320px with enlarged text: ${JSON.stringify(zoomed.offenders)}`).toBeLessThanOrEqual(321);
  for (const date of await index.locator(".project-publications time").all()) {
    const lines = await date.evaluate((time) => {
      const text = document.createRange();
      text.selectNodeContents(time);
      return text.getClientRects().length;
    });
    expect(lines).toBe(1);
  }

  await page.goto("/projects/technion-y-flash/");
  const projectHeader = page.locator(".project-header");
  await expect(projectHeader.locator(".eyebrow")).toHaveText("Technion · 2018–2020");
  for (const [publication, datetime, doi] of [
    ["Nature Electronics, Dec 2019", "2019-12", "10.1038/s41928-019-0331-1"],
    ["DATE, Mar 2020", "2020-03", "10.23919/DATE48585.2020.9116354"],
  ]) {
    const link = projectHeader.getByRole("link", { name: publication, exact: true });
    await expect(link).toHaveAttribute("href", `https://doi.org/${doi}`);
    await expect(link.locator("time")).toHaveAttribute("datetime", datetime);
  }
});

const marginPlots = [
  {
    route: "/projects/georgia-tech-noise-shaping-sar-adc/",
    asset: "mod3-ciff-ef-osr8-sensitivity.png",
    originalWidth: 751,
    explanation: /Gain tolerance.*100\.2dB.*1\.87.*96dB.*1\.99/,
  },
  {
    route: "/projects/georgia-tech-led-driver-dimming/",
    asset: "luminous-efficiency.png",
    originalWidth: 1656,
    explanation: /Fig\. 9\. Luminous efficiency.*93lm\/W.*59lm\/W/,
    credit: {
      name: "IECON 2021",
      href: "https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=2",
    },
  },
  {
    route: "/projects/technion-y-flash/",
    asset: "y-flash-dac-output.png",
    originalWidth: 1956,
    explanation: /Simulated output before and after training.*red staircase.*ideal peripheral circuits/,
  },
];

function marginPlot(page, asset) {
  return page.locator(".project-body figure").filter({
    has: page.locator(`img[src$="/${asset}"]`),
  });
}

async function measureCaptionLayout(figure) {
  return figure.evaluate(element => {
    const frame = element.querySelector(".source-figure__frame").getBoundingClientRect();
    const caption = element.querySelector(":scope > figcaption");
    const note = caption.getBoundingClientRect();
    return {
      beside: note.left > frame.right && Math.abs(note.top - frame.top) < 1,
      below: note.top >= frame.bottom,
      imageWidth: element.querySelector("img").getBoundingClientRect().width,
      overflow: caption.scrollWidth - caption.clientWidth,
      fontSize: parseFloat(getComputedStyle(caption).fontSize),
    };
  });
}

test("selected figure captions move beside readable plots when the article has room", async ({ page }) => {
  for (const plot of marginPlots) {
    await page.setViewportSize({ width: 1440, height: 930 });
    await page.goto(plot.route);
    const figure = marginPlot(page, plot.asset);
    const caption = figure.locator(":scope > figcaption");
    const image = figure.locator("img");
    const trigger = figure.getByRole("button", { name: /^Inspect figure:/ });
    await expect(caption).toHaveCount(1);
    await expect(caption).toContainText(plot.explanation);
    await expect(trigger).toBeVisible();
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty("naturalWidth", plot.originalWidth);
    const desktop = await measureCaptionLayout(figure);
    expect(desktop, plot.route).toMatchObject({ beside: true, overflow: 0 });
    expect(desktop.imageWidth, plot.route).toBeGreaterThan(520);

    await trigger.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(plot.explanation);
    await expect(dialog.locator("img")).toHaveAttribute("src", await image.getAttribute("src"));
    await expect(dialog.locator("img")).toHaveJSProperty("naturalWidth", plot.originalWidth);
    if (plot.credit) {
      await expect(caption.getByRole("link", { name: plot.credit.name })).toHaveAttribute("href", plot.credit.href);
      await expect(dialog.getByRole("link", { name: plot.credit.name })).toHaveAttribute("href", plot.credit.href);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    for (const [width, textScale] of [[960, 100], [390, 100], [1440, 200], [320, 200]]) {
      await page.setViewportSize({ width, height: 930 });
      await page.evaluate(scale => { document.documentElement.style.fontSize = `${scale}%`; }, textScale);
      const inline = await measureCaptionLayout(figure);
      expect(inline, `${plot.route}, ${width}px at ${textScale}%`).toMatchObject({ below: true, overflow: 0 });
      expect(inline.fontSize).toBeCloseTo(desktop.fontSize * textScale / 100, 1);
    }
  }
});

for (const [width, desktop] of [[1440, true], [390, false]]) {
  test(`article contents follow real section links at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: desktop ? "no-preference" : "reduce" });
    await page.goto("/projects/georgia-tech-noise-shaping-sar-adc/");
    const initialMain = await page.getByRole("main").elementHandle();
    const navigation = page.getByRole("navigation", { name: "Article contents" });
    const contents = navigation.locator("details");
    if (!desktop) {
      await expect(contents).not.toHaveAttribute("open", "");
      const summary = contents.locator("summary");
      await expect(summary).toHaveText("Contents");
      expect(await summary.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      await summary.press("Enter");
    }
    await expect(contents).toHaveAttribute("open", "");

    const current = navigation.locator("[aria-current='location']");
    const model = page.getByRole("heading", { level: 2, name: "Modeling the SAR loop" });
    await navigation.getByRole("link", { name: "Modeling the SAR loop" }).press("Enter");
    await expect(page).toHaveURL(/#what-i-modeled$/);
    await expect(model).toBeInViewport();
    await expect(model).toBeFocused();
    await expect.poll(() => model.evaluate(heading => {
      return heading.getBoundingClientRect().top - document.querySelector(".site-header").getBoundingClientRect().bottom;
    })).toBeGreaterThanOrEqual(0);
    await expect(current).toHaveText("Modeling the SAR loop");
    expect(await initialMain.evaluate(element => element.isConnected)).toBe(true);

    if (desktop) {
      const stickyTop = await navigation.evaluate(element => element.getBoundingClientRect().top);
      const sensitivity = page.getByRole("heading", { level: 2, name: "Feedback gain and SQNR" });
      await sensitivity.evaluate(heading => {
        const headerEnd = document.querySelector(".site-header").getBoundingClientRect().bottom;
        window.scrollBy({ top: heading.getBoundingClientRect().top - headerEnd + 1, behavior: "instant" });
      });
      await expect(current).toHaveText("Feedback gain and SQNR");
      await expect(page).toHaveURL(/#what-i-modeled$/);
      const scrolledTop = await navigation.evaluate(element => element.getBoundingClientRect().top);
      expect(scrolledTop).toBeCloseTo(stickyTop, 0);
    }
  });
}

test.describe("project articles without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the buck tool shows a worked example when its controls cannot run", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/tools/buck-converter/?preset=lt83402");
    await expect(page.locator(".bc-dek")).toContainText("2.23A to 2.77A");
    await expect(page.locator(".bc-workbench")).toBeHidden();
    await expect(page.locator(".bc-equation math")).toHaveCount(3);
    await expect(page.locator(".bc-equation math").last()).toBeVisible();
    expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  });

  test("selected figures retain their margin captions and original images without JavaScript", async ({ page }) => {
    for (const plot of marginPlots) {
      await page.setViewportSize({ width: 1440, height: 930 });
      await page.goto(plot.route);
      const figure = marginPlot(page, plot.asset);
      const image = figure.getByRole("img");
      const caption = figure.locator(":scope > figcaption");
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAccessibleName(/\S/);
      await expect(image).toHaveJSProperty("naturalWidth", plot.originalWidth);
      await expect(caption).toContainText(plot.explanation);
      if (plot.credit) {
        await expect(caption.getByRole("link", { name: plot.credit.name })).toHaveAttribute("href", plot.credit.href);
      }
      expect(await measureCaptionLayout(figure), plot.route).toMatchObject({ beside: true, overflow: 0 });
      await page.setViewportSize({ width: 390, height: 930 });
      expect(await measureCaptionLayout(figure), plot.route).toMatchObject({ below: true, overflow: 0 });
    }
  });

  test("collapsed contents lead to real sections and articles reflow at 320px with 200% text", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    for (const [name, route] of pages.filter(([, url]) => url.startsWith("/projects/"))) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      if (route === LT83402_PROJECT_ROUTE) await openDesignNotes(page);
      const article = page.locator("article.project-page");
      const heading = article.getByRole("heading", { level: 1 });
      const prose = article.locator(".project-body");
      await expect(heading).toHaveCount(1);
      await expect(heading).toBeVisible();
      const levels = await article.getByRole("heading").evaluateAll(elements => elements.map(element => Number(element.tagName.slice(1))));
      expect(levels[0], route).toBe(1);
      expect(levels.every((level, index) => index === 0 || level <= levels[index - 1] + 1), route).toBe(true);
      const fontSize = element => element.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
      const [originalTitleSize, originalProseSize] = await Promise.all([fontSize(heading), fontSize(prose)]);

      const sections = await prose.locator("h2").evaluateAll(headings => headings.map(element => [element.id, element.textContent.trim()]));
      expect(sections.length, route).toBeGreaterThan(1);
      expect(sections.every(([id]) => id.length > 0), route).toBe(true);
      const contents = article.getByRole("navigation", { name: "Article contents" }).locator("details");
      const summary = contents.locator("summary");
      await expect(summary).toHaveText("Contents");
      await expect(contents).not.toHaveAttribute("open", "");
      await summary.press("Enter");
      await expect(contents).toHaveAttribute("open", "");
      const entries = contents.getByRole("link");
      expect(await entries.evaluateAll(links => links.map(link => [decodeURIComponent(link.hash.slice(1)), link.textContent.trim()])), route).toEqual(sections);

      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      expect(await fontSize(heading), route).toBeCloseTo(originalTitleSize * 2, 0);
      expect(await fontSize(prose), route).toBeCloseTo(originalProseSize * 2, 0);
      const pageSize = await pageOverflow(page);
      expect(pageSize.scrollWidth, `${route}: ${JSON.stringify(pageSize.offenders)}`).toBeLessThanOrEqual(pageSize.clientWidth + 1);
      const overflowingText = await article.locator("h1, .project-contents a, .project-body :is(p, h2, li, figcaption, dd)").evaluateAll(elements =>
        elements.filter(element => element.clientWidth && element.scrollWidth > element.clientWidth + 1)
          .map(element => element.textContent.trim().slice(0, 80)));
      expect(overflowingText, route).toEqual([]);

      if (name === "pipeline") {
        const equation = article.locator(".project-equation");
        await expect(equation.locator('math[display="block"] mfrac')).toHaveCount(1);
        await expect(equation).toHaveRole("region");
        await expect(equation).toHaveAccessibleName(/input reconstruction/i);
        await expect(equation).toHaveAttribute("tabindex", "0");
        expect(await equation.evaluate(element => element.scrollWidth - element.clientWidth), route).toBeGreaterThan(1);
      }
      if (name === "led") {
        await article.locator("#driver-details > summary").press("Enter");
        for (const [asset, number] of [["power-stage", 1], ["luminous-efficiency", 2],
          ["power-loss-breakdown", 3], ["comparison-table", 6]]) {
          const figure = article.locator(`figure:has(img[src$="/${asset}.png"])`);
          await expect(figure.getByRole("img")).toHaveAccessibleName(/\S/);
          await expect(figure.getByRole("link", { name: "IECON 2021" })).toHaveAttribute("href",
            `https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=${number}`);
        }
        await expect(page.getByRole("button", { name: /^Inspect figure/ })).toHaveCount(0);
      }
      if (name === "project") {
        await entries.filter({ hasText: "Modeling the SAR loop" }).press("Enter");
        await expect(page).toHaveURL(/#what-i-modeled$/);
        await expect(article.getByRole("heading", { level: 2, name: "Modeling the SAR loop" })).toBeInViewport();
      }
    }
  });
});

test("keyboard scrolling exposes the full input reconstruction equation at 200% text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(PIPELINE_PROJECT_ROUTE);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await page.evaluate(() => document.fonts.ready);
  const equation = page.getByRole("region", { name: /input reconstruction/i });
  const extent = await equation.evaluate(element => element.scrollWidth - element.clientWidth);
  expect(extent).toBeGreaterThan(1);
  await equation.focus();
  await expect(equation).toBeFocused();
  for (const [key, position] of [["ArrowRight", extent], ["ArrowLeft", 0]]) {
    for (let step = 0; step < 4; step += 1) await page.keyboard.press(key);
    await expect.poll(() => equation.evaluate(element => element.scrollLeft)).toBeCloseTo(position, 0);
  }
});

test("buck converter controls reflow and stay usable at 320px with 200% text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tools/buck-converter/");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await page.evaluate(() => document.fonts.ready);

  const expectDocumentToFit = async () => {
    const { scrollWidth } = await pageOverflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(321);
  };
  await expectDocumentToFit();

  const dutyShortcuts = page.locator("#bc-duty-ticks").getByRole("button");
  await expect(dutyShortcuts).toHaveText(["25%", "50%", "75%"]);
  const dutyLabels = await dutyShortcuts.evaluateAll(buttons => buttons.map(button => {
    const bounds = button.getBoundingClientRect();
    return { left: bounds.left, right: bounds.right, fontSize: getComputedStyle(button).fontSize };
  }));
  expect(dutyLabels.map(label => label.fontSize)).toEqual(["26px", "26px", "26px"]);
  expect(dutyLabels[1].left).toBeGreaterThanOrEqual(dutyLabels[0].right);
  expect(dutyLabels[2].left).toBeGreaterThanOrEqual(dutyLabels[1].right);
  await page.getByRole("button", { name: "Set duty cycle to 50%", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Duty cycle D" })).toHaveAttribute("aria-valuetext", /50\.0%/);
  await expect(page.locator("#num-vout")).toHaveValue("6");

  const input = page.locator("#num-vin");
  const range = page.getByRole("slider", { name: "Input voltage slider" });
  const highestTick = page.locator('.bc-ticks[data-for="vin"]').getByRole("button", { name: "Set to 100V" });
  await highestTick.click();
  await expect(highestTick).toBeInViewport({ ratio: 1 });
  await expect(input).toHaveValue("100");
  await expect(range).toHaveAttribute("aria-valuetext", "100V");
  await input.fill("24");
  await input.press("Tab");
  await expect(range).toHaveAttribute("aria-valuetext", "24V");

  await page.getByRole("button", { name: "Enable DCM" }).press("Enter");
  await expect(page.locator("#bc-dcm-options")).toBeVisible();
  await expectDocumentToFit();

  const rippleTargets = page.getByRole("button", { name: "Set ripple targets" });
  await rippleTargets.press("Enter");
  await expect(rippleTargets).toHaveAttribute("aria-pressed", "true");
  expect(await rippleTargets.evaluate(button => button.scrollWidth - button.clientWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator("#out-design-c")).not.toHaveText("—");
  await expectDocumentToFit();
});

for (const [systemPreference, widths] of [["light", [1440, 768, 320]], ["dark", [1000, 390, 640]]]) {
  for (const width of widths) {
    test(`engineering typography at ${width}px with a ${systemPreference} system preference`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: width === 640 ? 450 : 900 });
      await page.emulateMedia({ colorScheme: systemPreference });
      const fonts = new Map();
      page.on("response", (response) => {
        if (response.request().resourceType() === "font") fonts.set(response.url(), response.status());
      });
      for (const [name, route] of pages) {
        await page.goto(route);
        if (route === LT83402_PROJECT_ROUTE) {
          await openDesignNotes(page);
          await page.locator("#noise-data > summary").press("Enter");
        }
        await settleVisualPage(page);
        await expect(page.locator("html")).toHaveCSS("color-scheme", /^(only light|light( only)?)$/);
        if (name === "converter") {
          await expect(page.locator(".bc-schematic-reference a")).toHaveCSS("text-decoration-line", "underline");
          const balance = page.getByRole("heading", { level: 2, name: "Steady-state balance and DCM" });
          await expect(balance.getByText("DCM", { exact: true })).toHaveCSS("font-style", "normal");
        }
        if (name === "pipeline") {
          await expect(page.locator("h1")).toHaveText("Two-Stage Pipeline SAR ADC");
          await expect(page.locator(".project-credits")).toContainText("StrongARM comparator");
          await expect(page.locator(".project-dek")).toContainText("25MS/s converter");
        }
        if (name === "project") {
          const emphasis = page.locator(".project-body em").filter({ hasText: /^upper$/ });
          const strong = page.locator(".project-body strong").filter({ hasText: /^conversion residue$/ });
          await expect(emphasis).toHaveCSS("font-family", editorialFamily);
          await expect(emphasis).toHaveCSS("font-style", "italic");
          await expect(strong).toHaveCSS("font-family", editorialFamily);
          await expect(strong).toHaveCSS("font-weight", "700");
        }
        for (const [id, terms] of uprightHeadingTerms[name] || []) {
          const heading = page.getByRole("heading").and(page.locator(`#${id}`));
          for (const term of terms) {
            await expect(heading.getByText(term, { exact: true })).toHaveCSS("font-style", "normal");
          }
        }
        const styles = await page.evaluate(() => {
          const style = (element) => {
            const s = getComputedStyle(element);
            return {
              family: s.fontFamily,
              size: s.fontSize,
              line: s.lineHeight,
              weight: s.fontWeight,
              fontStyle: s.fontStyle,
              numbers: s.fontVariantNumeric,
            };
          };
          const visible = (selector) =>
            [...document.querySelectorAll(selector)].filter(
              (el) => el.getClientRects().length,
            );
          const loadedFaces = [...document.fonts].filter(face => face.status === "loaded");
          const faceFamily = face => face.family.replaceAll('"', "");
          return {
            heading: style(document.querySelector("h1")),
            sectionHeadings: visible(".post-content > h2").map(style),
            siteTitle: style(document.querySelector(".site-title")),
            entries: visible("#projects .list-item h3").map(style),
            intro: visible(".hero-lede").map(style),
            reading: visible(".post-content").map(style),
            metadata: visible(".item-meta, .project-publications, .post-meta").map(style),
            captions: visible(".source-figure figcaption").map(style),
            marginLeads: visible(".source-figure--margin-caption > figcaption > strong:first-child").map(style),
            articleControls: visible(".project-contents summary, .noise-figure__choice").map(style),
            inputs: visible(
              'input[type="number"], input[type="text"], select',
            ).map(style),
            metrics: visible(
              ".bc-v, .blx-efficiency-value, .blx-summary-metric strong",
            ).map(style),
            equations: visible(".bc-equation, .project-equation").map((el) => ({
              family: style(el.querySelector("math")).family,
              overflow: el.scrollWidth - el.clientWidth,
            })),
            textFaces: loadedFaces.filter(face => faceFamily(face) === "ET Book").map(face => `${face.style} ${face.weight}`),
            mathFace: loadedFaces.some(face => faceFamily(face) === "STIX Two Math"),
            slantedSymbols: visible("var, var + :is(sub, sup), .math-inline, svg text")
              .filter((el) => getComputedStyle(el).fontStyle !== "normal")
              .map((el) => el.textContent),
            codeFamilies: [...new Set(visible(".post-content code, .post-content pre, .project-body code, .project-body pre")
              .filter((el) => [...el.childNodes].some((node) =>
                node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
              .map((el) => getComputedStyle(el).fontFamily))],
          };
        });
        const mobile = width <= 700;
        const pageTitleSize = mobile ? 32 : 44;
        const readingSize = mobile ? 19 : 21;
        const readingLeading = mobile ? 1.56 : 1.5;
        expect(styles.heading, `${name} heading`).toMatchObject({
          family: expect.stringMatching(editorialFamily),
          size: `${pageTitleSize}px`,
          weight: "400",
          fontStyle: "normal",
        });
        expect(parseFloat(styles.heading.line), `${name} heading leading`).toBeCloseTo(pageTitleSize * 1.08, 1);
        expect(styles.textFaces, `${name} loaded ET Book roman`).toContain("normal 400");
        if (name === "project") expect(styles.textFaces).toEqual(expect.arrayContaining(["italic 400", "normal 700"]));
        if (route.startsWith("/projects/")) {
          expect(styles.sectionHeadings.length, `${name} narrative section headings`).toBeGreaterThan(0);
          for (const section of styles.sectionHeadings) {
            expect(section).toMatchObject({
              family: expect.stringMatching(editorialFamily),
              size: `${mobile ? 23 : 26}px`,
              fontStyle: "italic",
              weight: "400",
            });
          }
        }
        expect(styles.siteTitle.family).toMatch(editorialFamily);
        expect(styles.siteTitle.size).toBe("22px");
        if (name === "home") expect(styles.entries).toHaveLength(INDEX_ROUTES.length);
        for (const s of styles.entries) {
          const size = mobile ? 19 : 20;
          expect(s).toMatchObject({
            family: expect.stringMatching(editorialFamily),
            size: `${size}px`,
            weight: "400",
          });
          expect(parseFloat(s.line)).toBeCloseTo(size * 1.35, 1);
        }
        if (name === "home") expect(styles.intro).toHaveLength(1);
        for (const s of [...styles.intro, ...styles.reading]) {
          expect(s.family).toMatch(editorialFamily);
          expect(s.size).toBe(`${readingSize}px`);
          expect(parseFloat(s.line)).toBeCloseTo(readingSize * readingLeading, 1);
        }
        for (const s of styles.metadata) {
          expect(s).toMatchObject({
            size: "13px",
            line: "19px",
            weight: "400",
          });
          expect(s.family).toContain("Inter");
        }
        for (const s of styles.captions) {
          expect(s).toMatchObject({
            family: expect.stringMatching(editorialFamily),
            size: "16px",
            line: "24px",
            fontStyle: "normal",
          });
        }
        for (const s of styles.marginLeads) {
          expect(s.family).toContain("Inter");
          expect(s.size).toBe("13px");
        }
        for (const s of styles.articleControls) expect(s.family).toContain("Inter");
        for (const s of styles.inputs) {
          expect(s.size, `${name} input`).toBe("16px");
          expect(s.family).toContain("Inter");
        }
        for (const s of styles.equations) {
          expect(s.family).toContain("STIX Two Math");
          expect(s.overflow, `${name} equation`).toBeLessThanOrEqual(1);
        }
        if (styles.equations.length) expect(styles.mathFace, `${name} loaded STIX Two Math`).toBe(true);
        expect(styles.slantedSymbols, `${name} technical symbols and chart labels`).toEqual([]);
        for (const s of styles.metrics)
          expect(s.numbers, `${name} numeric alignment`).toContain(
            "tabular-nums",
          );
        if (name === "loss-workspace") {
          const result = page.locator(".blx-primary-result");
          const value = result.locator(".blx-efficiency-value");
          await expect(value.locator(".blx-term-trigger")).toHaveCSS("font-size", "13px");
          const valueBox = await value.boundingBox();
          const metricsBox = await result.locator(".blx-summary-metrics").boundingBox();
          expect(valueBox.y + valueBox.height).toBeLessThanOrEqual(metricsBox.y);
          for (const metric of await result.locator(".blx-summary-metric strong").all()) {
            await expect(metric).toHaveCSS("white-space", "nowrap");
            const box = await metric.boundingBox();
            expect(box.height).toBeLessThanOrEqual(28);
            expect(box.x + box.width).toBeLessThanOrEqual(metricsBox.x + metricsBox.width + 1);
          }
          if (process.env.THEME_REVIEW_DIR && width <= 390) {
            await mkdir(process.env.THEME_REVIEW_DIR, { recursive: true });
            await result.screenshot({path: path.join(process.env.THEME_REVIEW_DIR,
              `${testInfo.project.name}-loss-summary-${width}.png`)});
          }
        }
        for (const family of styles.codeFamilies)
          expect(family, `${name} uses system monospace for code tokens`).toContain("monospace");
        const overflow = await pageOverflow(page);
        expect(
          overflow.scrollWidth,
          `${name}: ${JSON.stringify(overflow.offenders)}`,
        ).toBeLessThanOrEqual(width + 1);
        // Optional review captures never replace expected screenshots.
        if (
          process.env.THEME_REVIEW_DIR &&
          [1440, 1000, 390, 320].includes(width)
        ) {
          const dir = path.resolve(process.env.THEME_REVIEW_DIR);
          await mkdir(dir, { recursive: true });
          await page.evaluate(() => {
            document.activeElement?.blur();
            document.querySelectorAll(".project-table").forEach(table => { table.scrollLeft = 0; });
            window.scrollTo({ top: 0, behavior: "instant" });
          });
          await page.screenshot({
            path: path.join(
              dir,
              `${testInfo.project.name}-${name}-${width}.png`,
            ),
            fullPage: true,
            animations: "disabled",
          });
        }
      }
      const fontPaths = [...fonts].map(([responseURL, status]) => {
        const url = new URL(responseURL);
        expect(url.origin, "fonts are self-hosted").toBe(new URL(page.url()).origin);
        expect((status >= 200 && status < 300) || status === 304, `${url.pathname} is served`).toBe(true);
        return url.pathname;
      });
      for (const font of ["ETBook-RomanLining", "ETBook-BoldLining", "ETBook-Italic", "InterVariable", "STIXTwoMath-Regular"]) {
        expect(fontPaths.some((pathname) => pathname.endsWith(`/assets/fonts/${font}.woff2`)), `${font} loaded`).toBe(true);
      }
    });
  }
}

test.describe("native engineering notation", () => {
  test.use({ javaScriptEnabled: false });

  test("single-letter MathML identifiers remain upright and equations fit on narrow screens", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    for (const [route, equationCount] of [[PIPELINE_PROJECT_ROUTE, 1], ["/tools/buck-converter/", 3]]) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const equations = page.locator('math[display="block"]');
      await expect(equations).toHaveCount(equationCount);
      const identifiers = equations.locator("mi");
      expect(await identifiers.count()).toBeGreaterThan(5);
      const styledIdentifiers = await identifiers.evaluateAll((tokens) => tokens.map((token) => {
        const style = getComputedStyle(token);
        return { mode: token.getAttribute("mathvariant"), fontStyle: style.fontStyle, transform: style.textTransform };
      }));
      for (const identifier of styledIdentifiers) {
        expect(identifier, route).toEqual({ mode: "normal", fontStyle: "normal", transform: "none" });
      }
      expect(await equations.locator("mfrac").count()).toBeGreaterThan(0);
      for (const equation of await equations.all()) {
        const overflow = await equation.evaluate((math) => math.parentElement.scrollWidth - math.parentElement.clientWidth);
        expect(overflow, route).toBeLessThanOrEqual(1);
      }
    }
  });
});

test("the homepage and calculator keep their light appearance with a saved dark preference", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/tools/buck-converter/"]) {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto(route);
    await page.evaluate(() => localStorage.removeItem("vgmos-theme"));
    await page.reload();
    await settleVisualPage(page);
    const reference = PNG.sync.read(await page.screenshot({ animations: "disabled" }));

    await page.evaluate(() => localStorage.setItem("vgmos-theme", "dark"));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await settleVisualPage(page);
    const withLegacyPreference = PNG.sync.read(await page.screenshot({ animations: "disabled" }));
    expect([withLegacyPreference.width, withLegacyPreference.height]).toEqual([reference.width, reference.height]);

    // Chromium may round a few antialiased border pixels by one level after a reload.
    let largestChannelDelta = 0;
    let totalChannelDelta = 0;
    for (let i = 0; i < reference.data.length; i += 1) {
      const delta = Math.abs(reference.data[i] - withLegacyPreference.data[i]);
      largestChannelDelta = Math.max(largestChannelDelta, delta);
      totalChannelDelta += delta;
    }
    expect(largestChannelDelta, route).toBeLessThanOrEqual(1);
    expect(totalChannelDelta, route).toBeLessThanOrEqual(24);
    await expect(page.locator("html")).toHaveCSS("color-scheme", /^(only light|light( only)?)$/);
    await expect(page.getByRole("button", { name: /switch to .* mode/i })).toHaveCount(0);
  }
});

test("the seven SAR results stay paired with their coefficients across Back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const url = "/projects/georgia-tech-noise-shaping-sar-adc/";
  await page.goto(url);
  const results = page.getByRole("table", { name: "Peak simulated SQNR by oversampling ratio" });
  const settings = page.locator("#loop-coefficients");
  const coefficients = settings.locator("dl:not([aria-label])");
  await expect(settings.locator("summary")).toHaveText("Simulated results and loop coefficients");
  await expect(page.locator("#results")).toBeHidden();
  await expect(coefficients).toBeHidden();
  await settings.locator("summary").press("Enter");
  const names = await results.getByRole("rowheader").allTextContents();
  expect(names).toHaveLength(7);
  await expect(coefficients.locator("dt")).toHaveText(names);
  await expect(coefficients.locator("dd").nth(4)).toContainText("1.5265 / 1.8688");
  await expect(results.getByRole("row", { name: "4th-order 2EF–2EF 87.70dB 115.23dB" })).toBeVisible();
  await coefficients.locator("dd").last().scrollIntoViewIfNeeded();
  const saved = await page.evaluate(() => scrollY);
  // Locator.click scrolls the sticky link toward the viewport center before pointerdown.
  const home = await page.locator(".site-title").boundingBox();
  await page.mouse.click(home.x + home.width / 2, home.y + home.height / 2);
  await expect(page.locator("h1")).toHaveText("Analog and power IC design");
  await page.goBack();
  await expect(coefficients.locator("dd").last()).toBeInViewport();
  await expect.poll(() => page.evaluate(y => Math.abs(scrollY - y), saved)).toBeLessThanOrEqual(2);
  await page.goto("/");
  await page.goto(url);
  await expect(coefficients).toBeHidden();
});

test("both numeric columns fit a phone, with keyboard scrolling for enlarged text", async ({ page }) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/projects/georgia-tech-noise-shaping-sar-adc/", LT83402_PROJECT_ROUTE]) {
      await page.goto(route);
      if (route === LT83402_PROJECT_ROUTE) await openDesignNotes(page);
      await settleVisualPage(page);
      await page.locator(".project-settings > summary").press("Enter");
      // A non-overlay scrollbar reproduces the CI runner's reserved gutter.
      await page.addStyleTag({ content: ".project-table::-webkit-scrollbar { width: 15px; height: 15px; }" });
      const table = page.locator(".project-table[role='region']");
      await expect(table).toHaveCount(1);
      const size = await table.evaluate(el => ({
        width: el.getBoundingClientRect().width,
        available: el.clientWidth,
        content: el.scrollWidth,
      }));
      expect(size.available).toBeCloseTo(size.width, 0);
      expect(size.content, `${route} at ${width}px`).toBeLessThanOrEqual(size.available + 1);
      await expect(table.getByRole("columnheader")).toHaveCount(3);
      if (width === 320) {
        await page.addStyleTag({ content: "html { font-size: 200%; }" });
        await expect(page.locator(".project-table__hint")).toBeVisible();
        await table.focus();
        await table.press("ArrowRight");
        await expect.poll(() => table.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
      }
      expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("forced colors retain visible controls, content and keyboard focus", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/tools/buck-converter/", ...(LOSS_TOOL_SERVED ? [BUCK_LOSS_V2_ROUTE] : [])]) {
    await page.goto(route);
    await settleVisualPage(page);
    const home = page.getByRole("banner").getByRole("link", { name: "Vasu Gupta" });
    await home.focus();
    expect(
      await home.evaluate((el) => getComputedStyle(el).outlineStyle),
    ).not.toBe("none");
    await expect(page.locator("h1")).toBeVisible();
    expect((await pageOverflow(page)).scrollWidth).toBeLessThanOrEqual(391);
  }
});
