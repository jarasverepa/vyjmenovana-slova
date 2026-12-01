// GOLF – patování na green. Výsledky: jamka / těsně kolem jamky / vedle.
(() => {
  'use strict';
  const HOLE = { x: 232, y: 108 };
  const START = { x: 118, y: 184 };

  function ball(c, x, y, r) {
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.beginPath(); c.ellipse(x + r * 0.3, y + r * 0.6, r, r * 0.4, 0, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.strokeStyle = '#c9cfe6'; c.lineWidth = 1;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
  }

  const golf = {
    flight: 1.0,
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut, bez } = k, c = k.ctx;
      const side = R() < 0.5 ? -1 : 1;
      // nebe, stromy, diváci za provazem
      const sky = c.createLinearGradient(0, 0, 0, 90);
      sky.addColorStop(0, '#141b47'); sky.addColorStop(1, '#3a4a9a');
      c.fillStyle = sky; c.fillRect(0, 0, W, 90);
      c.fillStyle = '#173d2a';
      for (let x = -10; x < W + 20; x += 26) { c.beginPath(); c.arc(x, 70 + (x % 3) * 3, 20, Math.PI, 0); c.fill(); }
      c.fillRect(0, 68, W, 20);
      k.crowd(62, 2, 4);
      c.fillStyle = '#2a8a47'; c.fillRect(0, 82, W, H - 82);
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, 82); c.lineTo(W, 82); c.stroke();
      // green s pruhy po sekačce
      c.save();
      c.beginPath(); c.ellipse(190, 132, 168, 50, -0.05, 0, 7); c.clip();
      for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#44b765' : '#4fc672'; c.fillRect(i * 32 - 10, 80, 32, 110); }
      c.restore();
      // jamka
      c.fillStyle = '#0d1a10';
      c.beginPath(); c.ellipse(HOLE.x, HOLE.y, 8, 3.5, 0, 0, 7); c.fill();

      // dráha míčku
      let bx = START.x, by = START.y, r = 6, inHole = false, gone = false;
      const f = clamp(e / this.flight), u = easeOut(f);
      if (e >= 0) {
        if (o === 'goal') {
          if (f < 1) { bx = bez(START.x, 205, HOLE.x, u); by = bez(START.y, 150, HOLE.y, u); }
          else { inHole = true; const d = clamp((e - this.flight) / 0.15); bx = HOLE.x; by = HOLE.y + d * 2; r = 3.6 * (1 - d); gone = d >= 1; }
        } else if (o === 'near') {
          // zastaví se těsně u okraje jamky a už se nehne
          const sx = HOLE.x - 12, sy = HOLE.y + 2;
          bx = bez(START.x, 200, sx, u); by = bez(START.y, 150, sy, u);
        } else {
          // minout jamku vpravo, nebo vlevo
          if (side > 0) { bx = bez(START.x, 170, 312, u); by = bez(START.y, 125, 98, u); }
          else { bx = bez(START.x, 235, 150, u); by = bez(START.y, 125, 92, u); }
        }
        if (!inHole) r = lerp(6, 3.6, clamp((START.y - by) / (START.y - HOLE.y)));
      }
      // míček za praporkem? (kreslíme před tyčí, když je dál než jamka)
      const behindFlag = by < HOLE.y - 2;
      if (behindFlag && !gone) ball(c, bx, by, r);
      // praporek (při jamce zamává víc)
      const wave = Math.sin((e < 0 ? 0 : e) * 9) * (o === 'goal' && e > this.flight ? 6 : 2);
      c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(HOLE.x, HOLE.y); c.lineTo(HOLE.x, 44); c.stroke();
      c.fillStyle = '#ff8a1f';
      c.beginPath(); c.moveTo(HOLE.x, 44); c.quadraticCurveTo(HOLE.x + 14, 46 + wave, HOLE.x + 28, 50 + wave); c.lineTo(HOLE.x, 58); c.fill();
      if (!behindFlag && !gone && r > 0.2) ball(c, bx, by, r);
      // hůl (patr) – nápřah a úder
      if (e < 0.35) {
        const sw = e < 0 ? -0.35 : lerp(-0.35, 0.25, clamp(e / 0.12));
        c.save(); c.translate(100, 110); c.rotate(sw);
        c.strokeStyle = '#c9cfe6'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(8, 70); c.stroke();
        c.fillStyle = '#1a1f4d'; c.beginPath(); c.roundRect(2, 68, 18, 7, 2); c.fill();
        c.fillStyle = '#ffd23f'; c.fillRect(-2, -4, 5, 18);
        c.restore();
      }
      if (e > this.flight) {
        const t = e - this.flight;
        if (o === 'goal') { k.confetti(t, k.rng(11)); k.banner('JAMKA!', t, '#ffd23f'); }
        else if (o === 'near') k.banner('Těsně!', t, '#ffffff');
        else k.banner('Vedle!', t, '#ffffff');
      }
    },
    sound(o, S) {
      S.putt();
      setTimeout(() => {
        if (o === 'goal') { S.plink(); setTimeout(() => S.cheer(), 200); }
        else if (o === 'near') S.ooh();
        else S.ooh();
      }, this.flight * 1000);
    },
  };
  window.Anim && Anim.register('golf', golf);
})();
