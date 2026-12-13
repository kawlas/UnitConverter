import { expect, test } from "@playwright/test";

test("calculator Convert Result opens the length converter with the value", async ({ page }) => {
  await page.goto("/calculator?expr=10%2F2");
  const expression = page.getByPlaceholder(/Type expression/);
  await expect(expression).toHaveValue("10/2");

  await page.getByRole("button", { name: "Convert to length" }).click();
  await expect(page).toHaveURL(/\/length\?value=5$/);
  await expect(page.getByRole("heading", { name: "Length Converter", exact: true })).toBeVisible();
});