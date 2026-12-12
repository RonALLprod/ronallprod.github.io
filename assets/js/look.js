/* V89 · capa visual barata: el desenfoque se hornea una vez por portada (canvas pequeño escalado),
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
  el('rf-gr', rfx); const fl = el('rf-fl', rfx); 
  

  const art = $('#art'), img = $('#cimg'), artw = $('.art-w'), hero = $('#v-home .hero') || root;
  let g1, g2;
  if (art && img && artw) {
    root.classList.add('pf');
    const fx = el('pf-fx'); art.insertBefore(fx, art.firstChild);
    g2 = el('pf-g2', fx); g1 = el('pf-g1', fx); el('pf-sh', fx);
    const clip = el('pf-clip'); art.insertBefore(clip, img.parentNode === art ? img : null); clip.appendChild(img);
    el('pf-bloom', art); 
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
        for (const [f, al] of [[4, .7], [12, .5]]) { x2.globalAlpha = al; x2.filter = `blur(${f}px)`; x2.drawImage(s0, 32, 32, 96, 96); }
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

  /* rojo: se marca para que brille en rojo */
  const red = c => { const m = c.match(/[\d.]+/g); return m && m[0] > 100 && m[1] < 90 && m[2] < 90 && (m[3] === undefined || m[3] > .15); };
  const tag = () => D.querySelectorAll('button,a,.cnt,.bc-ty').forEach(e => { const c = getComputedStyle(e); if (red(c.backgroundColor) || (c.borderTopWidth !== '0px' && red(c.borderTopColor))) e.classList.add('isred'); });
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(tag, 400); }).observe(D.body, { childList: true, subtree: true }); setTimeout(tag, 600);
  const where = () => { const r = art && art.offsetParent ? art.getBoundingClientRect() : null; rfx.style.setProperty('--ax', (r ? r.left + r.width / 2 : innerWidth * .7) + 'px'); rfx.style.setProperty('--ay', (r ? r.top + r.height / 2 : innerHeight * .46) + 'px'); };
  addEventListener('resize', where); addEventListener('hashchange', () => setTimeout(where, 400)); setTimeout(where, 700);
  /* 808: un solo golpe limpio y corto */
  const buf = new Float32Array(1024); let avg = 0, last = 0;
  const punch = (e, k) => e && e.animate([{ scale: 1 + k, filter: 'brightness(1.14)' }, { scale: 1, filter: 'brightness(1)' }], { duration: 260, easing: 'cubic-bezier(.15,.8,.25,1)' });
  const loop = now => {
    requestAnimationFrame(loop);
    const au = window.RON && RON.P && RON.P.audio, an = au && au._ron && au._ron.detectors && au._ron.detectors.sub.analyser;
    if (!an || au.paused || D.hidden) return;
    an.getFloatTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const v = Math.sqrt(sum / buf.length);
    if (v > .08 && v > avg * 1.35 && now - last > 220) { last = now; punch(art, .035); punch($('#ttl'), .025); punch(rfx, .03); }
    avg += (v - avg) * .08;
  };
  requestAnimationFrame(loop);

  /* entradas escalonadas: al cambiar de sección y al hacer scroll */
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const SEL = '.info>*,.art-w,.sec-h,.sec-top,#grid .bc,#more>*,.lic,.buy,.ldet,#v-privado .wrap>*,#v-contacto .wrap>*';
  let n = 0, reset = 0;
  const io = new IntersectionObserver(es => es.forEach(x => {
    if (!x.isIntersecting) return;
    io.unobserve(x.target);
    x.target.animate([{ opacity: 0, translate: '0 34px', filter: 'blur(6px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0)' }],
      { duration: 700, delay: Math.min(n++, 9) * 65, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    clearTimeout(reset); reset = setTimeout(() => n = 0, 120);
  }), { threshold: .08 });
  const seen = new WeakSet();
  const watch = () => D.querySelectorAll(SEL).forEach(e => { if (!seen.has(e)) { seen.add(e); io.observe(e); } });
  watch(); new MutationObserver(watch).observe(D.body, { childList: true, subtree: true });
  D.querySelectorAll('[id^="v-"]').forEach(v => { let was = v.classList.contains('active');
    new MutationObserver(() => { const is = v.classList.contains('active'); if (is && !was) v.querySelectorAll(SEL).forEach(e => { io.unobserve(e); io.observe(e); }); was = is; }).observe(v, { attributes: true, attributeFilter: ['class'] }); });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
