/* RONALL · telón entre beats
   Todo se oscurece rápido, pasa la animación del logo (video con croma ya keyeado a máscara: blanco = luz, negro = nada,
   se mezcla con "screen" así que el halo suma luz real sobre lo oscuro), con todo cubierto se hace el cambio de verdad
   (portada, título, datos, fondo, acento) y la pantalla se vuelve a aclarar mientras el logo sale.
   Archivos: assets/video/telon.webm|mp4 (máscara 1280x960). Tiempos: objeto CFG (ajustables).
   Si el video no carga o el navegador no lo deja reproducir, hace solo el oscurecer/aclarar (sin logo). */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const BASE = new URL((root.dataset.root || '') + 'assets/video/', D.baseURI).href;
  const CFG = {
    rate: 1,          // el video ya viene a velocidad final (1,77 s, 60 fps): sin playbackRate, que era lo que lo hacía saltar
    dark: 0.96,       // opacidad del oscurecido (1 = negro total)
    darkIn: 190,      // ms en oscurecer
    lightAt: 1.02,    // segundo del video en que empieza a aclarar: el logo ya va de salida y termina de salir con la pantalla clara
    lightOut: 420,    // ms en aclarar
    swapMax: 900      // ms máximos esperando a que el beat nuevo esté listo
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fin = a => a.finished.catch(() => {});
  let veil, vid, ready = false, failed = false, busy = false, queued = null;

  function build() {
    if (veil) return;
    veil = D.createElement('div'); veil.id = 'curtain-veil'; veil.setAttribute('aria-hidden', 'true');
    vid = D.createElement('video'); vid.id = 'curtain-vid'; vid.setAttribute('aria-hidden', 'true'); vid.tabIndex = -1;
    vid.muted = true; vid.defaultMuted = true; vid.playsInline = true; vid.preload = 'auto'; vid.disablePictureInPicture = true; vid.setAttribute('muted', '');
    for (const [f, t] of [['telon2.webm', 'video/webm; codecs="vp9"'], ['telon2.mp4', 'video/mp4']]) {
      const s = D.createElement('source'); s.src = BASE + f; s.type = t; vid.appendChild(s);
    }
    vid.addEventListener('canplaythrough', () => { ready = true; }, { once: true });
    vid.addEventListener('loadeddata', () => { try { vid.currentTime = 0.001; } catch (e) {} }, { once: true });
    vid.addEventListener('error', () => { failed = true; }, true);
    D.body.append(veil, vid);
    try { vid.load(); } catch (e) {}
  }

  const untilTime = (t, rate) => new Promise(res => {
    const limit = performance.now() + (t / rate) * 1000 + 1500;
    const tick = () => { if (vid.ended || vid.currentTime >= t || performance.now() > limit) res(); else requestAnimationFrame(tick); };
    tick();
  });

  async function play(info, swap) {
    if (busy) { queued = { info, swap }; return; }        // clics seguidos: manda el último cuando todo esté cubierto
    busy = true;
    const anims = []; let done = false;
    const A = (el, kf, opt) => { const a = el.animate(kf, Object.assign({ fill: 'both' }, opt)); anims.push(a); return a; };
    const cleanup = () => {
      if (done) return; done = true;
      anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      try { vid.pause(); vid.currentTime = 0; } catch (e) {}
      vid.classList.remove('on'); veil.classList.remove('on'); root.classList.remove('cu-run'); busy = false;
      if (queued) { const q = queued; queued = null; play(q.info, q.swap); }
    };
    const guard = setTimeout(cleanup, 8000);
    try {
      build();
      if (!ready && !failed) await Promise.race([new Promise(res => vid.addEventListener('canplay', res, { once: true })), wait(450)]);
      let withLogo = !failed && vid.readyState >= 3;
      veil.classList.add('on'); root.classList.add('cu-run');
      if (withLogo) {
        try { vid.currentTime = 0; vid.playbackRate = CFG.rate; vid.classList.add('on'); const p = vid.play(); if (p && p.catch) await p.catch(() => { withLogo = false; vid.classList.remove('on'); }); }
        catch (e) { withLogo = false; vid.classList.remove('on'); }
      }
      if (withLogo && vid.requestVideoFrameCallback) await Promise.race([new Promise(res => vid.requestVideoFrameCallback(res)), wait(220)]);
      // 1 · todo se oscurece
      await fin(A(veil, [{ opacity: 0 }, { opacity: CFG.dark }], { duration: CFG.darkIn, easing: 'cubic-bezier(.4,0,.2,1)' }));
      // 2 · con todo cubierto se cambia la pantalla de verdad: nadie lo ve
      let run = swap; if (queued) { run = queued.swap; queued = null; }
      let rdy; try { rdy = run(); } catch (e) { console.warn('[curtain]', e); }
      await Promise.race([Promise.resolve(rdy).catch(() => {}), wait(CFG.swapMax)]);
      // 3 · el logo hace su recorrido; cuando va de salida la pantalla se aclara
      if (withLogo) await untilTime(CFG.lightAt, CFG.rate); else await wait(160);
      await fin(A(veil, [{ opacity: CFG.dark }, { opacity: 0 }], { duration: CFG.lightOut, easing: 'cubic-bezier(.3,0,.2,1)' }));
      if (withLogo && !vid.ended) await new Promise(res => { const t = setTimeout(res, 1500); vid.addEventListener('ended', () => { clearTimeout(t); res(); }, { once: true }); });
    } catch (e) { console.warn('[curtain]', e); try { swap(); } catch (e2) {} }
    clearTimeout(guard); cleanup();
  }

  const ok = () => !!(D.body && Element.prototype.animate) && !D.hidden && !root.classList.contains('rm') && !(window.FX && FX.reduce);
  window.CURT = { play, ok, CFG };

  // el video se precarga en reposo para que el telón arranque al instante
  const warm = () => { try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {} build(); };
  addEventListener('load', () => (window.requestIdleCallback ? requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 2500)), { once: true });
})();
