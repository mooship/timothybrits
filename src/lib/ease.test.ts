import { describe, expect, it } from "vitest";
import { smooth, smoothstep } from "./ease";

describe("smoothstep", () => {
  it("is 0 before the range, 1 after it and 0.5 in the middle", () => {
    expect(smoothstep(2, 6, 1)).toBe(0);
    expect(smoothstep(2, 6, 7)).toBe(1);
    expect(smoothstep(2, 6, 4)).toBe(0.5);
  });

  it("eases: slow at both ends, never overshooting, rising throughout", () => {
    expect(smoothstep(0, 1, 0.1)).toBeLessThan(0.1);
    expect(smoothstep(0, 1, 0.9)).toBeGreaterThan(0.9);
    let last = -1;
    for (let v = 0; v <= 1; v += 0.05) {
      expect(smoothstep(0, 1, v)).toBeGreaterThanOrEqual(last);
      last = smoothstep(0, 1, v);
    }
  });

  it("runs the other way when the range does", () => {
    expect(smoothstep(6, 2, 7)).toBe(0);
    expect(smoothstep(6, 2, 4)).toBe(0.5);
  });
});

describe("smooth", () => {
  it("is smoothstep over 0 to 1", () => {
    for (const t of [-1, 0, 0.2, 0.5, 0.8, 1, 2]) {
      expect(smooth(t)).toBe(smoothstep(0, 1, t));
    }
  });
});
