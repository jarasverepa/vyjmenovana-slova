// Sportovní animace kreslené v kódu (canvas). Bez obrázků, funguje offline.
// Použití: Anim.attach(canvas); Anim.idle('football'); Anim.play('football', 'goal'|'near'|'miss');
(() => {
  'use strict';
  const W = 360, H = 200;
  let canvas, ctx, raf = 0, dpr = 1;

  // ---------- pomocné funkce ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const easeOut = (t) => 1 - (1 - t) * (1 - t);
  const easeIn = (t) => t * t;
  const bez = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const CROWD = ['#ff8a1f', '#4cc9f0', '#ffd23f', '#f15bb5', '#7bd389', '#ffffff', '#b48cff'];

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || W;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * H / W * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }

  function crowd(y0, rows, r) {
    const R = rng(7);
    for (let row = 0; row < rows; row++) {
      for (let x = 6 + (row % 2) * 8; x < W; x += 16) {
        ctx.fillStyle = CROWD[(R() * CROWD.length) | 0];
        ctx.globalAlpha = 0.55 + row * 0.15;
        ctx.beginPath(); ctx.arc(x, y0 + row * 11, r, 0, 7); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function banner(text, e, color) {
    const s = 0.6 + 0.4 * easeOut(clamp(e / 0.25));
    ctx.save();
    ctx.translate(W / 2, 40);
    ctx.scale(s, s);
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(10,14,40,.85)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color; ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function confetti(e, R) {
    if (e <= 0) return;
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, v = 60 + R() * 120;
      const x = W / 2 + Math.cos(a) * v * e;
      const y = 70 + Math.sin(a) * v * e * 0.7 + 140 * e * e;
      ctx.fillStyle = CROWD[i % CROWD.length];
      ctx.save(); ctx.translate(x, y); ctx.rotate(e * 8 + i);
      ctx.fillRect(-3, -1.5, 6, 3); ctx.restore();
    }
  }

  function person(x, y, rot, jersey, scale = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
    ctx.strokeStyle = '#1a1f4d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(-8, 0); ctx.moveTo(5, -10); ctx.lineTo(8, 0); ctx.stroke(); // nohy
    ctx.strokeStyle = jersey; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(-20, -40); ctx.moveTo(8, -30); ctx.lineTo(20, -40); ctx.stroke(); // ruce
    ctx.fillStyle = jersey; ctx.beginPath(); ctx.roundRect(-9, -34, 18, 25, 5); ctx.fill(); // tělo
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -41, 7, 0, 7); ctx.fill(); // hlava
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-21, -41, 4, 0, 7); ctx.arc(21, -41, 4, 0, 7); ctx.fill(); // rukavice
    ctx.restore();
  }

  // ---------- FOTBAL ----------
  const football = {
    flight: 0.7,
    draw(e, o, R) {
      // pozadí: tribuna a trávník
      const sky = ctx.createLinearGradient(0, 0, 0, 95);
      sky.addColorStop(0, '#141b47'); sky.addColorStop(1, '#2c3a86');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 95);
      crowd(22, 4, 5);
      for (let i = 0, y = 95; y < H; i++) {
        const h = 8 + i * 4;
        ctx.fillStyle = i % 2 ? '#2f9c50' : '#36ad5a';
        ctx.fillRect(0, y, W, h); y += h;
      }
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(60, 118); ctx.lineTo(300, 118); ctx.stroke();

      const side = R() < 0.5 ? -1 : 1;
      const r2 = R();
      // dráha míče
      const f = clamp(e / this.flight);
      let bx, by, br = lerp(10, 5, f), inNet = false;
      if (e < 0) { bx = 180; by = 186; br = 10; }
      else if (o === 'goal') {
        const tx = 180 + side * 52, ty = 62 + r2 * 22;
        if (f < 1) { bx = bez(180, 180 + side * 20, tx, f); by = bez(186, 60, ty, f); }
        else { const d = clamp((e - this.flight) / 0.4); bx = tx + side * 3 * d; by = lerp(ty, 108, easeIn(d)); inNet = true; }
      } else if (o === 'near') {
        const px = 180 + side * 75, py = 78;
        if (f < 1) { bx = bez(180, 180 + side * 30, px, f); by = bez(186, 60, py, f); }
        else { const d = clamp((e - this.flight) / 0.55); bx = lerp(px, px + side * 70, d); by = bez(py, 70, 175, d); br = lerp(5, 8, d); }
      } else {
        const tx = 180 + side * 30;
        bx = bez(180, 180 + side * 10, tx, f); by = bez(186, 40, -20, f); br = lerp(10, 4, f);
      }

      // síť (vyboulená při gólu)
      const bulge = inNet ? Math.sin(clamp((e - this.flight) / 0.4) * Math.PI) * 6 : 0;
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      for (let x = 112; x <= 248; x += 9) {
        const dx = inNet ? Math.exp(-Math.abs(x - bx) / 18) * bulge * side : 0;
        ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x + dx, 116); ctx.stroke();
      }
      for (let y = 52; y <= 116; y += 8) {
        ctx.beginPath(); ctx.moveTo(108, y); ctx.lineTo(252, y); ctx.stroke();
      }
      // brankář
      let kx = 180, kr = 0, ky = 116;
      if (e >= 0) {
        const d = easeOut(clamp(e / 0.55));
        const dir = o === 'goal' ? -side : side;
        if (o === 'miss') ky = 116 - Math.sin(d * Math.PI) * 10;
        else { kx = 180 + dir * 42 * d; kr = dir * 1.0 * d; }
      }
      // tyče a břevno (za brankářem)
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(105, 118); ctx.lineTo(105, 45); ctx.lineTo(255, 45); ctx.lineTo(255, 118); ctx.stroke();
      // míč v síti je za brankářem
      if (inNet) ball(bx, by, br, e * 14);
      // brankář v popředí
      person(kx, ky, kr, '#ffd23f');
      // stín a letící míč
      if (e >= 0 && !inNet && by < 200) {
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.beginPath(); ctx.ellipse(bx, lerp(192, 118, f), br, br * 0.4, 0, 0, 7); ctx.fill();
      }
      if (!inNet && by > -10) ball(bx, by, br, e * 14);
      // výsledek
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { confetti(t, rng(3)); banner('GÓÓÓL!', t, '#ffd23f'); }
        else if (o === 'near') banner('Tyčka!', t, '#ffffff');
        else banner('Vedle!', t, '#ffffff');
      }
    },
  };
  function ball(x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a1f4d'; ctx.lineWidth = Math.max(1, r / 6);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1f4d';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, 7); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.2, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- HOKEJ ----------
  const hockey = {
    flight: 0.5,
    draw(e, o, R) {
      const top = ctx.createLinearGradient(0, 0, 0, 72);
      top.addColorStop(0, '#141b47'); top.addColorStop(1, '#26337a');
      ctx.fillStyle = top; ctx.fillRect(0, 0, W, 72);
      crowd(16, 4, 5);
      // mantinel
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 66, W, 12);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 76, W, 3);
      // led
      const ice = ctx.createLinearGradient(0, 79, 0, H);
      ice.addColorStop(0, '#dfeef8'); ice.addColorStop(1, '#f5fbff');
      ctx.fillStyle = ice; ctx.fillRect(0, 79, W, H - 79);
      ctx.fillStyle = '#bfe0ff';
      ctx.beginPath(); ctx.ellipse(180, 135, 52, 22, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 135); ctx.lineTo(W, 135); ctx.stroke();
      ctx.strokeStyle = '#2f6fde'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 182); ctx.lineTo(W, 182); ctx.stroke();

      const side = R() < 0.5 ? -1 : 1;
      const f = clamp(e / this.flight);
      let px, py, pr = lerp(9, 5, f), inNet = false;
      if (e < 0) { px = 180; py = 175; pr = 9; }
      else if (o === 'goal') {
        const tx = 180 + side * 24, ty = 104;
        if (f < 1) { px = lerp(180, tx, f); py = bez(175, 120, ty, f); }
        else { const d = clamp((e - this.flight) / 0.3); px = tx; py = lerp(ty, 128, easeIn(d)); inNet = true; }
      } else if (o === 'near') {
        const tx = 180 + side * 36, ty = 118;
        if (f < 1) { px = lerp(180, tx, f); py = lerp(175, ty, f); }
        else { const d = clamp((e - this.flight) / 0.5); px = lerp(tx, tx + side * 140, d); py = lerp(ty, 170, d); pr = lerp(5, 8, d); }
      } else {
        const d = clamp(e / 0.8);
        px = lerp(180, 180 + side * 200, d); py = lerp(175, 112, d); pr = lerp(9, 5, d);
      }
      // světlo za brankou
      const lamp = o === 'goal' && e > this.flight && Math.floor((e - this.flight) * 6) % 2 === 0;
      ctx.fillStyle = lamp ? '#ff3b3b' : '#6b2020';
      ctx.beginPath(); ctx.arc(180, 60, 6, 0, 7); ctx.fill();
      if (lamp) { ctx.fillStyle = 'rgba(255,60,60,.25)'; ctx.beginPath(); ctx.arc(180, 60, 16, 0, 7); ctx.fill(); }
      // síť
      ctx.strokeStyle = 'rgba(120,130,160,.55)'; ctx.lineWidth = 1;
      for (let x = 148; x <= 212; x += 6) { ctx.beginPath(); ctx.moveTo(x, 98); ctx.lineTo(x, 134); ctx.stroke(); }
      for (let y = 100; y <= 134; y += 6) { ctx.beginPath(); ctx.moveTo(145, y); ctx.lineTo(215, y); ctx.stroke(); }
      // brankář
      let gx = 180;
      if (e >= 0 && o !== 'miss') gx = 180 + (o === 'goal' ? -side : side) * 16 * easeOut(clamp(e / 0.4));
      // branka (za brankářem)
      ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(145, 135); ctx.lineTo(145, 96); ctx.lineTo(215, 96); ctx.lineTo(215, 135); ctx.stroke();
      goalie(gx, 134);
      // puk
      if (!inNet || py < 134) {
        ctx.fillStyle = 'rgba(0,0,0,.15)';
        ctx.beginPath(); ctx.ellipse(px, Math.max(py, lerp(178, 134, f)) + pr * 0.3, pr, pr * 0.35, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.5, 0, 0, 7); ctx.fill();
      }
      // hokejka útočníka
      if (e < 0.25) {
        const a = e < 0 ? -0.6 : lerp(-0.6, 0.5, clamp(e / 0.15));
        ctx.save(); ctx.translate(214, 200); ctx.rotate(a);
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -26); ctx.lineTo(-44, -24); ctx.stroke();
        ctx.restore();
      }
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { confetti(t, rng(5)); banner('GÓÓÓL!', t, '#ffd23f'); }
        else if (o === 'near') banner('Tyčka!', t, '#ffffff');
        else if (e > 0.6) banner('Vedle!', e - 0.6, '#ffffff');
      }
    },
  };
  function goalie(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#2f6fde'; ctx.beginPath(); ctx.roundRect(-16, -14, 13, 14, 3); ctx.roundRect(3, -14, 13, 14, 3); ctx.fill(); // betony
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.roundRect(-13, -36, 26, 24, 6); ctx.fill(); // dres
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -42, 8, 0, 7); ctx.fill(); // maska
    ctx.strokeStyle = '#1a1f4d'; ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i += 4) { ctx.beginPath(); ctx.moveTo(i, -46); ctx.lineTo(i, -38); ctx.stroke(); }
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(-24, -34, 10, 12, 3); ctx.fill(); // lapačka
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(14, -34, 9, 14, 2); ctx.fill(); // vyrážečka
    ctx.restore();
  }

  // ---------- BASKETBAL ----------
  const basketball = {
    flight: 0.8,
    draw(e, o) {
      const top = ctx.createLinearGradient(0, 0, 0, 150);
      top.addColorStop(0, '#141b47'); top.addColorStop(1, '#2c3a86');
      ctx.fillStyle = top; ctx.fillRect(0, 0, W, 150);
      crowd(20, 5, 5);
      // palubovka
      ctx.fillStyle = '#d99a5b'; ctx.fillRect(0, 150, W, 50);
      ctx.strokeStyle = 'rgba(120,70,30,.35)'; ctx.lineWidth = 1;
      for (let y = 158; y < H; y += 9) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(220, 150); ctx.lineTo(220, 200); ctx.stroke();
      // koš
      ctx.fillStyle = '#9aa3c4'; ctx.fillRect(336, 50, 7, 100);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(316, 30, 6, 64);
      ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2; ctx.strokeRect(316, 58, 6, 22);
      ctx.fillStyle = '#9aa3c4'; ctx.fillRect(322, 60, 14, 4);

      // dráha míče
      const f = clamp(e / this.flight);
      let bx, by, swish = 0;
      if (e < 0) { bx = 66; by = 112; }
      else if (o === 'goal') {
        if (f < 1) { bx = bez(66, 190, 297, f); by = bez(112, -60, 74, f); }
        else {
          const d = (e - this.flight);
          bx = 297; swish = clamp(d / 0.35);
          if (d < 0.35) by = lerp(74, 118, d / 0.35);
          else { const d2 = clamp((d - 0.35) / 0.5); by = 118 + 22 * easeIn(d2) ; bx = 297 - 10 * d2; }
        }
      } else if (o === 'near') {
        if (f < 1) { bx = bez(66, 186, 283, f); by = bez(112, -56, 76, f); }
        else {
          const d = clamp((e - this.flight) / 0.75);
          bx = lerp(283, 228, d); by = bez(76, 10, 139, d);
        }
      } else {
        bx = bez(66, 170, 258, f); by = bez(112, -20, 139, f);
        if (e > this.flight) { const d = clamp((e - this.flight) / 0.6); bx = 258 - 30 * d; by = 139 - Math.sin(d * Math.PI) * 18; }
      }
      // hráč
      const arm = e < 0 ? 0 : clamp(e / 0.2);
      player(54, 150, arm);
      // síťka
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2;
      const wob = Math.sin(swish * Math.PI) * 4;
      for (let i = 0; i <= 4; i++) {
        const x0 = 284 + i * 7, x1 = 290 + i * 4 + (i - 2) * wob * 0.3;
        ctx.beginPath(); ctx.moveTo(x0, 80); ctx.lineTo(x1, 102 + wob); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(286, 91); ctx.lineTo(310, 91); ctx.moveTo(289, 100 + wob); ctx.lineTo(306, 100 + wob); ctx.stroke();
      // míč (za obroučkou, když propadá)
      const behind = o === 'goal' && e > this.flight && by < 104;
      if (behind) bball(bx, by, 11, e * 10);
      // obroučka
      ctx.strokeStyle = '#ff6a00'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(282, 80); ctx.lineTo(316, 80); ctx.stroke();
      if (!behind) bball(bx, by, 11, e * 10);
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { confetti(t, rng(9)); banner('KOŠ!', t, '#ffd23f'); }
        else if (o === 'near') banner('Skoro!', t, '#ffffff');
        else banner('Vedle!', t, '#ffffff');
      }
    },
  };
  function bball(x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = '#f57c1f'; ctx.strokeStyle = '#5a2a00'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 1.1, 0, r * 0.8, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 1.1, 0, r * 0.8, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
    ctx.restore();
  }
  function player(x, y, arm) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#1a1f4d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -22); ctx.lineTo(-8, 0); ctx.moveTo(5, -22); ctx.lineTo(8, 0); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(-10, -50, 20, 30, 5); ctx.fill();
    ctx.strokeStyle = '#a0672f'; ctx.lineWidth = 4;
    const ax = lerp(8, 14, arm), ay = lerp(-40, -62, arm);
    ctx.beginPath(); ctx.moveTo(6, -46); ctx.lineTo(ax, ay); ctx.moveTo(-6, -46); ctx.lineTo(ax - 4, ay + 4); ctx.stroke();
    ctx.fillStyle = '#a0672f'; ctx.beginPath(); ctx.arc(0, -58, 8, 0, 7); ctx.fill();
    ctx.restore();
  }

  const SPORTS = { football, hockey, basketball };

  // nástroje pro sporty v samostatných souborech (app/sporty/*.js)
  const kit = {
    W, H, CROWD, lerp, clamp, easeOut, easeIn, bez, rng,
    get ctx() { return ctx; },
    crowd, banner, confetti, person,
  };

  // ---------- zvuky k animacím ----------
  function sounds(sport, o) {
    const S = window.Sound;
    if (!S) return;
    const sp = SPORTS[sport];
    if (sp.sound) { sp.sound(o, S); return; }
    if (sport === 'hockey') S.puck(); else if (sport === 'basketball') S.bounce(); else S.kick();
    setTimeout(() => {
      if (o === 'goal') { if (sport === 'basketball') S.swish(); S.cheer(); }
      else if (o === 'near') { S.clank(); setTimeout(() => S.ooh(), 180); }
      else S.ooh();
    }, (sport === 'hockey' && o === 'miss' ? 0.6 : sp.flight) * 1000);
  }

  // ---------- veřejné rozhraní ----------
  let seed = 1, last = null;
  function redraw() { if (last && canvas) { ctx.clearRect(0, 0, W, H); SPORTS[last.sport].draw(last.e, last.outcome, rng(seed), kit); } }
  window.Anim = {
    sports: Object.keys(SPORTS),
    outcomes: ['goal', 'near', 'miss'],
    attach(c) {
      canvas = c; ctx = c.getContext('2d');
      resize();
      window.addEventListener('resize', () => { resize(); redraw(); });
    },
    idle(sport) {
      cancelAnimationFrame(raf);
      resize();
      seed = (Math.random() * 1e9) | 0;
      last = { sport, outcome: 'goal', e: -1 };
      SPORTS[sport].draw(-1, 'goal', rng(seed), kit);
    },
    play(sport, outcome, duration = 2.0) {
      cancelAnimationFrame(raf);
      resize();
      const s = seed, t0 = performance.now();
      sounds(sport, outcome);
      const step = (now) => {
        const e = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);
        last = { sport, outcome, e: Math.min(e, duration) };
        SPORTS[sport].draw(last.e, outcome, rng(s), kit);
        if (e < duration) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
    stop() { cancelAnimationFrame(raf); },
    // přidání sportu ze samostatného souboru
    register(id, sport) { SPORTS[id] = sport; window.Anim.sports = Object.keys(SPORTS); },
    // jeden snímek v čase e (pro kontrolu vzhledu)
    frame(sport, outcome, e) { cancelAnimationFrame(raf); resize(); ctx.clearRect(0, 0, W, H); last = { sport, outcome, e }; SPORTS[sport].draw(e, outcome, rng(seed), kit); },
  };
})();
