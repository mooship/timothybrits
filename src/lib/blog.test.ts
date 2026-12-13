import { describe, expect, it, vi } from "vitest";
import {
  getAdjacentPosts,
  getBlogPosts,
  getFeaturedPosts,
  getPostSlug,
  getUnfeaturedPosts,
} from "./blog";

const mockGetCollection = vi.hoisted(() => vi.fn());

vi.mock("astro:content", () => ({
  getCollection: mockGetCollection,
}));

describe("getPostSlug", () => {
  it("removes .md extension", () => {
    expect(getPostSlug("hello-world.md")).toBe("hello-world");
  });

  it("leaves a slug without an extension unchanged", () => {
    expect(getPostSlug("no-extension")).toBe("no-extension");
  });
});

describe("getAdjacentPosts", () => {
  const posts = [
    { id: "newest.md", data: { title: "Newest Post" } },
    { id: "middle.md", data: { title: "Middle Post" } },
    { id: "oldest.md", data: { title: "Oldest Post" } },
  ];

  it("returns both prev and next for a middle post", () => {
    const result = getAdjacentPosts(posts, "middle");
    expect(result.prev).toEqual({ slug: "oldest", title: "Oldest Post" });
    expect(result.next).toEqual({ slug: "newest", title: "Newest Post" });
  });

  it("returns no next for the newest post", () => {
    const result = getAdjacentPosts(posts, "newest");
    expect(result.next).toBeUndefined();
    expect(result.prev).toEqual({ slug: "middle", title: "Middle Post" });
  });

  it("returns no prev for the oldest post", () => {
    const result = getAdjacentPosts(posts, "oldest");
    expect(result.prev).toBeUndefined();
    expect(result.next).toEqual({ slug: "middle", title: "Middle Post" });
  });

  it("returns both undefined for an unknown slug", () => {
    const result = getAdjacentPosts(posts, "unknown");
    expect(result.prev).toBeUndefined();
    expect(result.next).toBeUndefined();
  });
});

type Post = { id: string; data: { draft: boolean; pubDate: Date } };

function setupPosts(posts: Post[]) {
  mockGetCollection.mockImplementation(
    async (_collection: unknown, isMatching?: (post: Post) => boolean) =>
      isMatching ? posts.filter((post) => isMatching(post)) : posts
  );
}

describe("getBlogPosts", () => {
  it("filters out draft posts", async () => {
    setupPosts([
      {
        id: "published.md",
        data: { draft: false, pubDate: new Date("2024-01-01") },
      },
      {
        id: "draft.md",
        data: { draft: true, pubDate: new Date("2024-02-01") },
      },
    ]);

    const posts = await getBlogPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0].id).toBe("published.md");
  });

  it("sorts posts by pubDate descending", async () => {
    setupPosts([
      {
        id: "older.md",
        data: { draft: false, pubDate: new Date("2024-01-01") },
      },
      {
        id: "newer.md",
        data: { draft: false, pubDate: new Date("2024-06-01") },
      },
      {
        id: "middle.md",
        data: { draft: false, pubDate: new Date("2024-03-01") },
      },
    ]);

    const posts = await getBlogPosts();
    expect(posts.map((p) => p.id)).toEqual([
      "newer.md",
      "middle.md",
      "older.md",
    ]);
  });
});

describe("getFeaturedPosts", () => {
  it("keeps only featured posts, preserving the given order", () => {
    const posts = [
      { id: "a.md", data: { featured: true } },
      { id: "b.md", data: { featured: false } },
      { id: "c.md", data: { featured: true } },
    ];
    expect(getFeaturedPosts(posts).map((p) => p.id)).toEqual(["a.md", "c.md"]);
  });

  it("returns an empty list when nothing is featured", () => {
    expect(
      getFeaturedPosts([{ id: "a.md", data: { featured: false } }])
    ).toEqual([]);
  });
});

describe("getUnfeaturedPosts", () => {
  it("keeps only posts that are not featured, preserving the given order", () => {
    const posts = [
      { id: "a.md", data: { featured: true } },
      { id: "b.md", data: { featured: false } },
      { id: "c.md", data: { featured: false } },
    ];
    expect(getUnfeaturedPosts(posts).map((p) => p.id)).toEqual([
      "b.md",
      "c.md",
    ]);
  });
});
