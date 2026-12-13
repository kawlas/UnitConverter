import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDirectory = join(projectRoot, "dist");
const sitemapPath = join(projectRoot, "public", "sitemap.xml");
const SITE_ORIGIN = "https://qconverter.netlify.app";
const ALLOWED_JSONLD_TYPES = new Set([
  "WebApplication",
  "SoftwareApplication",
  "WebSite",
  "BreadcrumbList",
  "FAQPage",
]);

const fail = (messages) => {
  if (messages.length === 0) return;
  throw new Error(
    `SEO audit failed for ${messages.length} route check(s):\n${messages
      .map((message) => `  - ${message}`)
      .join("\n")}`,
  );
};

const readRoutesFromSitemap = async () => {
  const sitemap = await readFile(sitemapPath, "utf8");
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, location]) => new URL(location).pathname,
  );
  if (paths.length === 0) throw new Error("Sitemap lists no routes.");
  if (paths.length !== new Set(paths).size) {
    throw new Error("Sitemap contains duplicate paths.");
  }
  return paths;
};

const htmlFileForRoute = (route) =>
  route === "/"
    ? join(distDirectory, "index.html")
    : join(distDirectory, route.slice(1), "index.html");

const walkPrerenderedRoutes = async () => {
  const routes = [];
  const visit = async (directory) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === "assets") continue;
      const entryPath = join(directory, entry.name);
      if (entry.isDirectory()) await visit(entryPath);
      else if (entry.name === "index.html") {
        const relative = entryPath.slice(distDirectory.length).replace(/\/index\.html$/, "");
        routes.push(relative || "/");
      }
    }
  };
  await visit(distDirectory);
  return routes.sort();
};

const extractMeta = (html, attribute, name) => {
  const pattern = new RegExp(`<meta\\b[^>]*${attribute}="${name}"[^>]*content="([^"]*)"`, "i");
  const match = html.match(pattern);
  if (match) return match[1];
  const reversed = new RegExp(`<meta\\b[^>]*content="([^"]*)"[^>]*${attribute}="${name}"`, "i");
  return html.match(reversed)?.[1] ?? null;
};

const extractJsonLd = (html, route, problems) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  if (blocks.length === 0) problems.push(`${route}: no JSON-LD block`);
  const types = [];
  for (const [, raw] of blocks) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      problems.push(`${route}: JSON-LD is not valid JSON`);
      continue;
    }
    const items = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of items) {
      const type = item?.["@type"];
      if (typeof type !== "string" || !ALLOWED_JSONLD_TYPES.has(type)) {
        problems.push(`${route}: unexpected JSON-LD type ${JSON.stringify(type)}`);
        continue;
      }
      if (types.includes(type)) problems.push(`${route}: duplicate JSON-LD type ${type}`);
      types.push(type);
    }
  }
  return types;
};

const routes = await readRoutesFromSitemap();
const prerendered = await walkPrerenderedRoutes();
const missing = routes.filter((route) => !prerendered.includes(route));
const extra = prerendered.filter((route) => !routes.includes(route));
if (missing.length) throw new Error(`Sitemap routes without prerendered HTML: ${missing.join(", ")}`);
if (extra.length) throw new Error(`Prerendered HTML routes missing from sitemap: ${extra.join(", ")}`);

const problems = [];
const summaries = [];
const titles = new Map();
const descriptions = new Map();

for (const route of routes) {
  await stat(htmlFileForRoute(route));
  const html = await readFile(htmlFileForRoute(route), "utf8");

  const titleMatches = [...html.matchAll(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/g)];
  if (titleMatches.length !== 1) problems.push(`${route}: expected exactly one title, found ${titleMatches.length}`);
  const title = titleMatches[0]?.[1]?.trim() ?? "";
  if (!title) problems.push(`${route}: empty title`);
  if (title.length > 60) problems.push(`${route}: title is ${title.length} characters (max 60)`);
  const duplicateTitle = titles.get(title);
  if (duplicateTitle) problems.push(`${route}: title duplicates ${duplicateTitle}`);
  else titles.set(title, route);

  const description = extractMeta(html, "name", "description") ?? "";
  if (!description) problems.push(`${route}: missing description`);
  if (description.length < 50 || description.length > 155) {
    problems.push(`${route}: description is ${description.length} characters (expected 50-155)`);
  }
  const duplicateDescription = descriptions.get(description);
  if (duplicateDescription) problems.push(`${route}: description duplicates ${duplicateDescription}`);
  else descriptions.set(description, route);

  const canonicalMatches = [...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)];
  if (canonicalMatches.length !== 1) problems.push(`${route}: expected exactly one canonical, found ${canonicalMatches.length}`);
  const canonical = canonicalMatches[0]?.[0]?.match(/href="([^"]*)"/)?.[1] ?? "";
  const expectedCanonical = `${SITE_ORIGIN}${route}`;
  if (canonical !== expectedCanonical) problems.push(`${route}: canonical ${canonical} !== ${expectedCanonical}`);

  for (const property of ["og:type", "og:title", "og:description", "og:url", "og:image"]) {
    const value = extractMeta(html, "property", property);
    if (!value) problems.push(`${route}: missing ${property}`);
    if (property === "og:url" && value && value !== expectedCanonical) {
      problems.push(`${route}: ${property} ${value} !== ${expectedCanonical}`);
    }
  }
  for (const name of ["twitter:card", "twitter:title", "twitter:description", "twitter:image"]) {
    if (!extractMeta(html, "name", name)) problems.push(`${route}: missing ${name}`);
  }

  const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1Count !== 1) problems.push(`${route}: expected exactly one h1, found ${h1Count}`);

  const internalLinks = new Set([...html.matchAll(/href="(\/[^"#?]*)"/g)].map(([, href]) => href));
  if (internalLinks.size < 10) problems.push(`${route}: only ${internalLinks.size} internal links (min 10)`);

  if (!/<html[^>]*lang="en"/.test(html)) problems.push(`${route}: missing lang="en" on <html>`);
  if (!/<meta\b[^>]*name="viewport"/.test(html)) problems.push(`${route}: missing viewport meta`);

  const jsonLdTypes = extractJsonLd(html, route, problems);
  summaries.push({ route, title, titleLength: title.length, description, descriptionLength: description.length, jsonLdTypes, internalLinks: internalLinks.size });
}

fail(problems);

const titleLengths = summaries.map(({ titleLength }) => titleLength);
const descriptionLengths = summaries.map(({ descriptionLength }) => descriptionLength);
const jsonLdBlocks = summaries.reduce((total, { jsonLdTypes }) => total + jsonLdTypes.length, 0);
const minInternalLinks = Math.min(...summaries.map(({ internalLinks }) => internalLinks));

console.log(
  [
    `PASS SEO/prerender audit: ${summaries.length}/${routes.length} routes`,
    `titles unique ${titles.size}/${summaries.length}, length ${Math.min(...titleLengths)}-${Math.max(...titleLengths)}`,
    `descriptions unique ${descriptions.size}/${summaries.length}, length ${Math.min(...descriptionLengths)}-${Math.max(...descriptionLengths)}`,
    `canonical/OG/Twitter complete ${summaries.length}/${summaries.length}`,
    `JSON-LD blocks ${jsonLdBlocks}, valid and typed on every route`,
    `internal links min ${minInternalLinks} per route`,
  ].join("\n"),
);
