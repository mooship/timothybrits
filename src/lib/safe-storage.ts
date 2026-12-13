/** The part of `Storage` that `safeStorage` needs. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
Wraps a store so reads and writes never throw. Private modes and embedded
webviews can block storage, and even naming `sessionStorage` can throw, so the
store comes from a function. When it throws or is missing, values live in
memory until the page is left.
*/
export function safeStorage(store: () => StorageLike | undefined) {
  const memory = new Map<string, string>();
  return {
    get(key: string): string | null {
      try {
        const found = store();
        if (found) return found.getItem(key);
      } catch {
        // Fall back to memory below.
      }
      return memory.get(key) ?? null;
    },
    set(key: string, value: string): void {
      try {
        const found = store();
        if (found) {
          found.setItem(key, value);
          return;
        }
      } catch {
        // Fall back to memory below.
      }
      memory.set(key, value);
    },
  };
}
