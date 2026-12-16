import { getBlogPosts, getPostUrl } from "./blog";
import { renderMarkdownToHtml } from "./markdown";
import {
  getNoteDescription,
  getNotes,
  getNoteTitle,
  getNoteUrl,
} from "./notes";

/**
A post or note normalized for feed output, shared across the RSS, Atom, and JSON Feed endpoints.
*/
interface FeedItem {
  url: string;
  title: string;
  description: string;
  html: string;
  pubDate: Date;
  updatedDate: Date;
}

/**
Builds the feed items shared by `/rss.xml`, `/atom.xml`, and `/feed.json`
so all three stay in sync: every post and every note, newest first.
`updatedDate` falls back to `pubDate` for posts that have never been
updated; notes are never updated.
*/
export async function getFeedItems(siteUrl: string): Promise<FeedItem[]> {
  const [posts, notes] = await Promise.all([getBlogPosts(), getNotes()]);
  const items = await Promise.all([
    ...posts.map(async (post) => ({
      url: getPostUrl(siteUrl, post.id),
      title: post.data.title,
      description: post.data.description,
      html: await renderMarkdownToHtml(post.body),
      pubDate: post.data.pubDate,
      updatedDate: post.data.updatedDate ?? post.data.pubDate,
    })),
    ...notes.map(async (note) => ({
      url: getNoteUrl(siteUrl, note.id),
      title: getNoteTitle(note),
      description: getNoteDescription(note),
      html: await renderMarkdownToHtml(note.body),
      pubDate: note.data.pubDate,
      updatedDate: note.data.pubDate,
    })),
  ]);
  return items.toSorted((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());
}
