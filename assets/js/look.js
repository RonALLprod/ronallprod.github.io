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
      const dark = bake(img, 900, 'grayscale(.93) contrast(1.35) brightness(.6)', .34);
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
  /* cámara viva + shake 808: ataque instantáneo, frenada larga, desenfoque en la dirección del golpe */
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  D.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="mb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>');
  const mb = $('#mb feGaussianBlur');
  let buf, avg = 0, prev = 0, last = 0, amp = 0, hitAt = 0, dx = 0, dy = 1, spin = 1, px = 0, py = 0;
  const kick = k => {
    const a = Math.random() * 6.283; dx = Math.cos(a); dy = Math.sin(a); spin = Math.random() < .5 ? -1 : 1;
    amp = Math.min(1.3, k); hitAt = performance.now();
  };
  addEventListener('look:kick', () => kick(1));
  const loop = now => {
    requestAnimationFrame(loop);
    if (D.hidden || calm) return;
    const au = window.RON && RON.P && RON.P.audio, an = au && au._ron && au._ron.detectors && au._ron.detectors.sub.analyser;
    if (an && !au.paused) {
      if (!buf || buf.length !== an.fftSize) buf = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(buf);
      let sum = 0; const from = Math.max(0, buf.length - 384);
      for (let i = from; i < buf.length; i++) sum += buf[i] * buf[i];
      const v = Math.sqrt(sum / (buf.length - from));
      if (v > .05 && v > avg * 1.25 && v > prev * 1.05 && now - last > 170) { last = now; kick(.7 + (v - avg) * 2.5); }
      prev = v; avg += (v - avg) * .06;
    }
    const t = now / 1000, age = (now - hitAt) / 1000, env = amp * Math.exp(-age / .2), W = Math.min(1, innerWidth / 1100);
    const wave = Math.cos(age * 52), side = Math.sin(age * 37);
    const x = (dx * wave - dy * side * .45) * env * 75 * W, y = (dy * wave + dx * side * .45) * env * 75 * W, r = spin * wave * env * 3.2;
    const vx = Math.min(16, Math.abs(x - px) * .35), vy = Math.min(16, Math.abs(y - py) * .35); px = x; py = y;
    const blurOn = env > .12;
    mb.setAttribute('stdDeviation', blurOn ? `${vx.toFixed(1)} ${vy.toFixed(1)}` : '0 0');
    /* deriva de cámara, distinta por capa (profundidad) */
    const cx = Math.sin(t * .53) + Math.sin(t * .91 + 2) * .5, cy = Math.cos(t * .47) + Math.sin(t * 1.13) * .5, cr = Math.sin(t * .37);
    const set = (el, drift, shake, zoom, blur) => {
      if (!el) return;
      el.style.translate = `${(cx * drift * W + x * shake).toFixed(1)}px ${(cy * drift * W + y * shake).toFixed(1)}px`;
      el.style.rotate = `${(cr * drift * .045 + r * shake).toFixed(2)}deg`;
      if (zoom) el.style.scale = (1 + env * zoom).toFixed(4);
      if (blur) el.style.filter = blurOn ? 'url(#mb)' : '';
    };
    set(D.querySelector('[id^="v-"].active'), 4, .55, 0, false);
    set(artw, 17, .65, .07, true);
    set($('#v-home .info'), -10, .4, .03, false);
    set($('#ttl'), 7, .35, .09, true);
    set(rfx, -14, .5, .09, false);
    set($('.rail'), 2.5, .18, 0, false);
    set($('.mini .in'), 3, .2, 0, false);
  };
  requestAnimationFrame(loop);

  /* movimiento base: cada elemento flota con su propio ritmo, dirección y giro */
  const FL = '.info .kicker,#ttl,#meta>*,#tgs>*,.acts>*,.sec-h,.sec-top .lnk,#grid .bc,.lic,.buy,.ldet,.rail a,.rail button,.brand,.tk,.ctl,.vl,.chip,#v-catalogo input,#v-privado .wrap>*,#v-contacto .wrap>*,[id^="v-"] h1,[id^="v-"] h2,[id^="v-"] p';
  const floated = new WeakSet(), rnd = (a, b) => a + Math.random() * (b - a), sg = () => Math.random() < .5 ? -1 : 1;
  const float = () => D.querySelectorAll(FL).forEach(e => {
    if (calm || floated.has(e)) return; floated.add(e);
    const small = e.matches('a,button,input,.ctl,.vl,.tk'), ax = small ? 5 : 16, ay = small ? 7 : 20, r = small ? 1 : 2.4;
    const k = () => ({ translate: `${sg() * rnd(1, ax)}px ${sg() * rnd(2, ay)}px`, rotate: `${sg() * rnd(.1, r)}deg` });
    e.animate([{ translate: '0 0', rotate: '0deg' }, k(), k(), k(), { translate: '0 0', rotate: '0deg' }],
      { duration: rnd(4200, 7500), delay: -rnd(0, 6000), iterations: Infinity, easing: 'ease-in-out', composite: 'add' });
  });
  float(); new MutationObserver(float).observe(D.body, { childList: true, subtree: true });

  /* contenedores: balanceo más amplio y lento */
  const boxes = new WeakSet();
  const sway = () => D.querySelectorAll('.info,.rail,.mini,.marq,.mq,#comprar>*,#moreS,#lics,#grid,.sec-top,footer,.foot,#v-privado .wrap,#v-contacto .wrap,.rail svg,.acts svg,.ctl svg,#grid .bc img').forEach(e => {
    if (calm || boxes.has(e)) return; boxes.add(e);
    const big = !e.matches('.rail,.mini,svg'), img = e.matches('img');
    const k = () => img ? { translate: `${rnd(-7, 7)}px ${rnd(-7, 7)}px`, scale: rnd(1.06, 1.13) }
      : { translate: `${rnd(-1, 1) * (big ? 22 : 7)}px ${rnd(-1, 1) * (big ? 26 : 9)}px`, rotate: `${rnd(-1, 1) * (e.matches('svg') ? 8 : .5)}deg` };
    const rest = { translate: '0 0', rotate: '0deg', scale: 1 };
    e.animate([rest, k(), k(), k(), rest], { duration: rnd(7000, 13000), delay: -rnd(0, 7000), iterations: Infinity, easing: 'ease-in-out', composite: img ? 'replace' : 'add' });
  });
  sway(); new MutationObserver(sway).observe(D.body, { childList: true, subtree: true });

  /* fondo: deriva aleatoria suave, siempre cubriendo la pantalla */
  if (!calm) [A, B].forEach(e => {
    const k = () => ({ translate: `${rnd(-2.5, 2.5)}% ${rnd(-2.5, 2.5)}%`, scale: rnd(1.08, 1.16), rotate: `${rnd(-1.2, 1.2)}deg` });
    const first = k();
    e.animate([first, k(), k(), k(), k(), first], { duration: rnd(38000, 52000), iterations: Infinity, easing: 'ease-in-out' });
  });

  /* títulos: entran letra por letra y quedan en ola */
  const titles = () => D.querySelectorAll('#ttl,[id^="v-"] h1,.sec-h').forEach(h => {
    if (calm || h.querySelector('.ch') || !h.textContent.trim()) return;
    h.setAttribute('aria-label', h.textContent.trim());
    const walk = D.createTreeWalker(h, NodeFilter.SHOW_TEXT), nodes = []; let t; while ((t = walk.nextNode())) nodes.push(t);
    let i = 0;
    nodes.forEach(node => {
      const frag = D.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(word => {
        if (!word.trim()) return frag.append(word);
        const w = D.createElement('span'); w.className = 'wd'; w.setAttribute('aria-hidden', 'true');
        for (const c of word) {
          const l = D.createElement('span'); l.className = 'ch'; l.textContent = c; w.append(l);
          l.animate([{ opacity: 0, translate: '0 1.4em', rotate: `${rnd(-55, 55)}deg`, scale: '.5 1.8' }, { opacity: 1, translate: '0 0', rotate: '0deg', scale: '1 1' }], { duration: 750, delay: i * 45, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' });
          l.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '0 -.2em', rotate: `${sg() * 7}deg`, scale: '.96 1.12' }, { translate: '0 0', rotate: '0deg' }], { duration: 2800, delay: 1200 + i * 110, iterations: Infinity, easing: 'ease-in-out', composite: 'add' });
          i++;
        }
        frag.append(w);
      });
      node.replaceWith(frag);
    });
  });
  titles(); new MutationObserver(titles).observe(D.body, { childList: true, subtree: true });

  /* entradas escalonadas: al cambiar de sección y al hacer scroll */
  if (root.classList.contains('rm')) return;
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
