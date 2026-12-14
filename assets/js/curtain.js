/* RONALL PROD · telón texturizado de cambio de beat */
(() => {
  'use strict';
  const D = document, root = D.documentElement;
  const reduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const BASE = (root.dataset.root || '') + 'assets/img/brand/';
  const CFG = Object.freeze({ cover: 500, hold: 190, exit: 500, skew: -5 });
  const IN = 'cubic-bezier(.76,0,.18,1)', OUT = 'cubic-bezier(.16,1,.3,1)';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const finished = animation => animation.finished.catch(() => {});
  const files = [
    'logo-chrome.webp', 'frog-line.webp', 'pendant.webp',
    'tex-plastic.webp', 'tex-chains.webp', 'tex-halftone.webp',
    'tex-scratch.webp', 'tex-streaks.webp'
  ];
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

  let el = null, sheet = null, chain = null, pendant = null, dots = null;
  let scratch = null, streak = null, logo = null, frog = null;
  let nameEl = null, rule = null, subEl = null, flash = null;
  let busy = false, queued = null;

  function build() {
    if (el) return;
    el = D.createElement('div');
    el.id = 'curtain';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="cu-sheet"><div class="cu-body">' +
        '<i class="cu-base"></i><i class="cu-chain"></i><i class="cu-pendant"></i>' +
        '<i class="cu-dots"></i><i class="cu-scratch"></i><i class="cu-streak"></i>' +
        '<i class="cu-edge"></i>' +
      '</div></div><i class="cu-flash"></i>' +
      '<div class="cu-mark"><img class="cu-logo" alt="" decoding="async">' +
        '<b class="cu-name"></b><i class="cu-rule"></i><small class="cu-sub"></small></div>' +
      '<img class="cu-frog" alt="" decoding="async">';
    D.body.appendChild(el);
    const q = selector => el.querySelector(selector);
    sheet = q('.cu-sheet'); chain = q('.cu-chain'); pendant = q('.cu-pendant');
    dots = q('.cu-dots'); scratch = q('.cu-scratch'); streak = q('.cu-streak');
    logo = q('.cu-logo'); frog = q('.cu-frog'); nameEl = q('.cu-name');
    rule = q('.cu-rule'); subEl = q('.cu-sub'); flash = q('.cu-flash');
    logo.src = BASE + 'logo-chrome.webp';
    frog.src = BASE + 'frog-line.webp';
  }

  function measure() {
    if (!el) return;
    const vw = innerWidth, vh = innerHeight;
    let left = 0, top = 0, bottom = vh;
    const rail = D.querySelector('.rail');
    if (rail) {
      const r = rail.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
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
    el.style.right = '0';
    el.style.bottom = Math.max(0, vh - bottom) + 'px';
  }

  function setMark(info) {
    nameEl.textContent = String(info && info.name || '').trim().toUpperCase();
    nameEl.classList.toggle('long', nameEl.textContent.length > 22);
    subEl.textContent = String(info && info.sub || '').trim();
  }

  async function play(info, swap) {
    if (busy) { queued = { info, swap }; return; }
    busy = true;
    let applied = false, cleaned = false;
    const animations = [];
    const animate = (node, frames, options) => {
      const animation = node.animate(frames, Object.assign({ fill: 'both' }, options));
      animations.push(animation);
      return animation;
    };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      animations.forEach(animation => { try { animation.cancel(); } catch (e) {} });
      if (el) el.classList.remove('on');
      root.classList.remove('cu-run');
      busy = false;
    };
    const applySwap = async fn => {
      if (applied) return;
      const result = typeof fn === 'function' ? fn() : null;
      applied = true;
      if (result && typeof result.then === 'function')
        await Promise.race([result.catch(() => {}), wait(1100)]);
    };

    try {
      build();
      measure();
      setMark(info);
      el.classList.add('on');
      root.classList.add('cu-run');

      files.forEach(preload);
      const skew = 'skewX(' + CFG.skew + 'deg)';
      const at = x => 'translate3d(' + x + '%,0,0) ' + skew;
      const closed = at(0);
      const total = CFG.cover + CFG.hold + CFG.exit;
      const parallax = { duration: total, easing: 'linear' };

      animate(chain, [{ transform: 'translate3d(13%,0,0)' }, { transform: 'translate3d(-13%,0,0)' }], parallax);
      animate(pendant, [{ transform: 'translate3d(3%,-1%,0) scale(1.04)' }, { transform: 'translate3d(-3%,1%,0) scale(1.04)' }], parallax);
      animate(dots, [{ transform: 'translate3d(-6%,0,0)' }, { transform: 'translate3d(6%,0,0)' }], parallax);
      animate(scratch, [{ transform: 'translate3d(1%,-1%,0)' }, { transform: 'translate3d(-1%,1%,0)' }], parallax);
      animate(streak, [{ transform: 'translate3d(-2%,0,0)' }, { transform: 'translate3d(2%,0,0)' }], parallax);

      const cover = animate(sheet, [{ transform: at(112) }, { transform: closed }], {
        duration: CFG.cover, easing: IN
      });
      animate(logo, [
        { opacity: 0, transform: 'translate3d(0,10px,0) scale(.97)' },
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      ], { duration: 430, delay: 150, easing: OUT });
      animate(nameEl, [
        { opacity: 0, transform: 'translate3d(0,13px,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], { duration: 390, delay: 230, easing: OUT });
      animate(rule, [
        { opacity: 0, transform: 'scaleX(0)' },
        { opacity: 1, transform: 'scaleX(1)' }
      ], { duration: 420, delay: 270, easing: OUT });
      animate(subEl, [{ opacity: 0 }, { opacity: 0.76 }], {
        duration: 360, delay: 320, easing: OUT
      });
      animate(frog, [
        { opacity: 0, transform: 'translate3d(0,8px,0) rotate(-4deg)' },
        { opacity: 0.24, transform: 'translate3d(0,0,0) rotate(0deg)' }
      ], { duration: 430, delay: 170, easing: OUT });
      animate(flash, [
        { opacity: 0 }, { opacity: 0.24, offset: 0.4 }, { opacity: 0 }
      ], { duration: 380, delay: CFG.cover - 120, easing: 'ease-out' });

      await Promise.race([finished(cover), wait(CFG.cover + 650)]);

      if (queued) {
        info = queued.info;
        swap = queued.swap;
        queued = null;
        setMark(info);
      }
      await applySwap(swap);
      await wait(CFG.hold);

      root.classList.remove('cu-run');
      animate(el.querySelector('.cu-mark'), [
        { opacity: 1, transform: 'translate3d(0,0,0)' },
        { opacity: 0, transform: 'translate3d(-1.5%,0,0)' }
      ], { duration: 300, easing: OUT });
      const opening = animate(sheet, [
        { transform: closed }, { transform: at(-112) }
      ], { duration: CFG.exit, easing: IN });
      await Promise.race([finished(opening), wait(CFG.exit + 650)]);
    } catch (error) {
      console.warn('[RONALL curtain] transition fallback:', error);
      try { await applySwap(swap); } catch (ignored) {}
    } finally {
      cleanup();
      const next = queued;
      queued = null;
      if (next) void play(next.info, next.swap);
    }
  }

  function ok() {
    return !!(D.body && Element.prototype.animate && !D.hidden && !reduceMotion &&
      !root.classList.contains('rm') && !(window.FX && FX.reduce));
  }

  window.CURT = { play, ok, CFG, get busy() { return busy; } };
  addEventListener('resize', () => { if (busy) measure(); }, { passive: true });
  addEventListener('load', () => {
    setTimeout(() => {
      try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
      files.forEach(preload);
      try { if (D.fonts && D.fonts.load) D.fonts.load('400 32px Kosmos').catch(() => {}); } catch (e) {}
    }, 900);
  }, { once: true });
})();