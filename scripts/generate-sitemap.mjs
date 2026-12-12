import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const serverEntry = await import(
  pathToFileURL(join(projectRoot, ".prerender", "entry-server.js")).href
);

const routes = serverEntry.prerenderRoutes;
if (!Array.isArray(routes) || routes.length === 0) {
  throw new Error("Canonical prerender route registry is empty.");
}

const uniqueRoutes = [...new Set(routes)];
if (uniqueRoutes.length !== routes.length) {
  throw new Error("Canonical prerender route registry contains duplicates.");
}
if (routes.some((route) => typeof route !== "string" || !route.startsWith("/") || route.includes("/convert/"))) {
  throw new Error("Canonical prerender route registry contains an invalid route.");
}

const baseUrl = "https://qconverter.netlify.app";
const entries = routes.map((route) => {
  const segments = route.split("/").filter(Boolean);
  const changefreq = route === "/" ? "daily" : "weekly";
  const priority = route === "/" ? "1.0" : segments.length === 2 ? "0.6" : "0.8";
  return `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
});

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries,
  "</urlset>",
].join("\n");

await writeFile(join(projectRoot, "public", "sitemap.xml"), `${xml}\n`, "utf8");
await writeFile(join(projectRoot, "dist", "sitemap.xml"), `${xml}\n`, "utf8");

const indexTemplate = await readFile(join(projectRoot, "dist", "index.html"), "utf8");
if (!indexTemplate.includes("<title")) {
  throw new Error("Vite build produced an invalid HTML template.");
}
