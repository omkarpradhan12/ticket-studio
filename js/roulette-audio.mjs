/**
 * Zero-dependency Web Audio synthesizer for the Companion roulette / card-fan spin.
 * Produces crisp mechanical roulette peg clicks, mid-spin catch thumps, and settle cues
 * without external audio assets or main-thread layout stalls.
 */

export const ROULETTE_SOUND_STORAGE_KEY = "ticketStudioCompanionSoundV1";

function defaultNow() {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function defaultAudioContextFactory() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  return typeof Ctor === "function" ? new Ctor() : null;
}

function readStoredSoundEnabled(storage, storageKey) {
  try {
    if (!storage) return true;
    const raw = storage.getItem(storageKey);
    if (raw === "false" || raw === "0" || raw === "off") return false;
    return true;
  } catch {
    return true;
  }
}

function writeStoredSoundEnabled(storage, storageKey, enabled) {
  try {
    storage?.setItem?.(storageKey, enabled ? "on" : "off");
  } catch {}
}

/**
 * Creates a rate-limited mechanical roulette peg sound controller.
 * @param {object} [options]
 * @param {() => AudioContext|null} [options.audioContextFactory]
 * @param {Storage|null} [options.storage]
 * @param {string} [options.storageKey]
 * @param {() => number} [options.now]
 * @param {number} [options.minTickIntervalMs]
 */
export function createRouletteAudioController({
  audioContextFactory = defaultAudioContextFactory,
  storage = typeof localStorage !== "undefined" ? localStorage : null,
  storageKey = ROULETTE_SOUND_STORAGE_KEY,
  now = defaultNow,
  minTickIntervalMs = 26
} = {}) {
  let enabled = readStoredSoundEnabled(storage, storageKey);
  let ctx = null;
  let noiseBuffer = null;
  let masterGain = null;
  let lastTickAt = -Infinity;
  let lastSettleAt = -Infinity;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      try {
        ctx = audioContextFactory();
      } catch {
        ctx = null;
      }
      if (!ctx) return null;
    }
    if (!masterGain && typeof ctx.createGain === "function") {
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.68;
      masterGain.connect(ctx.destination);
    }
    if (!noiseBuffer && typeof ctx.createBuffer === "function") {
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.max(256, Math.round(sampleRate * 0.05));
      noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        // Slightly tapered white noise burst for clean peg transients
        const env = Math.pow(1 - i / length, 1.35);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return ctx;
  }

  function unlock() {
    if (!enabled) return false;
    const activeCtx = ensureContext();
    if (!activeCtx) return false;
    if (activeCtx.state === "suspended" && typeof activeCtx.resume === "function") {
      try {
        const res = activeCtx.resume();
        if (res && typeof res.catch === "function") res.catch(() => {});
      } catch {}
    }
    return true;
  }

  function playNoiseTransient({ freq, q, type = "bandpass", gainPeak, durationSec, atTime }) {
    const activeCtx = ensureContext();
    if (!activeCtx || !noiseBuffer || !masterGain) return;
    const src = activeCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = activeCtx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, atTime);
    filter.Q.setValueAtTime(q, atTime);

    const g = activeCtx.createGain();
    g.gain.setValueAtTime(0.0001, atTime);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), atTime + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, atTime + durationSec);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {}
    };

    src.start(atTime);
    src.stop(atTime + durationSec + 0.004);
  }

  function playToneTransient({ startHz, endHz, oscType = "triangle", gainPeak, durationSec, atTime }) {
    const activeCtx = ensureContext();
    if (!activeCtx || !masterGain || typeof activeCtx.createOscillator !== "function") return;
    const osc = activeCtx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(startHz, atTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), atTime + durationSec);

    const g = activeCtx.createGain();
    g.gain.setValueAtTime(0.0001, atTime);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), atTime + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, atTime + durationSec);

    osc.connect(g);
    g.connect(masterGain);

    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {}
    };

    osc.start(atTime);
    osc.stop(atTime + durationSec + 0.004);
  }

  /**
   * Plays a crisp roulette peg click when crossing a card slot.
   * @param {number} [speed=4] Card speed in cards/sec for subtle pitch & gain modulation.
   */
  function playTick(speed = 4) {
    if (!enabled) return false;
    const ts = now();
    if (ts - lastTickAt < minTickIntervalMs) return false;
    lastTickAt = ts;

    const activeCtx = ensureContext();
    if (!activeCtx) return false;
    if (activeCtx.state === "suspended") unlock();

    const normSpeed = Math.max(0, Math.min(1, Math.abs(Number(speed) || 0) / 22));
    const t0 = activeCtx.currentTime || 0;

    // Crisp ivory/hardwood peg clack + tiny mechanical fret knock
    playNoiseTransient({
      freq: 2350 + normSpeed * 950,
      q: 3.4 + normSpeed * 1.1,
      type: "bandpass",
      gainPeak: 0.24 + normSpeed * 0.12,
      durationSec: 0.015,
      atTime: t0
    });
    playToneTransient({
      startHz: 880 + normSpeed * 260,
      endHz: 260,
      oscType: "triangle",
      gainPeak: 0.11 + normSpeed * 0.05,
      durationSec: 0.013,
      atTime: t0
    });
    return true;
  }

  /** Soft damped palm-stop thump when the user grabs a spinning deck mid-coast. */
  function playCatch() {
    if (!enabled) return false;
    const activeCtx = ensureContext();
    if (!activeCtx) return false;
    if (activeCtx.state === "suspended") unlock();
    const t0 = activeCtx.currentTime || 0;

    playNoiseTransient({
      freq: 340,
      q: 0.9,
      type: "lowpass",
      gainPeak: 0.22,
      durationSec: 0.045,
      atTime: t0
    });
    playToneTransient({
      startHz: 185,
      endHz: 75,
      oscType: "sine",
      gainPeak: 0.16,
      durationSec: 0.042,
      atTime: t0
    });
    return true;
  }

  /** Definitive settle peg drop when locking onto the resting center card. */
  function playSettle() {
    if (!enabled) return false;
    const ts = now();
    if (ts - lastSettleAt < 80) return false;
    lastSettleAt = ts;

    const activeCtx = ensureContext();
    if (!activeCtx) return false;
    if (activeCtx.state === "suspended") unlock();
    const t0 = activeCtx.currentTime || 0;

    playNoiseTransient({
      freq: 1850,
      q: 2.6,
      type: "bandpass",
      gainPeak: 0.22,
      durationSec: 0.022,
      atTime: t0
    });
    playToneTransient({
      startHz: 560,
      endHz: 190,
      oscType: "triangle",
      gainPeak: 0.14,
      durationSec: 0.026,
      atTime: t0
    });
    return true;
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    writeStoredSoundEnabled(storage, storageKey, enabled);
    if (!enabled && masterGain && ctx) {
      try {
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime || 0);
      } catch {}
    } else if (enabled) {
      if (masterGain && ctx) {
        try {
          masterGain.gain.setValueAtTime(0.68, ctx.currentTime || 0);
        } catch {}
      }
      unlock();
    }
    return enabled;
  }

  return {
    unlock,
    playTick,
    playCatch,
    playSettle,
    isEnabled,
    setEnabled
  };
}
