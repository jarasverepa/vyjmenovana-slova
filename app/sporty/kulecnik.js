// KULEČNÍK – stůl shora. Bílá koule trefí černou osmičku. Výsledky: do díry / o roh díry / vedle.
(() => {
  'use strict';
  const FX0 = 36, FX1 = 324, FY0 = 44, FY1 = 178; // hrací plocha
  const R = 7;                                     // poloměr koule
  const S = { x: 100, y: 140 };                    // bílá koule
  const O = { x: 250, y: 96 };                     // černá osmička
  const P = { x: 320, y: 48 };                     // cílová díra (vpravo nahoře)
  const POCKETS = [[FX0, FY0], [FX1, FY0], [FX0, FY1], [FX1, FY1], [180, FY0 - 2], [180, FY1 + 2]];
  // kam osmička míří (J = náraz do mantinelu) a kde se zastaví
  const PLAN = {
    goal: { aim: P },
    near: { aim: { x: 305, y: FY0 + R }, stop: { x: 292, y: 84 } },
    miss: { aim: { x: 270, y: FY0 + R }, stop: { x: 290, y: 100 } },
  };
  const T_HIT = 0.4; // bílá narazí do osmičky

  const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

  function ballAt(c, x, y, col, r = R) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(x + 1.5, y + 2, r, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    if (col !== '#ffffff') { // osmička: bílý kroužek s číslem 8
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r * 0.5, 0, 7); c.fill();
      if (r > 3) { c.fillStyle = '#111111'; c.font = `900 ${r * 0.8}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('8', x, y + r * 0.05); }
    }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, 7); c.fill();
  }

  const kulecnik = {
    flight: 0.8,
    draw(e, o, Rnd, k) {
      const { W, H, lerp, clamp, easeOut } = k, c = k.ctx;
      // místnost a lampa
      c.fillStyle = '#0e1236'; c.fillRect(0, 0, W, H);
      // stůl: dřevěný rám, mantinely, sukno
      c.fillStyle = '#6b3d1e'; c.beginPath(); c.roundRect(20, 28, 320, 166, 12); c.fill();
      c.fillStyle = '#17603a'; c.fillRect(FX0 - 6, FY0 - 6, FX1 - FX0 + 12, FY1 - FY0 + 12);
      const felt = c.createRadialGradient(180, 110, 20, 180, 110, 190);
      felt.addColorStop(0, '#2fa364'); felt.addColorStop(1, '#1d7a48');
      c.fillStyle = felt; c.fillRect(FX0, FY0, FX1 - FX0, FY1 - FY0);
      c.fillStyle = '#f3e6c4';
      for (let i = 1; i < 8; i++) { if (i === 4) continue; const x = lerp(FX0, FX1, i / 8); c.fillRect(x - 1, 33, 2, 2); c.fillRect(x - 1, 187, 2, 2); }
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(108, FY0); c.lineTo(108, FY1); c.stroke();
      for (const [x, y] of POCKETS) { c.fillStyle = '#0a0a12'; c.beginPath(); c.arc(x, y, 9.5, 0, 7); c.fill(); }

      const plan = PLAN[o];
      const dir = norm(plan.aim.x - O.x, plan.aim.y - O.y);
      const C = { x: O.x - dir.x * 2 * R, y: O.y - dir.y * 2 * R }; // místo dotyku bílé koule
      const v = norm(C.x - S.x, C.y - S.y);
      // bílá koule: rozjede se po úderu, po srážce pokračuje kolmo (jako ve skutečnosti)
      let wx = S.x, wy = S.y;
      if (e >= 0.08 && e < T_HIT) { const u = (e - 0.08) / (T_HIT - 0.08); wx = lerp(S.x, C.x, u); wy = lerp(S.y, C.y, u); }
      else if (e >= T_HIT) {
        const dot = v.x * dir.x + v.y * dir.y;
        const after = norm(v.x - dot * dir.x, v.y - dot * dir.y);
        const d = easeOut(clamp((e - T_HIT) / 0.7));
        wx = C.x + after.x * 26 * d; wy = C.y + after.y * 26 * d;
      }
      // černá osmička
      let yx = O.x, yy = O.y, yr = R, gone = false;
      if (e >= T_HIT) {
        const u = clamp((e - T_HIT) / (this.flight - T_HIT));
        yx = lerp(O.x, plan.aim.x, u); yy = lerp(O.y, plan.aim.y, u);
        if (e > this.flight) {
          const d = e - this.flight;
          if (o === 'goal') { yr = R * (1 - clamp(d / 0.12)); gone = yr <= 0.3; }
          else { const q = easeOut(clamp(d / 0.6)); yx = lerp(plan.aim.x, plan.stop.x, q); yy = lerp(plan.aim.y, plan.stop.y, q); }
        }
      }
      if (!gone) ballAt(c, yx, yy, '#111111', yr);
      ballAt(c, wx, wy, '#ffffff');
      // tágo: nápřah a úder, pak zmizí
      if (e < T_HIT) {
        const back = e < 0 ? 18 : e < 0.08 ? lerp(18, 0, e / 0.08) : lerp(0, 10, clamp((e - 0.08) / 0.3));
        const tx = S.x - v.x * (R + 2 + back), ty = S.y - v.y * (R + 2 + back);
        c.save(); c.globalAlpha = e < 0.08 ? 1 : 1 - clamp((e - 0.08) / 0.3);
        c.lineCap = 'round';
        c.strokeStyle = '#e8c98a'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx - v.x * 110, ty - v.y * 110); c.stroke();
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(tx - v.x * 110, ty - v.y * 110); c.lineTo(tx - v.x * 170, ty - v.y * 170); c.stroke();
        c.strokeStyle = '#4cc9f0'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx - v.x * 3, ty - v.y * 3); c.stroke();
        c.restore();
      }
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { k.confetti(t, k.rng(41)); k.banner('TREFA!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Skoro!', t, '#ffffff');
        else k.banner('Vedle!', t, '#ffffff');
      }
    },
    sound(o, S2) {
      setTimeout(() => S2.cue(), 80);
      setTimeout(() => S2.clack(), T_HIT * 1000);
      setTimeout(() => {
        if (o === 'goal') { S2.pocket(); setTimeout(() => S2.cheer(), 150); }
        else { S2.cushion(); setTimeout(() => S2.ooh(), 200); }
      }, this.flight * 1000);
    },
  };
  window.Anim && Anim.register('billiards', kulecnik);
})();
