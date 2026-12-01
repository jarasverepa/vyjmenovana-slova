// VOLEJBAL – smeč z boku. Výsledky: bod / zablokováno / aut.
(() => {
  'use strict';
  const FLOOR = 162, NETX = 180, NETTOP = 96;

  function vball(c, x, y, r, rot) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#1a1f4d'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.arc(0, 0, r, -0.4, 1.2); c.quadraticCurveTo(0, 0, Math.cos(-0.4) * r, Math.sin(-0.4) * r); c.fill();
    c.fillStyle = '#2f6fde';
    c.beginPath(); c.arc(0, 0, r, 2.0, 3.6); c.quadraticCurveTo(0, 0, Math.cos(2.0) * r, Math.sin(2.0) * r); c.fill();
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
    c.restore();
  }

  const volejbal = {
    flight: 0.45,
    outTime: 0.9, // doba letu do autu
    goalTime: 0.52, // úspěšná smeč (o 15 % pomalejší než blok)
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut, easeIn, bez } = k, c = k.ctx;
      // hala
      const top = c.createLinearGradient(0, 0, 0, FLOOR);
      top.addColorStop(0, '#141b47'); top.addColorStop(1, '#2c3a86');
      c.fillStyle = top; c.fillRect(0, 0, W, FLOOR);
      k.crowd(18, 4, 5);
      c.fillStyle = '#e8a15a'; c.fillRect(0, FLOOR, W, H - FLOOR);
      c.fillStyle = '#d9894a'; c.fillRect(0, FLOOR, W, 5);
      c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(20, FLOOR + 3); c.lineTo(340, FLOOR + 3); c.stroke();
      c.beginPath(); c.moveTo(340, FLOOR); c.lineTo(346, H); c.moveTo(20, FLOOR); c.lineTo(14, H); c.stroke();

      const f = clamp(e / this.flight);
      // smečař (skáče) a blokař
      const jump = e < 0 ? 1 : Math.max(0, 1 - clamp((e - 0.15) / 0.5));
      const spY = FLOOR - 52 * easeOut(jump);
      let blk;
      if (o === 'near') blk = e < 0 ? 0 : Math.sin(clamp(e / 0.9) * Math.PI);
      else if (o === 'goal') blk = e < 0 ? 0 : Math.sin(clamp((e - 0.35) / 0.9) * Math.PI) * 0.6; // blokař vyskočí pozdě
      else blk = e < 0 ? 0 : Math.sin(clamp((e - 0.1) / 0.9) * Math.PI) * 0.5;
      const bY = FLOOR - 38 * blk;

      // míč (smečař ho trefí v nejvyšším bodě výskoku)
      const S0 = FLOOR - 102;
      let bx = 144, by = S0, rot = 0, behindNet = false;
      if (e >= 0) {
        rot = e * 12;
        if (o === 'goal') {
          const fg = clamp(e / this.goalTime);
          if (fg < 1) { bx = lerp(144, 292, fg); by = lerp(S0, FLOOR - 8, easeIn(fg) * 0.4 + fg * 0.6); }
          else { const d = clamp((e - this.goalTime) / 0.7); bx = lerp(292, 350, d); by = FLOOR - 8 - Math.sin(d * Math.PI) * 50 * (1 - d * 0.3); }
        } else if (o === 'near') {
          const hx = NETX + 5, hy = FLOOR - 82; // ruce blokaře v nejvyšším bodě
          if (f < 1) { bx = lerp(144, hx, f); by = lerp(S0, hy, f); }
          else { const d = clamp((e - this.flight) / 0.6); bx = lerp(hx, 128, d); by = bez(hy, hy - 40, FLOOR - 8, d); if (d >= 1) by = FLOOR - 8; }
        } else {
          // aut letí pomaleji, ať je vidět, jak míč přeletí celé hřiště
          const fm = clamp(e / this.outTime);
          bx = lerp(144, 385, fm); by = bez(S0, S0 - 30, FLOOR - 40, fm);
          behindNet = fm >= 1;
        }
      }
      // síť (z boku, mírně v perspektivě)
      c.fillStyle = '#c9cfe6'; c.fillRect(NETX - 8, NETTOP - 4, 3, FLOOR - NETTOP + 4); c.fillRect(NETX + 5, NETTOP - 10, 3, FLOOR - NETTOP + 10);
      c.fillStyle = 'rgba(15,20,50,.6)';
      c.beginPath(); c.moveTo(NETX - 6, NETTOP); c.lineTo(NETX + 6, NETTOP - 6); c.lineTo(NETX + 6, NETTOP + 28); c.lineTo(NETX - 6, NETTOP + 34); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.8;
      for (let i = 1; i < 7; i++) { const y = NETTOP + i * 5; c.beginPath(); c.moveTo(NETX - 6, y); c.lineTo(NETX + 6, y - 6); c.stroke(); }
      for (let i = 1; i < 4; i++) { const x = NETX - 6 + i * 3; c.beginPath(); c.moveTo(x, NETTOP - i * 1.5); c.lineTo(x, NETTOP + 34 - i * 1.5); c.stroke(); }
      c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(NETX - 6, NETTOP); c.lineTo(NETX + 6, NETTOP - 6); c.stroke();
      // hráči
      k.person(122, spY, 0, '#ff8a1f', 1.1);
      k.person(NETX + 26, bY, 0, '#4cc9f0', 1.1);
      if (!behindNet) vball(c, bx, by, 9, rot);
      const endT = this.endTime(o);
      if (e > endT) {
        const t = e - endT;
        if (o === 'goal') { k.confetti(t, k.rng(19)); k.banner('BOD!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Blok!', t, '#ffffff');
        else k.banner('Aut!', t, '#ffffff');
      }
    },
    endTime(o) { return o === 'miss' ? this.outTime : o === 'goal' ? this.goalTime : this.flight; },
    sound(o, S) {
      S.thump();
      setTimeout(() => {
        if (o === 'goal') { S.slap(); setTimeout(() => S.cheer(), 150); }
        else if (o === 'near') { S.thump(); setTimeout(() => S.ooh(), 250); }
        else S.ooh();
      }, this.endTime(o) * 1000);
    },
  };
  window.Anim && Anim.register('volleyball', volejbal);
})();
