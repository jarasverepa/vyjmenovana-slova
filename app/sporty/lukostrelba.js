// LUKOSTŘELBA – pohled z boku, po zásahu přiblížení terče. Výsledky: desítka / okraj / vedle.
(() => {
  'use strict';
  const GROUND = 150, TX = 312, TY = 104; // střed terče (z boku)
  const COLORS = ['#ffffff', '#1b1b1b', '#2f6fde', '#e5484d', '#ffd23f'];

  function face(c, x, y, rx, ry) {
    for (let i = 0; i < 5; i++) {
      const q = 1 - i / 5;
      c.fillStyle = COLORS[i];
      c.beginPath(); c.ellipse(x, y, rx * q, ry * q, 0, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.6;
    for (let i = 0; i < 10; i++) { const q = 1 - i / 10; c.beginPath(); c.ellipse(x, y, rx * q, ry * q, 0, 0, 7); c.stroke(); }
  }

  function arrow(c, x, y, ang, len = 30) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-len, 0); c.lineTo(0, 0); c.stroke();
    c.fillStyle = '#c9cfe6'; c.beginPath(); c.moveTo(3, 0); c.lineTo(-3, -2.5); c.lineTo(-3, 2.5); c.fill();
    c.fillStyle = '#e5484d';
    c.beginPath(); c.moveTo(-len, 0); c.lineTo(-len - 6, -5); c.lineTo(-len + 4, 0); c.lineTo(-len - 6, 5); c.fill();
    c.restore();
  }

  const lukostrelba = {
    draw0: 0.35, // natahování tětivy, pak výstřel
    flight: 0.8, // zásah
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut, bez } = k, c = k.ctx;
      // nebe, kopce, tráva
      const sky = c.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#141b47'); sky.addColorStop(1, '#3a4a9a');
      c.fillStyle = sky; c.fillRect(0, 0, W, GROUND);
      c.fillStyle = '#1f4d33';
      c.beginPath(); c.moveTo(0, 118); c.quadraticCurveTo(120, 100, 220, 116); c.quadraticCurveTo(300, 104, W, 114); c.lineTo(W, GROUND); c.lineTo(0, GROUND); c.fill();
      c.fillStyle = '#2f9c50'; c.fillRect(0, GROUND, W, H - GROUND);
      c.fillStyle = '#36ad5a'; for (let x = 0; x < W; x += 24) c.fillRect(x, GROUND, 12, H - GROUND);
      // stojan a terč z boku
      c.strokeStyle = '#8a5a2b'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(TX - 4, TY + 20); c.lineTo(TX - 14, GROUND + 6); c.moveTo(TX + 4, TY + 20); c.lineTo(TX + 16, GROUND + 6); c.stroke();
      c.fillStyle = '#d8b46a'; c.beginPath(); c.ellipse(TX + 4, TY, 9, 36, 0, 0, 7); c.fill();
      face(c, TX, TY, 7, 34);

      // let šípu
      const D0 = this.draw0, LEN = 34;
      const rel = e >= D0; // vystřeleno
      // tětiva: v klidu rovná (22), při natahování až k bradě (0), po výstřelu dozní
      let sx = 22;
      if (e >= 0 && !rel) sx = lerp(22, 0, easeOut(e / D0));
      else if (rel) sx = 22 + Math.sin((e - D0) * 70) * 3 * Math.exp(-(e - D0) * 10);
      // let šípu
      const f = clamp((e - D0) / (this.flight - D0));
      const ty = o === 'goal' ? TY : o === 'near' ? TY + 24 : TY - 60;
      const ex = o === 'miss' ? 380 : TX - 3;
      const x0 = 52 + LEN; // hrot při plném natažení
      let ax = 52 + sx + LEN, ay = 104, ang = 0;
      if (rel) {
        ax = lerp(x0, ex, f); ay = bez(104, o === 'miss' ? 30 : 88, ty, f);
        const ay2 = bez(104, o === 'miss' ? 30 : 88, ty, Math.min(1, f + 0.02));
        ang = Math.atan2(ay2 - ay, (ex - x0) * 0.02) * (f < 1 ? 1 : 0.4);
      }
      if (!rel || o !== 'miss' || f < 1) arrow(c, ax, ay, ang, LEN);
      // lukostřelec s lukem
      c.save(); c.translate(52, GROUND);
      c.strokeStyle = '#1a1f4d'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(-3, -24); c.moveTo(8, 0); c.lineTo(3, -24); c.stroke();
      c.fillStyle = '#ff8a1f'; c.beginPath(); c.roundRect(-9, -54, 18, 32, 5); c.fill();
      c.fillStyle = '#f1c27d'; c.beginPath(); c.arc(0, -62, 8, 0, 7); c.fill();
      c.strokeStyle = '#f1c27d'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(5, -48); c.lineTo(34, -46); c.stroke();                         // natažená ruka s lukem
      c.beginPath(); c.moveTo(-3, -48); c.lineTo(rel ? -2 : sx, -46); c.stroke();             // ruka táhne tětivu
      c.strokeStyle = '#5a3a1a'; c.lineWidth = 3;
      c.beginPath(); c.arc(14, -46, 22, -1.2, 1.2); c.stroke();                              // luk
      c.strokeStyle = '#e8e8e8'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(14 + Math.cos(-1.2) * 22, -46 + Math.sin(-1.2) * 22); c.lineTo(sx, -46); c.lineTo(14 + Math.cos(1.2) * 22, -46 + Math.sin(1.2) * 22); c.stroke();
      c.restore();

      if (e > this.flight) {
        const t = e - this.flight;
        if (o !== 'miss') {
          // přiblížení terče s místem zásahu
          const z = easeOut(clamp(t / 0.25));
          const zx = 190, zy = 122, zr = 44 * z;
          if (zr > 1) {
            c.save();
            c.fillStyle = 'rgba(10,14,40,.85)'; c.beginPath(); c.arc(zx, zy, zr + 5, 0, 7); c.fill();
            face(c, zx, zy, zr, zr);
            const hit = o === 'goal' ? [0.04, -0.03] : [0.62, 0.55];
            const hx = zx + hit[0] * zr, hy = zy + hit[1] * zr;
            c.fillStyle = '#1a1f4d'; c.beginPath(); c.arc(hx, hy, 3 * z, 0, 7); c.fill();
            c.fillStyle = '#e5484d'; c.beginPath(); c.arc(hx, hy, 6 * z, 0, Math.PI * 0.5); c.lineTo(hx, hy); c.fill();
            c.beginPath(); c.arc(hx, hy, 6 * z, Math.PI, Math.PI * 1.5); c.lineTo(hx, hy); c.fill();
            c.restore();
          }
        }
        if (o === 'goal') { k.confetti(t, k.rng(29)); k.banner('DESÍTKA!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Skoro!', t, '#ffffff');
        else k.banner('Vedle!', t, '#ffffff');
      }
    },
    sound(o, S) {
      setTimeout(() => { S.twang(); S.whoosh(); }, this.draw0 * 1000);
      setTimeout(() => {
        if (o === 'goal') { S.thunk(); setTimeout(() => S.cheer(), 120); }
        else if (o === 'near') { S.thunk(); setTimeout(() => S.ooh(), 200); }
        else S.ooh();
      }, this.flight * 1000);
    },
  };
  window.Anim && Anim.register('archery', lukostrelba);
})();
