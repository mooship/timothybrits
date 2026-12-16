import { describe, expect, it, vi } from "vitest";
import { getFeedItems } from "./feed";

const mockGetCollection = vi.hoisted(() => vi.fn());

vi.mock("astro:content", () => ({
  getCollection: mockGetCollection,
}));

function setupCollections(blog: unknown[], notes: unknown[] = []) {
  mockGetCollection.mockImplementation(async (collection: string) =>
    collection === "notes" ? notes : blog
  );
}

describe("getFeedItems", () => {
  it("returns feed items with rendered HTML and correct URLs", async () => {
    setupCollections([
      {
        id: "test-post.md",
        data: {
          title: "Test Post",
          description: "A test",
          pubDate: new Date("2024-06-01"),
          updatedDate: new Date("2024-06-15"),
          draft: false,
        },
        body: "Hello **world**",
      },
    ]);

    const items = await getFeedItems("https://example.com");
    expect(items).toHaveLength(1);
    expect(items[0].url).toBe("https://example.com/blog/test-post");
    expect(items[0].title).toBe("Test Post");
    expect(items[0].description).toBe("A test");
    expect(items[0].html).toContain("<strong>world</strong>");
    expect(items[0].pubDate).toEqual(new Date("2024-06-01"));
    expect(items[0].updatedDate).toEqual(new Date("2024-06-15"));
  });

  it("uses pubDate as updatedDate when updatedDate is missing", async () => {
    const pubDate = new Date("2024-06-01");
    setupCollections([
      {
        id: "no-update.md",
        data: {
          title: "No Update",
          description: "Desc",
          pubDate,
          draft: false,
        },
        body: "Content",
      },
    ]);

    const items = await getFeedItems("https://example.com");
    expect(items[0].updatedDate).toEqual(pubDate);
  });

  it("returns an empty array when there are no posts", async () => {
    setupCollections([]);
    const items = await getFeedItems("https://example.com");
    expect(items).toEqual([]);
  });

  it("adds notes, sorted with the posts newest first", async () => {
    setupCollections(
      [
        {
          id: "post.md",
          data: {
            title: "A Post",
            description: "Desc",
            pubDate: new Date("2026-12-01"),
            draft: false,
          },
          body: "Post body",
        },
      ],
      [
        {
          id: "2026-12-15-zed.md",
          data: { pubDate: new Date("2026-12-15"), draft: false },
          body: "I've moved to *Zed*. It stays out of the way.",
        },
      ]
    );

    const items = await getFeedItems("https://example.com");
    expect(items.map((item) => item.url)).toEqual([
      "https://example.com/notes/2026-12-15-zed",
      "https://example.com/blog/post",
    ]);
    expect(items[0].title).toBe("I’ve moved to Zed");
    expect(items[0].description).toBe(
      "I’ve moved to Zed. It stays out of the way."
    );
    expect(items[0].html).toContain("<em>Zed</em>");
    expect(items[0].updatedDate).toEqual(new Date("2026-12-15"));
  });
});
