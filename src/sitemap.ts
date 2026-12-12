import { canonicalRoutes } from "./lib/canonical-routes";

const baseUrl = 'https://qconverter.netlify.app';

export function generateSitemapXML(): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  for (const route of canonicalRoutes) {
    const segments = route.split("/").filter(Boolean);
    const changefreq = route === "/" ? "daily" : "weekly";
    const priority = route === "/" ? "1.0" : segments.length === 2 ? "0.6" : "0.8";
    xml += `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
  }

  xml += '</urlset>';
  return xml;
}
