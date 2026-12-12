import { categories } from "./conversion-data";
import { pairPagePath, pairPages } from "./pair-pages";

export const canonicalRoutes: readonly string[] = [
  "/",
  "/calculator",
  ...categories.map(({ id }) => `/${id}`),
  ...pairPages.map(pairPagePath),
];
