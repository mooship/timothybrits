import { toString as mdastToString } from "mdast-util-to-string";
import readingTime from "reading-time";
import rehypeExternalLinks from "rehype-external-links";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import remarkSmartypants from "remark-smartypants";
import { unified } from "unified";
import { EXTERNAL_LINKS_OPTIONS, SMARTYPANTS_OPTIONS } from "./markdown-config";

/**
Shared remark/rehype pipeline for post bodies. Built once at module scope
so its plugin configuration is identical everywhere it's used (post pages,
feeds, reading-time estimation) and isn't rebuilt per call.
*/
const mdProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkSmartypants, SMARTYPANTS_OPTIONS)
  .use(remarkRehype)
  .use(rehypeExternalLinks, EXTERNAL_LINKS_OPTIONS)
  .use(rehypeStringify);

/** Parses Markdown and curls its quotes, without turning it into HTML. */
const textProcessor = unified()
  .use(remarkParse)
  .use(remarkSmartypants, SMARTYPANTS_OPTIONS);

/**
Renders a post's Markdown body to an HTML string using the shared pipeline.
*/
export async function renderMarkdownToHtml(markdown = ""): Promise<string> {
  return String(await mdProcessor.process(markdown));
}

/**
Estimates reading time (e.g. "3 min read") for a post body. Parses the
Markdown to a syntax tree first so formatting characters aren't counted
as words.
*/
export function computeReadingTime(body = ""): string {
  const tree = mdProcessor.parse(body);
  return readingTime(mdastToString(tree)).text;
}

/**
Reduces Markdown to its words, for excerpts and titles: formatting and link
syntax go, quotes are curled as on the page, and top-level blocks are joined
with a space.
*/
export function toPlainText(markdown = ""): string {
  const tree = textProcessor.parse(markdown);
  textProcessor.runSync(tree);
  return tree.children.map((block) => mdastToString(block)).join(" ");
}
