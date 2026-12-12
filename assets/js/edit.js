/* V88 · motor de edit: cada 808 es un corte de motion graphics */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
const $ = s => D.querySelector(s);
const mk = (c, p) => { const e = D.createElement('div'); e.className = c; e.setAttribute('aria-hidden', 'true'); p.appendChild(e); return e; };
addEventListener('DOMContentLoaded', init); if (D.readyState !== 'loading') init();
function init() {
  if (root._edit) return; root._edit = 1;
  const flash = mk('ed-flash', D.body), lines = mk('ed-lines', D.body);
  mk('ed-bar t', D.body); mk('ed-bar b', D.body);
  const art = $('#art'), img = $('#cimg');
  const rgb = art ? [mk('ed-rgb r', art), mk('ed-rgb c', art)] : [];
  const bake = () => rgb.forEach((e, i) => {
    if (!img.naturalWidth) return;
    const c = D.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 320, 320); x.globalCompositeOperation = 'multiply'; x.fillStyle = i ? '#00ffff' : '#ff0030'; x.fillRect(0, 0, 320, 320);
    e.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .8)})`;
  });
  if (img) { img.addEventListener('load', bake); if (img.complete) bake(); }
  let on = localStorage.getItem('fx') !== '0';
  const btn = D.createElement('button'); btn.className = 'ed-toggle';
  const label = () => { btn.textContent = on ? 'FX on' : 'FX off'; btn.setAttribute('aria-pressed', on); root.classList.toggle('ed', on); };
  btn.onclick = () => { on = !on; try { localStorage.setItem('fx', on ? '1' : '0'); } catch (e) {} label(); };
  D.body.appendChild(btn); label();

  const A = (e, k, ms) => e && e.animate && e.animate(k, { duration: ms, easing: 'cubic-bezier(.1,.8,.2,1)' });
  const views = () => [...D.querySelectorAll('[id^="v-"]')].filter(v => v.offsetParent);
  let n = 0, lastFlash = 0;
  const hit = s => {
    if (!on || D.hidden) return;
    const k = Math.min(1.3, .7 + s), d = n % 2 ? -1 : 1, type = n++ % 4;
    /* 0 punch · 1 whip · 2 roll · 3 sacudida */
    const rest = { translate: '0 0', scale: 1, rotate: '0deg', filter: 'blur(0) brightness(1)' };
    const moves = [
      [{ scale: 1 + .09 * k, filter: 'blur(3px) brightness(1.5)' }, { scale: .985, offset: .55 }, rest],
      [{ translate: `${70 * d * k}px 0`, scale: 1.05, filter: 'blur(5px) brightness(1.3)' }, { translate: `${-18 * d}px 0`, offset: .45 }, rest],
      [{ rotate: `${2.6 * d * k}deg`, scale: 1.1, filter: 'blur(3px) brightness(1.35)' }, { rotate: `${-.8 * d}deg`, offset: .5 }, rest],
      [{ translate: `${22 * d}px -26px`, scale: 1.06 }, { translate: `${-18 * d}px 18px`, offset: .2 }, { translate: `${12 * d}px -9px`, offset: .45 }, { translate: `${-6 * d}px 4px`, offset: .7 }, rest]];
    views().forEach(v => A(v, moves[type], 330));
    A($('.rail'), [{ scale: 1.035, filter: 'brightness(1.5)' }, { scale: 1, filter: 'brightness(1)' }], 240);
    A($('.mini .in'), [{ scale: 1.03, filter: 'brightness(1.6)' }, { scale: 1, filter: 'brightness(1)' }], 240);
    A($('#ttl'), [{ scale: 1.14, filter: `drop-shadow(${14 * d}px 0 #ff0038) drop-shadow(${-14 * d}px 0 #00eaff)` }, { scale: 1, filter: 'drop-shadow(0 0 #ff003800) drop-shadow(0 0 #00eaff00)' }], 300);
    rgb.forEach((e, i) => { const x = (i ? -1 : 1) * d * 30 * k; A(e, [{ opacity: .75, translate: `${x}px 0`, scale: 1.05 }, { opacity: 0, translate: '0 0', scale: 1 }], 280); });
    A(lines, [{ opacity: .55 * k, scale: 1, rotate: `${n * 37}deg` }, { opacity: 0, scale: 1.25, rotate: `${n * 37}deg` }], 260);
    const now = performance.now();
    if (type === 0 && now - lastFlash > 900) { lastFlash = now; A(flash, [{ opacity: .38 }, { opacity: 0 }], 130); }
  };
  let prev = 0, last = 0;
  (function loop(now) {
    requestAnimationFrame(loop);
    const h = $('#v-home .hero'), p = h ? +h.style.getPropertyValue('--pulse') || 0 : 0;
    if (p - prev > .15 && now - last > 170) { last = now; hit(p); }
    prev = p;
    const au = window.RON && RON.P && RON.P.audio;
    root.classList.toggle('ed-play', !!(au && !au.paused));
  })(0);
  addEventListener('ed:test', () => hit(.6));
}
})();
