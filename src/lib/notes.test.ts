import { describe, expect, it, vi } from "vitest";
import {
  excerpt,
  getNoteDescription,
  getNotes,
  getNoteTitle,
  getNoteUrl,
} from "./notes";

const mockGetCollection = vi.hoisted(() => vi.fn());

vi.mock("astro:content", () => ({
  getCollection: mockGetCollection,
}));

describe("getNoteUrl", () => {
  it("builds the note's address under /notes", () => {
    expect(getNoteUrl("https://example.com", "2026-12-15-zed.md")).toBe(
      "https://example.com/notes/2026-12-15-zed"
    );
  });
});

describe("excerpt", () => {
  it("keeps text that already fits", () => {
    expect(excerpt("Short and sweet.", 40)).toBe("Short and sweet.");
  });

  it("cuts at a word boundary and adds an ellipsis", () => {
    expect(excerpt("The garden is thriving despite the restrictions", 24)).toBe(
      "The garden is thriving…"
    );
  });

  it("drops a trailing comma before the ellipsis", () => {
    expect(excerpt("Fast, quiet, and out of the way", 12)).toBe("Fast, quiet…");
  });

  it("prefers to end at a clause when one falls in the second half", () => {
    expect(
      excerpt("The garden is thriving despite the heat, and the pots too", 50)
    ).toBe("The garden is thriving despite the heat…");
  });

  it("cuts mid-word when the first word is longer than the limit", () => {
    expect(excerpt("Supercalifragilistic", 5)).toBe("Super…");
  });
});

describe("getNoteTitle", () => {
  it("uses the title when the note has one", () => {
    expect(getNoteTitle({ data: { title: "On Zed" }, body: "I moved." })).toBe(
      "On Zed"
    );
  });

  it("uses the first sentence when it is short", () => {
    expect(
      getNoteTitle({
        data: {},
        body: "I've moved to **Zed**. It stays out of the way.",
      })
    ).toBe("I’ve moved to Zed");
  });

  it("shortens a long first sentence", () => {
    expect(
      getNoteTitle({
        data: {},
        body: "The garden is thriving despite the water restrictions in Pretoria this year, which surprised me.",
      })
    ).toBe(
      "The garden is thriving despite the water restrictions in Pretoria this…"
    );
  });

  it("falls back to Note for an empty body", () => {
    expect(getNoteTitle({ data: {} })).toBe("Note");
  });
});

describe("getNoteDescription", () => {
  it("gives the note's opening words as plain text", () => {
    expect(getNoteDescription({ data: {}, body: "One *two*.\n\nThree." })).toBe(
      "One two. Three."
    );
  });
});

type Note = { id: string; data: { draft: boolean; pubDate: Date } };

function setupNotes(notes: Note[]) {
  mockGetCollection.mockImplementation(
    async (_collection: unknown, isMatching?: (note: Note) => boolean) =>
      isMatching ? notes.filter((note) => isMatching(note)) : notes
  );
}

describe("getNotes", () => {
  it("reads the notes collection, drops drafts and sorts newest first", async () => {
    setupNotes([
      { id: "b.md", data: { draft: false, pubDate: new Date("2026-12-01") } },
      {
        id: "draft.md",
        data: { draft: true, pubDate: new Date("2026-12-20") },
      },
      { id: "a.md", data: { draft: false, pubDate: new Date("2026-12-10") } },
    ]);

    const notes = await getNotes();
    expect(mockGetCollection).toHaveBeenCalledWith(
      "notes",
      expect.any(Function)
    );
    expect(notes.map((note) => note.id)).toEqual(["a.md", "b.md"]);
  });

  it("puts the later file first when two notes share a date", async () => {
    setupNotes([
      {
        id: "2026-12-15-a.md",
        data: { draft: false, pubDate: new Date("2026-12-15") },
      },
      {
        id: "2026-12-15-b.md",
        data: { draft: false, pubDate: new Date("2026-12-15") },
      },
    ]);

    const notes = await getNotes();
    expect(notes.map((note) => note.id)).toEqual([
      "2026-12-15-b.md",
      "2026-12-15-a.md",
    ]);
  });
});
