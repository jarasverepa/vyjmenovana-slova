// TENIS – podání z pohledu za hráčem. Výsledky: eso / míček v síti / aut.
(() => {
  'use strict';
  const FAR = 78, NEAR = 194, NET = 122;
  const tt = (y) => (NEAR - y) / (NEAR - FAR);
  const L = (y) => 46 + 74 * tt(y);   // levá čára dvorce
  const Rr = (y) => 314 - 74 * tt(y); // pravá čára dvorce
  const sc = (y) => 1 - 0.5 * tt(y);

  function ball(c, x, gy, h, k) {
    const s = sc(gy), r = 5 * s;
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.beginPath(); c.ellipse(x, gy, r, r * 0.4, 0, 0, 7); c.fill();
    c.fillStyle = '#d7f542'; c.strokeStyle = '#7d8f12'; c.lineWidth = 1;
    c.beginPath(); c.arc(x, gy - h * s, r, 0, 7); c.fill(); c.stroke();
  }

  const tenis = {
    flight: 0.55,
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut } = k, c = k.ctx;
      const side = R() < 0.5 ? -1 : 1;
      // tribuna
      const sky = c.createLinearGradient(0, 0, 0, 70);
      sky.addColorStop(0, '#141b47'); sky.addColorStop(1, '#2c3a86');
      c.fillStyle = sky; c.fillRect(0, 0, W, 70);
      k.crowd(20, 4, 5);
      c.fillStyle = '#1f6b47'; c.fillRect(0, 62, W, H - 62);
      // dvorec
      c.fillStyle = '#3a6fc4';
      c.beginPath(); c.moveTo(L(NEAR), NEAR); c.lineTo(Rr(NEAR), NEAR); c.lineTo(Rr(FAR), FAR); c.lineTo(L(FAR), FAR); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(L(NEAR), NEAR); c.lineTo(Rr(NEAR), NEAR); c.lineTo(Rr(FAR), FAR); c.lineTo(L(FAR), FAR); c.closePath(); c.stroke();
      const sv = 100; // vzdálenější podávací čára
      c.beginPath(); c.moveTo(L(sv), sv); c.lineTo(Rr(sv), sv); c.moveTo(180, sv); c.lineTo(180, NET); c.stroke();
      c.beginPath(); c.moveTo(L(160), 160); c.lineTo(Rr(160), 160); c.moveTo(180, 160); c.lineTo(180, NET); c.stroke();

      // soupeř u zadní čáry
      let ox = 196;
      if (e >= 0 && o === 'goal') ox = 196 - side * 14 * easeOut(clamp((e - 0.2) / 0.5));
      const os = 0.72; // velikost soupeře (je daleko)
      k.person(ox, FAR - 2, 0, '#4cc9f0', os);
      // raketa soupeře (při esu se po míčku marně natahuje)
      const reach = o === 'goal' && e >= 0 ? easeOut(clamp((e - 0.2) / 0.5)) : 0;
      const ra = lerp(-0.9, side < 0 ? -0.2 : -2.2, reach);
      const hx0 = ox + (side < 0 || !reach ? 21 : -21) * os, hy0 = FAR - 2 - 41 * os;
      const rhx = hx0 + Math.cos(ra) * 9, rhy = hy0 + Math.sin(ra) * 9;
      c.strokeStyle = '#1a1f4d'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(hx0, hy0); c.lineTo(rhx, rhy); c.stroke();
      c.strokeStyle = '#e5484d'; c.lineWidth = 1.8;
      c.beginPath(); c.ellipse(rhx + Math.cos(ra) * 6, rhy + Math.sin(ra) * 6, 6.5, 4.5, ra, 0, 7); c.stroke();

      // míček: pozice na zemi (x, gy) a výška nad zemí h
      const f = clamp(e / this.flight);
      let x = 168, gy = 186, h = 62, net = 0;
      const tx = 180 + side * 22;
      if (e >= 0) {
        if (o === 'goal') {
          if (f < 1) { x = lerp(168, tx, f); gy = lerp(186, sv + 4, f); h = lerp(62, 0, f) + Math.sin(f * Math.PI) * 22; }
          else { const d = clamp((e - this.flight) / 0.5); x = lerp(tx, tx + side * 50, d); gy = lerp(sv + 4, 50, d); h = Math.sin(d * Math.PI) * 26; }
        } else if (o === 'near') {
          if (f < 1) { x = lerp(168, 176, f); gy = lerp(186, NET + 1, f); h = lerp(62, 15, f) + Math.sin(f * Math.PI) * 8; }
          else { const d = clamp((e - this.flight) / 0.35); x = 176; gy = NET + 1 + d * 6; h = 15 * (1 - d * d); net = Math.sin(d * Math.PI); }
        } else {
          if (f < 1) { x = lerp(168, 180 + side * 30, f); gy = lerp(186, FAR - 12, f); h = lerp(62, 0, f) + Math.sin(f * Math.PI) * 38; }
          else { const d = clamp((e - this.flight) / 0.5); x = 180 + side * (30 + 20 * d); gy = lerp(FAR - 12, FAR - 26, d); h = Math.sin(d * Math.PI) * 10; }
        }
      }
      // míček za sítí se kreslí před ní
      const beyond = gy < NET;
      if (beyond) ball(c, x, gy, h, k);
      // síť
      const nh = 17, wob = net * 3;
      c.fillStyle = 'rgba(15,20,50,.55)';
      c.beginPath(); c.moveTo(L(NET) - 6, NET); c.lineTo(Rr(NET) + 6, NET); c.lineTo(Rr(NET) + 6, NET - nh); c.quadraticCurveTo(180, NET - nh + 2 + wob, L(NET) - 6, NET - nh); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 0.8;
      for (let xx = L(NET); xx < Rr(NET) + 6; xx += 5) { c.beginPath(); c.moveTo(xx, NET); c.lineTo(xx, NET - nh + 1 + wob * Math.exp(-Math.abs(xx - 176) / 30)); c.stroke(); }
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(L(NET) - 6, NET - nh); c.quadraticCurveTo(180, NET - nh + 2 + wob, Rr(NET) + 6, NET - nh); c.stroke();
      c.fillStyle = '#c9cfe6'; c.fillRect(L(NET) - 8, NET - nh - 2, 3, nh + 2); c.fillRect(Rr(NET) + 5, NET - nh - 2, 3, nh + 2);
      // podávající hráč (zezadu) s raketou
      const swing = e < 0 ? 0 : clamp(e / 0.12);
      c.save(); c.translate(150, 200);
      c.strokeStyle = '#1a1f4d'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6, -2); c.lineTo(-8, -26); c.moveTo(6, -2); c.lineTo(8, -26); c.stroke();
      c.fillStyle = '#ff8a1f'; c.beginPath(); c.roundRect(-13, -62, 26, 38, 7); c.fill();
      c.fillStyle = '#f1c27d'; c.beginPath(); c.arc(0, -71, 9, 0, 7); c.fill();
      c.fillStyle = '#5a3a1a'; c.beginPath(); c.arc(0, -73, 9, Math.PI, 0); c.fill();
      const ang = lerp(-2.4, -0.4, swing);
      const hx = 12 + Math.cos(ang) * 22, hy = -56 + Math.sin(ang) * 22;
      c.strokeStyle = '#f1c27d'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(11, -56); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = '#1a1f4d'; c.lineWidth = 3;
      const rx = hx + Math.cos(ang) * 16, ry = hy + Math.sin(ang) * 16;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(rx, ry); c.stroke();
      c.strokeStyle = '#e5484d'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(rx + Math.cos(ang) * 9, ry + Math.sin(ang) * 9, 10, 7, ang, 0, 7); c.stroke();
      c.restore();
      if (!beyond) ball(c, x, gy, h, k);
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { k.confetti(t, k.rng(17)); k.banner('ESO!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Síť!', t, '#ffffff');
        else k.banner('Aut!', t, '#ffffff');
      }
    },
    sound(o, S) {
      S.pock();
      setTimeout(() => {
        if (o === 'goal') { S.pock(true); setTimeout(() => S.cheer(), 150); }
        else if (o === 'near') { S.thump(); setTimeout(() => S.ooh(), 200); }
        else { S.pock(true); setTimeout(() => S.ooh(), 150); }
      }, this.flight * 1000);
    },
  };
  window.Anim && Anim.register('tennis', tenis);
})();
