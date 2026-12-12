/* V85 · capa visual desde cero, sin WebGL:
   · fondo = reflejo oscuro y difuso de la portada, con gradientes, líneas y grano
   · cuadro de la portada: marco propio (sombra, bloom que sale del cuadro, ken burns, destello, grano)
   · postproceso global: viñeta, líneas y grano sobre toda la interfaz
   El 808 entra por --hit (envolvente) y --pulse (golpe). */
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

  /* ── fondo: reflejo oscuro de la portada ── */
  const rfx = el('rfx', scene); rfx.setAttribute('aria-hidden', 'true');
  const A = el('rf-a', rfx), B = el('rf-b', rfx);
  el('rf-big', rfx); el('rf-gr', rfx); el('rf-ln', rfx); el('rf-gn', rfx);

  /* ── postproceso global sobre la interfaz ── */
  const pfx = el('pfx', D.body); pfx.setAttribute('aria-hidden', 'true');

  /* ── cuadro de la portada ── */
  const art = $('#art'), img = $('#cimg'), artw = $('.art-w');
  if (art && img && artw) {
    root.classList.add('pf');
    const fx = el('pf-fx'); art.insertBefore(fx, art.firstChild);
    el('pf-g2', fx); el('pf-g1', fx); el('pf-sh', fx);
    const clip = el('pf-clip'); art.insertBefore(clip, img.parentNode === art ? img : null); clip.appendChild(img);
    el('pf-sheen', clip); el('pf-ln', clip); el('pf-gn', clip); el('pf-vg', clip);
  }

  /* ── color y portada ── */
  const cover = () => {
    if (!img || !img.complete || !img.naturalWidth) return;
    const url = img.currentSrc || img.src;
    if (root._cv === url) return; root._cv = url;
    root.style.setProperty('--cv', `url("${url}")`);
    const on = A.classList.contains('on') ? B : A, off = on === A ? B : A;
    on.style.backgroundImage = `url("${url}")`; on.classList.add('on'); off.classList.remove('on');
    try {
      const c = D.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
      const p = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, W = 0;
      for (let i = 0; i < p.length; i += 4) {
        const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
        r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; W += k;
      }
      const m = Math.max(r, g, b) / W || 1, bo = Math.min(2.4, 200 / m);
      const col = [r, g, b].map(q => Math.min(255, Math.round(q / W * bo)));
      root.style.setProperty('--cov', col.join(','));
      root.style.setProperty('--tint', col.map(q => Math.round(255 * .82 + q * .18)).join(','));
    } catch (e) {}
  };
  if (img) { img.addEventListener('load', cover); cover(); }

  /* ── 808: envolvente (--hit) y golpe (--pulse) ── */
  let pulse = 0, shownP = -1, shownH = -1;
  addEventListener('ron:hit', e => { pulse = Math.min(1, pulse + ((e.detail && e.detail.s) || .6) * .8); });
  const buf = {}, audio = () => { const R = window.RON && RON.P, au = R && R.audio; return au && au._ron ? { au, R: au._ron } : null; };
  let env = 0, floor = 0, peak = .12, prevE = 0, lastHit = 0;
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
    prevE = env;
    const h = +Math.pow(env, 2.2).toFixed(2);
    if (h !== shownH) { shownH = h; root.style.setProperty('--hit', h); }
  };

  /* centro de la portada: ancla el reflejo grande y el halo del fondo */
  const where = () => {
    const r = art && art.offsetParent ? art.getBoundingClientRect() : null;
    rfx.style.setProperty('--ax', (r ? r.left + r.width / 2 : innerWidth * .72).toFixed(0) + 'px');
    rfx.style.setProperty('--ay', (r ? r.top + r.height / 2 : innerHeight * .46).toFixed(0) + 'px');
  };
  addEventListener('resize', where); addEventListener('hashchange', () => setTimeout(where, 400));

  let last = performance.now(), tick = 0;
  const frame = now => {
    requestAnimationFrame(frame);
    if (D.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (!window.RonPost) ownBass(now, dt);
    pulse *= Math.exp(-dt / .17);
    const p = +pulse.toFixed(2);
    if (p !== shownP) { shownP = p; root.style.setProperty('--pulse', p); }
    if ((tick++ & 15) === 0) where();
  };
  where(); requestAnimationFrame(frame);
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(where);
  setTimeout(where, 600); setTimeout(where, 1800);
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
