import { describe, expect, it } from "vitest";
import { safeStorage } from "./safe-storage";

function fake() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const blocked = () => {
  throw new Error("blocked");
};

describe("safeStorage", () => {
  it("reads and writes through the store", () => {
    const store = fake();
    const storage = safeStorage(() => store);
    expect(storage.get("k")).toBeNull();
    storage.set("k", "v");
    expect(store.getItem("k")).toBe("v");
    expect(storage.get("k")).toBe("v");
  });

  it("keeps values in memory when the store throws", () => {
    const storage = safeStorage(() => ({
      getItem: blocked,
      setItem: blocked,
    }));
    expect(storage.get("k")).toBeNull();
    storage.set("k", "v");
    expect(storage.get("k")).toBe("v");
  });

  it("keeps values in memory when reaching the store throws", () => {
    const storage = safeStorage(blocked);
    storage.set("k", "v");
    expect(storage.get("k")).toBe("v");
  });

  it("keeps values in memory when there is no store", () => {
    const storage = safeStorage(() => undefined);
    storage.set("k", "v");
    expect(storage.get("k")).toBe("v");
  });

  it("keeps separate memory for each storage", () => {
    const a = safeStorage(() => undefined);
    const b = safeStorage(() => undefined);
    a.set("k", "v");
    expect(b.get("k")).toBeNull();
  });
});
