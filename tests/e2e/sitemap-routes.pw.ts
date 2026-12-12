import { expect, test } from "@playwright/test";

test("sitemap paths match prerendered canonical HTML documents", async ({ request }) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.status()).toBe(200);
  expect(sitemapResponse.headers()["content-type"]).toContain("xml");

  const sitemap = await sitemapResponse.text();
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, location]) => location,
  );

  expect(locations).toHaveLength(41);
  expect(new Set(locations).size).toBe(locations.length);

  for (const location of locations) {
    const url = new URL(location);
    const route = url.pathname;
    const response = await request.get(route);
    expect(response.status(), `${route} should return 200`).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");

    const html = await response.text();
    expect((html.match(/<title(?:\s[^>]*)?>/g) ?? []).length, `${route} title count`).toBe(1);
    expect((html.match(/<link\b[^>]*rel="canonical"/g) ?? []).length, `${route} canonical count`).toBe(1);
    expect(html, `${route} should self-canonicalize`).toContain(
      `href="${location}"`,
    );
  }
});
