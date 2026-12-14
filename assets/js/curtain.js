/* RONALL PROD · telón por franjas, restaurado y robustecido */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const BASE = (root.dataset.root || '') + 'assets/img/brand/';
  const OS_REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const NORMAL = { slats: 7, close: 430, stagger: 30, hold: 300, open: 470 };
  const REDUCED = { slats: 5, close: 220, stagger: 9, hold: 110, open: 230 };
  const CFG = Object.freeze(OS_REDUCED ? REDUCED : NORMAL);
  const TEXTURES = ['tex-plastic.webp', 'tex-chains.webp', 'tex-halftone.webp', 'tex-streaks.webp'];
  const LOGO = 'logo-chrome.webp', FROG = 'frog-line.webp', PENDANT = 'pendant.webp', SCRATCH = 'tex-scratch.webp';
  const IN = 'cubic-bezier(.70,0,.20,1)', OUT = 'cubic-bezier(.16,1,.3,1)', OPEN = 'cubic-bezier(.65,0,.25,1)';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const finished = animation => animation.finished.catch(() => {});
  const cache = new Map();
  const preload = file => {
    if (cache.has(file)) return cache.get(file);
    const promise = new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = img.onerror = () => resolve(img);
      img.src = BASE + file;
    });
    cache.set(file, promise);
    return promise;
  };

  let el = null, stage = null, slats = [], bgEl = null, scEl = null, lines = [];
  let frog = null, logo = null, nameEl = null, subEl = null;
  let busy = false, queued = null, lastTexture = -1;

  function build() {
    if (el) return;
    el = D.createElement('div');
    el.id = 'curtain';
    el.setAttribute('aria-hidden', 'true');

    const slatWrap = D.createElement('div');
    slatWrap.className = 'cu-st';
    for (let i = 0; i < CFG.slats; i++) {
      const slat = D.createElement('i');
      slat.className = 'cu-s';
      slat.style.setProperty('--x', ((i / Math.max(1, CFG.slats - 1)) * 100).toFixed(3) + '%');
      slatWrap.appendChild(slat);
    }

    bgEl = D.createElement('div'); bgEl.className = 'cu-bg';
    scEl = D.createElement('div'); scEl.className = 'cu-sc';

    el.appendChild(slatWrap);
    el.appendChild(bgEl);
    el.appendChild(scEl);

    for (let i = 0; i < 3; i++) {
      const line = D.createElement('i');
      line.className = 'cu-ln';
      el.appendChild(line);
      lines.push(line);
    }

    const mark = D.createElement('div');
    mark.className = 'cu-mark';
    frog = D.createElement('img');
    frog.className = 'cu-frog';
    frog.alt = '';
    frog.decoding = 'async';
    logo = D.createElement('img');
    logo.className = 'cu-logo';
    logo.alt = '';
    logo.decoding = 'async';
    nameEl = D.createElement('b');
    nameEl.className = 'cu-name';
    subEl = D.createElement('small');
    subEl.className = 'cu-sub';
    mark.append(frog, logo, nameEl, subEl);
    el.appendChild(mark);
    D.body.appendChild(el);

    stage = slatWrap;
    slats = Array.from(slatWrap.querySelectorAll('.cu-s'));
    frog.src = BASE + FROG;
    logo.src = BASE + LOGO;
    el.style.setProperty('--pend', 'url("' + BASE + PENDANT + '")');
    el.style.setProperty('--scr', 'url("' + BASE + SCRATCH + '")');
  }

  function measure() {
    if (!el) return;
    const vw = innerWidth, vh = innerHeight;
    let left = 0, top = 0, bottom = vh;
    const rail = D.querySelector('.rail');
    if (rail) {
      const r = rail.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(rail).display !== 'none') {
        if (r.height > vh * 0.5 && r.width < vw * 0.5) left = Math.round(r.right);
        else if (r.top < vh * 0.3) top = Math.round(r.bottom);
      }
    }
    for (const node of [D.querySelector('.mini'), D.getElementById('dock')]) {
      if (!node) continue;
      const r = node.getBoundingClientRect();
      if (r.height > 0 && r.top > vh * 0.4 && r.bottom > 0 && getComputedStyle(node).display !== 'none')
        bottom = Math.min(bottom, Math.round(r.top));
    }
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.right = '0px';
    el.style.bottom = Math.max(0, vh - bottom) + 'px';
  }

  function pickTexture() {
    let i = Math.floor(Math.random() * TEXTURES.length);
    if (TEXTURES.length > 1 && i === lastTexture) i = (i + 1) % TEXTURES.length;
    lastTexture = i;
    return TEXTURES[i];
  }

  function setMark(info, alreadyCovered) {
    const title = String(info && info.name || '').trim().toUpperCase();
    nameEl.textContent = '';
    for (const char of title) {
      const span = D.createElement('span');
      span.textContent = char === ' ' ? '\u00a0' : char;
      if (alreadyCovered) span.style.opacity = '1';
      nameEl.appendChild(span);
    }
    nameEl.classList.toggle('long', title.length > 22);
    subEl.textContent = String(info && info.sub || '').trim();
  }

  async function play(info, swap) {
    if (busy) {
      queued = { info, swap };
      return;
    }
    busy = true;
    const animations = [];
    let swapped = false, cleaned = false;
    const animate = (node, frames, options) => {
      const animation = node.animate(frames, Object.assign({ fill: 'both' }, options));
      animations.push(animation);
      return animation;
    };
    const applySwap = async fn => {
      if (swapped) return;
      swapped = true;
      if (typeof fn !== 'function') return;
      let result;
      try { result = fn(); }
      catch (error) { console.warn('[RONALL curtain] content swap:', error); return; }
      if (result && typeof result.then === 'function')
        await Promise.race([result.catch(error => console.warn('[RONALL curtain] content ready:', error)), wait(1100)]);
    };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      for (const animation of animations) {
        try { animation.cancel(); } catch (e) {}
      }
      if (el) el.classList.remove('on');
      root.classList.remove('cu-run');
      busy = false;
    };

    try {
      build();
      measure();
      const texture = pickTexture();
      stage.style.setProperty('--tx', 'url("' + BASE + texture + '")');
      setMark(info, false);
      el.classList.add('on');
      root.classList.add('cu-run');

      // The local brand files are preloaded at page-load; this is a non-blocking safety net.
      [texture, LOGO, FROG, PENDANT, SCRATCH].forEach(preload);
      if (info && (info.cover || info.thumb)) preload(info.cover || info.thumb);

      const top = 'translate3d(0,-101%,0)';
      const closed = 'translate3d(0,0,0)';
      const bottom = 'translate3d(0,101%,0)';
      const n = slats.length;
      const closeAnims = slats.map((slat, i) =>
        animate(slat, [{ transform: top }, { transform: closed }], {
          duration: CFG.close, delay: i * CFG.stagger, easing: IN
        })
      );

      animate(bgEl, [
        { opacity: 0, transform: 'scale(1.20)' },
        { opacity: 0.48, transform: 'scale(1)' }
      ], { duration: 900, delay: 150, easing: OUT });
      animate(scEl, [
        { opacity: 0, transform: 'translate3d(0,0,0)' },
        { opacity: 0.43, transform: 'translate3d(-30px,22px,0)' }
      ], { duration: 1150, delay: 90, easing: 'linear' });
      lines.forEach((line, i) => animate(line, [
        { opacity: 0, transform: 'translate3d(115%,0,0)' },
        { opacity: 0.90, offset: 0.2 },
        { opacity: 0, transform: 'translate3d(-115%,0,0)' }
      ], { duration: 620, delay: 190 + i * 85, easing: 'cubic-bezier(.3,0,.1,1)' }));

      animate(logo, [
        { opacity: 0, transform: 'scale(1.22)' },
        { opacity: 1, transform: 'scale(1)' }
      ], { duration: 600, delay: 260, easing: OUT });
      animate(frog, [
        { opacity: 0, transform: 'translate3d(0,12px,0)' },
        { opacity: 0.82, transform: 'translate3d(0,0,0)' }
      ], { duration: 500, delay: 330, easing: OUT });
      [...nameEl.children].forEach((span, i) => animate(span, [
        { opacity: 0, transform: 'translate3d(0,.55em,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], { duration: 430, delay: 390 + i * 18, easing: OUT }));
      animate(subEl, [{ opacity: 0 }, { opacity: 0.78 }], {
        duration: 380, delay: 560, easing: OUT
      });

      await Promise.race([
        Promise.all(closeAnims.map(finished)),
        wait(CFG.close + CFG.stagger * (n - 1) + 700)
      ]);

      // Keep only the most recent selection made while the curtain was falling.
      if (queued) {
        info = queued.info;
        swap = queued.swap;
        queued = null;
        setMark(info, true);
      }
      await applySwap(swap);
      await wait(CFG.hold);

      root.classList.remove('cu-run');
      const opening = [];
      opening.push(animate(logo, [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(.91)' }
      ], { duration: 360, easing: 'cubic-bezier(.5,0,.8,.3)' }));
      opening.push(animate(frog, [{ opacity: 0.82 }, { opacity: 0 }], { duration: 290 }));
      opening.push(animate(nameEl, [
        { opacity: 1, transform: 'translate3d(0,0,0)' },
        { opacity: 0, transform: 'translate3d(0,-12px,0)' }
      ], { duration: 300 }));
      opening.push(animate(subEl, [{ opacity: 0.78 }, { opacity: 0 }], { duration: 250 }));
      opening.push(animate(bgEl, [{ opacity: 0.48 }, { opacity: 0 }], { duration: 480, delay: 60 }));
      opening.push(animate(scEl, [{ opacity: 0.43 }, { opacity: 0 }], { duration: 480, delay: 60 }));
      slats.forEach((slat, i) => opening.push(animate(slat, [
        { transform: closed }, { transform: bottom }
      ], { duration: CFG.open, delay: 90 + (n - 1 - i) * CFG.stagger, easing: OPEN })));
      await Promise.race([
        Promise.all(opening.map(finished)),
        wait(CFG.open + CFG.stagger * (n - 1) + 700)
      ]);
    } catch (error) {
      console.warn('[RONALL curtain] transition fallback:', error);
      if (!swapped) await applySwap(swap);
    } finally {
      cleanup();
      const next = queued;
      queued = null;
      if (next) void play(next.info, next.swap);
    }
  }

  function ok() {
    return !!(D.body && Element.prototype.animate && !D.hidden &&
      !root.classList.contains('rm') && !(window.FX && FX.reduce));
  }

  window.CURT = { play, ok, CFG, get busy() { return busy; } };
  addEventListener('resize', () => { if (busy) measure(); }, { passive: true });
  addEventListener('load', () => {
    setTimeout(() => {
      try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
      [LOGO, FROG, PENDANT, SCRATCH, ...TEXTURES].forEach(preload);
      try { if (D.fonts && D.fonts.load) D.fonts.load('400 32px Kosmos').catch(() => {}); } catch (e) {}
    }, 700);
  }, { once: true });
})();