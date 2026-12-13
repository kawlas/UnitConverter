import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const searchName = "Search categories, units, or type a conversion";
const localOrigin = new URL(process.env.BASE_URL ?? "http://127.0.0.1:4173").origin;

test("search exposes one explicit clear control", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });

  await expect(search).toHaveAttribute("type", "text");
  await expect(search).toHaveAttribute("inputmode", "search");
  await expect(search).toHaveAttribute("enterkeyhint", "search");
  await expect(search).toHaveAttribute("autocapitalize", "off");
  await expect(search).toHaveAttribute("spellcheck", "false");
  await search.fill("10 kg to g");

  const clear = page.getByRole("button", { name: "Clear search" });
  await expect(clear).toHaveCount(1);
  await clear.click();
  await expect(search).toHaveValue("");
});

test("a typed conversion previews the answer and opens shareable calculator state", async ({ page }) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== localOrigin) externalRequests.push(request.url());
  });

  await page.goto("/", { waitUntil: "networkidle" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("5 ft to cm");

  const smartOption = page.getByRole("option", { name: /Instant answer.*5 ft to cm.*152\.4 cm/i });
  await expect(smartOption).toBeVisible();
  await expect(smartOption).toHaveAttribute("href", "/length?from=feet&to=centimeters&value=5");
  await search.press("Enter");

  await expect(page).toHaveURL(/\/length\?from=feet&to=centimeters&value=5$/);
  await expect(page.getByRole("heading", { name: "Length Converter", exact: true })).toBeVisible();
  await expect(page.locator("#length-result")).toHaveValue("152.4");
  expect(externalRequests).toEqual([]);
});

test("copies a self-contained instant answer without leaving home", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("10 kg to g");

  const copyAnswer = page.getByRole("button", { name: "Copy instant answer" });
  await expect(copyAnswer).toBeVisible();

  const heroBox = await page.locator('section[aria-labelledby="hero-heading"]').boundingBox();
  const copyBox = await copyAnswer.boundingBox();
  expect(heroBox, "home hero not found").not.toBeNull();
  expect(copyBox, "copy action not found").not.toBeNull();
  expect(copyBox!.y + copyBox!.height, "copy action must not be clipped by the home hero")
    .toBeLessThanOrEqual(heroBox!.y + heroBox!.height);

  await copyAnswer.click();

  await expect(page.getByRole("status", { name: "Copy status" })).toHaveText("Answer copied.");
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("10 kg = 10,000 g");
});

test("smart conversion is the first keyboard option", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("100 C in F");
  await page.getByRole("heading", { name: "Convert anything. Just ask." }).click();
  await expect(page.getByRole("option", { name: /Instant answer/i })).toBeHidden();
  await search.focus();
  await expect(page.getByRole("option", { name: /Instant answer/i })).toBeVisible();
  await search.press("ArrowDown");

  await expect(search).toHaveAttribute("aria-activedescendant", "conversion-search-option-smart");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/temperature\?from=celsius&to=fahrenheit&value=100$/);
  await expect(page.locator("#temperature-result")).toHaveValue("212");
});

test("ambiguous or incompatible units get local, actionable feedback", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });

  await search.fill("5 m to kg");
  await expect(page.getByRole("status").filter({ hasText: /same category/i })).toContainText(/same category/i);
});

test("out-of-range freeform input shows an error instead of blanking the app", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("1e120 meters");
  await expect(page.getByRole("status")).toContainText(/shareable input range/i);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("ambiguous abbreviations show both results and let the user choose", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("1 KB to B");

  const ambiguity = page.getByRole("group", { name: "Ambiguous conversion" });
  await expect(ambiguity).toBeVisible();
  await expect(ambiguity.getByRole("button")).toHaveCount(2);
  await expect(ambiguity).toContainText("125 B");
  await expect(ambiguity).toContainText("1,000 B");

  await ambiguity.getByRole("button", { name: /1,000 B/ }).click();
  await expect(page).toHaveURL(/\/digital\?from=kilobytes&to=bytes&value=1$/);
  await expect(page.locator("#digital-result")).toHaveValue("1,000");
});

test("single ambiguous abbreviation offers both interpretations", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("1 KB");

  const ambiguity = page.getByRole("group", { name: "Ambiguous conversion" });
  await expect(ambiguity).toBeVisible();
  await expect(ambiguity.getByRole("button")).toHaveCount(2);
  await expect(ambiguity).toContainText("1,000 bit");
  await expect(ambiguity).toContainText("8,000 bit");

  await ambiguity.getByRole("button", { name: /8,000 bit/ }).click();
  await expect(page).toHaveURL(/\/digital\?from=kilobytes&to=bits&value=1$/);
  await expect(page.locator("#digital-result")).toHaveValue("8,000");
});

test("P0 everyday ambiguity offers labelled US/UK and US/metric choices", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("1 gallon");

  const ambiguity = page.getByRole("group", { name: "Ambiguous conversion" });
  await expect(ambiguity).toBeVisible();
  await expect(ambiguity.getByRole("button")).toHaveCount(2);
  await expect(ambiguity).toContainText("US Gallons");
  await expect(ambiguity).toContainText("Imperial Gallons (UK)");
  await expect(ambiguity).toContainText("3.78541 L");
  await expect(ambiguity).toContainText("4.54609 L");

  await ambiguity.getByRole("button", { name: /4\.54609 L/ }).click();
  await expect(page).toHaveURL(/\/volume\?from=imperial_gallons&to=liters&value=1$/);
  await expect(page.locator("#volume-result")).toHaveValue("4.55");
});

test("smart query results remain accessible at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("2,5 kilograms into pounds");
  const answer = page.getByRole("option", { name: /Instant answer/i });
  const copyAnswer = page.getByRole("button", { name: "Copy instant answer" });
  await expect(answer).toBeVisible();
  await expect(copyAnswer).toBeVisible();

  const consentBox = await page.getByRole("region", { name: "Analytics privacy choices" }).boundingBox();
  const unobscuredBottom = consentBox?.y ?? 568;
  for (const control of [search, answer, copyAnswer]) {
    const box = await control.boundingBox();
    expect(box, "primary home conversion control not found").not.toBeNull();
    expect(
      box!.y + box!.height,
      `primary home conversion control bottom (${(box!.y + box!.height).toFixed(0)}) must fit above ${unobscuredBottom.toFixed(0)}px`,
    ).toBeLessThanOrEqual(unobscuredBottom);
  }

  const results = await new AxeBuilder({ page }).include('[role="search"]').analyze();
  expect(results.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("human compound height input is interpreted without manual arithmetic", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });
  await search.fill("5'11\" in cm");

  const answer = page.getByRole("option", { name: /Instant answer.*5 ft 11 in to cm.*180\.34 cm/i });
  await expect(answer).toBeVisible();
  await search.press("Enter");

  await expect(page).toHaveURL(/\/length\?from=inches&to=centimeters&value=71$/);
  await expect(page.locator("#length-result")).toHaveValue("180.34");
});

test("search accepts chat-style how-many and implied-target questions", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });

  await search.fill("how many feet in 3 meters");
  await expect(page.getByRole("option", { name: /Instant answer.*3 m to ft.*9\.84/i })).toBeVisible();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/length\?from=meters&to=feet&value=3$/);
  await expect(page.locator("#length-result")).toHaveValue("9.84");

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await search.fill("10 km miles");
  await expect(page.getByRole("option", { name: /Instant answer.*10 km to mi.*6\.21/i })).toBeVisible();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/length\?from=kilometers&to=miles&value=10$/);
  await expect(page.locator("#length-result")).toHaveValue("6.21");
});

test("example questions expose common weight, area, and fuel intents", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const examples = page.getByLabel("Example conversions");
  await expect(examples.getByRole("button", { name: "10 kg to g" })).toBeVisible();
  await expect(examples.getByRole("button", { name: "5 ha to m²" })).toBeVisible();
  await expect(examples.getByRole("button", { name: "7 L/100km to mpg" })).toBeVisible();

  await examples.getByRole("button", { name: "7 L/100km to mpg" }).click();
  await expect(page.getByRole("option", { name: /Instant answer.*7 L\/100 km to mpg.*33\.602/i })).toBeVisible();
});

test("capital Cal stays the food Calorie while lowercase cal stays thermochemical", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("combobox", { name: searchName });

  await search.fill("1 Cal to J");
  await expect(page.getByRole("option", { name: /Instant answer.*1 kcal to J.*4,184 J/i })).toBeVisible();

  await search.fill("1 cal to J");
  await expect(page.getByRole("option", { name: /Instant answer.*1 cal to J.*4\.184 J/i })).toBeVisible();
});
