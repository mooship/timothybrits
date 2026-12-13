import { describe, expect, it } from "vitest";
import {
  advanceSequence,
  CHEATS,
  isTypingTarget,
  KONAMI,
} from "./key-sequence";

describe("advanceSequence", () => {
  const target = ["s", "u", "s"];

  it("advances on the next expected key, ignoring case", () => {
    expect(advanceSequence(0, "S", target)).toBe(1);
    expect(advanceSequence(1, "u", target)).toBe(2);
    expect(advanceSequence(2, "s", target)).toBe(3);
  });

  it("restarts at 1 when a wrong key is the first of the target", () => {
    expect(advanceSequence(1, "s", target)).toBe(1);
  });

  it("drops to 0 on any other key", () => {
    expect(advanceSequence(2, "x", target)).toBe(0);
  });

  it("leaves progress alone for a bare Shift", () => {
    expect(advanceSequence(2, "Shift", target)).toBe(2);
  });

  it("keeps the part of a broken run that can still start the target", () => {
    const repeat = ["a", "a", "b"];
    expect(advanceSequence(2, "a", repeat)).toBe(2);
    expect(advanceSequence(2, "b", repeat)).toBe(3);
  });

  it("finishes the Konami code after an extra press of up", () => {
    let progress = 0;
    for (const key of ["ArrowUp", ...KONAMI]) {
      progress = advanceSequence(progress, key, KONAMI);
    }
    expect(progress).toBe(KONAMI.length);
  });

  it("matches the arrow keys of the Konami code whatever their case", () => {
    let progress = 0;
    for (const key of ["ArrowUp", "arrowup", "ARROWDOWN", "ArrowDown"]) {
      progress = advanceSequence(progress, key, KONAMI);
    }
    expect(progress).toBe(4);
  });
});

describe("isTypingTarget", () => {
  it("is true for form fields and editable content", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    );
  });

  it("is false for other elements and for no target", () => {
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget({})).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("CHEATS", () => {
  it("has an amount for each cheat", () => {
    expect(CHEATS.rosebud).toBe(1000);
    expect(CHEATS.motherlode).toBe(50000);
  });
});
