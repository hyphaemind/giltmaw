const Stage = (() => {
  const $ = selector => document.querySelector(selector);
  const field = $('#magic'), ctx = field?.getContext('2d'), seal = $('#seal');
  const grid = $('#grid'), portrait = $('.portrait'), head = $('#wyrm-head');
  const muzzle = $('#muzzle'), toggle = $('#motion');
  const pref = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false, active = null;
  const quiet = () => paused || pref.matches;
  const unavailable = () => quiet() || document.hidden;

  function settleMotion() {
    active?.();
    for (const animation of document.getAnimations()) {
      if (!animation.effect?.target?.closest?.('#grid .film, #grid .reel, #grid .strip-shell')) continue;
      if (animation.effect.getComputedTiming().endTime !== Infinity) animation.finish();
    }
  }
  function sync() {
    const label = pref.matches ? 'Reduced motion is on' : paused ? 'Resume motion' : 'Pause motion';
    toggle?.setAttribute('aria-label', label);
    toggle?.setAttribute('title', label);
    document.body.classList.toggle('quiet', quiet());
    if (quiet()) settleMotion();
  }
  let skipAfter = Infinity, skipped = false;
  function skip() {
    if (active && performance.now() >= skipAfter) {
      skipped = true;
      active();
    }
  }
  document.addEventListener('click', e => { if (!e.target.closest('button,dialog')) skip(); });
  document.addEventListener('keydown', e => {
    if (!e.repeat && e.key === 'Escape' && !$('#guide').open) skip();
  });
  pref.addEventListener('change', sync);
  toggle?.addEventListener('click', () => { if (!pref.matches) { paused = !paused; sync(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) settleMotion(); });
  sync();

  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = k => 1 - (1 - k) ** 3;
  const columns = 5;

  function frame(duration, draw, cleanup = () => {}) {
    return new Promise((resolve, reject) => {
      let id, done = false;
      const start = performance.now();
      function end(error) {
        if (done) return;
        done = true;
        cancelAnimationFrame(id);
        active = null;
        ctx.clearRect(0, 0, field.width, field.height);
        if (seal) seal.style.opacity = '0';
        cleanup();
        if (error) reject(error); else resolve();
      }
      function tick(now) {
        if (unavailable()) return end();
        const elapsed = Math.max(0, now - start);
        try { draw(clamp(elapsed / duration), elapsed, space()); }
        catch (error) { return end(error); }
        if (elapsed < duration) id = requestAnimationFrame(tick);
        else end();
      }
      active = end;
      if (unavailable()) end();
      else id = requestAnimationFrame(tick);
    });
  }

  function space() {
    const b = field.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(b.width * d), h = Math.round(b.height * d);
    if (field.width !== w) field.width = w;
    if (field.height !== h) field.height = h;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, b.width, b.height);
    return b;
  }
  function center(el, b) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top, w: r.width, h: r.height };
  }
  function cheek(b) {
    const matrix = head?.getScreenCTM();
    return matrix && {
      x: matrix.a * 283 + matrix.c * 245 + matrix.e - b.left,
      y: matrix.b * 283 + matrix.d * 245 + matrix.f - b.top,
      size: Math.hypot(matrix.a, matrix.b),
      angle: Math.atan2(matrix.b, matrix.a)
    };
  }
  function title(small, strong) {
    if (!seal) return;
    seal.querySelector('small').textContent = small;
    seal.querySelector('strong').textContent = strong;
    seal.querySelector('b').textContent = '';
  }
  function showTitle(b, opacity) {
    if (!seal || opacity <= 0) return;
    const board = center(grid, b);
    seal.style.left = `${board.x}px`;
    seal.style.top = `${board.y + board.h * .26}px`;
    seal.style.opacity = opacity;
  }

  function star(x, y, r, color, opacity = 1) {
    ctx.save();
    ctx.globalAlpha = clamp(opacity);
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * .12, -r * .12, r * .73, 0);
    ctx.quadraticCurveTo(r * .14, r * .15, 0, r);
    ctx.quadraticCurveTo(-r * .16, r * .1, -r * .73, 0);
    ctx.quadraticCurveTo(-r * .1, -r * .14, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function paylines(rows, b, elapsed) {
    const opacity = clamp((520 - elapsed) / 265);
    if (!rows.length || !opacity) return;
    for (const cells of rows) {
      const a = center(cells[0], b), z = center(cells.at(-1), b);
      const x = mix(a.x, z.x, ease(clamp(elapsed / 220)));
      ctx.save();
      ctx.globalAlpha = opacity * .85;
      ctx.shadowColor = '#ffce59';
      ctx.shadowBlur = 9;
      ctx.strokeStyle = '#ffe69c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(x, a.y);
      ctx.stroke();
      star(x, a.y, 7, '#fff6be');
      ctx.restore();
    }
  }

  function streak(from, target, p, index, count, length) {
    const spread = (index - (count - 1) / 2) * 8;
    const arch = Math.min(74, Math.hypot(target.x - from.x, target.y - from.y) * .23);
    const path = u => ({
      x: mix(from.x, target.x, u) + spread * Math.sin(u * Math.PI),
      y: mix(from.y, target.y, u) - (arch + spread) * Math.sin(u * Math.PI)
    });
    const tip = path(p), prev = path(p - .006);
    const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const tail = path(Math.max(0, p - .32)), gradient = ctx.createLinearGradient(tail.x, tail.y, tip.x, tip.y);
    gradient.addColorStop(0, '#ffb45500');
    gradient.addColorStop(.7, '#ffd786aa');
    gradient.addColorStop(1, '#fff6d5');
    ctx.save();
    ctx.strokeStyle = gradient;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#ffb65e';
    ctx.lineWidth = 1.6 + Math.sin(Math.PI * p) * 2.5;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    for (let k = 1; k <= 8; k++) {
      const q = path(mix(Math.max(0, p - .32), p, k / 8));
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();

    // The point leads the trail and arrives exactly on the cheek.
    ctx.translate(tip.x, tip.y);
    ctx.rotate(angle);
    ctx.scale(length, length);
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#fff5cb';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-.22, -.095);
    ctx.lineTo(-.72, -.085);
    ctx.lineTo(-.72, .085);
    ctx.lineTo(-.22, .095);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc96e';
    ctx.fillRect(-.79, -.17, .07, .34);
    ctx.fillRect(-.97, -.036, .18, .072);
    ctx.restore();
  }

  function slash(at, u) {
    const size = Math.max(15, at.size * 47), fade = (1 - u) ** 1.6;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle - .72);
    ctx.globalAlpha = fade;
    ctx.shadowColor = '#ffc46d';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fff4c4';
    ctx.beginPath();
    ctx.moveTo(-size, size * .18);
    ctx.quadraticCurveTo(-size * .04, -size * .16, size, -size * .10);
    ctx.quadraticCurveTo(size * .05, size * .15, -size, size * .18);
    ctx.fill();
    ctx.restore();
  }

  function sparks(at, u, count) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4, dist = (18 + i % 8 * 8) * ease(u);
      const x = at.x + Math.cos(angle) * dist, y = at.y + Math.sin(angle) * dist + u * u * 18;
      star(x, y, (1.5 + i % 4) * (1 - u), i % 3 ? '#ffe39b' : '#ffa64e', 1 - u);
    }
  }

  function strike(blades, rows, armor) {
    const contact = 540;
    let impact;
    title('STEEL MEETS SCALE', 'Blade Strike');
    return frame(1100, (_, elapsed, b) => {
      paylines(rows, b, elapsed);
      const target = cheek(b);
      if (!target) return;
      if (elapsed < contact) {
        blades.forEach((cell, i) => {
          const from = center(cell, b), launch = 82 + i / Math.max(1, blades.length - 1) * 105;
          if (elapsed < launch) {
            star(from.x, from.y, 7 + elapsed / 24, '#fff2c4', clamp(elapsed / 72));
            return;
          }
          cell.classList.add('blade-flight');
          const u = clamp((elapsed - launch) / (contact - launch));
          streak(from, target, u * (.55 + .45 * u), i, blades.length, Math.min(42, from.h * .55));
        });
        return;
      }
      if (!impact) {
        impact = { x: target.x + b.left, y: target.y + b.top };
        portrait.classList.add('hurt');
        Evolution.setArmor(armor, true);
      }
      const t = elapsed - contact;
      slash(cheek(b) || target, clamp(t / 340));
      sparks({ x: impact.x - b.left, y: impact.y - b.top }, clamp(t / 390), Math.min(24, 8 + blades.length * 3));
      showTitle(b, clamp((t - 65) / 110) * clamp((560 - t) / 145));
    }, () => {
      portrait.classList.remove('hurt');
      for (const cell of blades) cell.classList.remove('blade-flight');
    });
  }

  function rune(at, radius, t, opacity) {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(t * .36);
    ctx.globalAlpha = clamp(opacity);
    ctx.strokeStyle = '#ffe68e';
    ctx.lineWidth = 1.5;
    for (const r of [radius, radius * .87]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(3, -radius * .94);
      ctx.lineTo(0, -radius * .88);
      ctx.lineTo(-3, -radius * .94);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function breath(rows) {
    const crown = grid.querySelector('.cell[data-relic="C"]');
    const colors = ['#16895a', '#22c277', '#61ef84', '#c5fa91', '#fff3aa'];
    title('JADEFANG BREATHES', 'Dragonfire');
    portrait.classList.add('charge');
    return frame(1930, (p, elapsed, b) => {
      paylines(rows, b, elapsed);
      const t = elapsed / 1000, board = center(grid, b), m = center(muzzle, b);
      const dest = crown ? center(crown, b) : { x: board.x + board.w * .16, y: board.y };
      const adv = clamp((p - .13) * 3.7), fade = clamp((.84 - p) * 5) * clamp(adv * 6);
      const path = (s, offset = 0) => {
        const arch = Math.sin(s * Math.PI);
        return [mix(m.x, dest.x, s), mix(m.y, dest.y, s) - arch * Math.min(b.height * .17, 70) + Math.sin(s * 10 - t * 14) * arch * 10 + offset];
      };
      for (let j = 0; adv && fade && j < colors.length; j++) {
        ctx.save();
        ctx.fillStyle = colors[j];
        ctx.globalAlpha = fade * (j === 0 ? .28 : .68);
        ctx.beginPath();
        for (const side of [1, -1]) for (let i = 0; i <= 44; i++) {
          const s = adv * (side === 1 ? i / 44 : 1 - i / 44);
          const taper = Math.sin(Math.PI * s / adv);
          const width = (2 + Math.max(0, taper) ** .72 * (15 + 28 * s)) * (1 - j * .21);
          const wave = 1 + .28 * Math.sin(s * 27 - t * 22 + j * .45) + .12 * Math.sin(s * 64 + t * 7);
          const [x, y] = path(s), [nx, ny] = path(s + .002);
          const d = side * width * wave / (Math.hypot(nx - x, ny - y) || 1);
          if (side === 1 && i === 0) ctx.moveTo(x - (ny - y) * d, y + (nx - x) * d);
          else ctx.lineTo(x - (ny - y) * d, y + (nx - x) * d);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      for (let j = 0; fade && j < 40; j++) {
        const s = (t * (.6 + j % 7 * .05) + j * .618) % 1;
        if (s > adv) continue;
        const [x, y] = path(s, Math.sin(j * 7.12 + s * 3) * s * (18 + j % 15 * 3));
        star(x, y, 1.8 + j % 4, j % 3 ? '#9af779' : '#ffbd58', fade * Math.sin(s * Math.PI));
      }
      const impact = clamp((p - .40) * 2.75);
      if (impact > 0 && impact < 1) {
        rune(dest, Math.min(86, board.w * .15) * (.3 + impact), t, 1 - impact);
        sparks(dest, impact, 23);
      }
      showTitle(b, clamp((p - .46) * 6) * clamp((1 - p) * 8));
    }, () => portrait.classList.remove('charge'));
  }

  async function finale(ending) {
    const win = ending.victory;
    title(win ? 'ARMOR SHATTERED' : 'THE KEEP STANDS', win ? 'Dragon Tamed' : 'Hunt Over');
    seal.querySelector('b').textContent = `${ending.marks} MARKS`;
    portrait.classList.add(win ? 'yield' : 'guard');
    await frame(1450, (p, t, b) => {
      const point = center(grid, b);
      const opacity = clamp(p * 6) * clamp((1 - p) * 6);
      if (win) {
        const size = Math.min(point.w * .29, point.h * .31);
        const anchor = { x: point.x, y: point.y + point.h * .26 };
        rune(anchor, size * (.68 + .32 * ease(clamp(p * 2))), t / 1000, .44 * opacity);
        for (let i = 0; i < 32; i++) {
          const a = i * 2.4 + p * .65, radius = size * (.75 + .5 * p + i % 4 * .12);
          star(anchor.x + radius * Math.cos(a), anchor.y + radius * Math.sin(a), 2 + i % 5,
            i % 3 ? '#ffcf82' : '#b4ffe0', opacity);
        }
      }
      showTitle(b, opacity);
    }, () => portrait.classList.remove('yield', 'guard'));
  }

  async function present(res, cues, ending) {
    const entering = cues.some(c => c.type === 'vaultEnter');
    const powers = cues.filter(c => ['chest', 'orb', 'ignite'].includes(c.type));
    let exposed = false;
    function enter() {
      if (!exposed) Evolution.setVault(true);
      exposed = true;
    }
    try {
      await play(res, cues, ending, entering, powers, enter);
    } finally {
      if (res.damage) Evolution.setArmor(res.next.armor);
      if (entering) enter();
    }
  }

  async function play(res, cues, ending, entering, powers, enter) {
    if (!ctx || !grid || unavailable()) return;
    skipAfter = performance.now() + 400;
    skipped = false;
    const reels = [...grid.querySelectorAll('.reel')];
    const flat = [...grid.querySelectorAll('.cell[data-relic]')];
    const at = (row, col) => reels.length === columns ? reels[col].querySelectorAll('.cell[data-relic]')[row] : flat[row * columns + col];
    const rows = [], blades = new Set();
    for (const { row, n, symbol } of res.hits) {
      const cells = Array.from({ length: Math.min(columns, n) }, (_, col) => at(row, col)).filter(Boolean);
      if (symbol === 'S') {
        if (res.damage > 0) for (const cell of cells) if (cell.dataset.relic === 'S') blades.add(cell);
      } else if (res.line > 0 && cells.length >= 3) rows.push(cells);
    }
    const strikeReady = cues.some(c => c.type === 'bladeStrike') && blades.size > 0 && portrait && head;
    const fireReady = cues.some(c => c.type === 'dragonfire') && portrait && muzzle;
    if (strikeReady) await strike([...blades], rows, res.next.armor);
    if (skipped || unavailable()) return;
    if (fireReady) await breath(strikeReady ? [] : rows);
    else if (!strikeReady && rows.length && !powers.length) {
      await frame(740, (p, elapsed, b) => {
        paylines(rows, b, elapsed);
        for (const line of rows) for (const [i, cell] of line.entries()) {
          const at = center(cell, b), u = clamp((p - i * .065) * 1.35);
          if (u > 0 && u < 1) sparks(at, u, 7);
        }
      });
    }
    if (powers.length && !skipped && !unavailable()) {
      await frame(1450, (p, elapsed, b) => {
        if (!strikeReady && !fireReady) paylines(rows, b, elapsed);
        Evolution.relics(p, powers);
      }, () => Evolution.relics(1, powers));
    }
    if (entering && !skipped && !unavailable()) {
      skipAfter = performance.now() + 400;
      await frame(2400, p => {
        Evolution.sweep(p);
        if (p >= .5) enter();
      }, () => Evolution.sweep(1));
    }
    if (ending && !skipped && !unavailable()) await finale(ending);
  }

  return { quiet, present };
})();