import { safeStorage } from "../lib/safe-storage";
import {
  type Note,
  noteGain,
  SOUND_KEY,
  type SoundName,
  soundOn,
  soundState,
  TONES,
  toggleSound,
} from "../lib/sound";

let context: AudioContext | undefined;
const storage = safeStorage(() => localStorage);

function stored(): string | null {
  return storage.get(SOUND_KEY);
}

/** Fired on the document when the sound button is pressed, so anything that is playing can stop or start. */
export const SOUND_CHANGE = "soundchange";

/**
The shared audio context, or nothing when the visitor has not turned sound on
or the browser has none. Ask for it only from something the visitor did.
*/
export function audioContext(): AudioContext | undefined {
  if (!soundOn(stored()) || typeof AudioContext === "undefined")
    return undefined;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

/**
Plays one of the egg sounds, only when the visitor has turned sound on. Call it
only from something the visitor did, never on page load.
*/
export function play(name: SoundName): void {
  playNotes(TONES[name]);
}

/**
Plays notes, only when the visitor has turned sound on. Builds nothing, not
even an audio context, when sound is off. Call it only from something the
visitor did.
*/
export function playNotes(notes: readonly Note[]): void {
  const context = audioContext();
  if (!context) return;
  const start = context.currentTime + 0.01;
  for (const note of notes) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const from = start + note.at;
    osc.type = note.wave;
    osc.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(noteGain(note), from + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + note.length);
    osc.connect(gain).connect(context.destination);
    osc.start(from);
    osc.stop(from + note.length + 0.02);
  }
}

/** Wires the footer's sound button, which stays hidden without scripts. */
export function initSoundToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-sound]");
  if (!button) return;
  const show = () => {
    const on = soundOn(stored());
    button.setAttribute("aria-pressed", String(on));
    const state = button.querySelector("[data-sound-state]");
    if (state) state.textContent = soundState(on);
  };
  show();
  button.hidden = false;
  button.addEventListener("click", () => {
    storage.set(SOUND_KEY, toggleSound(stored()));
    show();
    document.dispatchEvent(new CustomEvent(SOUND_CHANGE));
    play("toggle");
  });
}
