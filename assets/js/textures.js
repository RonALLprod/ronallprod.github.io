/* Texturas de la marca sobre los paneles. Usa un elemento propio <ron-tx> para no chocar con los ::before/::after existentes. */
(() => {
  'use strict';
  const D = document;
  const MAP = [['.rail', 'plastic'], ['.dock', 'streaks'], ['.mini', 'streaks'], ['.drawer', 'chains'], ['.license-window', 'crack'],
    ['.license-window', 'dust'], ['.buy', 'halftone'], ['#v-home .art', 'crack'], ['.bc .bc-i', 'scratch'], ['.priv', 'police'],
    ['#v-contacto .wrap', 'chains']];
  const paint = () => {
    for (const [sel, t] of MAP) for (const el of D.querySelectorAll(sel)) {
      if (el.querySelector(':scope>ron-tx.tx-' + t)) continue;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      const i = D.createElement('ron-tx'); i.className = 'tx-' + t; i.setAttribute('aria-hidden', 'true'); el.appendChild(i);
    }
  };
  let timer = 0;
  new MutationObserver(() => { if (!timer) timer = setTimeout(() => { timer = 0; paint(); }, 120); }).observe(D.body, { childList: true, subtree: true });
  paint();
})();
