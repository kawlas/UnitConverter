import { expect, test } from "@playwright/test";

// /data is not a route; the Digital Data category is /digital.
const routes = ["/", "/length", "/digital", "/temperature"] as const;

const viewports = [
  { name: "desktop", width: 1440, height: 900, lcpBudget: 2500, routes: routes },
  { name: "mobile", width: 390, height: 844, lcpBudget: 4000, routes: routes },
  { name: "small-mobile", width: 320, height: 568, lcpBudget: 4000, routes: ["/"] },
] as const;

const CLS_BUDGET = 0.1;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const vitals = { lcp: 0, cls: 0, shifts: 0 };
    (window as unknown as { __vitals: typeof vitals }).__vitals = vitals;

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<{ startTime: number }>) {
        vitals.lcp = entry.startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
        if (!entry.hadRecentInput) {
          vitals.cls += entry.value;
          vitals.shifts += 1;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
});

async function readVitals(page: import("@playwright/test").Page) {
  return page.evaluate(() => (window as unknown as { __vitals: { lcp: number; cls: number; shifts: number } }).__vitals);
}

for (const viewport of viewports) {
  for (const route of viewport.routes) {
    test(`${viewport.name} ${route} meets Core Web Vitals budgets`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(route, { waitUntil: "load" });
      await page.waitForTimeout(1000);

      const vitals = await readVitals(page);
      await testInfo.attach("web-vitals", {
        body: JSON.stringify({ route, viewport: viewport.name, ...vitals, budgets: { lcpMax: viewport.lcpBudget, clsMax: CLS_BUDGET } }, null, 2),
        contentType: "application/json",
      });

      expect(vitals.cls, `CLS ${vitals.cls.toFixed(4)} exceeds the 0.1 budget`).toBeLessThan(CLS_BUDGET);
      expect(vitals.lcp, `LCP ${Math.round(vitals.lcp)}ms exceeds budget ${viewport.lcpBudget}ms`).toBeLessThan(viewport.lcpBudget);
    });
  }
}