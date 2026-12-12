import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const localOrigin = new URL(process.env.BASE_URL ?? "http://127.0.0.1:4173").origin;
const policy = readFileSync("netlify.toml", "utf8")
  .match(/Content-Security-Policy = "([^"]+)"/)?.[1];
const adsScriptTemplate = readFileSync("src/components/GoogleAds.tsx", "utf8")
  .match(/src=\{`([^`]+)`\}/)?.[1];

test("enforces the Netlify CSP while GA remains consent-gated", async ({ page }) => {
  expect(policy).toBeDefined();
  const externalRequests: string[] = [];
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== localOrigin) externalRequests.push(request.url());
  });
  await page.route("https://www.googletagmanager.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: 'fetch("https://www.google-analytics.com/g/collect?test=1", { mode: "cors" });',
    });
  });
  await page.route("https://www.google-analytics.com/**", async (route) => {
    await route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  });

  const response = await page.goto("/length", { waitUntil: "networkidle" });
  expect(await response?.headerValue("content-security-policy")).toBe(policy);
  await expect(page.getByRole("region", { name: "Analytics privacy choices" })).toBeVisible();
  expect(externalRequests).toEqual([]);

  await page.getByRole("button", { name: "Allow optional analytics" }).click();
  await expect.poll(() =>
    externalRequests.filter((url) => new URL(url).hostname === "www.googletagmanager.com").length,
  ).toBe(1);
  await expect.poll(() =>
    externalRequests.filter((url) => new URL(url).hostname === "www.google-analytics.com").length,
  ).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});

test("disabled AdSense makes no calls and its enabled origins pass CSP", async ({ page }) => {
  expect(policy).toBeDefined();
  expect(adsScriptTemplate).toBeDefined();
  const externalRequests: string[] = [];
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== localOrigin) externalRequests.push(request.url());
  });
  const enabledAdOrigins = [
    "https://pagead2.googlesyndication.com",
    "https://googleads.g.doubleclick.net",
    "https://tpc.googlesyndication.com",
  ];
  await page.route("https://pagead2.googlesyndication.com/**", async (route) => {
    if (route.request().url().includes("/adsbygoogle.js")) {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        headers: { "access-control-allow-origin": "*" },
        body: `
          fetch("https://pagead2.googlesyndication.com/pagead/test-connect", { mode: "cors" });
          const frame = document.createElement("iframe");
          frame.src = "https://googleads.g.doubleclick.net/pagead/test-frame";
          document.body.append(frame);
          const image = new Image();
          image.src = "https://tpc.googlesyndication.com/pagead/test-image";
          document.body.append(image);
        `,
      });
      return;
    }
    await route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.route("https://googleads.g.doubleclick.net/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>mock ad</title>" });
  });
  await page.route("https://tpc.googlesyndication.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/zXcAAAAASUVORK5CYII=", "base64"),
    });
  });

  const response = await page.goto("/length", { waitUntil: "networkidle" });
  expect(await response?.headerValue("content-security-policy")).toBe(policy);
  expect(externalRequests).toEqual([]);

  const adsScriptSource = adsScriptTemplate!.replace("${adConfig.clientId}", "ca-pub-test");
  await page.evaluate((src) => {
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = src;
    document.head.append(script);
  }, adsScriptSource);
  await expect.poll(() =>
    enabledAdOrigins.every((origin) => externalRequests.some((url) => url.startsWith(origin))),
  ).toBe(true);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});

declare global {
  interface Window {
    __cspViolations: string[];
  }
}
