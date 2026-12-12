/* RONALL FX · panel de ajuste (solo con ?fx=debug). Los valores se guardan en localStorage (ronFxCfg). */
(() => {
  'use strict';
  const FX = window.FX; if (!FX) return;
  const D = document, { cfg, DEF } = FX;
  const R = {
    bloom: [0, 3], glow: [0, 3], thr: [0, 1.5], knee: [0.05, 1.5], selfGlow: [0, 1], wide: [0.3, 1.6], bg: [0, 2.5], exposure: [0.4, 2],
    react: [0, 2], shake: [0, 3], zoom: [0, 3], drift: [0, 3], ramp: [0, 3], ca: [0, 3], grain: [0, 3], vignette: [0, 2], mblur: [0, 3], lead: [0, 0.12]
  };
  const p = D.createElement('div'); p.id = 'fx-dbg';
  p.innerHTML = '<b>RONALL FX</b>';
  const save = () => { try { localStorage.setItem('ronFxCfg', JSON.stringify(cfg)); } catch (e) {} };
  for (const k in R) {
    const l = D.createElement('label'), i = D.createElement('input'), v = D.createElement('span');
    i.type = 'range'; i.min = R[k][0]; i.max = R[k][1]; i.step = (R[k][1] - R[k][0]) / 200; i.value = cfg[k]; v.textContent = (+cfg[k]).toFixed(2);
    i.oninput = () => { cfg[k] = +i.value; v.textContent = (+i.value).toFixed(2); save(); };
    l.append(k, i, v); p.append(l);
  }
  const mk = (t, f) => { const b = D.createElement('button'); b.textContent = t; b.onclick = f; p.append(b); return b; };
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
