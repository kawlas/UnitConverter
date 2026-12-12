import { readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sitemap = await readFile(join(projectRoot, "public", "sitemap.xml"), "utf8");
const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, location]) => new URL(location).pathname);

if (sitemapPaths.length !== new Set(sitemapPaths).size) {
  throw new Error("Sitemap contains duplicate paths.");
}

for (const route of sitemapPaths) {
  const outputFile =
    route === "/"
      ? join(projectRoot, "dist", "index.html")
      : join(projectRoot, "dist", route.slice(1), "index.html");
  await stat(outputFile);
  const html = await readFile(outputFile, "utf8");
  const expectedCanonical = `https://qconverter.netlify.app${route}`;
  const titleCount = (html.match(/<title(?:\s[^>]*)?>/g) ?? []).length;
  const canonicalCount = (html.match(/<link\b[^>]*rel="canonical"/g) ?? []).length;
  if (titleCount !== 1 || canonicalCount !== 1) {
    throw new Error(`Prerendered document ${route} lacks one title or canonical.`);
  }
  if (!html.includes(`href="${expectedCanonical}"`)) {
    throw new Error(`Prerendered document ${route} has a mismatched canonical.`);
  }
  if (!html.includes("<h1")) {
    throw new Error(`Prerendered document ${route} lacks an H1.`);
  }
}

console.log(`PASS sitemap route contract: ${sitemapPaths.length} canonical HTML documents`);
