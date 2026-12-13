/* RONALL · modo de visualización. La primera vez en cada dispositivo se elige entre
   Normal (por defecto, con postprocesado) y Optimizado (sin postprocesado). Se recuerda en localStorage (ronMode). */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const get = () => { try { return localStorage.getItem('ronMode'); } catch (e) { return null; } };
  const set = m => { try { localStorage.setItem('ronMode', m); } catch (e) {} };
  const mode = get();
  root.dataset.mode = mode === 'opt' ? 'opt' : 'normal';
  if (mode === 'opt') root.classList.add('opt');

  const choose = m => {
    set(m); root.dataset.mode = m;
    if (m === 'opt') { root.classList.add('opt'); window.FX && FX.disable && FX.disable('modo optimizado'); }
    labels();
  };
  const labels = () => D.querySelectorAll('.mo-sw').forEach(b => { b.textContent = 'Modo: ' + (root.dataset.mode === 'opt' ? 'Optimizado' : 'Normal'); });

  const ask = () => {
    const el = D.createElement('div'); el.id = 'modeSel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'modeT');
    el.innerHTML = '<div class="mo-c"><small>RONALL PROD</small><h2 id="modeT">¿Cómo quieres ver la web?</h2>' +
      '<button type="button" class="mo-b" data-m="normal"><b>Normal</b><em>Recomendado</em><span>Efectos completos: brillo, bloom y movimiento que reacciona al beat.</span></button>' +
      '<button type="button" class="mo-b" data-m="opt"><b>Optimizado</b><span>Sin postprocesado. Más ligero para celulares o equipos lentos.</span></button>' +
      '<p>Puedes cambiarlo cuando quieras desde el pie de página.</p></div>';
    D.body.appendChild(el);
    const close = m => { choose(m); el.classList.remove('on'); setTimeout(() => el.remove(), 420); };
    el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) close(b.dataset.m); });
    D.addEventListener('keydown', function k(e) { if (!el.isConnected) return D.removeEventListener('keydown', k); if (e.key === 'Escape' || e.key === 'Enter') { if (!e.target.closest('[data-m]')) { e.preventDefault(); close('normal'); } } });
    requestAnimationFrame(() => { el.classList.add('on'); const f = el.querySelector('[data-m="normal"]'); f && f.focus({ preventScroll: true }); });
  };

  const boot = () => {
    D.querySelectorAll('.foot').forEach(f => {
      if (f.querySelector('.mo-sw')) return;
      const b = D.createElement('button'); b.type = 'button'; b.className = 'mo-sw';
      b.onclick = () => { const m = root.dataset.mode === 'opt' ? 'normal' : 'opt'; set(m); location.reload(); };
      f.appendChild(b);
    });
    labels();
    if (!mode) ask();
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
