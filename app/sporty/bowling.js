// BOWLING – dráha v perspektivě. Výsledky: strike / část kuželek / žlábek.
(() => {
  'use strict';
  const TOP = 72, BOT = 200;
  // okraje dráhy v dané výšce (perspektiva)
  const t = (y) => (BOT - y) / (BOT - TOP);
  const leftEdge = (y) => 92 + 50 * t(y);
  const rightEdge = (y) => 268 - 50 * t(y);
  const scaleAt = (y) => 1 - 0.55 * t(y);

  // 10 kuželek: řada 0 vpředu (1 kuželka) … řada 3 vzadu (4 kuželky)
  const PINS = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) {
    const y = 112 - r * 9, s = scaleAt(y);
    PINS.push({ x: 180 + (i - r / 2) * 30 * s, y, s, r });
  }
  const NEAR_FALL = [0, 1, 2, 4, 5, 7, 8]; // padne 7 z 10, zůstanou stát 3 (dvě vlevo, jedna vpravo vzadu)

  function pin(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s * 1.8, s * 1.8);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#b8bfd8'; c.lineWidth = 0.8;
    c.beginPath(); c.ellipse(0, -6, 5, 7, 0, 0, 7); c.fill(); c.stroke(); // břicho
    c.beginPath(); c.roundRect(-2.2, -17, 4.4, 8, 2); c.fill();          // krk
    c.beginPath(); c.arc(0, -19, 3.2, 0, 7); c.fill(); c.stroke();        // hlava
    c.fillStyle = '#e5484d'; c.fillRect(-2.4, -14.5, 4.8, 1.6); c.fillRect(-2.4, -12, 4.8, 1.2);
    c.restore();
  }

  function ball(c, x, y, r) {
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.beginPath(); c.ellipse(x, y + r * 0.85, r * 0.9, r * 0.3, 0, 0, 7); c.fill();
    const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#8b6cff'); g.addColorStop(1, '#3a1f8f');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.strokeStyle = '#ffd23f'; c.lineWidth = Math.max(1, r * 0.12); c.stroke();
    c.fillStyle = '#1a0f40';
    [[-0.25, -0.35], [0.15, -0.4], [-0.05, -0.05]].forEach(([dx, dy]) => { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * 0.13, 0, 7); c.fill(); });
  }

  const bowling = {
    flight: 0.75,
    draw(e, o, R, k) {
      const { W, H, lerp, clamp, easeOut, easeIn } = k, c = k.ctx;
      const side = R() < 0.5 ? -1 : 1;
      const rnd = PINS.map(() => [R(), R()]);
      // hala s neonem
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0e1236'); bg.addColorStop(1, '#1d2766');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ff8a1f'; c.fillRect(0, 22, W, 3);
      c.fillStyle = '#4cc9f0'; c.fillRect(0, 28, W, 2);
      // sousední dráhy
      c.fillStyle = 'rgba(226,176,122,.18)';
      c.beginPath(); c.moveTo(0, BOT); c.lineTo(50, BOT); c.lineTo(118, TOP); c.lineTo(70, TOP); c.fill();
      c.beginPath(); c.moveTo(W, BOT); c.lineTo(W - 50, BOT); c.lineTo(W - 118, TOP); c.lineTo(W - 70, TOP); c.fill();
      k.crowd(40, 2, 4);
      // žlábky a dráha
      const quad = (l1, r1, l2, r2, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(l1, BOT); c.lineTo(r1, BOT); c.lineTo(r2, TOP); c.lineTo(l2, TOP); c.fill(); };
      quad(leftEdge(BOT) - 22, rightEdge(BOT) + 22, leftEdge(TOP) - 9, rightEdge(TOP) + 9, '#2a2f55');
      quad(leftEdge(BOT), rightEdge(BOT), leftEdge(TOP), rightEdge(TOP), '#e2b07a');
      c.strokeStyle = 'rgba(140,80,30,.25)'; c.lineWidth = 1;
      for (let i = 1; i < 12; i++) { const a = i / 12; c.beginPath(); c.moveTo(lerp(leftEdge(BOT), rightEdge(BOT), a), BOT); c.lineTo(lerp(leftEdge(TOP), rightEdge(TOP), a), TOP); c.stroke(); }
      // šipky na dráze
      c.fillStyle = '#7a4a1e';
      for (let i = -2; i <= 2; i++) { const x = 180 + i * 18; c.beginPath(); c.moveTo(x, 156); c.lineTo(x - 4, 164); c.lineTo(x + 4, 164); c.fill(); }
      // tma za kuželkami
      c.fillStyle = '#0a0d26'; c.fillRect(leftEdge(TOP) - 9, TOP - 22, rightEdge(TOP) - leftEdge(TOP) + 18, 22);

      // koule: v čase flight dorazí k první kuželce, pak jede dál mezi kuželkami až dozadu
      const f = clamp(e / this.flight);
      const FRONT = PINS[0].y;
      let bx = 180, by = 186;
      if (e >= 0) {
        by = e < this.flight ? lerp(186, FRONT, f) : lerp(FRONT, TOP + 8, easeOut(clamp((e - this.flight) / 0.8)));
        if (o === 'goal') bx = 180 + Math.sin(Math.min(f, 0.85) / 0.85 * Math.PI * 0.9) * 10 * side;
        else if (o === 'near') bx = 180 + easeIn(f) * 14 * side;
        else { const g = side < 0 ? leftEdge(by) - 9 * scaleAt(by) : rightEdge(by) + 9 * scaleAt(by); bx = lerp(180, g, easeIn(clamp(f / 0.6))); }
      }
      const hitX = o === 'goal' ? 180 + Math.sin(Math.PI * 0.9) * 10 * side : 180 + 14 * side; // kde koule narazí
      const br = 15 * scaleAt(by);
      const impact = e - this.flight;
      // kuželky odzadu dopředu; padající odletí směrem od koule
      const order = PINS.map((p, i) => i).sort((a2, b2) => PINS[b2].r - PINS[a2].r);
      for (const i of order) {
        const p = PINS[i];
        const falls = o === 'goal' || (o === 'near' && NEAR_FALL.includes(side > 0 ? i : mirror(i)));
        if (falls && impact > 0) {
          const d = easeOut(clamp((impact - p.r * 0.07 - rnd[i][0] * 0.04) / 0.35));
          const dir = Math.sign(p.x - hitX + (rnd[i][1] - 0.5) * 4) || side;
          const dx = dir * (24 + rnd[i][1] * 30) * p.s * d;
          const dy = -(4 + rnd[i][0] * 10) * p.s * d - Math.sin(d * Math.PI) * 12 * p.s;
          pin(c, p.x + dx, p.y + dy, p.s, dir * (1.3 + rnd[i][0] * 0.4) * d);
        } else pin(c, p.x, p.y, p.s, 0);
      }
      // koule vždy navrchu, aby byla pořád vidět
      ball(c, bx, by, br);
      if (e > this.flight) {
        const t2 = e - this.flight;
        if (o === 'goal') { k.confetti(t2, k.rng(13)); k.banner('STRIKE!', t2, '#ffd23f'); }
        else if (o === 'near') { if (t2 > 0.25) k.banner('Skoro!', t2 - 0.25, '#ffffff'); }
        else k.banner('Žlábek!', t2, '#ffffff');
      }
    },
    sound(o, S) {
      S.roll(this.flight - 0.05);
      setTimeout(() => {
        if (o === 'goal') { S.pins(10); setTimeout(() => S.cheer(), 350); }
        else if (o === 'near') { S.pins(7); setTimeout(() => S.ooh(), 350); }
        else S.ooh();
      }, this.flight * 1000);
    },
  };
  // zrcadlové pořadí kuželky (pro náraz zleva)
  function mirror(i) {
    const p = PINS[i];
    return PINS.findIndex((q) => q.r === p.r && Math.abs((q.x - 180) + (p.x - 180)) < 0.5);
  }
  window.Anim && Anim.register('bowling', bowling);
})();
