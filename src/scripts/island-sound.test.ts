import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SOUND_KEY } from "../lib/sound";
import { createIslandSound } from "./island-sound";
import { SOUND_CHANGE } from "./sound";

/** A node that accepts any call, chains like Web Audio, and remembers what it was asked. */
function node(log: string[], name = "node"): unknown {
  const kept: Record<string, unknown> = {
    currentTime: 0,
    sampleRate: 8000,
    state: "running",
    getChannelData: () => new Float32Array(24000),
  };
  return new Proxy(() => undefined, {
    apply: () => node(log, name),
    get(_target, key: string) {
      if (key in kept) return kept[key];
      if (key === "start" || key === "stop" || key === "disconnect")
        return () => log.push(`${name}.${key}`);
      if (key === "setTargetAtTime")
        return (level: number) => log.push(`target:${level}`);
      kept[key] = node(log, key);
      return kept[key];
    },
    set(_target, key: string, value) {
      kept[key] = value;
      return true;
    },
  });
}

describe("the island's sound", () => {
  const log: string[] = [];
  let made = 0;

  beforeEach(() => {
    log.length = 0;
    made = 0;
    vi.stubGlobal("AudioContext", function AudioContextFake() {
      made++;
      return node(log, "context");
    });
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("makes no sound, and not even an audio context, while sound is off", () => {
    const sound = createIslandSound();
    sound.raised();
    sound.audible(true);
    sound.whale();
    sound.dispose();
    expect(made).toBe(0);
  });

  it("plays the chimes and the sea once sound is on, and stops the sea off screen", () => {
    localStorage.setItem(SOUND_KEY, "on");
    const sound = createIslandSound();
    sound.audible(true);
    sound.raised();
    expect(made).toBe(1);
    const started = log.length;
    expect(started).toBeGreaterThan(8);
    sound.audible(false);
    vi.advanceTimersByTime(2000);
    expect(log.length).toBeGreaterThan(started);
  });

  it("stops the sea when sound is turned off and starts it again when it is turned on", () => {
    localStorage.setItem(SOUND_KEY, "on");
    const sound = createIslandSound();
    sound.audible(true);
    const running = log.length;
    localStorage.setItem(SOUND_KEY, "off");
    document.dispatchEvent(new CustomEvent(SOUND_CHANGE));
    expect(log.length).toBeGreaterThan(running);
    const stopped = log.length;
    localStorage.setItem(SOUND_KEY, "on");
    document.dispatchEvent(new CustomEvent(SOUND_CHANGE));
    expect(log.length).toBeGreaterThan(stopped);
  });

  it("silences notes already scheduled when sound is turned off, and restores them when it is turned on", () => {
    localStorage.setItem(SOUND_KEY, "on");
    const sound = createIslandSound();
    sound.raised();
    localStorage.setItem(SOUND_KEY, "off");
    document.dispatchEvent(new CustomEvent(SOUND_CHANGE));
    expect(log).toContain("target:0");
    localStorage.setItem(SOUND_KEY, "on");
    document.dispatchEvent(new CustomEvent(SOUND_CHANGE));
    expect(log.at(-1)).not.toBe("target:0");
    expect(log).toContain("target:1");
  });

  it("takes its echo down a few seconds after the island is flattened", () => {
    localStorage.setItem(SOUND_KEY, "on");
    const sound = createIslandSound();
    sound.raised();
    sound.dispose();
    const before = log.filter((entry) => entry.endsWith(".disconnect")).length;
    vi.advanceTimersByTime(6000);
    const after = log.filter((entry) => entry.endsWith(".disconnect")).length;
    expect(after - before).toBeGreaterThanOrEqual(4);
  });

  it("calls and blows a spout for the animal, and settles when flattened", () => {
    localStorage.setItem(SOUND_KEY, "on");
    const sound = createIslandSound();
    sound.whale();
    const heard = log.length;
    expect(heard).toBeGreaterThan(6);
    sound.dispose();
    expect(log.length).toBeGreaterThan(heard);
    const after = log.length;
    sound.raised();
    sound.whale();
    expect(log.length).toBe(after);
  });
});
