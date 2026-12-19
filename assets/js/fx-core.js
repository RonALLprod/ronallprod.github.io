/* RONALL FX · núcleo
   Configuración, matemáticas, resortes, ruido, calidad adaptativa y bucle principal.
   Todo el sistema cuelga de window.FX y falla en silencio: si algo no se puede usar,
   el sitio sigue viéndose como antes (html.fx-off). */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

  /* ── Ajustes definitivos ── */
  const DEF = {
    contrast: 1.016,
    line: 0.0425,
    shadow: 1,
    shadowY: 3,
    shadowBlur: 15.3,
    redGlow: 1.29,
    redSize: 0.84,
    redSpread: 1.29,
    redGain: 1,
    btnTex: 0.465,
    btnPower: 1.305,
    titleShadow: 1,
    titleShadowY: 4.5,
    titleShadowBlur: 14,
    btnBloom: 2,
    btnSpeed: 1.387,
    imgVig: 0.635,
    imgVigSize: 0.725,
    imgBloom: 0.8,
    imgBloomRadius: 1,
    elDrift: 1.8,
    elShake: 0,
    elPend: 1.11,
    bgVig: 1,
    imgGray: 0.945,
    hdr: 1.4,
    hdrRadius: 2.365,
    hdrSat: 1.08,
    punch: 1.65,
    release: 0.22,
    shakeSpeed: 0.4275,
    pendulum: 2.6,
    pendSpeed: 0.85,
    pendDamp: 0.0848,
    bgBright: 0.075,
    bgBlur: 0.50,
    bgSat: 0.132,
    bgZoom: 0.9,
    bgY: 0.12,
    bgRadius: 0.3,
    glowRadius: 0.075,
    bloom: 0.075,
    glow: 1.32,
    thr: 0,
    knee: 1.20275,
    selfGlow: 0.37,
    wide: 1.5935,
    bg: 1.375,
    exposure: 2,
    react: 1.35,
    shake: 2.055,
    zoom: 3,
    drift: 1.4,
    ramp: 2.205,
    ca: 0.705,
    grain: 0.255,
    vignette: 2,
    mblur: 0,
    lead: 0.12
  };
  const cfg = Object.assign({}, DEF);

  /* ── Estado compartido por audio, movimiento y render ── */
  const S = {
    t: 0, dt: 1 / 60, ts: 1, tA: 0,            // reloj, escala de tiempo (rampas) y reloj animado
    cam: { x: 0, y: 0, z: 0, r: 0 },           // cámara final (x,y en alturas de pantalla, z zoom, r radianes)
    vel: { x: 0, y: 0 },                       // velocidad de cámara (motion blur)
    kick: 0, sub: 0, mid: 0, hat: 0, lvl: 0, energy: 0,
    flash: 0,                                  // quemado de exposición (HDR)
    pop: 0,                                    // brillo extra de imágenes/títulos
    titleE: 0,                                 // energía del título (entrada de beat)
    mix: 1,                                    // crossfade del fondo
    px: 0, py: 0,                              // puntero suavizado (-1..1)
    playing: false,
    /* acento de la interfaz: sale de la portada del beat y se interpola (c = color base, l = claro, d = fondo oscuro, d2 = rojo profundo) */
    acc:  { c: [207, 23, 37], l: [236, 52, 64], d: [31, 5, 8], d2: [112, 14, 22] },
    accT: { c: [207, 23, 37], l: [236, 52, 64], d: [31, 5, 8], d2: [112, 14, 22] }
  };

  /* ── Matemática ── */
  class Spring {
    constructor(k = 170, c = 20) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
    step(dt, target = 0) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      for (let i = 0; i < n; i++) { this.v += (this.k * (target - this.x) - this.c * this.v) * h; this.x += this.v * h; }
      return this.x;
    }
  }
  const NT = new Float32Array(512);
  for (let i = 0; i < 512; i++) NT[i] = Math.random() * 2 - 1;
  const vn = x => { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); return NT[i & 511] + (NT[(i + 1) & 511] - NT[i & 511]) * u; };
  // suma de senos de frecuencias inconmensurables: continua, sin paradas en los nodos (el ruido de valor se sentía raro)
  const fbm = x => 0.55 * Math.sin(x * 1.9 + 0.7) + 0.3 * Math.sin(x * 3.1 + 2.3) + 0.15 * Math.sin(x * 5.3 + 4.1);

  /* ── Calidad adaptativa ── */
  const TIERS = {
    low:  { name: 'low',  bg: 0.32, glow: 0.30, levels: 4, fps: 30, ca: 1, mb: 0 },
    mid:  { name: 'mid',  bg: 0.42, glow: 0.38, levels: 4, fps: 60, ca: 1, mb: 0 },
    high: { name: 'high', bg: 0.52, glow: 0.46, levels: 5, fps: 240, ca: 1, mb: 0 }   // PC: sin tope, sigue al monitor (60/120/144 Hz); con 60 en un monitor de 144 Hz solo salían ~48
  };
  const ORDER = ['low', 'mid', 'high'];
  const q = new URLSearchParams(location.search).get('fx');
  const touch = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
  const reduceOS = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let tierName = touch ? 'mid' : 'high';
  try {
    const c = navigator.connection || {};
    if (root.classList.contains('lite') || c.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) tierName = 'low';
    const forced = localStorage.getItem('ronFxTier');
    if (forced && TIERS[forced]) tierName = forced;
  } catch (e) {}
  if (q && TIERS[q]) tierName = q;

  const Q = {
    tier: TIERS[tierName],
    res: 1,   // resolución dinámica: multiplica el tamaño del postprocesado (1 → .85 → .72) antes de bajar de nivel
    setRes(r) { if (Q.res === r) return; Q.res = r; if (FX.render && FX.render.resize) FX.render.resize(); },
    set(n) { if (!TIERS[n] || Q.tier.name === n) return; Q.tier = TIERS[n]; root.dataset.fxTier = n; if (FX.render) { if (FX.render.resize) FX.render.resize(); else if (FX.render.rebuild) FX.render.rebuild(); } },
    down() { const i = ORDER.indexOf(Q.tier.name); if (i > 0) { Q.set(ORDER[i - 1]); return true; } return false; }
  };
  root.dataset.fxTier = tierName;

  /* ¿Se puede (y se quiere) usar el motor? Se decide antes del primer cuadro para no parpadear con el fondo viejo. */
  const wanted = (() => {
    try {
      if (q === 'off') return false;
      const c = D.createElement('canvas'), g = c.getContext('webgl2');
      if (!g) return false;
      const ok = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'));
      const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
      return ok;
    } catch (e) { return false; }
  })();
  if (wanted) root.classList.add('fx-want'); else root.classList.add('fx-off');

  const FX = window.FX = {
    v: '1.0', on: false, wanted, cfg, DEF, S, Q, TIERS, Spring, clamp, lerp, sstep, rnd, vn, fbm,
    reduce: (() => { try { return localStorage.getItem('ronMotion') === 'off'; } catch (e) { return false; } })(), soft: reduceOS, touch,
    mods: [],                // módulos con update(dt) / draw()
    off(why) {
      if (!FX.on && root.classList.contains('fx-off')) return;
      FX.on = false; root.classList.remove('fx-on'); root.classList.add('fx-off');
      console.warn('[RONALL FX] desactivado:', why);
    }
  };

  /* ── Bucle principal ── */
  let okSince = 0, last = 0, acc = 0, running = false, ema = 16, emaWork = 8, slow = 0, t0run = 0, cool = 0;
  const frame = ts => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (D.hidden) { last = 0; return; }
    if (!last) last = ts;
    const raw = (ts - last) / 1000; let dt = raw; last = ts;
    if (dt <= 0) return;
    acc += dt;
    // tope de ~60 fps también en pantallas de 120/144 Hz: el postprocesado no gana nada por encima y el coste se multiplica
    const step = (1 / Q.tier.fps) * 0.9;   // sigue la frecuencia real del monitor (hasta 144 Hz)
    if (acc < step) return;
    dt = Math.min(acc, 1 / 20); acc = 0;
    const t0 = performance.now();
    S.dt = dt; S.t += dt;
    for (const m of FX.mods) { try { if (m.update) m.update(dt); } catch (e) { fail(m, e); } }
    for (const m of FX.mods) { try { if (m.draw) m.draw(dt); } catch (e) { fail(m, e); } }
    const ms = performance.now() - t0;
    emaWork = lerp(emaWork, ms, 0.10);
    if (raw < 0.12) ema = lerp(ema, raw * 1000, 0.04);
    else slow = Math.max(0, slow - 3);
    const now = performance.now();
    if (!t0run) t0run = now;
    const budget = Q.tier.name === 'high' ? 6 : Q.tier.name === 'mid' ? 10 : 18;
    if (D.readyState === 'complete' && now - t0run > 5000 && now > cool) {
      if (emaWork > budget || ema > (Q.tier.name === 'high' ? 25 : 38)) {
        if (++slow > 85) { slow = 0; cool = now + 7000; okSince = 0; if (Q.res > 0.85) Q.setRes(0.85); else if (Q.res > 0.72) Q.setRes(0.72); else Q.down(); }
      } else {
        slow = Math.max(0, slow - 2);
        // con holgura sostenida (20 s) la resolución sube un escalón: no se queda baja para siempre
        if (emaWork < budget * 0.55 && ema < 20) { if (!okSince) okSince = now; else if (Q.res < 1 && now - okSince > 20000 && now > cool) { Q.setRes(Q.res < 0.8 ? 0.85 : 1); okSince = now; cool = now + 7000; } } else okSince = 0;
      }
    }
    FX.fps = 1000 / ema; FX.ms = ms;
  };
  const failed = new Set();
  function fail(m, e) {
    if (failed.has(m)) return; failed.add(m);
    console.warn('[RONALL FX] módulo falló:', m.name, e);
    if (m.critical) FX.off(m.name + ': ' + (e && e.message));
  }

  FX.start = () => { if (running) return; running = true; last = 0; requestAnimationFrame(frame); };
  FX.stop = () => { running = false; };
  /* modo Optimizado: apaga el postprocesado y devuelve el aspecto sin motor */
  FX.disable = why => {
    FX.stop(); FX.off(why || 'usuario');
    try { FX.motion && FX.motion.reset && FX.motion.reset(); } catch (e) {}
    root.classList.remove('fx-want', 'fx-hdr', 'fx-on'); root.classList.add('fx-off');
    for (const id of ['fx-bg', 'fx-glow', 'fx-vig', 'fx-grain', 'fx-tex', 'fx-svg']) { const e = D.getElementById(id); if (e) e.remove(); }
  };
  D.addEventListener('visibilitychange', () => { last = 0; });
})();
