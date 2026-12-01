// Zvuky vyrobené přímo v aplikaci (Web Audio), bez zvukových souborů.
(() => {
  'use strict';
  let ac = null, noiseBuf = null;
  let enabled = true;
  try { enabled = localStorage.getItem('vs.sound') !== 'false'; } catch { /* nic */ }

  function ctx() {
    if (!enabled) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }

  function noise(c, { type = 'bandpass', freq = 1000, freqEnd, q = 1, a = 0.01, peak = 0.3, hold = 0, rel = 0.2, delay = 0 }) {
    const t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + a + hold + rel);
    const g = c.createGain(); env(g, t, a, peak, hold, rel);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t, Math.random()); src.stop(t + a + hold + rel + 0.05);
  }

  function tone(c, { type = 'sine', freq = 440, freqEnd, a = 0.005, peak = 0.3, hold = 0, rel = 0.2, delay = 0 }) {
    const t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + a + hold + rel);
    const g = c.createGain(); env(g, t, a, peak, hold, rel);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + a + hold + rel + 0.05);
  }

  const S = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v;
      try { localStorage.setItem('vs.sound', String(enabled)); } catch { /* nic */ }
    },
    kick() { const c = ctx(); if (!c) return;
      tone(c, { freq: 160, freqEnd: 50, peak: 0.7, rel: 0.15 });
      noise(c, { type: 'lowpass', freq: 1500, peak: 0.3, rel: 0.05 });
    },
    puck() { const c = ctx(); if (!c) return;
      noise(c, { type: 'highpass', freq: 2500, peak: 0.5, rel: 0.06 });
      tone(c, { type: 'triangle', freq: 600, freqEnd: 300, peak: 0.25, rel: 0.08 });
    },
    bounce() { const c = ctx(); if (!c) return;
      tone(c, { freq: 130, freqEnd: 70, peak: 0.6, rel: 0.12 });
    },
    swish() { const c = ctx(); if (!c) return;
      noise(c, { type: 'highpass', freq: 3000, a: 0.05, peak: 0.25, rel: 0.25 });
    },
    clank() { const c = ctx(); if (!c) return;
      tone(c, { type: 'square', freq: 1150, peak: 0.12, rel: 0.35 });
      tone(c, { freq: 1730, peak: 0.15, rel: 0.45 });
      noise(c, { type: 'highpass', freq: 4000, peak: 0.2, rel: 0.04 });
    },
    // jemná dvoutónová „zvonkohra“ a tichý potlesk
    cheer() { const c = ctx(); if (!c) return;
      [[659, 0], [988, 0.13]].forEach(([f, d]) => {
        tone(c, { freq: f, a: 0.01, peak: 0.16, rel: 0.7, delay: d });
        tone(c, { freq: f * 2, a: 0.01, peak: 0.035, rel: 0.4, delay: d });
      });
      noise(c, { type: 'bandpass', freq: 3200, q: 0.7, a: 0.12, peak: 0.05, hold: 0.25, rel: 0.5, delay: 0.1 });
    },
    ooh() { const c = ctx(); if (!c) return;
      noise(c, { type: 'lowpass', freq: 900, freqEnd: 250, q: 3, a: 0.1, peak: 0.3, hold: 0.2, rel: 0.6 });
      tone(c, { type: 'triangle', freq: 330, freqEnd: 196, a: 0.05, peak: 0.08, hold: 0.2, rel: 0.4 });
    },
    // ---- zvuky dalších sportů ----
    putt() { const c = ctx(); if (!c) return; // golfová hůl
      tone(c, { type: 'triangle', freq: 950, freqEnd: 650, peak: 0.25, rel: 0.06 });
      noise(c, { type: 'highpass', freq: 3000, peak: 0.15, rel: 0.03 });
    },
    plink() { const c = ctx(); if (!c) return; // míček v jamce
      tone(c, { freq: 1500, peak: 0.14, rel: 0.12 });
      tone(c, { freq: 1100, peak: 0.12, rel: 0.12, delay: 0.09 });
      tone(c, { freq: 800, peak: 0.1, rel: 0.15, delay: 0.17 });
    },
    roll(d = 0.7) { const c = ctx(); if (!c) return; // koulení koule
      noise(c, { type: 'lowpass', freq: 260, q: 2, a: 0.08, peak: 0.35, hold: d, rel: 0.15 });
    },
    pins(n = 10) { const c = ctx(); if (!c) return; // padající kuželky
      for (let i = 0; i < n; i++) {
        const d = i * 0.025 + Math.random() * 0.03;
        tone(c, { type: 'triangle', freq: 600 + Math.random() * 500, peak: 0.12, rel: 0.09, delay: d });
        noise(c, { type: 'bandpass', freq: 1800, q: 1.5, peak: 0.12, rel: 0.06, delay: d });
      }
    },
    pock(soft) { const c = ctx(); if (!c) return; // tenisový míček
      tone(c, { type: 'triangle', freq: soft ? 500 : 1000, freqEnd: soft ? 300 : 600, peak: soft ? 0.18 : 0.3, rel: 0.05 });
      noise(c, { type: 'bandpass', freq: 1500, peak: soft ? 0.08 : 0.18, rel: 0.03 });
    },
    thump() { const c = ctx(); if (!c) return; // smeč, náraz do sítě nebo bloku
      tone(c, { freq: 140, freqEnd: 60, peak: 0.6, rel: 0.12 });
      noise(c, { type: 'lowpass', freq: 1200, peak: 0.3, rel: 0.05 });
    },
    slap() { const c = ctx(); if (!c) return; // míč dopadne na palubovku
      noise(c, { type: 'bandpass', freq: 1400, q: 0.8, peak: 0.35, rel: 0.08 });
      tone(c, { freq: 180, freqEnd: 90, peak: 0.3, rel: 0.08 });
    },
    whoosh() { const c = ctx(); if (!c) return; // let šipky nebo šípu
      noise(c, { type: 'bandpass', freq: 1200, freqEnd: 3500, q: 2, a: 0.08, peak: 0.12, rel: 0.15 });
    },
    thunk() { const c = ctx(); if (!c) return; // zapíchnutí do terče
      tone(c, { freq: 220, freqEnd: 90, peak: 0.45, rel: 0.08 });
      noise(c, { type: 'lowpass', freq: 900, peak: 0.25, rel: 0.04 });
    },
    twang() { const c = ctx(); if (!c) return; // tětiva luku
      tone(c, { type: 'triangle', freq: 210, freqEnd: 170, peak: 0.3, rel: 0.3 });
      tone(c, { freq: 420, freqEnd: 340, peak: 0.08, rel: 0.2 });
    },
    cue() { const c = ctx(); if (!c) return; // tágo udeří do bílé koule
      tone(c, { type: 'triangle', freq: 700, freqEnd: 450, peak: 0.2, rel: 0.05 });
      noise(c, { type: 'bandpass', freq: 2500, peak: 0.12, rel: 0.03 });
    },
    clack() { const c = ctx(); if (!c) return; // koule o kouli
      tone(c, { freq: 2300, peak: 0.25, rel: 0.06 });
      tone(c, { type: 'triangle', freq: 1500, peak: 0.15, rel: 0.05 });
      noise(c, { type: 'highpass', freq: 3500, peak: 0.15, rel: 0.02 });
    },
    pocket() { const c = ctx(); if (!c) return; // koule spadne do díry
      tone(c, { freq: 180, freqEnd: 110, peak: 0.35, rel: 0.12 });
      tone(c, { freq: 140, freqEnd: 90, peak: 0.25, rel: 0.12, delay: 0.1 });
    },
    cushion() { const c = ctx(); if (!c) return; // náraz do mantinelu
      tone(c, { freq: 110, freqEnd: 70, peak: 0.35, rel: 0.1 });
      noise(c, { type: 'lowpass', freq: 600, peak: 0.15, rel: 0.05 });
    },
    fanfare() { const c = ctx(); if (!c) return;
      [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.4]].forEach(([f, d], i) =>
        tone(c, { type: 'square', freq: f, peak: 0.08, hold: i === 3 ? 0.4 : 0.06, rel: 0.2, delay: d }));
    },
  };
  window.Sound = S;

  // iPhone a některé prohlížeče pustí zvuk až po prvním dotyku – při něm se zvuk „odemkne“
  // (krátký tichý tón). Po návratu do aplikace se zvuk zase probudí.
  const unlock = () => {
    if (ac && ac.state === 'running') return; // už odemčeno
    const c = ctx(); if (!c) return;
    try { tone(c, { freq: 440, peak: 0.0002, rel: 0.01 }); } catch { /* nic */ }
  };
  ['touchend', 'pointerup', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });
})();
