import { expect, test } from "@playwright/test";

test("calculator result handoff opens the length converter with the value", async ({ page }) => {
  await page.goto("/calculator", { waitUntil: "domcontentloaded" });

  const expression = page.getByPlaceholder("Type expression (e.g. 15 + 20 * 2)...");
  await expression.fill("15 + 20 * 2");
  await expression.press("Enter");

  await page.getByRole("button", { name: "Convert to length" }).click();

  await expect(page).toHaveURL(/\/length\?value=55$/);
  await expect(page.getByRole("heading", { name: "Length Converter", exact: true })).toBeVisible();
  await expect(page.getByLabel("From")).toHaveValue("55");
});
