/* RONALL FX · panel de ajuste (solo con ?fx=debug). Los valores se guardan en localStorage (ronFxCfg). */
(() => {
  'use strict';
  const FX = window.FX; if (!FX) return;
  const D = document, { cfg, DEF } = FX;
  const GROUPS = {
    'Movimiento de interfaz': { elDrift: [0, 3], elShake: [0, 3], elPend: [0, 3] },
    'Página': { contrast: [0.8, 1.6], line: [0, 0.5], shadow: [0, 1], shadowY: [0, 40], shadowBlur: [0, 60], redGlow: [0, 3], redSize: [0, 3], redSpread: [0, 3], redGain: [0, 3], titleShadow: [0, 1], titleShadowY: [0, 60], titleShadowBlur: [0, 100], btnTex: [0, 1], btnPower: [0, 1.5], btnBloom: [0, 2], btnSpeed: [0.1, 4] },
    'Imágenes HDR': { imgVig: [0, 1], imgVigSize: [0, 1], imgBloom: [0, 3], imgBloomRadius: [0, 3], imgGray: [0, 1], hdr: [0, 2], hdrRadius: [1, 40], hdrSat: [0, 2] },
    'Golpes': { react: [0, 2], punch: [0, 3], release: [0.05, 0.8], shake: [0, 3], shakeSpeed: [0.3, 2], zoom: [0, 3], ramp: [0, 3], lead: [0, 0.12] },
    'Péndulo y cámara': { pendulum: [0, 4], pendSpeed: [0.2, 1.5], pendDamp: [0.02, 0.5], drift: [0, 3] },
    'Fondo': { bgVig: [0, 1], bgBright: [0, 1.5], bgBlur: [0, 6], bgSat: [0, 1.2], bgZoom: [0.9, 2], bgY: [-0.3, 0.3], vignette: [0, 2] },
    'Bloom': { bloom: [0, 3], bgRadius: [0.3, 3], glow: [0, 3], glowRadius: [0, 3], wide: [0.3, 1.6], thr: [0, 1.5], knee: [0.05, 1.5], selfGlow: [0, 1], exposure: [0.4, 2] },
    'Lente': { ca: [0, 3], grain: [0, 3], mblur: [0, 3] }
  };
  const p = D.createElement('div'); p.id = 'fx-dbg';
  const save = () => { try { localStorage.setItem('ronFxCfg', JSON.stringify(cfg)); } catch (e) {} };
  for (const g in GROUPS) {
    p.append(Object.assign(D.createElement('b'), { textContent: g }));
    for (const k in GROUPS[g]) {
      const [lo, hi] = GROUPS[g][k], l = D.createElement('label'), i = D.createElement('input'), v = D.createElement('span');
      i.type = 'range'; i.min = lo; i.max = hi; i.step = (hi - lo) / 200; i.value = cfg[k]; v.textContent = (+cfg[k]).toFixed(2);
      i.oninput = () => { cfg[k] = +i.value; v.textContent = (+i.value).toFixed(2); save(); FX.look(); };
      l.append(k, i, v); p.append(l);
    }
  }
  const mk = (t, f) => { const b = D.createElement('button'); b.textContent = t; b.onclick = f; p.append(b); return b; };
  mk('COPIAR VALORES', () => window.RON.copy(JSON.stringify(cfg), 'Valores copiados'));
  mk('ocultar', () => { p.style.opacity = p.style.opacity ? '' : '.15'; });
  mk('kick', () => FX.test.hit(1, 60, 0.3)); mk('808 largo', () => FX.test.big()); mk('snare', () => FX.test.snare()); mk('drop', () => FX.test.drop());
  mk('reset', () => { Object.assign(cfg, DEF); save(); location.reload(); });
  const sel = D.createElement('select');
  ['low', 'mid', 'high'].forEach(n => { const o = D.createElement('option'); o.value = n; o.textContent = 'calidad ' + n; sel.append(o); });
  sel.value = FX.Q.tier.name; sel.onchange = () => { try { localStorage.setItem('ronFxTier', sel.value); } catch (e) {} FX.Q.set(sel.value); };
  p.append(sel);
  const st = D.createElement('div'); st.className = 'st'; p.append(st);
  setInterval(() => { st.textContent = `${Math.round(FX.fps || 0)} fps · ${FX.Q.tier.name} · hits ${FX.audio && FX.audio.data ? FX.audio.data.hits.length : '—'}`; sel.value = FX.Q.tier.name; }, 500);
  D.body.append(p);
})();
