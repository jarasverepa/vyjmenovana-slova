// ŠIPKY – terč zepředu. Výsledky: střed / okraj terče / vedle do zdi.
(() => {
  'use strict';
  const CX = 180, CY = 116, RB = 60; // střed a poloměr hrací plochy terče

  function board(c, glow) {
    c.fillStyle = '#111426'; c.beginPath(); c.arc(CX, CY, RB + 10, 0, 7); c.fill();
    const rings = [[1, 0.95, 'd'], [0.95, 0.63, 's'], [0.63, 0.58, 't'], [0.58, 0.12, 's']];
    for (let i = 0; i < 20; i++) {
      const a0 = (i - 0.5) * Math.PI / 10 - Math.PI / 2, a1 = a0 + Math.PI / 10;
      for (const [ro, ri, kind] of rings) {
        c.fillStyle = kind === 's' ? (i % 2 ? '#f3e6c4' : '#1b1b1b') : (i % 2 ? '#2f9c50' : '#e5484d');
        c.beginPath(); c.arc(CX, CY, RB * ro, a0, a1); c.arc(CX, CY, RB * ri, a1, a0, true); c.fill();
      }
    }
    c.fillStyle = '#2f9c50'; c.beginPath(); c.arc(CX, CY, RB * 0.12, 0, 7); c.fill();
    c.fillStyle = '#e5484d'; c.beginPath(); c.arc(CX, CY, RB * 0.055, 0, 7); c.fill();
    c.strokeStyle = '#c9cfe6'; c.lineWidth = 0.6;
    for (const ro of [1, 0.95, 0.63, 0.58]) { c.beginPath(); c.arc(CX, CY, RB * ro, 0, 7); c.stroke(); }
    if (glow > 0) {
      c.strokeStyle = `rgba(255,210,63,${glow})`; c.lineWidth = 6;
      c.beginPath(); c.arc(CX, CY, RB + 10, 0, 7); c.stroke();
    }
  }

  // šipka: hrot v (x, y), tělo míří k divákovi (dolů vpravo), s = velikost
  function dart(c, x, y, s, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.strokeStyle = '#c9cfe6'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(5, 6); c.stroke();          // hrot
    c.strokeStyle = '#3a3f66'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(5, 6); c.lineTo(11, 13); c.stroke();        // tělo
    c.strokeStyle = '#9aa3c4'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(11, 13); c.lineTo(17, 20); c.stroke();      // násadka
    c.fillStyle = '#ff8a1f';
    c.beginPath(); c.moveTo(16, 19); c.lineTo(27, 18); c.lineTo(22, 24); c.closePath(); c.fill(); // letka
    c.beginPath(); c.moveTo(16, 19); c.lineTo(17, 30); c.lineTo(22, 24); c.closePath(); c.fill();
    c.restore();
  }

  const sipky = {
    flight: 0.4,
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut, easeIn } = k, c = k.ctx;
      const side = R() < 0.5 ? -1 : 1;
      // zeď s dřevěným obložením a lampou
      const wall = c.createLinearGradient(0, 0, 0, H);
      wall.addColorStop(0, '#1d2766'); wall.addColorStop(1, '#0e1236');
      c.fillStyle = wall; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.04)';
      for (let x = 0; x < W; x += 30) c.fillRect(x, 0, 2, H);
      const lamp = c.createRadialGradient(CX, 0, 10, CX, 60, 170);
      lamp.addColorStop(0, 'rgba(255,230,160,.25)'); lamp.addColorStop(1, 'rgba(255,230,160,0)');
      c.fillStyle = lamp; c.fillRect(0, 0, W, H);
      const glow = o === 'goal' && e > this.flight ? 0.5 + 0.5 * Math.sin((e - this.flight) * 14) : 0;
      board(c, glow);

      // let šipky
      const f = clamp(e / this.flight);
      let tx = CX + 1, ty = CY - 1;
      if (o === 'near') { tx = CX + side * 38; ty = CY - 38; }
      if (o === 'miss') { tx = CX + side * 108; ty = CY - 46; }
      if (e < 0) dart(c, 262, 150, 2.2, 0);
      else if (f < 1) dart(c, lerp(262, tx, easeOut(f)), lerp(150, ty, easeOut(f)) - Math.sin(f * Math.PI) * 18, lerp(2.2, 1, f), 0);
      else if (o === 'miss') {
        // odrazí se od zdi a spadne
        const d = clamp((e - this.flight - 0.15) / 0.5);
        dart(c, tx + side * 10 * d, ty + 160 * easeIn(d), 1, side * 2.4 * d);
      } else dart(c, tx, ty, 1, 0);
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { k.confetti(t, k.rng(23)); k.banner('STŘED!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Skoro!', t, '#ffffff');
        else k.banner('Vedle!', t, '#ffffff');
      }
    },
    sound(o, S) {
      S.whoosh();
      setTimeout(() => {
        S.thunk();
        if (o === 'goal') setTimeout(() => S.cheer(), 120);
        else setTimeout(() => S.ooh(), 200);
      }, this.flight * 1000);
    },
  };
  window.Anim && Anim.register('darts', sipky);
})();
