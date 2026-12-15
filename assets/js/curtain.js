/* RONALL · transición entre beats
   Una placa de plástico oscuro con las texturas de la marca (plástico, cadenas, polvo, marco agrietado, trama de puntos
   en los bordes) barre el contenido de derecha a izquierda con paralaje entre capas. Con todo cubierto aparece el logo
   cromado + el nombre del beat y se hace el cambio de verdad (portada, título, datos, fondo, acento); después la placa
   sigue hacia la izquierda y deja ver el beat nuevo. Cubre solo el área de contenido (no la barra izquierda ni el
   reproductor/dock). Solo transform/opacity (Web Animations API → compositor): no se traba aunque el hilo principal
   esté ocupado. Tiempos y archivos: objeto CFG (recursos en assets/img/brand/). */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const BASE = new URL((root.dataset.root || '') + 'assets/img/brand/', D.baseURI).href;
  const CFG = {
    cover: 380,          // ms que tarda la placa en cubrir
    hold: 220,           // ms con todo cubierto (aquí se hace el cambio)
    exit: 460,           // ms que tarda la placa en irse
    slant: 0.15,         // inclinación de los bordes (fracción del alto)
    files: { chain: 'ov-chains.webp', logo: 'logo-chrome.webp' }
  };
  const SWEEP = 'cubic-bezier(.77,0,.18,1)', OUT = 'cubic-bezier(.16,1,.3,1)';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fin = a => a.finished.catch(() => {});
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cache = {};
  const preload = f => cache[f] || (cache[f] = new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = () => r(i); i.src = BASE + f; }));

  let el, sheet, back, trails, mark, logo, nameEl, subEl, rule, busy = false, queued = null;

  function build() {
    if (el) return;
    el = D.createElement('div'); el.id = 'curtain'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="cu-sheet cu-s0"><i class="cu-trail"></i></div><div class="cu-sheet"><i class="cu-tex"></i><i class="cu-trail"></i><i class="cu-edge"></i></div>' +
      '<div class="cu-mark"><img class="cu-logo" alt="" decoding="async"><b class="cu-name"></b><i class="cu-rule"></i><small class="cu-sub"></small></div>';
    D.body.appendChild(el);
    const q = s => el.querySelector(s);
    trails = el.querySelectorAll('.cu-trail'); sheet = q('.cu-sheet:not(.cu-s0)'); back = q('.cu-s0'); mark = q('.cu-mark'); logo = q('.cu-logo'); nameEl = q('.cu-name'); subEl = q('.cu-sub'); rule = q('.cu-rule');
    logo.src = BASE + CFG.files.logo;
    el.style.setProperty('--ch', `url("${BASE + CFG.files.chain}")`);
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

  async function play(info, swap) {
    if (busy) { queued = { info, swap }; return; }       // clics seguidos: manda el último cuando todo esté cubierto
    busy = true;
    const anims = []; let done = false;
    const A = (node, kf, opt) => { const a = node.animate(kf, Object.assign({ fill: 'both' }, opt)); anims.push(a); return a; };
    const cleanup = () => {
      if (done) return; done = true;
      anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      if (el) el.classList.remove('on'); root.classList.remove('cu-run'); busy = false;
      if (queued) { const q = queued; queued = null; play(q.info, q.swap); }
    };
    const guard = setTimeout(cleanup, 7000);
    try {
      build(); measure();
      const name = String(info.name || '').toUpperCase();
      nameEl.innerHTML = [...name].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
      subEl.textContent = info.sub || '';
      el.classList.add('on'); root.classList.add('cu-run');
      [info.cover, info.thumb].filter(Boolean).forEach(u => { const i = new Image(); i.src = u; if (i.decode) i.decode().catch(() => {}); });   // la portada nueva se decodifica mientras cubre
      Object.values(CFG.files).forEach(preload);

      const T = CFG.cover + CFG.hold + CFG.exit, X = p => `translate3d(${p}%,0,0)`;
      // 1 · la placa cubre; las capas internas van a otras velocidades (paralaje) durante todo el recorrido
      const SK = p => `translate3d(${p}%,0,0) skewX(-7deg)`;
      A(back, [{ transform: SK(105) }, { transform: SK(0) }], { duration: CFG.cover, easing: SWEEP });
      const BL = (n, d, dl) => A(n, [{ filter: 'blur(0px)' }, { filter: 'blur(' + n.dataset.bl + 'px)', offset: .35 }, { filter: 'blur(0px)' }], { duration: d, delay: dl, easing: 'linear' });
      back.dataset.bl = 10; BL(back, CFG.cover + 90, 0);
      trails.forEach(t => A(t, [{ transform: 'scaleX(.2)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: .4 }, { transform: 'scaleX(.15)', opacity: 0 }], { duration: CFG.cover + 120, easing: 'linear' }));
      const cover = A(sheet, [{ transform: SK(105) }, { transform: SK(0) }], { duration: CFG.cover, delay: 90, easing: SWEEP });
      // 2 · marca: logo cromado, nombre y una línea del color del beat
      const m0 = CFG.cover * 0.62;
      A(logo, [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 560, delay: m0, easing: OUT });
      [...nameEl.children].forEach((s, i) => A(s, [{ opacity: 0, transform: 'translate3d(0,.45em,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 440, delay: m0 + 160 + i * 18, easing: OUT }));
      A(rule, [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], { duration: 520, delay: m0 + 220, easing: OUT });
      A(subEl, [{ opacity: 0 }, { opacity: 0.8 }], { duration: 380, delay: m0 + 330 });
      await fin(cover);                                      // todo cubierto

      // 4 · aquí se cambia la pantalla de verdad: nadie lo ve
      let run = swap; if (queued) { run = queued.swap; queued = null; }
      let ready; try { ready = run(); } catch (e) { console.warn('[curtain]', e); }
      await Promise.race([Promise.resolve(ready).catch(() => {}), wait(900)]);
      await wait(CFG.hold);

      // 5 · la placa sigue hacia la izquierda y deja ver el beat nuevo
      root.classList.remove('cu-run');
      const outs = [];
      back.dataset.bl = 10; BL(back, CFG.exit + 90, 0);
      trails.forEach(t => A(t, [{ transform: 'scaleX(.2)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: .4 }, { transform: 'scaleX(.15)', opacity: 0 }], { duration: CFG.exit + 120, easing: 'linear' }));
      outs.push(A(sheet, [{ transform: SK(0) }, { transform: SK(-108) }], { duration: CFG.exit, easing: SWEEP }));
      outs.push(A(back, [{ transform: SK(0) }, { transform: SK(-108) }], { duration: CFG.exit, delay: 90, easing: SWEEP }));
      outs.push(A(mark, [{ opacity: 1, transform: 'translate3d(0,0,0)' }, { opacity: 0, transform: 'translate3d(-5%,0,0)' }], { duration: CFG.exit * 0.5, easing: 'cubic-bezier(.5,0,.9,.4)' }));
      await Promise.all(outs.map(fin));
    } catch (e) { console.warn('[curtain]', e); try { swap(); } catch (e2) {} }
    clearTimeout(guard); cleanup();
  }

  const ok = () => !!(D.body && Element.prototype.animate) && !D.hidden && !root.classList.contains('rm') && !(window.FX && FX.reduce);
  window.CURT = { play, ok, CFG };

  addEventListener('load', () => setTimeout(() => {
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
    Object.values(CFG.files).forEach(preload);
  }, 2500), { once: true });
})();
