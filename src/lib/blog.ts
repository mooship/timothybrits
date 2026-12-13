import { getCollection } from "astro:content";

/**
Derives a post's URL slug from its content collection id, e.g. "my-post.md" -> "my-post".
*/
export function getPostSlug(id: string): string {
  return id.replace(/\.md$/, "");
}

/**
Builds the absolute URL for a post from a site origin and its content collection id.
*/
export function getPostUrl(siteUrl: string, id: string): string {
  return `${siteUrl}/blog/${getPostSlug(id)}`;
}

/**
Returns all non-draft blog posts, sorted newest `pubDate` first.
*/
export async function getBlogPosts() {
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  return posts.toSorted(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );
}

interface FeaturablePost {
  data: { featured: boolean };
}

/**
Filters an already-sorted list of posts down to those marked `featured: true`
in their frontmatter, keeping the order.
*/
export function getFeaturedPosts<T extends FeaturablePost>(posts: T[]): T[] {
  return posts.filter((post) => post.data.featured);
}

/**
The posts `getFeaturedPosts` leaves out, keeping the order.
*/
export function getUnfeaturedPosts<T extends FeaturablePost>(posts: T[]): T[] {
  return posts.filter((post) => !post.data.featured);
}

export interface AdjacentPost {
  slug: string;
  title: string;
}

export interface AdjacentPosts {
  prev: AdjacentPost | undefined;
  next: AdjacentPost | undefined;
}

interface NavigablePost {
  id: string;
  data: { title: string };
}

/**
Finds the posts adjacent to `currentSlug` within an already-sorted list.
Because `posts` is newest-first, `prev` (older) sits at the next index and
`next` (newer) sits at the previous index. Returns both as `undefined`
when `currentSlug` isn't found, or when at either end of the list.
*/
export function getAdjacentPosts(
  posts: NavigablePost[],
  currentSlug: string
): AdjacentPosts {
  const index = posts.findIndex((post) => getPostSlug(post.id) === currentSlug);
  if (index === -1) return { prev: undefined, next: undefined };

  const older = posts[index + 1];
  const newer = posts[index - 1];

  return {
    prev: older
      ? { slug: getPostSlug(older.id), title: older.data.title }
      : undefined,
    next: newer
      ? { slug: getPostSlug(newer.id), title: newer.data.title }
      : undefined,
  };
}
