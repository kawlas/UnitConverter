import { expect, test } from "@playwright/test";

test("disabled ads leave no placeholder and make no external requests", async ({ page }) => {
  const externalRequests: string[] = [];
  const localOrigin = new URL(process.env.BASE_URL ?? "http://127.0.0.1:4173").origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== localOrigin) externalRequests.push(request.url());
  });

  await page.goto("/length", { waitUntil: "networkidle" });
  const converter = page.getByRole("region", { name: "Length conversion workspace" });
  await expect(converter).toBeVisible();
  await expect(page.getByLabel("Advertisement")).toHaveCount(0);

  const converterBox = await converter.boundingBox();
  expect(converterBox).not.toBeNull();
  expect(externalRequests).toEqual([]);
});

test("home has no ad placeholder below categories and no mobile overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const categories = page.getByRole("region", { name: "Pick a conversion" });
  await expect(categories).toBeVisible();
  await expect(page.getByLabel("Advertisement")).toHaveCount(0);

  const categoriesBox = await categories.boundingBox();
  expect(categoriesBox).not.toBeNull();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
