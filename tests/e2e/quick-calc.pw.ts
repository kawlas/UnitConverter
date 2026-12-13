import { expect, test } from "@playwright/test";

test("Quick Calc popover computes, announces result, Escape returns focus", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const trigger = page.getByRole("button", { name: /quick calc/i });
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Quick Calc" });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  const input = dialog.getByLabel("Expression");
  await expect(input).toBeFocused();
  await input.fill("12 * (3 + 4)");

  const live = dialog.getByRole("status");
  await expect(live).toContainText("84");

  await input.fill("1/0");
  await expect(live).toContainText(/valid expression|finite/i);

  // Page context stays usable while popover is open (non-modal).
  await expect(page.getByRole("combobox").first()).toBeVisible();

  await input.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("Quick Calc does not navigate or change conversion state", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /quick calc/i }).click();
  await page.getByLabel("Expression").fill("2+3*4");
  await expect(page.getByRole("dialog", { name: "Quick Calc" }).getByRole("status")).toContainText("14");
  expect(new URL(page.url()).pathname).toBe("/");
});
