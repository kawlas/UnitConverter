import { expect, test } from "@playwright/test";

test.describe("scroll to top on navigation", () => {
  test("desktop navigation from the bottom starts at the top", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.locator("nav").getByRole("link", { name: "Length", exact: true }).click();
    await expect(page).toHaveURL(/\/length/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("mobile menu navigation from the bottom starts at the top", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Length", exact: true }).first().click();
    await expect(page).toHaveURL(/\/length/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});