import { expect, test } from "@playwright/test";

test.describe("calculator locale-aware input", () => {
  const expression = page => page.getByPlaceholder("Type expression (e.g. 15 + 20 * 2)...");

  test("pl-PL accepts comma decimals and space grouping", async ({ page }) => {
    await page.goto("/calculator");
    await page.selectOption("#calculator-locale", "pl-PL");
    await expression(page).fill("2,5");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-display")).toHaveText("2.5");

    await expression(page).fill("1 250");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-display")).toHaveText("1250");
  });

  test("en-US accepts thousands commas and rejects a decimal comma", async ({ page }) => {
    await page.goto("/calculator");
    await page.selectOption("#calculator-locale", "en-US");
    await expression(page).fill("1,250");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-display")).toHaveText("1250");

    await expression(page).fill("2,5");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-error")).toBeVisible();
    await expect(page.getByTestId("calculator-error")).toContainText("valid number");
  });

  test("de-DE and fr-FR use their grouping and decimal separators", async ({ page }) => {
    await page.goto("/calculator");
    await page.selectOption("#calculator-locale", "de-DE");
    await expression(page).fill("1.250,5");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-display")).toHaveText("1250.5");

    await page.selectOption("#calculator-locale", "fr-FR");
    await expression(page).fill("1 250,5");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-display")).toHaveText("1250.5");
  });

  test("units are rejected with an actionable message", async ({ page }) => {
    await page.goto("/calculator");
    await page.selectOption("#calculator-locale", "pl-PL");
    await expression(page).fill("12ft 6in");
    await expression(page).press("Enter");
    await expect(page.getByTestId("calculator-error")).toContainText("Unsupported characters or units");
  });
});