/* RONALL · telón de transición entre beats
   Cubre el área de contenido (no toca la barra izquierda ni los paneles de abajo), hace el cambio detrás y se abre.
   Todo se anima con transform/opacity (Web Animations API → compositor): aunque el hilo principal se ocupe con
   la decodificación de la portada o las texturas, el telón no se traba y el trabajo pesado queda oculto.
   Para cambiar recursos o tiempos: solo el objeto CFG de abajo (los archivos están en assets/img/brand/). */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const BASE = (root.dataset.root || '') + 'assets/img/brand/';
  const CFG = {
    slats: 7,            // franjas del telón
    close: 430,          // ms que tarda cada franja en bajar
    stagger: 34,         // desfase entre franjas
    hold: 340,           // ms con todo cubierto (aquí se hace el cambio)
    open: 470,           // ms que tarda cada franja en irse
    textures: ['tex-plastic.webp', 'tex-chains.webp', 'tex-halftone.webp', 'tex-streaks.webp'],
    logo: 'logo-chrome.webp', frog: 'frog-line.webp', pendant: 'pendant.webp', scratch: 'tex-scratch.webp'
  };
  const IN = 'cubic-bezier(.7,0,.2,1)', OUT = 'cubic-bezier(.16,1,.3,1)', OPEN = 'cubic-bezier(.65,0,.25,1)';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fin = a => a.finished.catch(() => {});
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cache = {};
  const preload = f => cache[f] || (cache[f] = new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = () => r(i); i.src = BASE + f; }));

  let el, stage, slats, bgEl, scEl, lines, frog, logo, nameEl, subEl, busy = false, queued = null, lastTex = -1;

  function build() {
    if (el) return;
    el = D.createElement('div'); el.id = 'curtain'; el.setAttribute('aria-hidden', 'true');
    let h = '<div class="cu-st">';
    for (let i = 0; i < CFG.slats; i++) h += `<i class="cu-s" style="--k:${(i / (CFG.slats - 1)).toFixed(3)}"></i>`;
    h += '</div><div class="cu-bg"></div><div class="cu-sc"></div><i class="cu-ln"></i><i class="cu-ln"></i><i class="cu-ln"></i>' +
      '<div class="cu-mark"><img class="cu-frog" alt="" decoding="async"><img class="cu-logo" alt="" decoding="async"><b class="cu-name"></b><small class="cu-sub"></small></div>';
    el.innerHTML = h; D.body.appendChild(el);
    stage = el.querySelector('.cu-st'); slats = [...el.querySelectorAll('.cu-s')]; bgEl = el.querySelector('.cu-bg'); scEl = el.querySelector('.cu-sc');
    lines = [...el.querySelectorAll('.cu-ln')]; frog = el.querySelector('.cu-frog'); logo = el.querySelector('.cu-logo');
    nameEl = el.querySelector('.cu-name'); subEl = el.querySelector('.cu-sub');
    frog.src = BASE + CFG.frog; logo.src = BASE + CFG.logo;
    el.style.setProperty('--pend', `url("${BASE + CFG.pendant}")`); el.style.setProperty('--scr', `url("${BASE + CFG.scratch}")`);
  }

  /* área libre: todo menos la barra izquierda (o la superior en móvil) y los paneles de abajo (reproductor y dock) */
  function measure() {
    const vw = innerWidth, vh = innerHeight; let L = 0, T = 0, bot = vh;
    const rail = D.querySelector('.rail');
    if (rail) { const r = rail.getBoundingClientRect(); if (r.width > 0 && r.height > 0) { if (r.height > vh * 0.5 && r.width < vw * 0.5) L = Math.round(r.right); else if (r.top < vh * 0.3) T = Math.round(r.bottom); } }
    for (const e of [D.querySelector('.mini'), D.getElementById('dock')]) {
      if (!e) continue; const r = e.getBoundingClientRect();
      if (r.height > 0 && r.top > vh * 0.4 && r.bottom > 0 && getComputedStyle(e).display !== 'none') bot = Math.min(bot, Math.round(r.top));
    }
    el.style.left = L + 'px'; el.style.top = T + 'px'; el.style.right = '0px'; el.style.bottom = Math.max(0, vh - bot) + 'px';
  }

  function pickTex() { let i; do { i = Math.floor(Math.random() * CFG.textures.length); } while (i === lastTex && CFG.textures.length > 1); lastTex = i; return CFG.textures[i]; }

  async function play(info, swap) {
    if (busy) { queued = { info, swap }; return; }       // clics seguidos: manda el último cuando todo esté cubierto
    busy = true;
    const anims = [];
    const A = (node, kf, opt) => { const a = node.animate(kf, Object.assign({ fill: 'both' }, opt)); anims.push(a); return a; };
    let done = false;
    const cleanup = () => {
      if (done) return; done = true;
      anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      if (el) el.classList.remove('on'); root.classList.remove('cu-run'); busy = false;
      if (queued) { const q = queued; queued = null; play(q.info, q.swap); }
    };
    const guard = setTimeout(cleanup, 7000);
    try {
      build(); measure();
      const tex = pickTex(); stage.style.setProperty('--tx', `url("${BASE + tex}")`);
      const name = String(info.name || '').toUpperCase();
      nameEl.innerHTML = [...name].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
      subEl.textContent = info.sub || '';
      el.classList.add('on'); root.classList.add('cu-run');
      // la portada nueva se descarga y decodifica mientras cae el telón
      [info.cover, info.thumb].filter(Boolean).forEach(u => { const i = new Image(); i.src = u; if (i.decode) i.decode().catch(() => {}); });
      preload(tex); preload(CFG.logo);

      const Z = 'translate3d(0,-101%,0)', Y = 'translate3d(0,0,0)', B = 'translate3d(0,101%,0)', n = slats.length;
      const closing = slats.map((s, i) => A(s, [{ transform: Z }, { transform: Y }], { duration: CFG.close, delay: i * CFG.stagger, easing: IN }));
      A(bgEl, [{ opacity: 0, transform: 'scale(1.22)' }, { opacity: 0.5, transform: 'scale(1)' }], { duration: 950, delay: 220, easing: OUT });
      A(scEl, [{ opacity: 0, transform: 'translate3d(0,0,0)' }, { opacity: 0.5, transform: 'translate3d(-36px,26px,0)' }], { duration: 1300, delay: 100, easing: 'linear' });
      lines.forEach((ln, i) => A(ln, [{ opacity: 0, transform: 'translate3d(115%,0,0)' }, { opacity: 0.95, offset: 0.2 }, { opacity: 0, transform: 'translate3d(-115%,0,0)' }], { duration: 640, delay: 230 + i * 90, easing: 'cubic-bezier(.3,0,.1,1)' }));
      A(logo, [{ opacity: 0, transform: 'scale(1.28)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 640, delay: 300, easing: OUT });
      A(frog, [{ opacity: 0, transform: 'translate3d(0,16px,0)' }, { opacity: 0.9, transform: 'translate3d(0,0,0)' }], { duration: 520, delay: 400, easing: OUT });
      [...nameEl.children].forEach((s, i) => A(s, [{ opacity: 0, transform: 'translate3d(0,.6em,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 480, delay: 470 + i * 22, easing: OUT }));
      A(subEl, [{ opacity: 0 }, { opacity: 0.8 }], { duration: 420, delay: 640 });
      await Promise.all(closing.map(fin));                // todo cubierto

      // aquí se cambia la pantalla de verdad (portada, título, datos, fondo, acento): nadie lo ve
      let run = swap; if (queued) { run = queued.swap; queued = null; }
      let ready; try { ready = run(); } catch (e) { console.warn('[curtain]', e); }
      await Promise.race([Promise.resolve(ready).catch(() => {}), wait(900)]);
      await wait(CFG.hold);

      // se abre: el glow vuelve ya, la marca se retira y las franjas salen en sentido contrario
      root.classList.remove('cu-run');
      const outs = [];
      outs.push(A(logo, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 380, easing: 'cubic-bezier(.5,0,.8,.3)' }));
      outs.push(A(frog, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 300 }));
      outs.push(A(nameEl, [{ opacity: 1, transform: 'translate3d(0,0,0)' }, { opacity: 0, transform: 'translate3d(0,-14px,0)' }], { duration: 320 }));
      outs.push(A(subEl, [{ opacity: 0.8 }, { opacity: 0 }], { duration: 260 }));
      outs.push(A(bgEl, [{ opacity: 0.5 }, { opacity: 0 }], { duration: 520, delay: 80 }));
      outs.push(A(scEl, [{ opacity: 0.5 }, { opacity: 0 }], { duration: 520, delay: 80 }));
      slats.forEach((s, i) => outs.push(A(s, [{ transform: Y }, { transform: B }], { duration: CFG.open, delay: 120 + (n - 1 - i) * CFG.stagger, easing: OPEN })));
      await Promise.all(outs.map(fin));
    } catch (e) { console.warn('[curtain]', e); try { swap(); } catch (e2) {} }
    clearTimeout(guard); cleanup();
  }

  const ok = () => !!(D.body && Element.prototype.animate) && !D.hidden && !root.classList.contains('rm') && !(window.FX && FX.reduce);
  window.CURT = { play, ok, CFG };

  // precarga de recursos de la marca cuando la página ya terminó de cargar (para que el primer telón no espere red)
  addEventListener('load', () => setTimeout(() => {
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
    [CFG.logo, CFG.frog, CFG.pendant, CFG.scratch, ...CFG.textures].forEach(preload);
  }, 2500), { once: true });
})();
