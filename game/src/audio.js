// Synthesised sound, no audio files: a puttering radial engine whose note
// follows the throttle, wind that rises with speed, a chime for each ring,
// a warning buzz in the stall and a soft thump for the skis. Starts on the
// first pilot action, as browsers require, and M mutes it.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();

    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Looping filtered noise for slipstream wind.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
  }

  function tone(freq, seconds, type = "sine", volume = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  return {
    start,
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    // Per-frame engine and wind levels from the aircraft state.
    update(plane, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.035 + plane.throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 74 + plane.speed * 0.22, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, plane.speed * 0.0016) : 0, ctx.currentTime, 0.2);
    },
    ring() { tone(880, 0.35, "sine", 0.16); tone(1318, 0.5, "sine", 0.12); },
    phase() { tone(659, 0.3, "triangle", 0.16); setTimeout(() => tone(988, 0.45, "triangle", 0.16), 140); },
    drop() { tone(520, 0.7, "sine", 0.13, 180); },
    splash() { tone(220, 0.5, "triangle", 0.15, 90); },
    thump() { tone(96, 0.35, "sine", 0.28, 48); },
    scrape() { tone(180, 0.4, "sawtooth", 0.14, 70); },
    stallBuzz() { tone(196, 0.22, "square", 0.07); },
    fanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.55, "triangle", 0.17), i * 150);
      });
    },
  };
}
