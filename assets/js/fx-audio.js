/* RONALL FX · cerebro de audio
   Decodifica el preview que ya reproduce el sitio (sin tocar la reproducción), lo analiza en un worker
   y sincroniza los efectos con audio.currentTime. Como la línea de tiempo se conoce antes,
   los golpes se disparan con anticipación (cfg.lead) y se ve la fuerza, el tono y el sostenido de cada 808. */
(() => {
  'use strict';
  const FX = window.FX; if (!FX) return;
  const D = document, root = D.documentElement, ROOT = root.dataset.root || '';
  const { S, cfg, clamp, lerp } = FX;

  const cache = new Map();            // id -> análisis | 'pending' | 'fail'
  let A = null, curId = null, curSrc = '', hi = 0, si = 0, di = 0, armed = -1, clock = 0, worker = null, jid = 0;
  const jobs = new Map();

  const getWorker = () => {
    if (worker) return worker;
    worker = new Worker(ROOT + 'assets/js/fx-worker.js?v=' + (window.__FXV || '1'));
    worker.onmessage = e => { const j = jobs.get(e.data && e.data.id); if (!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data.a); };
    worker.onerror = () => { jobs.forEach(j => j.rej(new Error('worker'))); jobs.clear(); try { worker.terminate(); } catch (e) {} worker = null; };
    return worker;
  };

  async function decodeMono(url) {
    const buf = await (await fetch(url)).arrayBuffer();
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let ctx; try { ctx = new AC(1, 2048, 22050); } catch (e) { ctx = new AC(1, 2048, 44100); }
    const ab = await new Promise((res, rej) => {
      let done = false; const ok = b => { if (!done) { done = true; res(b); } }, ko = e => { if (!done) { done = true; rej(e); } };
      try { const p = ctx.decodeAudioData(buf, ok, ko); if (p && p.then) p.then(ok, ko); } catch (e) { ko(e); }
    });
    const n = ab.length, L = ab.getChannelData(0), R = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, m = new Float32Array(n);
    for (let i = 0; i < n; i++) m[i] = R ? (L[i] + R[i]) * 0.5 : L[i];
    return { m, sr: ab.sampleRate };
  }

  function request(id, url) {
    if (cache.has(id)) return;
    cache.set(id, 'pending');
    (async () => {
      try {
        const { m, sr } = await decodeMono(url);
        const a = await new Promise((res, rej) => { const w = getWorker(), k = ++jid; jobs.set(k, { res, rej }); w.postMessage({ id: k, samples: m, sr }, [m.buffer]); });
        cache.set(id, a);
        if (curId === id) bind(a);
      } catch (e) { cache.set(id, 'fail'); console.warn('[RONALL FX] análisis de audio no disponible:', e && e.message); }
      if (cache.size > 8) for (const [k, v] of cache) { if (k !== curId && v !== 'pending') { cache.delete(k); break; } }
    })();
  }

  const lower = (arr, t) => { let a = 0, b = arr.length; while (a < b) { const m = (a + b) >> 1; if (arr[m].t < t) a = m + 1; else b = m; } return a; };
  function bind(a) { A = a; resync(); }
  function resync() {
    if (!A) return;
    const tc = clock + cfg.lead;
    hi = lower(A.hits, tc); si = lower(A.snares, tc); di = lower(A.drops, tc); armed = -1;
  }
  const at = (arr, i) => { const k = Math.floor(i), f = i - k; const a = arr[k] || 0, b = arr[k + 1] || a; return a + (b - a) * f; };

  const mod = {
    name: 'audio',
    get data() { return A; },
    update(dt) {
      const P = window.RON && window.RON.P, a = P && P.audio;
      if (!a) return;
      const src = a.src || a.currentSrc || '', id = P.cur && P.cur.id;
      // P.cur cambia ANTES de terminar la descarga del siguiente blob. Solo analizar cuando
      // el reproductor ya asoció al elemento el ID y la URL exacta del nuevo blob.
      const sourceId = a.dataset.fxBeatId || '', sourceUrl = a.dataset.fxBeatSrc || '';
      const readySrc = id && sourceId === String(id) && sourceUrl === src && src.startsWith('blob:') ? src : '';
      if (id !== curId || readySrc !== curSrc) {
        curId = id; curSrc = readySrc; A = null; hi = si = di = 0; armed = -1;
        S.sub = S.mid = S.hat = S.lvl = S.energy = 0;
        S.kick = 0;
        const c = id && cache.get(id);
        if (readySrc) {
          if (c && typeof c === 'object') bind(c);
          else if (!c) request(id, readySrc);
        } else clock = a.currentTime || 0;
        clock = a.currentTime || 0;
      }
      const playing = !a.paused && !a.ended && a.readyState > 2;
      S.playing = playing;
      const mt = a.currentTime || 0;
      if (playing) {
        clock += dt * (a.playbackRate || 1);
        const err = mt - clock;
        if (Math.abs(err) > 0.25) { clock = mt; resync(); } else clock += err * Math.min(1, dt * 5);
      } else if (Math.abs(mt - clock) > 0.02) { clock = mt; resync(); }

      if (A && playing) {
        const tc = clock + cfg.lead, f = tc / A.dt, r = cfg.react;
        const k = 1 - Math.exp(-dt * 40);
        S.sub = lerp(S.sub, clamp(at(A.sub, f), 0, 1.2), k);
        S.mid = lerp(S.mid, clamp(at(A.mid, f), 0, 1.2), k);
        S.hat = lerp(S.hat, clamp(at(A.hat, f), 0, 1.2), k);
        S.lvl = lerp(S.lvl, clamp(at(A.lvl, f), 0, 1.2), k);
        S.energy = lerp(S.energy, clamp(at(A.energy, f), 0, 1.2), 1 - Math.exp(-dt * 6));
        const M = FX.motion;
        if (M) {
          // anticipación: el golpe fuerte "inhala" unos ms antes
          const nh = A.hits[hi];
          if (nh && nh.s > 0.82 && nh.t - tc < 0.065 && nh.t > tc && armed !== hi) { armed = hi; M.arm(nh); }
          while (hi < A.hits.length && A.hits[hi].t <= tc) { if (tc - A.hits[hi].t < 0.22) M.hit(A.hits[hi], r); hi++; }
          while (si < A.snares.length && A.snares[si].t <= tc) { if (tc - A.snares[si].t < 0.22) M.snare(A.snares[si], r); si++; }
          while (di < A.drops.length && A.drops[di].t <= tc) { if (tc - A.drops[di].t < 0.6) M.drop(A.drops[di], r); di++; }
        }
      } else {
        const k = Math.exp(-dt * 3.2);
        S.sub *= k; S.mid *= k; S.hat *= k; S.lvl *= k; S.energy *= Math.exp(-dt * 1.2);
      }
    }
  };
  FX.audio = mod;
  FX.mods.push(mod);
  const revive = () => {
    try { worker && worker.terminate(); } catch (e) {} worker = null;
    jobs.forEach(j => j.rej(new Error('reinicio'))); jobs.clear();
    for (const [k, v] of cache) if (v === 'pending' || v === 'fail') cache.delete(k);
    curId = null; curSrc = ''; A = null;
  };
  addEventListener('pagehide', revive);
  addEventListener('pageshow', e => { if (e.persisted) revive(); });
  D.addEventListener('seeked', () => resync(), true);
})();
