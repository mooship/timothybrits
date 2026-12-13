/** Where the visitor's sound choice is kept, in this browser only. */
export const SOUND_KEY = "sound";

/** Sound is off until a visitor turns it on. */
export function soundOn(raw: string | null): boolean {
  return raw === "on";
}

/** The value to store after the toggle is pressed. */
export function toggleSound(raw: string | null): "on" | "off" {
  return soundOn(raw) ? "off" : "on";
}

/** The word shown beside the sound button's name. */
export function soundState(on: boolean): "on" | "off" {
  return on ? "on" : "off";
}

export interface Note {
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds the note lasts. */
  length: number;
  /** Pitch in Hz. */
  frequency: number;
  wave: "sine" | "triangle" | "square";
}

export type SoundName = "coin" | "toggle";

/** Tiny synthesised blips, one per egg. Nothing is a recording. */
export const TONES: Readonly<Record<SoundName, readonly Note[]>> = {
  coin: [
    { at: 0, length: 0.07, frequency: 988, wave: "square" },
    { at: 0.07, length: 0.22, frequency: 1319, wave: "square" },
  ],
  toggle: [{ at: 0, length: 0.06, frequency: 740, wave: "sine" }],
};

/** Peak volume for a note: quiet, and quieter still for a buzzy square wave. */
export function noteGain(note: Note): number {
  return note.wave === "square" ? 0.025 : 0.06;
}
