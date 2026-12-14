import {
  AMBIENCE,
  BELL_PARTIALS,
  type Chime,
  glideAt,
  RAISE,
  SETTLE,
  spoutDelay,
  WHALE,
} from "../lib/island-sound";
import { audioContext, SOUND_CHANGE } from "./sound";

/** What the raised island sounds like: a chime as it rises, a faint sea while it is in view, and a low call when the animal surfaces. All of it is synthesised, quiet, and silent unless the visitor has turned sound on. */
export interface IslandSound {
  /** The island has just been raised by the visitor's press. */
  raised(): void;
  /** The animal has begun to surface. */
  whale(): void;
  /** Whether the island is on screen in a visible tab: the sea plays only then. */
  audible(on: boolean): void;
  /** The island is being flattened: a falling pair of notes, then everything stops. */
  dispose(): void;
}

/** Three seconds of pink noise, made once and looped for the sea and the spout. */
function pinkNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 3,
    context.sampleRate
  );
  const data = buffer.getChannelData(0);
  let [b0, b1, b2] = [0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
  }
  return buffer;
}

export function createIslandSound(): IslandSound {
  let bus:
    | {
        context: AudioContext;
        out: GainNode;
        noise: AudioBuffer;
        tear(): void;
      }
    | undefined;
  let sea: { gain: GainNode; stop(): void } | undefined;
  let wanted = false;
  let gone = false;

  /** A shared output with a short, dark echo, so notes bloom a little instead of ending dry. */
  function open(): typeof bus {
    const context = audioContext();
    if (!context || gone) return undefined;
    if (bus?.context === context) return bus;
    const out = context.createGain();
    const send = context.createGain();
    send.gain.value = 0.5;
    const echo = context.createDelay(1);
    echo.delayTime.value = 0.29;
    const feedback = context.createGain();
    feedback.gain.value = 0.36;
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    send.connect(echo).connect(tone).connect(feedback).connect(echo);
    tone.connect(context.destination);
    bus = {
      context,
      out,
      noise: pinkNoise(context),
      tear() {
        for (const part of [out, send, tone, feedback]) part.disconnect();
      },
    };
    out.connect(send);
    out.connect(context.destination);
    return bus;
  }

  function chime(note: Chime, at: number): void {
    const b = open();
    if (!b) return;
    const { context, out } = b;
    const from = context.currentTime + 0.02 + at + note.at;
    for (const [multiple, share] of BELL_PARTIALS) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value = note.frequency * multiple;
      gain.gain.setValueAtTime(0, from);
      gain.gain.linearRampToValueAtTime(note.peak * share, from + note.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + note.length);
      osc.connect(gain).connect(out);
      osc.start(from);
      osc.stop(from + note.length + 0.05);
    }
  }

  /** A slow low-frequency oscillator that moves `target` by up to `depth`. */
  function sway(
    context: AudioContext,
    target: AudioParam,
    period: number,
    depth: number
  ): OscillatorNode {
    const lfo = context.createOscillator();
    const amount = context.createGain();
    lfo.frequency.value = 1 / period;
    amount.gain.value = depth;
    lfo.connect(amount).connect(target);
    lfo.start();
    return lfo;
  }

  function startSea(): void {
    const b = open();
    if (!b || sea) return;
    const { context, noise } = b;
    const fade = context.createGain();
    fade.gain.setValueAtTime(0, context.currentTime);
    fade.gain.linearRampToValueAtTime(1, context.currentTime + AMBIENCE.fadeIn);
    fade.connect(context.destination);

    const waves = context.createBufferSource();
    waves.buffer = noise;
    waves.loop = true;
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = AMBIENCE.cutoff.base;
    const swell = context.createGain();
    swell.gain.value = AMBIENCE.level * 0.5;
    waves.connect(low).connect(swell).connect(fade);

    const foam = context.createBufferSource();
    foam.buffer = noise;
    foam.loop = true;
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = AMBIENCE.foam.cutoff;
    band.Q.value = 0.6;
    const hiss = context.createGain();
    hiss.gain.value = AMBIENCE.foam.level * 0.5;
    foam.connect(band).connect(hiss).connect(fade);

    const lfos = [
      sway(context, swell.gain, AMBIENCE.swell[0], AMBIENCE.level * 0.3),
      sway(context, swell.gain, AMBIENCE.swell[1], AMBIENCE.level * 0.2),
      sway(
        context,
        low.frequency,
        AMBIENCE.cutoff.period,
        AMBIENCE.cutoff.depth
      ),
      sway(context, hiss.gain, AMBIENCE.foam.period, AMBIENCE.foam.level * 0.5),
    ];
    waves.start();
    foam.start(0, 1.3);
    sea = {
      gain: fade,
      stop() {
        const now = context.currentTime;
        fade.gain.cancelScheduledValues(now);
        fade.gain.setValueAtTime(fade.gain.value, now);
        fade.gain.linearRampToValueAtTime(0, now + AMBIENCE.fadeOut);
        const end = now + AMBIENCE.fadeOut + 0.1;
        for (const source of [waves, foam, ...lfos]) source.stop(end);
        window.setTimeout(
          () => fade.disconnect(),
          (AMBIENCE.fadeOut + 0.3) * 1000
        );
      },
    };
  }

  function stopSea(): void {
    sea?.stop();
    sea = undefined;
  }

  /** Starts or stops the sea to match what is wanted and whether sound is on. */
  function settle(): void {
    if (gone) return;
    /* Notes and the call are scheduled ahead, so turning sound off silences the shared output at once, not when they finish. */
    if (bus) {
      bus.out.gain.setTargetAtTime(
        audioContext() ? 1 : 0,
        bus.context.currentTime,
        0.04
      );
    }
    if (wanted && !gone && audioContext()) startSea();
    else stopSea();
  }
  document.addEventListener(SOUND_CHANGE, settle);

  return {
    raised() {
      for (const note of RAISE) chime(note, 0);
      settle();
    },
    whale() {
      const b = open();
      if (!b) return;
      const { context, out, noise } = b;
      const from = context.currentTime + WHALE.callDelay;
      const voice = context.createGain();
      voice.gain.setValueAtTime(0, from);
      voice.gain.linearRampToValueAtTime(WHALE.peak, from + WHALE.attack);
      voice.gain.setValueAtTime(
        WHALE.peak,
        from + WHALE.length - WHALE.release
      );
      voice.gain.exponentialRampToValueAtTime(0.0001, from + WHALE.length);
      const dark = context.createBiquadFilter();
      dark.type = "lowpass";
      dark.frequency.value = 700;
      voice.connect(dark).connect(out);
      const vibrato = context.createOscillator();
      vibrato.frequency.value = WHALE.vibrato.rate;
      for (const [multiple, share] of WHALE.harmonics) {
        const osc = context.createOscillator();
        const level = context.createGain();
        level.gain.value = share;
        osc.frequency.setValueAtTime(glideAt(WHALE.glide, 0) * multiple, from);
        for (let step = 0; step <= 16; step++) {
          const u = step / 16;
          osc.frequency.linearRampToValueAtTime(
            glideAt(WHALE.glide, u) * multiple,
            from + u * WHALE.length
          );
        }
        const depth = context.createGain();
        depth.gain.value = WHALE.vibrato.depth * multiple;
        vibrato.connect(depth).connect(osc.frequency);
        osc.connect(level).connect(voice);
        osc.start(from);
        osc.stop(from + WHALE.length + 0.05);
      }
      vibrato.start(from);
      vibrato.stop(from + WHALE.length + 0.05);

      const puffAt = context.currentTime + spoutDelay();
      const puff = context.createBufferSource();
      puff.buffer = noise;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = WHALE.spout.cutoff;
      band.Q.value = 0.8;
      const breath = context.createGain();
      breath.gain.setValueAtTime(0, puffAt);
      breath.gain.linearRampToValueAtTime(WHALE.spout.peak, puffAt + 0.08);
      breath.gain.exponentialRampToValueAtTime(
        0.0001,
        puffAt + WHALE.spout.length
      );
      puff.connect(band).connect(breath).connect(out);
      puff.start(puffAt);
      puff.stop(puffAt + WHALE.spout.length + 0.05);
    },
    audible(on) {
      wanted = on;
      settle();
    },
    dispose() {
      for (const note of SETTLE) chime(note, 0);
      gone = true;
      document.removeEventListener(SOUND_CHANGE, settle);
      stopSea();
      /* Long enough for the falling notes and the echo's tail to die away. */
      window.setTimeout(() => bus?.tear(), 5000);
    },
  };
}
