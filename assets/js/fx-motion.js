/* RONALL FX · dirección de movimiento
   Cámara en mano (ruido suave), golpes con resortes, shakes con distinta velocidad según el peso del 808,
   rampas de velocidad (slow-mo → snap), paralaje por capas e inclinación 3D de la portada. */
(() => {
  'use strict';
  const FX = window.FX; if (!FX) return;
  const D = document, root = D.documentElement;
  const { S, cfg, Spring, clamp, lerp, rnd, fbm } = FX;
  const TAU = Math.PI * 2;
  const mv = () => (FX.reduce ? 0 : FX.soft ? 0.6 : 1);          // prefers-reduced-motion: sin movimiento físico

  const zoomS = new Spring(210, 19), rollS = new Spring(150, 16), tsS = new Spring(70, 11);
  const shakes = [];
  let tIdle = rnd(0, 200), tCalm = rnd(0, 200), tClock = 0, kickRel = 0.12, prevX = 0, prevY = 0, first = true;
  const arts = new Set();                         // {el, rx, ry, spx, spy, hover}
  let eqs = [], eqT = 0, gEls = [], gT = 0;
  const gPrev = new Set();
  const GROUPS = [
    /* Licencias: primero en la lista para que nunca queden fuera del límite móvil. */
    { sel: '.license-window-head,.license-window .sec-h,.license-window .lic,.license-window .buy,.license-window .window-close', cam: -0.16, drift: 3.2, shake: 0.72, pend: 0.24, origin: '50% 50%' },
    { sel: '.license-window .window-heading p,.license-window .tot,.license-window .ldet,.license-window .buy .btn', cam: 0.12, drift: 2.8, shake: 0.48, pend: 0.16, origin: '50% 50%' },
    { sel: '#openLicenses,#bp-openLicenses', cam: 0.2, drift: 3.4, shake: 0.78, pend: 0.36, origin: '50% 50%' },
    { sel: '#ttl,#bp-ttl', cam: -0.55, drift: 3, shake: 1.2, pend: -0.45, origin: '50% -120%' },
    { sel: '.info .meta,.info .tgs', cam: -0.28, drift: 2.5, shake: 1 },
    { sel: '.buy', cam: 0.22, drift: 3, shake: 0.8 },
    { sel: '.marq', cam: 0.35, drift: 0, shake: 0.5 },
    { sel: '.h2,.sec-h,.bc-b h3,.tot,.license-window h2', cam: -0.2, drift: 2.5, shake: 1.1 },
    { sel: '.kicker,.lbl,.lnk,.foot a,.bc-pr,.cnt2', cam: -0.12, drift: 2, shake: 0.9 },
    { sel: '.btn:not(.license-launch),.ib,.chip,.cartb,.seg,.sbx,.bc-pl,.play', cam: 0.08, drift: 1.4, shake: 0.35, pend: 0.25, origin: '50% 0' },
    { sel: '.bc', cam: 0.05, drift: 1.6, shake: 0.3, pend: 0.18, origin: '50% 0' }
  ];
  let beatT = 0, beatEls = [], accT0 = 0;
  function gRefresh() {
    const Hh = innerHeight, Ww = innerWidth, next = new Set(), list = [];
    for (const g of GROUPS) D.querySelectorAll(g.sel).forEach(el => {
      if (next.has(el) || el.closest('.dock,.mini,.drawer,.view:not(.active):not(.leave)') || (el.closest('.license-window') && !D.body.classList.contains('license-window-open'))) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < -120 || r.top > Hh + 120 || r.right < -120 || r.left > Ww + 120) return;
      next.add(el); if (el.__fxs === undefined) el.__fxs = rnd(0, 200);
      list.push([el, g, el.__fxs]);
    });
    const cap = FX.touch ? 14 : 34;
    if (list.length > cap) list.length = cap;
    next.clear(); for (const e of list) next.add(e[0]);
    for (const el of gPrev) if (!next.has(el)) {
      if (el.__gl && el.isConnected) { if (!gOut.some(o => o.el === el)) gOut.push({ el, w: 1, l: el.__gl }); }
      else { el.style.translate = ''; el.style.rotate = ''; el.style.willChange = ''; }
    }
    for (const e of list) if (!gPrev.has(e[0])) { e[0].style.willChange = 'translate, rotate'; const k = gOut.findIndex(o => o.el === e[0]); if (k >= 0) { e[0].__gw = 1; gOut.splice(k, 1); } }
    gPrev.clear(); next.forEach(e => gPrev.add(e)); gEls = list;
    for (const a of arts) { const im = a.el.querySelector('img'); if (im) a.el.style.setProperty('--ar', getComputedStyle(im).borderTopLeftRadius); }
  }

  /* Movimiento liviano de licencias independiente del postprocesado/WebGL. */
  let licenseButton = null, licenseParts = [];
  function refreshLicenseTargets() {
    licenseButton = D.querySelector('#openLicenses,#bp-openLicenses');
    licenseParts = D.body.classList.contains('license-window-open')
      ? [...new Set(D.querySelectorAll('.license-window-head,.license-window .window-heading p,.license-window .sec-h,.license-window .lic,.license-window .tot,.license-window .ldet,.license-window .buy,.license-window .buy .btn,.license-window .window-close'))]
      : [];
    for (const el of [licenseButton, ...licenseParts]) if (el) el.style.willChange = 'translate, rotate';
  }
  function licenseFallbackFrame(ts) {
    requestAnimationFrame(licenseFallbackFrame);
    if (D.hidden || FX.on) return;
    const motion = (FX.reduce || root.classList.contains('rm')) ? 0 : (FX.soft ? 0.78 : 1);
    if (!motion) {
      if (licenseButton) { licenseButton.style.translate = '0px 0px'; licenseButton.style.rotate = '0deg'; }
      for (const el of licenseParts) { el.style.translate = '0px 0px'; el.style.rotate = '0deg'; }
      return;
    }
    const t = ts * 0.001;
    if (licenseButton && licenseButton.isConnected) {
      const x = Math.sin(t * 1.35) * 1.3 * motion;
      const y = (Math.sin(t * 2.15 + 0.4) * 7.5 + Math.sin(t * 0.72) * 1.2) * motion;
      licenseButton.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
      licenseButton.style.rotate = (Math.sin(t * 1.08) * 0.42 * motion).toFixed(3) + 'deg';
    }
    if (D.body.classList.contains('license-window-open')) {
      for (let i = 0; i < licenseParts.length; i++) {
        const el = licenseParts[i];
        if (!el.isConnected) continue;
        const phase = t * 1.62 + i * 0.92;
        const x = Math.cos(phase * 0.7) * 0.9 * motion;
        const y = Math.sin(phase) * 5.4 * motion;
        el.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
        if (el.matches('.lic,.buy')) el.style.rotate = (Math.sin(phase * 0.8) * 0.11 * motion).toFixed(3) + 'deg';
      }
    }
  }
  const target = { x: 0, y: 0 };
  let wvT = 0, wvEls = [], wvV = '', swellT = 1, calm = 0;
  const gOut = [];
  let punch = 0, pa = 0, pv = 0, side = 1;   // golpe instantáneo y péndulo (ángulo, velocidad)

  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    target.x = (e.clientX / innerWidth) * 2 - 1; target.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  D.addEventListener('pointerleave', () => { target.x = 0; target.y = 0; });

  const M = FX.motion = {
    name: 'motion',

    /* Golpe de 808/kick. h = {s fuerza, hz tono, len sostenido} */
    hit(h, r = 1) {
      const m = mv(), s = clamp(h.s * r, 0, 1);
      const heavy = clamp((105 - (h.hz || 70)) / 65, 0, 1);       // más grave = más pesado
      const long = clamp((h.len || 0) / 0.7, 0, 1);
      punch = Math.max(punch, s * (0.7 + 0.3 * heavy) * m);
      if (s > 0.55) { side = -side; pv += side * s * (0.5 + 0.5 * heavy) * 0.17 * cfg.pendulum * m; }
      zoomS.v += 0.25 * s * (0.75 + 0.5 * heavy) * cfg.zoom * m;
      const ang = rnd(0, TAU), amp = 0.0110 * s * (0.65 + 0.75 * heavy) * cfg.shake * m;
      shakes.push({
        ax: Math.cos(ang) * amp, ay: Math.sin(ang) * amp * 0.85, ar: rnd(-1, 1) * 0.0090 * s * cfg.shake * m,
        f: lerp(18, 7.5, heavy) * rnd(0.92, 1.08) * cfg.shakeSpeed, tau: lerp(0.09, 0.24, heavy) * (1 + long * 0.35), t: 0, p: rnd(0, TAU), p2: rnd(0, TAU)
      });
      if (shakes.length > 10) shakes.shift();
      S.flash = Math.max(S.flash, (0.18 + 0.6 * s) * (0.85 + 0.3 * heavy) * (FX.reduce ? 0.35 : 1));
      if (s > S.kick) kickRel = lerp(0.10, 0.42, long);
      S.kick = Math.max(S.kick, s);
      S.pop = Math.max(S.pop, s * (0.6 + 0.4 * heavy));
      tsS.v += s * cfg.ramp * (10 + 16 * heavy) * m;
      rollS.v += rnd(-1, 1) * 0.05 * s * cfg.shake * m;
    },
    /* Los golpes grandes "inhalan" unos ms antes: pequeño slow-mo y retroceso */
    arm(h) {
      const m = mv();
      tsS.x = Math.min(tsS.x, -0.5 * cfg.ramp * m);
      zoomS.x -= 0.0035 * cfg.zoom * m;
    },
    snare(h, r = 1) {
      const s = clamp(h.s * r, 0, 1), m = mv();
      S.pop = Math.max(S.pop, s * 0.32);   // la caja no hace flash del fondo: solo los graves
      const a = rnd(0, TAU); shakes.push({ ax: Math.cos(a) * 0.0011 * s * cfg.shake * m, ay: Math.sin(a) * 0.0011 * s * cfg.shake * m, ar: 0, f: 22, tau: 0.09, t: 0, p: rnd(0, TAU), p2: rnd(0, TAU) });
      if (shakes.length > 10) shakes.shift();
    },
    drop(d, r = 1) {
      const m = mv(), s = clamp(d.s * r, 0.4, 1);
      S.flash = Math.max(S.flash, 0.95); S.pop = 1; S.titleE = Math.max(S.titleE, 0.9);
      zoomS.v += 1.5 * s * cfg.zoom * m; tsS.v += 30 * cfg.ramp * m;
      M.hit({ s: 1, hz: 42, len: 0.8 }, 1);
    },
    /* Cambio de beat: corte "de edit": quemado de exposición + empujón de zoom + entrada del título */
    beatChange() {
      // solo fundido del fondo: sin marea de brillo, sin rampa de velocidad, sin golpes
      S.mix = 0;
    },
    tilt(el) {
      if (!el) return;
      for (const a of arts) if (a.el === el) return;
      arts.add({ el, rx: new Spring(90, 14), ry: new Spring(90, 14), seed: rnd(0, 100) });
    },
    untilt(el) { for (const a of arts) if (a.el === el) arts.delete(a); },
    refresh() { gT = 0; gRefresh(); refreshLicenseTargets(); },
    sourceChange() {
      // al cambiar de pista las energías se disipan en ~0.4 s en lugar de cortarse de golpe
      calm = 0.8; first = true; prevX = prevY = 0;
    },
    reset() {
      for (const el of gPrev) { el.style.translate = ''; el.style.rotate = ''; el.style.willChange = ''; }
      for (const o of gOut) { o.el.style.translate = ''; o.el.style.rotate = ''; o.el.style.willChange = ''; }
      gOut.length = 0; gPrev.clear(); gEls = [];
      for (const a of arts) { a.el.style.transform = ''; } arts.clear();
      for (const e of wvEls) { e.style.removeProperty('--wa'); e.style.removeProperty('--wk'); }
    },

    update(dt) {
      const m = mv(), W = innerWidth, H = innerHeight;
      // reloj animado: las rampas de velocidad lo aceleran/frenan
      S.ts = clamp(1 + tsS.step(dt, 0), 0.32, 3.4);
      tIdle += dt * (1 + (S.ts - 1) * 0.2) * cfg.drift * 0.75;   // deriva más lenta y casi sin acelerarse con las rampas (sin tirones)
      const zS = zoomS.step(dt, 0), rS = rollS.step(dt, 0);
      S.tA += dt * S.ts;
      tCalm += dt * cfg.drift * 0.75; tClock += dt;   // relojes que no aceleran ni frenan con los golpes

      // puntero suavizado
      const k = 1 - Math.exp(-dt * 5);
      S.px += (target.x - S.px) * k; S.py += (target.y - S.py) * k;

      // cámara en mano: tres octavas de ruido suave
      const dr = cfg.drift * m;
      let x = fbm(tIdle * 0.36) * 0.038 * dr, y = fbm(tIdle * 0.29 + 50) * 0.030 * dr, r = fbm(tIdle * 0.21 + 99) * 0.010 * dr;
      let z = fbm(tIdle * 0.16 + 7) * 0.026 * dr;
      let shx = 0, shy = 0;
      for (let i = shakes.length - 1; i >= 0; i--) {
        const s = shakes[i]; s.t += dt;
        const e = Math.exp(-s.t / s.tau);
        if (e < 0.012) { shakes.splice(i, 1); continue; }
        const w1 = Math.sin(TAU * s.f * s.t + s.p), w2 = Math.sin(TAU * s.f * 1.37 * s.t + s.p2);
        x += s.ax * w1 * e; y += s.ay * w2 * e; r += s.ar * w1 * e; shx += s.ax * w1 * e; shy += s.ay * w2 * e;
      }
      x += S.px * 0.005 * m; y += S.py * 0.004 * m;
      punch *= Math.exp(-dt / Math.max(0.04, cfg.release));
      y += punch * 0.014 * cfg.punch;
      // péndulo amortiguado + vaivén suave en reposo
      const w = TAU * cfg.pendSpeed, h = Math.min(dt, 0.033);
      pv += (-w * w * pa - 2 * cfg.pendDamp * w * pv) * h; pa = clamp(pa + pv * h, -0.12, 0.12);
      const swing = pa + Math.sin(S.tA * w * 0.5) * 0.014 * cfg.pendulum * m;
      const swingCalm = Math.sin(tClock * w * 0.5) * 0.014 * cfg.pendulum * m;
      const calmX = x - shx, calmY = y - shy - punch * 0.014 * cfg.punch;   // deriva + puntero, sin golpes
      const c = S.cam;
      c.x = x; c.y = y; c.z = zS + z + punch * 0.055 * cfg.punch; c.r = r + rS;
      S.vel.x = (x - prevX) / dt; S.vel.y = (y - prevY) / dt;
      if (first) { S.vel.x = S.vel.y = 0; first = false; }
      prevX = x; prevY = y;

      if (S.accSnap) { for (const key of ['c', 'l', 'd', 'd2']) for (let i = 0; i < 3; i++) S.acc[key][i] = S.accT[key][i]; S.accSnap = false; M._acc = 0; }   // con el telón cerrado el acento cambia de golpe (nadie lo ve)
      // acento de la interfaz por beat (--ac*): transición suave hacia el color de la portada
      {
        accT0 -= dt; const A = S.acc, T = S.accT, ka = 1 - Math.exp(-0.12 * 3.2); let ch = false;
        if (accT0 <= 0) { accT0 = 0.12; for (const key of ['c', 'l', 'd', 'd2']) for (let i = 0; i < 3; i++) { const d = T[key][i] - A[key][i]; if (Math.abs(d) > 0.05) { A[key][i] += d * ka; ch = true; } else A[key][i] = T[key][i]; } }
        if (ch || !M._acc) {
          M._acc = 1; const st = root.style, f = v => v.map(n => Math.round(n)).join(',');
          st.setProperty('--ac', f(A.c)); st.setProperty('--ac-l', f(A.l)); st.setProperty('--ac-d', f(A.d)); st.setProperty('--ac-d2', f(A.d2));
        }
      }
      if (calm > 0) {
        calm -= dt; const k = Math.exp(-dt / 0.13);
        punch *= k; pa *= k; pv *= k; zoomS.v *= k; zoomS.x *= k; rollS.v *= k; rollS.x *= k; tsS.v *= k; tsS.x *= k;
        S.kick *= k; S.flash *= k; for (const sk of shakes) { sk.ax *= k; sk.ay *= k; sk.ar *= k; }
      }
      // envolventes de golpe
      if (S.mix < 1) S.flash = S.pop = 0;   // sin destellos mientras cambia el beat
      S.flash *= Math.exp(-dt / 0.24); S.kick *= Math.exp(-dt / kickRel);
      S.pop *= Math.exp(-dt / 0.30); S.titleE *= Math.exp(-dt / 0.95);
      if (S.mix < 1) S.mix = Math.min(1, S.mix + dt / (S.mixDur || 1.5));
      // ondulación del título: la amplitud respira con el beat
      wvT -= dt; if (wvT <= 0) { wvT = 0.5; wvEls = Array.from(D.querySelectorAll('#ttl,#bp-ttl')); }
      if (wvEls.length) { const v = (0.11 + S.titleE * 0.08 + S.kick * 0.07).toFixed(3) + 'em'; if (v !== wvV) { wvV = v; const k = (S.kick * 0.5 + S.titleE * 0.4).toFixed(3); for (const e of wvEls) { e.style.setProperty('--wa', v); e.style.setProperty('--wk', k); } } }

      // ── DOM: portada con inclinación 3D + paralaje ──
      for (const a of arts) {
        const el = a.el;
        if (!el.isConnected) { arts.delete(a); continue; }
        const fine = !FX.touch;
        const tx = fine ? S.py * -4.6 : fbm(tIdle * 0.2 + a.seed) * 2.6;
        const ty = fine ? S.px * 6.0 : fbm(tIdle * 0.17 + a.seed + 40) * 3.2;
        const rx = a.rx.step(dt, tx * m), ry = a.ry.step(dt, ty * m);
        const px = c.x * Math.min(W, H) * 0.6, py = c.y * H * 0.6;
        const sc = 1 + c.z * 1.05;
        if (!a.h || gT <= 0) a.h = el.offsetHeight; const half = a.h / 2 + 60;   // eje de giro por encima de la portada
        el.style.transform = `perspective(1300px) translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0) translateY(${-half}px) rotate(${swing.toFixed(5)}rad) translateY(${half}px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotate(${(c.r * 0.6).toFixed(5)}rad) scale(${sc.toFixed(4)})`;
        el.__fx = { rot: c.r * 0.6 + swing, scale: sc };
      }
      // ── interfaz viva: cada grupo tiene profundidad (cam), deriva, shake y péndulo propios ──
      gT -= dt;
      if (gT <= 0) { gT = 0.6; gRefresh(); }
      const em = m * (FX.touch ? 0.55 : 1), ds = cfg.elDrift * em, ss = cfg.elShake * em, ps = cfg.elPend * em;
      for (let i = 0; i < gEls.length; i++) {
        const e = gEls[i], el = e[0], g = e[1], sd = e[2];
        const hs = 0.6 + 0.8 * ((sd * 7.3) % 1);
        const gw = el.__gw = Math.min(1, (el.__gw || 0) + dt / 0.5), wg = gw * gw * (3 - 2 * gw);   // rampa de entrada
        const modalEl = el.closest('.license-window');   // el panel de licencias NO responde a shakes, golpes ni péndulo del 808
        const gx = modalEl ? calmX : c.x, gy = modalEl ? calmY : c.y, gt = modalEl ? tCalm : tIdle, gk = modalEl ? 0 : 1;
        const tx = wg * (gx * H * g.cam * (em ? 1 : 0) + fbm(gt * 0.5 + sd) * g.drift * ds + shx * H * 0.5 * g.shake * ss * hs * gk);
        const licenseLift = el.matches('.license-launch') ? 8 * Math.sin(S.tA * 2.15 + sd) : modalEl ? 6 * Math.sin(tClock * 1.65 + sd) : 0;
        const ty = wg * (gy * H * g.cam * (em ? 1 : 0) + fbm(gt * 0.42 + sd + 30) * g.drift * ds + shy * H * 0.5 * g.shake * ss * hs * gk + licenseLift * em);
        const move = `${tx.toFixed(2)}px ${ty.toFixed(2)}px`;
        if (el.style.translate !== move) el.style.translate = move;
        if (g.pend) {
          const rr = wg * ((modalEl ? swingCalm : swing) * g.pend * ps * (0.8 + 0.4 * hs) + fbm(gt * 0.3 + sd + 60) * 0.01 * g.pend * ps);
          el.__gl = [tx, ty, rr];
          const rotate = `${rr.toFixed(5)}rad`;
          const origin = g.origin || '50% 50%';
          if (el.style.transformOrigin !== origin) el.style.transformOrigin = origin;
          if (el.style.rotate !== rotate) el.style.rotate = rotate;
        }
      }
      for (let i = gOut.length - 1; i >= 0; i--) {
        const o = gOut[i], el = o.el; o.w -= dt / 0.45;
        if (o.w <= 0 || !el.isConnected) { el.style.translate = ''; el.style.rotate = ''; el.style.willChange = ''; el.__gw = 0; gOut.splice(i, 1); continue; }
        const k = o.w * o.w * (3 - 2 * o.w);
        el.style.translate = `${(o.l[0] * k).toFixed(2)}px ${(o.l[1] * k).toFixed(2)}px`;
        if (o.l[2]) el.style.rotate = `${(o.l[2] * k).toFixed(5)}rad`;
      }
      // el 808 responde en todas las secciones, no solo en la portada
      const bt = clamp(Math.max(S.kick, S.sub * 0.6), 0, 1) * m;
      if ((beatT -= dt) <= 0) { beatT = 0.4; beatEls = Array.from(D.querySelectorAll('.view.active .h2,.view.active .bc.playing .bc-i,#mi')); }
      for (const el of beatEls) el.style.scale = (1 + bt * 0.045).toFixed(4);
      // ecualizadores reales (antes eran decorativos)
      eqT -= dt;
      if (eqT <= 0) { eqT = 0.5; eqs = Array.from(D.querySelectorAll('.eq')).filter(eq => { const card = eq.closest('.bc'); return !card || card.classList.contains('playing'); }); }
      if (S.playing && eqs.length) {
        const v = [S.sub, (S.sub + S.mid) * 0.5, S.mid, (S.mid + S.hat) * 0.5, S.hat];
        for (const eq of eqs) {
          const ch = eq.children;
          for (let i = 0; i < ch.length && i < 5; i++) {
            const h = clamp(0.16 + v[i] * (0.9 + 0.25 * fbm(S.t * 3 + i * 9)), 0.12, 1);
            ch[i].style.transform = `scaleY(${h.toFixed(3)})`;
          }
        }
      }
    }
  };
  FX.mods.push(M);
  refreshLicenseTargets();
  requestAnimationFrame(licenseFallbackFrame);
  (window.__fxTilt || []).forEach(el => M.tilt(el)); window.__fxTilt = [];

  /* Atajos para probar/ajustar a mano  */
  FX.test = {
    hit(s = 1, hz = 55, len = 0.5) { M.hit({ s, hz, len }, 1); },
    big() { M.hit({ s: 1, hz: 44, len: 0.9 }, 1); },
    snare() { M.snare({ s: 1 }, 1); },
    drop() { M.drop({ s: 1 }, 1); }
  };
})();
