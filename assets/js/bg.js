/* V86 · capa visual barata: el desenfoque se hornea una vez por portada (canvas pequeño escalado),
   nada recalcula filtros por fotograma y las variables del 808 solo tocan 3 contenedores. */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || root.classList.contains('rm')) return;
const $ = s => D.querySelector(s);
const el = (c, p) => { const e = D.createElement('div'); e.className = c; if (p) p.appendChild(e); return e; };

function boot() {
  const scene = $('.scene');
  if (!scene) return;
  root.classList.add('bg-on');
  const rfx = el('rfx', scene); rfx.setAttribute('aria-hidden', 'true');
  const A = el('rf-a', rfx), B = el('rf-b', rfx), big = el('rf-big', rfx);
  el('rf-gr', rfx); const fl = el('rf-fl', rfx); el('rf-gn', rfx);
  const pfx = el('pfx', D.body); pfx.setAttribute('aria-hidden', 'true');

  const art = $('#art'), img = $('#cimg'), artw = $('.art-w'), hero = $('#v-home .hero') || root;
  let g1, g2;
  if (art && img && artw) {
    root.classList.add('pf');
    const fx = el('pf-fx'); art.insertBefore(fx, art.firstChild);
    g2 = el('pf-g2', fx); g1 = el('pf-g1', fx); el('pf-sh', fx);
    const clip = el('pf-clip'); art.insertBefore(clip, img.parentNode === art ? img : null); clip.appendChild(img);
    el('pf-bloom', art); el('pf-sheen', clip); el('pf-gn', clip); el('pf-vg', clip);
  }

  /* hornea: versión oscura (fondo) y versión suave y viva (halos) de la portada */
  const bake = (im, n, filt, dark) => {
    const c = D.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const s = Math.min(im.naturalWidth, im.naturalHeight);
    try { x.filter = filt; } catch (e) {}
    /* bajar en dos pasos suaviza más que un solo salto */
    const m = D.createElement('canvas'); m.width = m.height = n * 2;
    m.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, n * 2, n * 2);
    x.drawImage(m, 0, 0, n, n);
    x.filter = 'none';
    if (dark) { x.fillStyle = `rgba(0,0,0,${dark})`; x.fillRect(0, 0, n, n); }
    return `url("${c.toDataURL('image/jpeg', .82)}")`;
  };
  const cover = () => {
    if (!img || !img.complete || !img.naturalWidth) return;
    const url = img.currentSrc || img.src;
    if (root._cv === url) return; root._cv = url;
    try {
      const dark = bake(img, 320, 'saturate(1.25) contrast(1.45) brightness(.5) blur(1px)', .38);
      const glow = bake(img, 56, 'saturate(1.7) blur(1px)', 0);
      const on = A.classList.contains('on') ? B : A, off = on === A ? B : A;
      on.style.backgroundImage = dark; on.classList.add('on'); off.classList.remove('on');
      big.style.backgroundImage = bake(img, 260, 'contrast(1.4) brightness(.55) blur(.6px)', .42);
      if (g1) { g1.style.backgroundImage = glow; g2.style.backgroundImage = glow; }
      const bl = art && art.querySelector('.pf-bloom');
      if (bl) {
        const s0 = D.createElement('canvas'); s0.width = s0.height = 96;
        const a = s0.getContext('2d'); a.drawImage(img, 0, 0, 96, 96);
        const d = a.getImageData(0, 0, 96, 96), q = d.data;
        for (let i = 0; i < q.length; i += 4) { const l = (q[i] * .3 + q[i+1] * .59 + q[i+2] * .11) / 255, k = Math.max(0, (l - .48) / .52); q[i] *= k; q[i+1] *= k; q[i+2] *= k; }
        a.putImageData(d, 0, 0);
        const o = D.createElement('canvas'); o.width = o.height = 160; const x2 = o.getContext('2d');
        x2.globalCompositeOperation = 'lighter';
        for (const [f, al] of [[3, .9], [8, .8], [16, .7]]) { x2.globalAlpha = al; x2.filter = `blur(${f}px)`; x2.drawImage(s0, 32, 32, 96, 96); }
        bl.style.backgroundImage = `url("${o.toDataURL()}")`;
      }
      const c = D.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
      const p = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, W = 0;
      for (let i = 0; i < p.length; i += 4) {
        const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
        r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; W += k;
      }
      const m = Math.max(r, g, b) / W || 1, bo = Math.min(2.4, 200 / m);
      root.style.setProperty('--cv', `url("${url}")`); rfx.style.setProperty('--cov', [r, g, b].map(q => Math.min(255, Math.round(q / W * bo))).join(','));
    } catch (e) { console.warn(e); }
  };
  if (img) { img.addEventListener('load', cover); cover(); }

  /* 808: --hit y --pulse solo en hero, fondo y overlay */
  let pulse = 0, sP = -1, sH = -1;
  addEventListener('ron:hit', e => { pulse = Math.min(1, pulse + ((e.detail && e.detail.s) || .6) * .8); });
  const buf = {}, audio = () => { const R = window.RON && RON.P, au = R && R.audio; return au && au._ron ? { au, R: au._ron } : null; };
  let env = 0, floor = 0, peak = .12, prevE = 0, lastHit = 0, hitV = 0;
  const ownBass = (now, dt) => {
    const a = audio(); let raw = 0;
    if (a && !a.au.paused && a.R.detectors) {
      const an = a.R.detectors.sub.analyser;
      if (!buf.f) buf.f = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(buf.f);
      let sum = 0; const from = buf.f.length - 768;
      for (let i = from; i < buf.f.length; i++) sum += buf.f[i] * buf.f[i];
      raw = Math.sqrt(sum / 768);
    }
    peak = Math.max(raw, peak * Math.exp(-dt / 6), .06);
    const x = raw / peak;
    env = x > env ? env + (x - env) * (1 - Math.exp(-dt / .012)) : env + (x - env) * (1 - Math.exp(-dt / .14));
    floor += (env - floor) * (1 - Math.exp(-dt / (env > floor ? .16 : .06)));
    const rise = env - floor;
    if (rise > .16 && env > .42 && env > prevE && now - lastHit > 150) { lastHit = now; pulse = Math.min(1, pulse + .35 + rise * 1.1); }
    prevE = env; hitV = Math.pow(env, 2.2);
  };

  const where = () => {
    const r = art && art.offsetParent ? art.getBoundingClientRect() : null;
    rfx.style.setProperty('--ax', (r ? r.left + r.width / 2 : innerWidth * .72).toFixed(0) + 'px');
    rfx.style.setProperty('--ay', (r ? r.top + r.height / 2 : innerHeight * .46).toFixed(0) + 'px');
  };
  addEventListener('resize', where); addEventListener('hashchange', () => setTimeout(where, 400));
  const shakers = [['.art-w', 1], ['#ttl', .7], ['.mini .in', .25], ['.brand', .35]].map(([k, w]) => [$(k), w]).filter(a => a[0]);
  let x = 0, v = 0, pp = 0, dir = 1;
  /* EDIT: cada golpe es un corte distinto */
  let n = 0, lastCut = 0, lastFlash = 0;
  const flash = el('ed-fl', D.body), clipEl = art && art.querySelector('.pf-clip');
  const rgb = clipEl ? ['ed-r', 'ed-c'].map(c => el(c, clipEl)) : [];
  const go = (e, k, ms) => e && e.animate && e.animate(k, { duration: ms, easing: 'cubic-bezier(.1,.8,.2,1)' });
  const crops = [[1, 50, 50], [1.55, 54, 24], [1, 50, 50], [1.4, 46, 62]];
  const cut = power => {
    const now = performance.now(); if (now - lastCut < 170) return; lastCut = now; n++;
    const d = n % 2 ? 1 : -1, z = 1 + Math.min(.11, .05 + power * .08), view = $('#v-home .hero');
    go(view, [{ scale: z, rotate: `${d * 1.1}deg`, filter: 'blur(5px) brightness(1.5) contrast(1.25)' }, { filter: 'blur(0px) brightness(1) contrast(1)', offset: .45 }, { scale: 1, rotate: '0deg', filter: 'none' }], 330);
    rgb.forEach((e, i) => { const m = i ? -d : d; go(e, [{ opacity: .85, transform: `translateX(${m * 30}px) scale(1.06)` }, { opacity: 0, transform: 'none' }], 280); });
    go($('#ttl'), [{ textShadow: `${d * 14}px 0 #ff1f3d, ${-d * 14}px 0 #17e6ff`, transform: `skewX(${-d * 9}deg) scale(1.08)` }, { textShadow: '0 0 12px #fff', transform: 'none' }], 300);
    if (n % 4 === 0 && clipEl) { const [sc, ox, oy] = crops[(n / 4) % crops.length]; clipEl.style.setProperty('--crop', sc); clipEl.style.setProperty('--org', `${ox}% ${oy}%`); }
    if (n % 2 === 0 && now - lastFlash > 450) { lastFlash = now; go(flash, [{ opacity: .28 }, { opacity: 0 }], 200); }
  };
  const shake = dt => {
    if (pulse - pp > .12) { cut(pulse - pp); v += (pulse - pp) * 9; dir = -dir; }
    pp = pulse;
    for (let i = 0; i < 2; i++) { v += (-520 * x - 17 * v) * dt / 2; x += v * dt / 2; }
    const rest = Math.abs(x) < .001 && Math.abs(v) < .02;
    for (const [e, w] of shakers) {
      if (rest) { e.style.removeProperty('translate'); e.style.removeProperty('scale'); continue; }
      e.style.setProperty('translate', `${(x * dir * 34 * w).toFixed(1)}px ${(-x * 46 * w).toFixed(1)}px`, 'important');
      e.style.setProperty('scale', (1 + Math.max(-.03, x * .2) * w).toFixed(4), 'important');
    }
  };
  /* marca lo rojo (bloom rojo) y el texto recortado por degradado */
  const isRed = c => { const m = c.match(/[\d.]+/g); return m && m[0] > 100 && m[1] < 90 && m[2] < 90 && (m[3] === undefined || m[3] > .15); };
  let pend = 0;
  const tag = () => { pend = 0; D.body.querySelectorAll('*:not(svg *)').forEach(e => {
    const c = getComputedStyle(e);
    if (isRed(c.color) || isRed(c.backgroundColor) || (c.borderTopWidth !== '0px' && isRed(c.borderTopColor))) e.classList.add('isred');
    if (c.webkitBackgroundClip === 'text') e.classList.add('isclip');
  }); };
  new MutationObserver(() => { if (!pend) pend = setTimeout(tag, 500); }).observe(D.body, { childList: true, subtree: true });
  setTimeout(tag, 700);
  el('hdr-fx', D.body).setAttribute('aria-hidden', 'true');
  const q = v => Math.round(v * 25) / 25;
  let last = performance.now(), tick = 0;
  const frame = now => {
    requestAnimationFrame(frame);
    if (D.hidden || root.classList.contains('license-window-open')) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (window.RonPost) hitV = window.RonHitV ? Math.pow(window.RonHitV, 2.2) : 0; else ownBass(now, dt);
    pulse *= Math.exp(-dt / .17);
    const p = q(pulse), h = q(hitV);
    if (p !== sP) { sP = p; hero.style.setProperty('--pulse', p); rfx.style.setProperty('--pulse', p); }
    if (h !== sH) { sH = h; rfx.style.setProperty('--hit', h); if (!window.RonPost) hero.style.setProperty('--hit', h); }
    if ((tick++ & 15) === 0) where();
  };
  where(); requestAnimationFrame(frame);
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(where);
  setTimeout(where, 600); setTimeout(where, 1800);
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
