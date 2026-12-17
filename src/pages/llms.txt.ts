import type { APIContext } from "astro";
import { getBlogPosts, getPostUrl } from "../lib/blog";
import { getNotes, getNoteTitle, getNoteUrl } from "../lib/notes";
import { BLOG_DESCRIPTION, getSiteUrl, SITE_TITLE } from "../lib/site";

/**
Serves `/llms.txt`, an AI-crawler-friendly Markdown index of every page
and published post. Draft posts are excluded automatically since it's
built from `getBlogPosts()`.
*/
export async function GET(context: APIContext) {
  const site = getSiteUrl(context.site);
  const posts = await getBlogPosts();
  const notes = await getNotes();

  const lines = [
    `# ${SITE_TITLE}`,
    "",
    `> ${BLOG_DESCRIPTION}`,
    "",
    "## Pages",
    "",
    `- [Blog](${site}/blog): ${BLOG_DESCRIPTION}`,
    `- [Tags](${site}/blog/tags): Browse posts by tag.`,
    `- [Notes](${site}/notes): Short notes on what I'm doing and noticing. I write these more often than posts.`,
    `- [Now](${site}/now): What I'm working on, reading, playing and thinking about.`,
    `- [The shelf](${site}/shelf): The books, shows, games and hobbies I come back to.`,
    `- [Work](${site}/work): What I want to work on next (web mapping, remote), with my experience, skills, education and contact details.`,
    `- [Uses](${site}/uses): The tools, hardware and software I use daily.`,
    `- [Colophon](${site}/colophon): How this site is built, written, designed and hosted, and what it keeps about your visit.`,
    `- [Links](${site}/links): Sites I like, and a button for linking to this one.`,
    `- [Maps](${site}/maps): A map of Pretoria's recorded jacarandas from open data on GBIF, with a short history of the city and its trees.`,
    `- [Projects](${site}/projects): Open source projects: MapCairn and geolint.`,
    `- [Malak](${site}/malak): Malak is a university student in Gaza, studying remotely. She finished school with top marks and dreams of studying in person, somewhere safe.`,
    `- [Palestine](${site}/palestine): Why I stand with Palestine, as a South African, and what I love about its history, culture, food and art.`,
    `- [MapCairn](${site}/projects/mapcairn): An open source SDK that puts a finished map interface on MapLibre GL JS.`,
    `- [geolint](${site}/projects/geolint): A GeoJSON linter, a command and a library, that finds mistakes a schema check misses.`,
    "",
    "## Posts",
    "",
    `Each post links to its Markdown copy. [All posts in one file](${site}/llms-full.txt).`,
    "",
    ...posts.map(
      (post) =>
        `- [${post.data.title}](${getPostUrl(site, post.id)}.md): ${post.data.description}`
    ),
    "",
    "## Notes",
    "",
    ...notes.map(
      (note) => `- [${getNoteTitle(note)}](${getNoteUrl(site, note.id)}.md)`
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
