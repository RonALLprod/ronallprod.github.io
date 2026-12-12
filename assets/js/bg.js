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
    el('pf-sheen', clip); el('pf-gn', clip); el('pf-vg', clip);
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
      const dark = bake(img, 150, 'saturate(1.3) blur(1.5px)', .66);
      const glow = bake(img, 56, 'saturate(1.7) blur(1px)', 0);
      const on = A.classList.contains('on') ? B : A, off = on === A ? B : A;
      on.style.backgroundImage = dark; on.classList.add('on'); off.classList.remove('on');
      big.style.backgroundImage = bake(img, 110, 'saturate(1.3) blur(1px)', .58);
      if (g1) { g1.style.backgroundImage = glow; g2.style.backgroundImage = glow; }
      const c = D.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
      const p = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, W = 0;
      for (let i = 0; i < p.length; i += 4) {
        const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
        r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; W += k;
      }
      const m = Math.max(r, g, b) / W || 1, bo = Math.min(2.4, 200 / m);
      rfx.style.setProperty('--cov', [r, g, b].map(q => Math.min(255, Math.round(q / W * bo))).join(','));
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
