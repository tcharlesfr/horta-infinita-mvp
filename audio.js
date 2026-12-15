(function () {
  "use strict";

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, startOffset, duration, type, volume, endFreq) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  window.MagicAudio = {
    unlock: function () {
      ensureContext();
    },

    playStep: function () {
      playTone(130 + Math.random() * 25, 0, 0.055, "triangle", 0.03, 75);
    },

    playHarvest: function (isGolden) {
      // Soft soil pop
      playTone(210, 0, 0.09, "triangle", 0.11, 410);
      // Warm arcane chime
      const notes = isGolden ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.03 + i * 0.045, isGolden ? 0.28 : 0.18, "sine", isGolden ? 0.09 : 0.075);
      }
    },

    playBloomSpell: function () {
      const arpeggio = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      for (let i = 0; i < arpeggio.length; i++) {
        playTone(arpeggio[i], i * 0.05, 0.36, "triangle", 0.085);
      }
      playTone(196.0, 0, 0.45, "sine", 0.08, 392.0);
    },

    playLessonComplete: function () {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < fanfare.length; i++) {
        const dur = i === fanfare.length - 1 ? 0.48 : 0.16;
        playTone(fanfare[i], i * 0.11, dur, "triangle", 0.1);
      }
    },

    playError: function () {
      playTone(190, 0, 0.12, "sawtooth", 0.045, 130);
    },

    toggleMute: function () {
      muted = !muted;
      return muted;
    },

    isMuted: function () {
      return muted;
    }
  };
})();
