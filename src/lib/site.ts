export const SITE_TITLE = "Timothy Brits";
export const SITE_AUTHOR = "Timothy Brits";
export const BLOG_DESCRIPTION =
  "Posts on open-source mapping tools, software, games, science fiction and the climate, by Timothy Brits, a software developer in Pretoria.";

/**
Normalizes Astro's `site` config value to a trailing-slash-free origin
string. Throws if `site` isn't set, since every caller needs an absolute
URL (feeds, sitemap, OG images, `llms.txt`).
*/
export function getSiteUrl(site?: URL): string {
  if (!site) throw new Error("site must be set in astro.config.mjs");
  return site.href.replace(/\/$/, "");
}
