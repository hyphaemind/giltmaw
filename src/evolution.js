const Evolution = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, k) => a + (b - a) * k;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a || 1));
    return t * t * (3 - 2 * t);
  };
  const easeBack = k => {
    const c = 1.70158;
    const t = k - 1;
    return 1 + (c + 1) * t * t * t + c * t * t;
  };
  const isQuiet = () =>
    document.body.classList.contains('quiet') ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    (typeof Stage !== 'undefined' && Boolean(Stage.quiet?.()));

  function roundBox(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * .5, h * .5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  let currentArmor = 3;
  let armorReady = false;
  let plateNodes = [];
  let shardLayer = null;

  const PLATE_SPECS = [
    {
      id: 0,
      cx: 277,
      cy: 249,
      base: 'M256,238 L279,230 L299,243 L292,265 L268,272 L254,257 Z',
      rim: 'M259,239 L278,233 L296,244 L290,263 L269,269 L257,256 Z',
      facets: [
        { d: 'M259,239 L278,233 L276,249 Z', fill: 'url(#evo-jade-hi)' },
        { d: 'M278,233 L296,244 L276,249 Z', fill: 'url(#evo-jade-bright)' },
        { d: 'M296,244 L290,263 L276,249 Z', fill: 'url(#evo-jade-mid)' },
        { d: 'M290,263 L269,269 L276,249 Z', fill: 'url(#evo-jade-deep)' },
        { d: 'M269,269 L257,256 L259,239 L276,249 Z', fill: 'url(#evo-jade-mid)' }
      ],
      glint: 'M264,240 L278,235 L291,244',
      rivets: [[262, 241], [278, 235], [293, 245], [270, 266]]
    },
    {
      id: 1,
      cx: 241,
      cy: 266,
      base: 'M213,253 L242,237 L267,249 L262,282 L233,294 L212,276 Z',
      rim: 'M216,254 L242,240 L264,251 L259,280 L234,291 L215,274 Z',
      facets: [
        { d: 'M216,254 L242,240 L240,265 Z', fill: 'url(#evo-jade-hi)' },
        { d: 'M242,240 L264,251 L240,265 Z', fill: 'url(#evo-jade-bright)' },
        { d: 'M264,251 L259,280 L240,265 Z', fill: 'url(#evo-jade-mid)' },
        { d: 'M259,280 L234,291 L240,265 Z', fill: 'url(#evo-jade-deep)' },
        { d: 'M234,291 L215,274 L216,254 L240,265 Z', fill: 'url(#evo-jade-shadow)' }
      ],
      glint: 'M221,254 L242,242 L260,252',
      rivets: [[219, 255], [242, 242], [260, 252], [235, 287]]
    },
    {
      id: 2,
      cx: 199,
      cy: 294,
      base: 'M169,278 L201,259 L231,275 L227,315 L193,332 L168,308 Z',
      rim: 'M173,280 L201,263 L227,277 L223,312 L194,328 L172,306 Z',
      facets: [
        { d: 'M173,280 L201,263 L199,294 Z', fill: 'url(#evo-jade-hi)' },
        { d: 'M201,263 L227,277 L199,294 Z', fill: 'url(#evo-jade-bright)' },
        { d: 'M227,277 L223,312 L199,294 Z', fill: 'url(#evo-jade-mid)' },
        { d: 'M223,312 L194,328 L199,294 Z', fill: 'url(#evo-jade-deep)' },
        { d: 'M194,328 L172,306 L173,280 L199,294 Z', fill: 'url(#evo-jade-shadow)' }
      ],
      glint: 'M178,280 L201,266 L223,278',
      rivets: [[176, 281], [201, 266], [223, 279], [195, 323]]
    }
  ];

  const FISSURE_PATHS = [
    [
      'M261,246 L274,243 L283,249 L295,246',
      'M274,243 L280,235 L289,236',
      'M283,249 L287,259 L278,268',
      'M267,254 L276,258 L282,251'
    ],
    [
      'M219,264 L234,259 L246,267 L262,262',
      'M234,259 L241,247 L253,245',
      'M246,267 L252,281 L241,289',
      'M224,276 L236,278 L244,269'
    ],
    [
      'M174,294 L192,286 L206,296 L224,291',
      'M192,286 L201,271 L216,268',
      'M206,296 L212,314 L198,324',
      'M180,310 L194,309 L204,298'
    ]
  ];

  function ensureDefs(svg) {
    let defs = svg.querySelector('defs');
    if (!defs) {
      defs = svgEl('defs');
      svg.prepend(defs);
    }
    if (defs.querySelector('#evo-gold-rim')) return;

    const addGrad = (id, x1, y1, x2, y2, stops) => {
      const g = svgEl('linearGradient', { id, x1, y1, x2, y2 });
      for (const [offset, color] of stops) {
        g.append(svgEl('stop', { offset, 'stop-color': color }));
      }
      defs.append(g);
    };

    addGrad('evo-gold-rim', '0%', '0%', '100%', '100%', [
      ['0%', '#fff3bd'],
      ['28%', '#e9b75b'],
      ['62%', '#96611c'],
      ['88%', '#f4cc77'],
      ['100%', '#b57b28']
    ]);
    addGrad('evo-jade-hi', '0%', '0%', '100%', '100%', [
      ['0%', '#6bf2ab'],
      ['55%', '#269462'],
      ['100%', '#0f4a33']
    ]);
    addGrad('evo-jade-bright', '0%', '0%', '100%', '100%', [
      ['0%', '#b0ffd2'],
      ['38%', '#3cc784'],
      ['100%', '#156243']
    ]);
    addGrad('evo-jade-mid', '0%', '0%', '100%', '100%', [
      ['0%', '#288f62'],
      ['100%', '#0b3826']
    ]);
    addGrad('evo-jade-deep', '0%', '0%', '100%', '100%', [
      ['0%', '#176645'],
      ['100%', '#072419']
    ]);
    addGrad('evo-jade-shadow', '0%', '0%', '100%', '100%', [
      ['0%', '#1c7550'],
      ['100%', '#061f15']
    ]);
    addGrad('evo-crest-blaze', '0%', '100%', '100%', '0%', [
      ['0%', '#ff5514'],
      ['48%', '#ffae34'],
      ['100%', '#fff3a8']
    ]);
  }

  function buildFissures() {
    const group = svgEl('g', { class: 'evo-fissures' });
    FISSURE_PATHS.forEach((paths, idx) => {
      const cluster = svgEl('g', { class: `evo-fissure evo-fissure-${idx + 1}` });
      for (const d of paths) {
        cluster.append(svgEl('path', {
          d,
          fill: 'none',
          stroke: '#ff5214',
          'stroke-opacity': '.36',
          'stroke-width': '6.5',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }));
        cluster.append(svgEl('path', {
          d,
          fill: 'none',
          stroke: '#ff9f2b',
          'stroke-opacity': '.88',
          'stroke-width': '2.8',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }));
        cluster.append(svgEl('path', {
          d,
          fill: 'none',
          stroke: '#fff6be',
          'stroke-width': '1.15',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }));
      }
      group.append(cluster);
    });
    return group;
  }

  function buildPlates() {
    const group = svgEl('g', { class: 'evo-plates' });
    plateNodes = [];
    for (let idx = PLATE_SPECS.length - 1; idx >= 0; idx--) {
      const spec = PLATE_SPECS[idx];
      const plate = svgEl('g', {
        class: 'evo-plate',
        'data-plate': spec.id
      });
      plate.append(svgEl('path', {
        d: spec.base,
        fill: '#07140f',
        stroke: '#07140f',
        'stroke-width': '2.4',
        'stroke-linejoin': 'round',
        transform: 'translate(-1.5, 2.5)',
        opacity: '.78'
      }));
      plate.append(svgEl('path', {
        d: spec.base,
        fill: 'url(#evo-gold-rim)',
        stroke: '#5e3910',
        'stroke-width': '1',
        'stroke-linejoin': 'round'
      }));
      const inner = svgEl('g');
      for (const f of spec.facets) {
        inner.append(svgEl('path', {
          d: f.d,
          fill: f.fill,
          stroke: '#0c3323',
          'stroke-width': '.7',
          'stroke-linejoin': 'round'
        }));
      }
      inner.append(svgEl('path', {
        d: spec.rim,
        fill: 'none',
        stroke: '#ffe59c',
        'stroke-width': '.85',
        'stroke-opacity': '.75',
        'stroke-linejoin': 'round'
      }));
      inner.append(svgEl('path', {
        d: spec.glint,
        fill: 'none',
        stroke: '#ffffff',
        'stroke-width': '1.1',
        'stroke-opacity': '.65',
        'stroke-linecap': 'round'
      }));
      for (const [rx, ry] of spec.rivets) {
        inner.append(svgEl('circle', {
          cx: rx,
          cy: ry,
          r: '1.6',
          fill: '#fff1b5',
          stroke: '#704412',
          'stroke-width': '.65'
        }));
      }
      plate.append(inner);
      group.append(plate);
      plateNodes[spec.id] = plate;
    }
    return group;
  }

  function buildCrestAura() {
    const crest = svgEl('g', { id: 'wyrm-crest-aura' });
    const t2 = svgEl('g', { class: 'evo-crest-tier evo-crest-t2' });
    t2.append(svgEl('path', {
      d: 'M218,195 L196,174 L214,202 Z M198,214 L172,193 L191,222 Z',
      fill: 'url(#evo-crest-blaze)',
      opacity: '.85'
    }));

    const t1 = svgEl('g', { class: 'evo-crest-tier evo-crest-t1' });
    t1.append(svgEl('path', {
      d: 'M214,188 L178,148 L203,195 Z M184,212 L145,176 L176,224 Z M208,314 L182,340 L218,325 Z',
      fill: 'url(#evo-crest-blaze)',
      opacity: '.9'
    }));

    const t0 = svgEl('g', { class: 'evo-crest-tier evo-crest-t0' });
    t0.append(svgEl('path', {
      d: 'M234,186 L208,136 L222,188 Z M196,184 L152,126 L186,196 Z M166,222 L120,178 L158,236 Z M172,262 L126,244 L166,278 Z M192,318 L158,354 L208,332 Z',
      fill: 'url(#evo-crest-blaze)'
    }));
    t0.append(svgEl('path', {
      d: 'M242,196 Q256,194 266,204 Q256,201 244,204 Z',
      fill: '#fff1a6',
      opacity: '.9'
    }));

    crest.append(t2, t1, t0);
    return crest;
  }

  function buildWingAura() {
    const aura = svgEl('g', { id: 'wyrm-wing-aura' });
    const t2 = svgEl('g', { class: 'evo-wing-tier evo-wing-t2' });
    t2.append(svgEl('path', {
      d: 'M158,326 Q128,266 96,216 M152,334 Q112,298 68,268 M146,346 Q104,332 58,324',
      fill: 'none',
      stroke: '#ff9c38',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      opacity: '.8'
    }));

    const t1 = svgEl('g', { class: 'evo-wing-tier evo-wing-t1' });
    t1.append(svgEl('path', {
      d: 'M162,318 Q134,242 104,162 M154,328 Q106,272 52,226 M148,342 Q94,322 40,308',
      fill: 'none',
      stroke: '#ffd364',
      'stroke-width': '2.4',
      'stroke-linecap': 'round'
    }));
    t1.append(svgEl('path', {
      d: 'M104,162 L88,136 L111,164 Z M52,226 L30,210 L58,232 Z',
      fill: '#ffaa38'
    }));

    const t0 = svgEl('g', { class: 'evo-wing-tier evo-wing-t0' });
    t0.append(svgEl('path', {
      d: 'M104,162 L78,116 L114,158 Z M52,226 L22,196 L60,224 Z M40,308 L14,298 L48,314 Z',
      fill: '#fff0a4'
    }));
    t0.append(svgEl('path', {
      d: 'M160,322 Q132,248 102,162 Q78,200 52,226 Q46,270 40,308',
      fill: 'none',
      stroke: '#ffe794',
      'stroke-width': '1.6',
      'stroke-opacity': '.75'
    }));

    aura.append(t2, t1, t0);
    return aura;
  }

  function ensureArmorNodes() {
    if (armorReady && document.getElementById('wyrm-armor')?.isConnected) return true;
    const svg = document.querySelector('.portrait .plate > svg');
    const head = document.getElementById('wyrm-head');
    const wing = document.getElementById('wyrm-wing');
    const eye = document.getElementById('wyrm-eye');
    if (!svg || !head) return false;

    ensureDefs(svg);
    const armor = svgEl('g', { id: 'wyrm-armor' });
    shardLayer = svgEl('g', { class: 'evo-shards' });
    armor.append(buildFissures(), buildPlates(), shardLayer);

    const crest = buildCrestAura();
    if (eye && eye.parentNode === head) {
      head.insertBefore(crest, eye);
      head.insertBefore(armor, eye);
    } else {
      head.append(crest, armor);
    }

    if (wing) wing.append(buildWingAura());
    armorReady = true;
    return true;
  }

  function spawnShatter(spec) {
    if (!shardLayer) return;
    const flash = svgEl('path', {
      d: 'M0,-28 L5,-5 L28,0 L5,5 L0,28 L-5,5 L-28,0 L-5,-5 Z',
      fill: '#fff7cc',
      transform: `translate(${spec.cx}, ${spec.cy})`
    });
    shardLayer.append(flash);
    if (typeof flash.animate === 'function') {
      flash.animate(
        [
          { opacity: 1, transform: `translate(${spec.cx}px, ${spec.cy}px) scale(.4) rotate(0deg)` },
          { opacity: .95, transform: `translate(${spec.cx}px, ${spec.cy}px) scale(1.25) rotate(22deg)`, offset: .3 },
          { opacity: 0, transform: `translate(${spec.cx}px, ${spec.cy}px) scale(.15) rotate(45deg)` }
        ],
        { duration: 420, easing: 'ease-out', fill: 'both' }
      ).finished.then(() => flash.remove()).catch(() => flash.remove());
    } else {
      flash.remove();
    }

    for (let i = 0; i < 7; i++) {
      const angle = -1.9 + i * .92;
      const dist = 28 + (i % 3) * 18;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist + 14;
      const rot = (i % 2 ? 1 : -1) * (55 + i * 24);
      const shard = svgEl('polygon', {
        points: i % 2 ? '0,-8 7,2 -5,7' : '-6,-6 6,-2 2,7 -5,3',
        fill: i % 3 === 0 ? '#f6d177' : '#35b97b',
        stroke: '#fff0ad',
        'stroke-width': '.7'
      });
      shardLayer.append(shard);
      if (typeof shard.animate === 'function') {
        shard.animate(
          [
            { opacity: 1, transform: `translate(${spec.cx}px, ${spec.cy}px) rotate(0deg) scale(1)` },
            { opacity: .92, transform: `translate(${spec.cx + tx * .55}px, ${spec.cy + ty * .45}px) rotate(${rot * .5}deg) scale(1.05)`, offset: .45 },
            { opacity: 0, transform: `translate(${spec.cx + tx}px, ${spec.cy + ty}px) rotate(${rot}deg) scale(.35)` }
          ],
          { duration: 460 + (i % 3) * 60, easing: 'cubic-bezier(.16,.78,.32,1)', fill: 'both' }
        ).finished.then(() => shard.remove()).catch(() => shard.remove());
      } else {
        shard.remove();
      }
    }
  }

  function setArmor(n, animate = false) {
    const raw = Number(n);
    const next = Math.max(0, Math.min(3, Math.round(Number.isFinite(raw) ? raw : 3)));
    const prev = currentArmor;
    currentArmor = next;

    if (!ensureArmorNodes()) return;

    const portrait = document.querySelector('.portrait');
    const svg = document.querySelector('.portrait .plate > svg');
    if (portrait) portrait.dataset.armor = String(next);
    if (svg) svg.dataset.armor = String(next);

    const brokenCount = 3 - next;
    for (let i = 0; i < plateNodes.length; i++) {
      plateNodes[i].classList.toggle('is-broken', i < brokenCount);
    }

    if (animate && !isQuiet() && next < prev) {
      const prevBroken = 3 - prev;
      for (let i = prevBroken; i < brokenCount; i++) {
        if (PLATE_SPECS[i]) spawnShatter(PLATE_SPECS[i]);
      }
    } else if (shardLayer) {
      shardLayer.replaceChildren();
    }
  }

  let vaultBg = null;

  function ensureVaultBg() {
    if (vaultBg && vaultBg.isConnected) return;
    vaultBg = document.createElement('div');
    vaultBg.id = 'evo-vault-bg';
    vaultBg.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) {
      const ember = document.createElement('span');
      ember.className = 'evo-ember';
      const x = ((i * 37 + 11) % 96) + 2;
      const s = 3 + (i % 4) * 1.8;
      const drift = ((i % 2 ? 1 : -1) * (14 + (i % 5) * 9));
      const dur = 3.4 + (i % 6) * .65;
      const delay = -((i * .53) % dur);
      const rest = 8 + (i * 19) % 72;
      ember.style.setProperty('--x', `${x}%`);
      ember.style.setProperty('--s', `${s}px`);
      ember.style.setProperty('--d', `${drift}px`);
      ember.style.setProperty('--dur', `${dur}s`);
      ember.style.setProperty('--delay', `${delay}s`);
      ember.style.setProperty('--rest', `${rest}%`);
      vaultBg.append(ember);
    }
    document.body.prepend(vaultBg);
  }

  function setVault(on) {
    const active = Boolean(on);
    document.body.classList.toggle('vault', active);
    if (active) {
      ensureVaultBg();
    } else if (vaultBg) {
      vaultBg.remove();
      vaultBg = null;
    }
  }

  let sweepLayer = null;
  let sweepCanvas = null;
  let sweepTitle = null;

  function ensureSweepNodes() {
    if (sweepLayer && sweepLayer.isConnected) return;
    sweepLayer = document.createElement('div');
    sweepLayer.className = 'evo-sweep-layer';
    sweepLayer.setAttribute('aria-hidden', 'true');

    sweepCanvas = document.createElement('canvas');
    sweepCanvas.className = 'evo-sweep-canvas';

    sweepTitle = document.createElement('div');
    sweepTitle.className = 'evo-sweep-title';
    const small = document.createElement('small');
    small.textContent = 'FINAL FREE SPIN';
    const strong = document.createElement('strong');
    strong.textContent = 'Ember Vault';
    sweepTitle.append(small, strong);

    sweepLayer.append(sweepCanvas, sweepTitle);
    document.body.append(sweepLayer);
  }

  function sizeCanvas(canvas) {
    const w = Math.max(1, innerWidth);
    const h = Math.max(1, innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function drawClaw(ctx, x, y, angle, len) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, '#ffd473');
    g.addColorStop(.55, '#592313');
    g.addColorStop(1, '#120708');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -len * .14);
    ctx.quadraticCurveTo(len * .55, -len * .22, len, len * .18);
    ctx.quadraticCurveTo(len * .46, len * .05, 0, len * .14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff0b2';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  function drawBoneSegment(ctx, ax, ay, bx, by, wStart, wEnd) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const g = ctx.createLinearGradient(ax + nx * wStart, ay + ny * wStart, ax - nx * wStart, ay - ny * wStart);
    g.addColorStop(0, '#fff5bf');
    g.addColorStop(.32, '#eab252');
    g.addColorStop(.72, '#7d4914');
    g.addColorStop(1, '#2b1309');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ax + nx * wStart, ay + ny * wStart);
    ctx.lineTo(bx + nx * wEnd, by + ny * wEnd);
    ctx.lineTo(bx - nx * wEnd, by - ny * wEnd);
    ctx.lineTo(ax - nx * wStart, ay - ny * wStart);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffefaf';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(ax + nx * wStart * .58, ay + ny * wStart * .58);
    ctx.lineTo(bx + nx * wEnd * .58, by + ny * wEnd * .58);
    ctx.stroke();

    ctx.fillStyle = '#ffcf6a';
    ctx.strokeStyle = '#4f290a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, wEnd * 1.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawMembraneVeins(ctx, ax, ay, bx, by, cx, cy, seed) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const sx = mix(ax, bx, t);
      const sy = mix(ay, by, t);
      const ex = mix(sx, cx, .72);
      const ey = mix(sy, cy, .72);
      const mx = (sx + ex) * .5 + Math.sin(seed + i * 2.1) * 18;
      const my = (sy + ey) * .5 + Math.cos(seed + i * 1.7) * 14;
      ctx.strokeStyle = i % 2 ? 'rgba(255, 198, 92, 0.34)' : 'rgba(66, 206, 134, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 134, 52, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(ex + Math.cos(i + seed) * 24, ey + Math.sin(i * 1.4) * 26);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawArticulatedWing(ctx, w, h, p) {
    const diag = Math.hypot(w, h);
    const enter = smoothstep(0, .54, p);
    const sweepX = mix(-diag * .72, w + diag * 1.02, p);
    const sweepY = h * .28 - Math.sin(p * Math.PI) * h * .14;
    const wrist = { x: sweepX, y: sweepY };
    const elbow = { x: wrist.x - diag * .34, y: wrist.y + diag * .16 };
    const shoulder = { x: elbow.x - diag * .36, y: elbow.y - diag * .06 };
    const baseTilt = mix(-.28, .42, enter);

    const fingerAngles = [-.96, -.44, .12, .64];
    const fingerScales = [.86, 1.05, .96, .78];
    const fingers = fingerAngles.map((ang, i) => {
      const a = ang + baseTilt;
      const len1 = diag * .29 * fingerScales[i];
      const len2 = diag * .34 * fingerScales[i];
      const k1 = {
        x: wrist.x + Math.cos(a) * len1,
        y: wrist.y + Math.sin(a) * len1
      };
      const a2 = a + .18 + i * .04;
      const tip = {
        x: k1.x + Math.cos(a2) * len2,
        y: k1.y + Math.sin(a2) * len2
      };
      return { k1, tip, a, a2 };
    });

    const trailingAnchor = { x: elbow.x - diag * .18, y: elbow.y + diag * .44 };

    for (let i = 0; i < fingers.length; i++) {
      const f = fingers[i];
      const next = i < fingers.length - 1 ? fingers[i + 1].tip : trailingAnchor;
      const midX = (f.tip.x + next.x) * .5 - (next.y - f.tip.y) * .12;
      const midY = (f.tip.y + next.y) * .5 + (next.x - f.tip.x) * .12;

      const mg = ctx.createLinearGradient(wrist.x, wrist.y, next.x, next.y);
      mg.addColorStop(0, '#103526');
      mg.addColorStop(.52, '#1d141b');
      mg.addColorStop(1, '#3b1510');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(wrist.x, wrist.y);
      ctx.lineTo(f.k1.x, f.k1.y);
      ctx.lineTo(f.tip.x, f.tip.y);
      ctx.quadraticCurveTo(midX, midY, next.x, next.y);
      if (i === fingers.length - 1) {
        ctx.lineTo(elbow.x, elbow.y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#d4943e';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawMembraneVeins(ctx, wrist.x, wrist.y, f.tip.x, f.tip.y, next.x, next.y, i * 1.9);
    }

    const bodyMembrane = ctx.createLinearGradient(shoulder.x, shoulder.y, trailingAnchor.x, trailingAnchor.y);
    bodyMembrane.addColorStop(0, '#091b14');
    bodyMembrane.addColorStop(.6, '#140c11');
    bodyMembrane.addColorStop(1, '#2f110d');
    ctx.fillStyle = bodyMembrane;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(elbow.x, elbow.y);
    ctx.lineTo(wrist.x, wrist.y);
    ctx.lineTo(trailingAnchor.x, trailingAnchor.y);
    ctx.quadraticCurveTo(shoulder.x, trailingAnchor.y + diag * .12, shoulder.x - diag * .24, shoulder.y + diag * .35);
    ctx.closePath();
    ctx.fill();

    drawBoneSegment(ctx, shoulder.x, shoulder.y, elbow.x, elbow.y, Math.max(11, diag * .018), Math.max(9, diag * .015));
    drawBoneSegment(ctx, elbow.x, elbow.y, wrist.x, wrist.y, Math.max(9, diag * .015), Math.max(8, diag * .013));

    for (let s = 0; s < 10; s++) {
      const t = (s + .5) / 10;
      const sx = mix(elbow.x, wrist.x, t);
      const sy = mix(elbow.y, wrist.y, t);
      const ang = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x);
      const sz = Math.max(8, diag * .016) * (1 - t * .25);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.fillStyle = s % 2 ? '#1e8c5d' : '#146141';
      ctx.strokeStyle = '#ffd675';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sz * 1.1, 0);
      ctx.lineTo(0, -sz * .7);
      ctx.lineTo(-sz * .9, 0);
      ctx.lineTo(0, sz * .7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const f of fingers) {
      drawBoneSegment(ctx, wrist.x, wrist.y, f.k1.x, f.k1.y, Math.max(6.5, diag * .009), Math.max(4.5, diag * .0065));
      drawBoneSegment(ctx, f.k1.x, f.k1.y, f.tip.x, f.tip.y, Math.max(4.5, diag * .0065), Math.max(2.5, diag * .0038));
      drawClaw(ctx, f.tip.x, f.tip.y, f.a2 + .18, Math.max(26, diag * .04));
    }

    drawClaw(ctx, wrist.x, wrist.y, baseTilt - 1.48, Math.max(32, diag * .048));

    ctx.fillStyle = '#ffe59c';
    ctx.strokeStyle = '#5c310a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wrist.x, wrist.y, Math.max(12, diag * .017), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function sweep(p) {
    const progress = clamp(Number(p) || 0);
    if (progress >= 1) {
      if (sweepLayer) {
        sweepLayer.remove();
        sweepLayer = null;
        sweepCanvas = null;
        sweepTitle = null;
      }
      return;
    }

    ensureSweepNodes();
    const { ctx, w, h } = sizeCanvas(sweepCanvas);
    const quiet = isQuiet();

    const veilIn = smoothstep(.2, .43, progress);
    const veilOut = 1 - smoothstep(.56, .84, progress);
    const veilAlpha = progress <= .5 ? veilIn : veilOut;

    if (veilAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = veilAlpha;
      const g = ctx.createRadialGradient(w * .5, h * .5, 10, w * .5, h * .5, Math.hypot(w, h) * .65);
      g.addColorStop(0, progress < .5 ? '#091f17' : '#260b07');
      g.addColorStop(.55, '#0b1414');
      g.addColorStop(1, '#060306');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = progress < .5 ? 'rgba(84, 212, 146, 0.22)' : 'rgba(255, 166, 66, 0.25)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(w * (i / 8), 0);
        ctx.quadraticCurveTo(w * .5 + Math.sin(i * 1.4) * 90, h * .5, w * ((8 - i) / 8), h);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!quiet) {
      drawArticulatedWing(ctx, w, h, progress);
      const emberFade = smoothstep(.08, .28, progress) * (1 - smoothstep(.78, .98, progress));
      if (emberFade > 0) {
        for (let i = 0; i < 42; i++) {
          const t = (progress * 1.35 + i * .031) % 1;
          const x = mix(-40, w + 40, t);
          const y = ((i * 97 + 41) % h) + Math.sin(progress * 10 + i) * 24;
          const r = 1.6 + (i % 4) * 1.1;
          ctx.save();
          ctx.globalAlpha = emberFade * (.45 + (i % 3) * .2);
          ctx.fillStyle = i % 3 === 0 ? '#fff2b0' : i % 3 === 1 ? '#ff9d36' : '#6cf5a6';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    const titleIn = smoothstep(.52, .64, progress);
    const titleOut = 1 - smoothstep(.84, .97, progress);
    const titleAlpha = titleIn * titleOut;
    const scale = mix(.93, 1.02, smoothstep(.52, .95, progress));
    sweepTitle.style.opacity = String(titleAlpha);
    sweepTitle.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
  }

  let relicsCanvas = null;

  function ensureRelicsCanvas() {
    if (relicsCanvas && relicsCanvas.isConnected) return;
    relicsCanvas = document.createElement('canvas');
    relicsCanvas.className = 'evo-relics-canvas';
    relicsCanvas.setAttribute('aria-hidden', 'true');
    document.body.append(relicsCanvas);
  }

  function drawStar(ctx, x, y, r, color, alpha) {
    if (alpha <= 0 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * .14, -r * .14, r * .8, 0);
    ctx.quadraticCurveTo(r * .14, r * .14, 0, r);
    ctx.quadraticCurveTo(-r * .14, r * .14, -r * .8, 0);
    ctx.quadraticCurveTo(-r * .14, -r * .14, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function drawColumnIgnite(ctx, rect, p, quiet) {
    const fade = smoothstep(0, .16, p) * (1 - smoothstep(.8, 1, p));
    if (fade <= 0) return;
    const { left, top, width, height } = rect;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 6, top - 16, width + 12, height + 24);
    ctx.clip();

    const colGlow = ctx.createLinearGradient(left, top + height, left, top);
    colGlow.addColorStop(0, `rgba(255, 112, 24, ${(0.42 * fade).toFixed(3)})`);
    colGlow.addColorStop(.55, `rgba(255, 174, 48, ${(0.22 * fade).toFixed(3)})`);
    colGlow.addColorStop(1, `rgba(255, 224, 120, ${(0.12 * fade).toFixed(3)})`);
    ctx.fillStyle = colGlow;
    ctx.fillRect(left, top, width, height);

    ctx.strokeStyle = `rgba(255, 212, 108, ${(0.88 * fade).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(left + 1, top + 1, Math.max(2, width - 2), Math.max(2, height - 2));

    const rise = quiet ? .65 : smoothstep(.04, .72, p);
    const layers = [
      { color: 'rgba(255, 78, 16, 0.56)', scale: 1 },
      { color: 'rgba(255, 156, 36, 0.68)', scale: .74 },
      { color: 'rgba(255, 240, 156, 0.82)', scale: .42 }
    ];
    for (let j = 0; j < layers.length; j++) {
      const layer = layers[j];
      ctx.fillStyle = layer.color;
      ctx.globalAlpha = fade;
      const cx = left + width * .5;
      const baseY = top + height;
      const tipY = mix(baseY - height * .1, top + 6, rise);
      const span = width * .46 * layer.scale;
      ctx.beginPath();
      ctx.moveTo(cx - span, baseY);
      const steps = 14;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const y = mix(baseY, tipY, u);
        const taper = Math.sin(u * Math.PI * .82 + .18);
        const wave = quiet ? 0 : Math.sin(u * 11 - p * 18 + j * 1.4) * span * .28;
        ctx.lineTo(cx - span * taper * (1 - u * .45) + wave, y);
      }
      ctx.lineTo(cx + (quiet ? 0 : Math.sin(p * 16 + j) * 5), tipY - 8 * layer.scale);
      for (let i = steps; i >= 1; i--) {
        const u = i / steps;
        const y = mix(baseY, tipY, u);
        const taper = Math.sin(u * Math.PI * .82 + .18);
        const wave = quiet ? 0 : Math.cos(u * 10 - p * 17 + j * 1.1) * span * .28;
        ctx.lineTo(cx + span * taper * (1 - u * .45) + wave, y);
      }
      ctx.lineTo(cx + span, baseY);
      ctx.closePath();
      ctx.fill();
    }

    if (!quiet) {
      for (let i = 0; i < 14; i++) {
        const t = (p * 1.4 + i * .071) % 1;
        const x = left + width * (.16 + ((i * 37) % 68) / 100) + Math.sin(t * 9 + i) * 6;
        const y = mix(top + height - 6, top + 6, t);
        drawStar(ctx, x, y, 2 + (i % 3), i % 2 ? '#fff4b8' : '#ff9b30', fade * Math.sin(t * Math.PI));
      }
    }
    ctx.restore();
  }

  function drawOrbHalo(ctx, anchor, factor, p, quiet, allAnchors) {
    const fade = smoothstep(0, .14, p) * (1 - smoothstep(.82, 1, p));
    if (fade <= 0) return;
    const pop = quiet ? 1 : easeBack(clamp(p / .24));
    const spin = quiet ? 0 : p * Math.PI * 2.2;

    for (const pt of allAnchors) {
      const rr = Math.min(pt.w, pt.h) * .45;
      ctx.save();
      ctx.globalAlpha = fade * .65;
      ctx.strokeStyle = '#c978ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const r = Math.max(36, Math.min(anchor.w, anchor.h) * .56) * mix(.75, 1.04, clamp(pop));
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.globalAlpha = fade;

    const halo = ctx.createRadialGradient(0, 0, r * .25, 0, 0, r * 1.35);
    halo.addColorStop(0, 'rgba(176, 86, 255, 0.25)');
    halo.addColorStop(.65, 'rgba(148, 44, 232, 0.42)');
    halo.addColorStop(1, 'rgba(120, 24, 210, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(spin);
    ctx.strokeStyle = '#e7b3ff';
    ctx.shadowColor = '#b44dff';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#9e38ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * .84, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f4d9ff';
      ctx.beginPath();
      ctx.moveTo(0, -r - 4);
      ctx.lineTo(3.5, -r + 2);
      ctx.lineTo(0, -r + 8);
      ctx.lineTo(-3.5, -r + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const badgeY = -r * .88;
    const bw = 46;
    const bh = 28;
    ctx.fillStyle = '#250c3e';
    ctx.strokeStyle = '#f1c7ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#b95cff';
    ctx.shadowBlur = 10;
    roundBox(ctx, -bw * .5, badgeY - bh * .5, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff3ff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`x${factor}`, 0, badgeY + 1);
    ctx.restore();
  }

  function drawChest(ctx, anchor, size, p, quiet) {
    const fade = smoothstep(0, .14, p) * (1 - smoothstep(.84, 1, p));
    if (fade <= 0) return;
    const scale = quiet ? 1 : easeBack(clamp(p / .2));
    const open = quiet ? 1 : smoothstep(.18, .44, p);
    const w = size * .86;
    const h = size * .54;

    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade;

    const shadow = ctx.createRadialGradient(0, h * .55, 6, 0, h * .55, w * .85);
    shadow.addColorStop(0, 'rgba(10, 4, 8, 0.72)');
    shadow.addColorStop(1, 'rgba(10, 4, 8, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(0, h * .55, w * .82, h * .34, 0, 0, Math.PI * 2);
    ctx.fill();

    if (open > 0) {
      const beam = ctx.createRadialGradient(0, -h * .12, 4, 0, -h * .42, w * .86);
      beam.addColorStop(0, `rgba(255, 248, 186, ${(0.9 * open).toFixed(3)})`);
      beam.addColorStop(.5, `rgba(255, 196, 68, ${(0.45 * open).toFixed(3)})`);
      beam.addColorStop(1, 'rgba(255, 160, 32, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-w * .42, -h * .12);
      ctx.lineTo(-w * .78, -h * 1.45);
      ctx.lineTo(w * .78, -h * 1.45);
      ctx.lineTo(w * .42, -h * .12);
      ctx.closePath();
      ctx.fill();
    }

    const lidLift = open * h * .52;
    const lidCurve = mix(h * .48, h * .24, open);

    ctx.fillStyle = '#38160c';
    ctx.strokeStyle = '#d49a3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * .48, -h * .08 - lidLift * .55);
    ctx.quadraticCurveTo(0, -h * .55 - lidLift, w * .48, -h * .08 - lidLift * .55);
    ctx.lineTo(w * .48, -h * .08);
    ctx.lineTo(-w * .48, -h * .08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(-w * .5, -h * .1, w * .5, h * .55);
    bodyGrad.addColorStop(0, '#6b2c15');
    bodyGrad.addColorStop(.55, '#42180c');
    bodyGrad.addColorStop(1, '#260c07');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#f5c763';
    ctx.lineWidth = 2.4;
    roundBox(ctx, -w * .48, -h * .1, w * .96, h * .64, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e7b14c';
    for (const sx of [-w * .3, w * .3]) {
      ctx.fillRect(sx - 4, -h * .1, 8, h * .64);
    }

    const lidGrad = ctx.createLinearGradient(-w * .5, -h * .55 - lidLift, w * .5, -h * .08);
    lidGrad.addColorStop(0, '#873818');
    lidGrad.addColorStop(.5, '#f2c15c');
    lidGrad.addColorStop(1, '#8c5316');
    ctx.fillStyle = lidGrad;
    ctx.strokeStyle = '#ffe99d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-w * .5, -h * .08 - lidLift * .42);
    ctx.quadraticCurveTo(0, -h * .1 - lidCurve - lidLift, w * .5, -h * .08 - lidLift * .42);
    ctx.lineTo(w * .46, -h * .08 - lidLift * .16);
    ctx.quadraticCurveTo(0, -h * .16 - lidLift * .45, -w * .46, -h * .08 - lidLift * .16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe283';
    ctx.strokeStyle = '#6d3e0c';
    ctx.lineWidth = 1.6;
    roundBox(ctx, -9, -h * .16, 18, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2bd484';
    ctx.beginPath();
    ctx.arc(0, -h * .16 + 9, 4, 0, Math.PI * 2);
    ctx.fill();

    if (open > .15) {
      const coinProgress = quiet ? .6 : smoothstep(.24, .92, p);
      for (let i = 0; i < 24; i++) {
        const delay = (i % 6) * .055;
        const t = clamp((coinProgress - delay) / .72);
        if (t <= 0) continue;
        const angle = -Math.PI * .5 + (((i * 29) % 100) / 100 - .5) * 1.65;
        const speed = w * (.52 + (i % 5) * .16);
        const cx = Math.cos(angle) * speed * t;
        const cy = -h * .14 + Math.sin(angle) * speed * t + t * t * h * 1.45;
        const spinX = Math.max(.22, Math.abs(Math.cos(t * 9 + i)));
        const cr = 5.5 + (i % 3) * 1.3;
        const cAlpha = 1 - smoothstep(.78, 1, t);

        ctx.save();
        ctx.globalAlpha = fade * cAlpha;
        ctx.translate(cx, cy);
        ctx.scale(spinX, 1);
        ctx.fillStyle = '#ffd55e';
        ctx.strokeStyle = '#9f6114';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff8cf';
        ctx.beginPath();
        ctx.arc(-cr * .25, -cr * .25, cr * .32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function cellCenter(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * .5, y: r.top + r.height * .5, w: r.width, h: r.height };
  }

  function relics(p, cues) {
    const progress = clamp(Number(p) || 0);
    const list = Array.isArray(cues) ? cues.filter(Boolean) : [];
    if (progress >= 1 || !list.length) {
      if (relicsCanvas) {
        relicsCanvas.remove();
        relicsCanvas = null;
      }
      return;
    }

    const grid = document.getElementById('grid');
    if (!grid) return;

    ensureRelicsCanvas();
    const { ctx } = sizeCanvas(relicsCanvas);
    const quiet = isQuiet();
    const gr = grid.getBoundingClientRect();
    const cols = [...grid.querySelectorAll('.reel')];

    const igniteCues = list.filter(c => c.type === 'ignite');
    const litCols = new Set();
    for (const c of igniteCues) {
      if (Array.isArray(c.columns)) {
        for (const col of c.columns) {
          const idx = Math.trunc(Number(col));
          if (Number.isInteger(idx) && idx >= 0 && idx < cols.length) litCols.add(idx);
        }
      }
    }
    for (const idx of litCols) {
      drawColumnIgnite(ctx, cols[idx].getBoundingClientRect(), progress, quiet);
    }

    const orbCue = list.find(c => c.type === 'orb');
    let orbAnchor = null;
    if (orbCue) {
      const orbCells = [...grid.querySelectorAll('.cell.hit[data-relic="O"]')];
      const fallbackOrb = orbCells.length ? orbCells : [...grid.querySelectorAll('.cell[data-relic="O"]')];
      const anchors = fallbackOrb.map(cellCenter);
      orbAnchor = anchors.length
        ? anchors[Math.floor(anchors.length / 2)]
        : { x: gr.left + gr.width * .28, y: gr.top + gr.height * .36, w: gr.width / 5, h: gr.height / 4 };
      drawOrbHalo(ctx, orbAnchor, orbCue.factor ?? 2, progress, quiet, anchors);
    }

    const chestCue = list.find(c => c.type === 'chest');
    if (chestCue) {
      const keyCells = [...grid.querySelectorAll('.cell.hit[data-relic="K"]')];
      const fallbackKey = keyCells.length ? keyCells : [...grid.querySelectorAll('.cell[data-relic="K"]')];
      const size = Math.max(78, Math.min(gr.width * .24, gr.height * .36));
      let anchor = fallbackKey.length
        ? cellCenter(fallbackKey[Math.floor(fallbackKey.length / 2)])
        : { x: gr.left + gr.width * .5, y: gr.top + gr.height * .62, w: size, h: size };

      if (orbAnchor && Math.hypot(anchor.x - orbAnchor.x, anchor.y - orbAnchor.y) < size * 1.55) {
        const onLeft = orbAnchor.x < gr.left + gr.width * .5;
        anchor = {
          x: gr.left + gr.width * (onLeft ? .73 : .27),
          y: gr.top + gr.height * .66,
          w: size,
          h: size
        };
      }
      drawChest(ctx, anchor, size, progress, quiet);
    }
  }

  return { setArmor, setVault, sweep, relics };
})();
