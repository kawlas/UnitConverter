import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";

// /data is not a page (it 404s); the Digital Data category is /digital.
const routes = [
  "/",
  "/length",
  "/length/meters-to-feet",
  "/height",
  "/fuel",
  "/digital",
  "/temperature",
] as const;

const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844 },
  { name: "small-mobile", width: 320, height: 568 },
] as const;

const converterRoutes = new Set(["/length", "/length/meters-to-feet", "/height", "/fuel", "/digital", "/temperature"]);
const routesWithControls = new Set(["/length", "/length/meters-to-feet", "/height", "/fuel", "/digital", "/temperature"]);

async function assertNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));

  expect(dimensions.document, `document scrollWidth ${dimensions.document} exceeds viewport ${dimensions.viewport}`).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.body, `body scrollWidth ${dimensions.body} exceeds viewport ${dimensions.viewport}`).toBeLessThanOrEqual(dimensions.viewport);
}

async function assertPrimaryControlAboveFold(
  page: Page,
  viewport: { width: number; height: number },
  requireControl: boolean,
) {
  const metrics = await page.evaluate((vh) => {
    const main = document.querySelector("main");
    const controls = main
      ? Array.from(main.querySelectorAll<HTMLElement>("input, select, textarea, [role='combobox'], button[aria-label]"))
      : [];
    const visible = controls.filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0;
    });
    const first = visible[0];
    const h1 = document.querySelector("h1")?.getBoundingClientRect();
    return {
      h1Top: h1?.top ?? null,
      controlTop: first?.getBoundingClientRect().top ?? null,
      viewportHeight: vh,
    };
  }, viewport.height);

  expect(metrics.h1Top, "h1 must start inside the viewport at 320px").not.toBeNull();
  expect(metrics.h1Top as number, `h1 starts ${metrics.h1Top}px below the ${metrics.viewportHeight}px viewport`).toBeLessThan(metrics.viewportHeight);
  if (requireControl) {
    expect(metrics.controlTop, "no primary control found inside main").not.toBeNull();
    expect(metrics.controlTop as number, `first primary control starts ${metrics.controlTop}px below the ${metrics.viewportHeight}px viewport`).toBeLessThan(metrics.viewportHeight);
  }
}

async function focusInsideDialog(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const dialog = document.querySelector("dialog[open]");
    return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement));
  });
}

for (const viewport of viewports) {
  for (const route of routes) {
    test(`${viewport.name} ${route} has no serious or critical accessibility violations`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page }).analyze();
      const blockingViolations = results.violations.filter(({ impact }) => impact === "serious" || impact === "critical");
      expect(blockingViolations, JSON.stringify(blockingViolations, null, 2)).toEqual([]);
    });
  }
}

for (const viewport of viewports) {
  for (const route of routes) {
    test(`${viewport.name} ${route} has no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");
      await assertNoHorizontalOverflow(page);
    });
  }
}

test("every matrix route serves a real page instead of a 404", async ({ page }) => {
  for (const route of routes) {
    const response = await page.request.get(route);
    expect(response.status(), `${route} should return 200`).toBe(200);
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).not.toHaveText("Page not found");
  }
});

test("320px keeps the h1 and the first primary control above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const route of converterRoutes) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await assertPrimaryControlAboveFold(page, { width: 320, height: 568 }, routesWithControls.has(route));
  }
});

test("unit note dialog is modal and returns focus to the trigger on Escape", async ({ page }) => {
  await page.goto("/length?from=kilometers&to=miles&value=1", { waitUntil: "domcontentloaded" });

  const trigger = page.getByRole("button", { name: "What is Meters?" });
  const dialog = page.getByRole("dialog");
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("The base unit of length in the SI system.");
  await expect.poll(() => dialog.evaluate((el) => el.matches(":modal"))).toBe(true);

  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press("Tab");
    expect(await focusInsideDialog(page), `focus left the dialog after Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press("Shift+Tab");
    expect(await focusInsideDialog(page), `focus left the dialog after Shift+Tab ${i + 1}`).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("search popup closes with Escape and keeps focus in the combobox", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const search = page.getByRole("combobox", { name: "Search categories, units, or type a conversion" });
  await search.fill("length");
  await expect(search).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(search).toHaveAttribute("aria-expanded", "false");
  await expect(search).toBeFocused();
});

test("all-units table exposes scoped headers and keyboard-accessible unit notes", async ({ page }) => {
  await page.goto("/length?from=kilometers&to=miles&value=1", { waitUntil: "domcontentloaded" });

  const table = page.locator("table").first();
  await expect(table).toBeVisible();
  await expect(table.locator('thead th[scope="col"]').first()).toBeVisible();
  await expect(table.locator('tbody th[scope="row"]').first()).toBeVisible();

  const noteButton = page.getByRole("button", { name: "What is Meters?" });
  await noteButton.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});