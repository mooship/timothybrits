import { describe, expect, it } from "vitest";
import {
  LABEL_SCALE,
  labelNotes,
  noteGain,
  SOUND_KEY,
  soundOn,
  soundState,
  TONES,
  toggleSound,
} from "./sound";

describe("soundOn", () => {
  it("is off unless the stored value says on", () => {
    expect(soundOn(null)).toBe(false);
    expect(soundOn("off")).toBe(false);
    expect(soundOn("yes")).toBe(false);
    expect(soundOn("on")).toBe(true);
  });
});

describe("toggleSound", () => {
  it("flips the stored value", () => {
    expect(toggleSound(null)).toBe("on");
    expect(toggleSound("off")).toBe("on");
    expect(toggleSound("on")).toBe("off");
  });
});

describe("soundState", () => {
  it("names the current state", () => {
    expect(soundState(true)).toBe("on");
    expect(soundState(false)).toBe("off");
  });
});

describe("TONES", () => {
  it("keeps every sound short and quiet", () => {
    for (const notes of Object.values(TONES)) {
      expect(notes.length).toBeGreaterThan(0);
      const end = Math.max(...notes.map((n) => n.at + n.length));
      expect(end).toBeLessThanOrEqual(1);
      for (const note of notes) {
        expect(note.frequency).toBeGreaterThan(80);
        expect(note.frequency).toBeLessThan(4000);
        expect(noteGain(note)).toBeLessThanOrEqual(0.06);
      }
    }
  });
});

describe("noteGain", () => {
  it("softens harsh waveforms", () => {
    const base = { at: 0, length: 0.1, frequency: 440 };
    expect(noteGain({ ...base, wave: "square" })).toBeLessThan(
      noteGain({ ...base, wave: "sine" })
    );
    expect(noteGain({ ...base, wave: "triangle" })).toBe(
      noteGain({ ...base, wave: "sine" })
    );
  });
});

describe("noteGain level", () => {
  it("scales the peak by the note's level and defaults to one", () => {
    const base = { at: 0, length: 0.1, frequency: 440, wave: "sine" } as const;
    expect(noteGain({ ...base, level: 0.5 })).toBeCloseTo(0.03);
    expect(noteGain({ ...base, level: 1 })).toBe(noteGain(base));
  });
});

describe("labelNotes", () => {
  it("gives each label a note from one D major pentatonic scale", () => {
    expect(LABEL_SCALE).toHaveLength(9);
    expect(labelNotes(0)[0]?.frequency).toBeCloseTo(293.66);
    expect(labelNotes(8)[0]?.frequency).toBeCloseTo(880);
  });

  it("wraps round the scale", () => {
    expect(labelNotes(9)).toEqual(labelNotes(0));
    expect(labelNotes(20)).toEqual(labelNotes(2));
  });

  it("adds a quieter octave partial to the pluck", () => {
    const [main, partial] = labelNotes(3);
    expect(partial?.frequency).toBeCloseTo((main?.frequency ?? 0) * 2);
    expect(noteGain(partial as never)).toBeLessThan(noteGain(main as never));
  });

  it("is a short, soft sine pluck, quieter than the island chime", () => {
    for (let i = 0; i < LABEL_SCALE.length; i++) {
      for (const note of labelNotes(i)) {
        expect(note.wave).toBe("sine");
        expect(note.at).toBe(0);
        expect(note.length).toBeGreaterThanOrEqual(0.25);
        expect(note.length).toBeLessThanOrEqual(0.3);
        expect(noteGain(note)).toBeLessThanOrEqual(0.03);
      }
    }
  });

  it("copes with a negative or fractional index", () => {
    expect(labelNotes(-1)).toEqual(labelNotes(8));
    expect(labelNotes(1.7)).toEqual(labelNotes(1));
  });
});

it("stores the choice under one key", () => {
  expect(SOUND_KEY).toBe("sound");
});
