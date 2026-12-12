import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { categories as categoryDefinitions } from "./conversion-data";
import { pairPagePath, pairPages } from "./pair-pages";
import { canonicalRoutes } from "./canonical-routes";

const projectFile = (...segments: string[]) =>
  readFileSync(join(process.cwd(), ...segments), "utf8");

const canonicalPaths = [...canonicalRoutes];

describe("crawler and route contracts", () => {
  it("publishes a permissive robots file that points at the production sitemap", () => {
    const robots = projectFile("public", "robots.txt");

    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain(
      "Sitemap: https://qconverter.netlify.app/sitemap.xml",
    );
  });

  it("lists every canonical category and no aliases in the XML sitemap", () => {
    const sitemap = projectFile("public", "sitemap.xml");
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      ([, location]) => location,
    );

    expect(sitemap).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    );
    expect(locations).toEqual(
      canonicalPaths.map((path) => `https://qconverter.netlify.app${path}`),
    );
    expect(locations.some((url) => url.includes("/convert/"))).toBe(false);
    expect(locations).toHaveLength(41);
    expect(new Set(locations).size).toBe(locations.length);
  });

  it("redirects the legacy alias without soft-404 catch-all rewrites", () => {
    const redirectLines = projectFile("public", "_redirects")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));

    expect(redirectLines[0]).toBe(
      "/convert/:categoryId /:categoryId 301!",
    );
    const prerenderedPaths = [
      "/calculator",
      ...categoryDefinitions.map(({ id }) => `/${id}`),
      ...pairPages.map(pairPagePath),
    ];
    expect(redirectLines.slice(1)).toEqual(
      prerenderedPaths.map((path) => `${path} ${path}/index.html 200!`),
    );
    expect(redirectLines.some((line) => /\/\s+\/.*301!$/.test(line))).toBe(false);
    expect(redirectLines.some((line) => line.startsWith("/* "))).toBe(false);
  });

  it("ships a standalone noindex page for unknown routes", () => {
    const notFound = projectFile("public", "404.html");

    expect(notFound).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"/);
    expect(notFound).toMatch(/<h1[^>]*>Page not found<\/h1>/);
    expect(notFound).toContain('href="/"');
  });

  it("sets baseline response security headers including CSP", () => {
    const netlify = projectFile("netlify.toml");

    expect(netlify).toContain('X-Content-Type-Options = "nosniff"');
    expect(netlify).toContain('Referrer-Policy = "strict-origin-when-cross-origin"');
    expect(netlify).toContain(
      'Permissions-Policy = "camera=(), microphone=(), geolocation=()"',
    );
    expect(netlify).toContain('X-Frame-Options = "DENY"');
    expect(netlify).toContain("Content-Security-Policy");
    expect(netlify).toContain("[build.processing.html]");
    expect(netlify).toContain("pretty_urls = false");
  });

  it("allows only the configured analytics and AdSense origins in the CSP", () => {
    const netlify = projectFile("netlify.toml");
    const policy = netlify.match(/Content-Security-Policy = "([^"]+)"/)?.[1];
    expect(policy).toBeDefined();

    const directives = new Map(
      policy!.split(";").map((directive) => {
        const [name, ...sources] = directive.trim().split(/\s+/);
        return [name, sources];
      }),
    );
    const sourcesFor = (name: string) => {
      const sources = directives.get(name);
      expect(sources).toBeDefined();
      return sources!;
    };
    const analyticsSource = projectFile("src", "lib", "analytics.ts")
      .match(/script\.src = `([^`]+)`/)?.[1];
    const adsSource = projectFile("src", "components", "GoogleAds.tsx")
      .match(/src=\{`([^`]+)`\}/)?.[1];
    expect(analyticsSource).toBeDefined();
    expect(adsSource).toBeDefined();

    expect(sourcesFor("default-src")).toEqual(["'self'"]);
    expect(sourcesFor("frame-ancestors")).toEqual(["'none'"]);
    expect(sourcesFor("base-uri")).toEqual(["'self'"]);
    expect(sourcesFor("form-action")).toEqual(["'self'"]);
    expect(sourcesFor("script-src")).toEqual(expect.arrayContaining([
      new URL(analyticsSource!).origin,
      new URL(adsSource!).origin,
    ]));
    expect(sourcesFor("connect-src")).toEqual(expect.arrayContaining([
      "'self'",
      "https://www.google-analytics.com",
      "https://pagead2.googlesyndication.com",
    ]));
    expect(sourcesFor("frame-src")).toEqual(expect.arrayContaining([
      "https://googleads.g.doubleclick.net",
      "https://tpc.googlesyndication.com",
    ]));
    expect(sourcesFor("img-src")).toEqual(expect.arrayContaining([
      "https://tpc.googlesyndication.com",
    ]));
    const externalOrigins = new Set(
      [...directives.values()].flat().filter((source) => source.startsWith("https://")),
    );
    expect(externalOrigins).toEqual(new Set([
      new URL(analyticsSource!).origin,
      new URL(adsSource!).origin,
      "https://www.google-analytics.com",
      "https://googleads.g.doubleclick.net",
      "https://tpc.googlesyndication.com",
    ]));
    expect(sourcesFor("script-src")).not.toContain("'unsafe-eval'");
    expect(sourcesFor("script-src")).not.toContain("'unsafe-inline'");
    expect(policy).not.toMatch(/(?:^|\s)(?:https?:\/\/)?\*(?:\.|(?=\s|;|$))/);
  });

  it("defines a standards-compliant installable app manifest", () => {
    const manifest = JSON.parse(projectFile("public", "manifest.webmanifest"));

    expect(manifest).toMatchObject({
      id: "/",
      name: "Q Converter — Measurement Studio",
      short_name: "Q Converter",
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#0f172a",
      background_color: "#0f172a",
    });
    expect(manifest.icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: "/pwa-192.png", sizes: "192x192", type: "image/png" }),
      expect.objectContaining({ src: "/pwa-512.png", sizes: "512x512", type: "image/png" }),
    ]));
  });
});
