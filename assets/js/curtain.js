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
    cover: 470,          // ms que tarda la placa en cubrir
    hold: 330,           // ms con todo cubierto (aquí se hace el cambio)
    exit: 540,           // ms que tarda la placa en irse
    slant: 0.15,         // inclinación de los bordes (fracción del alto)
    files: { base: 'tex-plastic.webp', chain: 'ov-chains.webp', dust: 'ov-dust.webp', crack: 'ov-crack.webp', halftone: 'ov-halftone.webp', logo: 'logo-chrome.webp' }
  };
  const SWEEP = 'cubic-bezier(.77,0,.18,1)', OUT = 'cubic-bezier(.16,1,.3,1)';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fin = a => a.finished.catch(() => {});
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cache = {};
  const preload = f => cache[f] || (cache[f] = new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = () => r(i); i.src = BASE + f; }));

  let el, sheet, chain, dust, mark, logo, nameEl, subEl, rule, flash, busy = false, queued = null;

  function build() {
    if (el) return;
    el = D.createElement('div'); el.id = 'curtain'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="cu-sheet"><div class="cu-body">' +
        '<i class="cu-base"></i><i class="cu-glow"></i><i class="cu-lay cu-chain"></i><i class="cu-lay cu-dust"></i><i class="cu-crack"></i>' +
        '<i class="cu-edge cu-el"></i><i class="cu-edge cu-er"></i>' +
      '</div><i class="cu-ln cu-l"></i><i class="cu-ln cu-r"></i></div>' +
      '<i class="cu-flash"></i>' +
      '<div class="cu-mark"><img class="cu-logo" alt="" decoding="async"><b class="cu-name"></b><i class="cu-rule"></i><small class="cu-sub"></small></div>';
    D.body.appendChild(el);
    const q = s => el.querySelector(s);
    sheet = q('.cu-sheet'); chain = q('.cu-chain'); dust = q('.cu-dust'); flash = q('.cu-flash');
    mark = q('.cu-mark'); logo = q('.cu-logo'); nameEl = q('.cu-name'); subEl = q('.cu-sub'); rule = q('.cu-rule');
    const F = CFG.files, u = f => `url("${BASE + f}")`;
    logo.src = BASE + F.logo;
    el.style.setProperty('--b', u(F.base)); el.style.setProperty('--ch', u(F.chain)); el.style.setProperty('--du', u(F.dust));
    el.style.setProperty('--cr', u(F.crack)); el.style.setProperty('--ht', u(F.halftone));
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
    el.style.setProperty('--sl', Math.round(Math.max(40, (bot - T) * CFG.slant)) + 'px');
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
      const cover = A(sheet, [{ transform: X(100) }, { transform: X(0) }], { duration: CFG.cover, easing: SWEEP });
      A(chain, [{ transform: X(20) }, { transform: X(-20) }], { duration: T, easing: 'linear' });
      A(dust, [{ transform: X(-9) }, { transform: X(9) }], { duration: T, easing: 'linear' });
      // 2 · marca: logo cromado, nombre y una línea del color del beat
      const m0 = CFG.cover * 0.62;
      A(logo, [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 560, delay: m0, easing: OUT });
      [...nameEl.children].forEach((s, i) => A(s, [{ opacity: 0, transform: 'translate3d(0,.45em,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 440, delay: m0 + 160 + i * 18, easing: OUT }));
      A(rule, [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], { duration: 520, delay: m0 + 220, easing: OUT });
      A(subEl, [{ opacity: 0 }, { opacity: 0.8 }], { duration: 380, delay: m0 + 330 });
      // 3 · destello breve al cerrar (corte de edición)
      A(flash, [{ opacity: 0 }, { opacity: 0.5, offset: 0.3 }, { opacity: 0 }], { duration: 340, delay: CFG.cover - 90, easing: 'ease-out' });
      await fin(cover);                                      // todo cubierto

      // 4 · aquí se cambia la pantalla de verdad: nadie lo ve
      let run = swap; if (queued) { run = queued.swap; queued = null; }
      let ready; try { ready = run(); } catch (e) { console.warn('[curtain]', e); }
      await Promise.race([Promise.resolve(ready).catch(() => {}), wait(900)]);
      await wait(CFG.hold);

      // 5 · la placa sigue hacia la izquierda y deja ver el beat nuevo
      root.classList.remove('cu-run');
      const outs = [];
      outs.push(A(sheet, [{ transform: X(0) }, { transform: X(-100) }], { duration: CFG.exit, easing: SWEEP }));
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
