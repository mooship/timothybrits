import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BELLA_LINE,
  incrementSessionCount,
  pickMessage,
  rareMissingLine,
} from "./missing-page";

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  sessionStorage.clear();
});

describe("incrementSessionCount", () => {
  it("starts at 1 for a key with no stored count", () => {
    expect(incrementSessionCount("test-key")).toBe(1);
  });

  it("increments on each call for the same key", () => {
    incrementSessionCount("test-key");
    incrementSessionCount("test-key");
    expect(incrementSessionCount("test-key")).toBe(3);
  });

  it("tracks separate counts per key", () => {
    incrementSessionCount("a");
    incrementSessionCount("a");
    incrementSessionCount("b");
    expect(incrementSessionCount("a")).toBe(3);
    expect(incrementSessionCount("b")).toBe(2);
  });

  it("still counts when sessionStorage throws", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked });
    expect(incrementSessionCount("test-key")).toBe(1);
  });

  it("persists the count in sessionStorage", () => {
    incrementSessionCount("test-key");
    expect(sessionStorage.getItem("test-key")).toBe("1");
  });
});

describe("pickMessage", () => {
  const messages = ["a", "b", "c"];

  it("returns the message for each visit in turn", () => {
    expect(pickMessage(1, messages)).toBe("a");
    expect(pickMessage(2, messages)).toBe("b");
    expect(pickMessage(3, messages)).toBe("c");
  });

  it("keeps returning the last message past the end", () => {
    expect(pickMessage(9, messages)).toBe("c");
  });

  it("treats a visit below 1 as the first", () => {
    expect(pickMessage(0, messages)).toBe("a");
  });
});

describe("rareMissingLine", () => {
  it("turns up for about one missing page in twenty", () => {
    expect(rareMissingLine(() => 0)).toBe(BELLA_LINE);
    expect(rareMissingLine(() => 0.049)).toBe(BELLA_LINE);
    expect(rareMissingLine(() => 0.05)).toBeUndefined();
    expect(rareMissingLine(() => 0.99)).toBeUndefined();
  });

  it("is the Bella Goth line", () => {
    expect(BELLA_LINE).toBe("Bella Goth isn't here either.");
  });
});
