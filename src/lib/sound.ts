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
  /** Multiplies the peak volume. One when left out. */
  level?: number;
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
  return (note.wave === "square" ? 0.025 : 0.06) * (note.level ?? 1);
}

/** D major pentatonic over two octaves (D4 to A5), so every label is one instrument. */
export const LABEL_SCALE: readonly number[] = [
  293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880,
];

/** A soft sine pluck for the label at this position, with a quiet octave partial for warmth. */
export function labelNotes(index: number): readonly Note[] {
  const size = LABEL_SCALE.length;
  const frequency = LABEL_SCALE[
    ((Math.floor(index) % size) + size) % size
  ] as number;
  return [
    { at: 0, length: 0.28, frequency, wave: "sine", level: 0.45 },
    {
      at: 0,
      length: 0.25,
      frequency: frequency * 2,
      wave: "sine",
      level: 0.12,
    },
  ];
}
