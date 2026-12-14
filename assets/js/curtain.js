/* RONALL PROD · transición cinematográfica de beat */
(() => {
  'use strict';

  const D = document;
  const root = D.documentElement;
  const BASE = (root.dataset.root || '') + 'assets/img/brand/';
  const ASSETS = Object.freeze({
    plastic: 'tex-plastic.webp',
    chains: 'tex-chains.webp',
    halftone: 'tex-halftone.webp',
    scratches: 'tex-scratch.webp',
    streaks: 'tex-streaks.webp',
    logo: 'logo-chrome.webp',
    frog: 'frog-line.webp'
  });

  const REDUCED = (() => {
    try { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (error) { return false; }
  })();
  const CFG = Object.freeze(REDUCED
    ? { cover: 360, hold: 90, open: 380, swapLimit: 650 }
    : { cover: 640, hold: 210, open: 590, swapLimit: 1100 });

  const SWEEP = 'cubic-bezier(.78,0,.16,1)';
  const OUT = 'cubic-bezier(.16,1,.3,1)';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const finished = animation => animation.finished.catch(() => {});
  const imageCache = new Map();
  const mediaCache = new Map();

  function preloadMedia(source) {
    const url = String(source || '').trim();
    if (!url) return Promise.resolve();
    if (mediaCache.has(url)) return mediaCache.get(url);

    const promise = new Promise(resolve => {
      const image = new Image();
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve(image);
      };
      image.decoding = 'async';
      image.onload = finish;
      image.onerror = finish;
      image.src = url;
      if (image.complete) finish();
      if (typeof image.decode === 'function') image.decode().then(finish, finish);
    });

    mediaCache.set(url, promise);
    return promise;
  }

  function makeTask(info, swap) {
    const payload = info || {};
    return {
      info: payload,
      swap,
      mediaReady: Promise.all([
        preloadMedia(payload.cover),
        preloadMedia(payload.thumb)
      ])
    };
  }

  function preload(file) {
    if (imageCache.has(file)) return imageCache.get(file);
    const promise = new Promise(resolve => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = image.onerror = () => resolve(image);
      image.src = BASE + file;
    });
    imageCache.set(file, promise);
    return promise;
  }

  function node(tag, className, parent) {
    const element = D.createElement(tag);
    if (className) element.className = className;
    if (parent) parent.appendChild(element);
    return element;
  }

  let el = null;
  let sheet = null;
  let chain = null;
  let scratches = null;
  let halftone = null;
  let shimmer = null;
  let flash = null;
  let mark = null;
  let logo = null;
  let frog = null;
  let nameEl = null;
  let subEl = null;
  let busy = false;
  let queued = null;

  function build() {
    if (el) return;

    el = node('div');
    el.id = 'curtain';
    el.setAttribute('aria-hidden', 'true');

    sheet = node('div', 'cu-sheet', el);
    const body = node('div', 'cu-body', sheet);

    node('i', 'cu-base', body);
    chain = node('i', 'cu-chain', body);
    scratches = node('i', 'cu-scratch', body);
    halftone = node('i', 'cu-halftone', body);
    node('i', 'cu-streaks', body);
    shimmer = node('i', 'cu-shimmer', body);
    node('i', 'cu-rim cu-rim-left', body);
    node('i', 'cu-rim cu-rim-right', body);
    node('i', 'cu-topline', body);
    node('i', 'cu-bottomline', body);
    flash = node('i', 'cu-flash', body);

    mark = node('div', 'cu-mark', el);
    frog = node('img', 'cu-frog', mark);
    frog.alt = '';
    frog.decoding = 'async';
    logo = node('img', 'cu-logo', mark);
    logo.alt = '';
    logo.decoding = 'async';
    nameEl = node('b', 'cu-name', mark);
    subEl = node('small', 'cu-sub', mark);

    frog.src = BASE + ASSETS.frog;
    logo.src = BASE + ASSETS.logo;
    D.body.appendChild(el);
  }

  function isVisible(element) {
    if (!element) return false;
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  function measure() {
    if (!el) return;
    const vw = innerWidth;
    const vh = innerHeight;
    let left = 0;
    let top = 0;
    let bottom = vh;

    const rail = D.querySelector('.rail');
    if (rail && isVisible(rail)) {
      const rect = rail.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (rect.height > vh * 0.5 && rect.width < vw * 0.5) {
          left = Math.max(0, Math.round(rect.right));
        } else if (rect.top < vh * 0.3) {
          top = Math.max(0, Math.round(rect.bottom));
        }
      }
    }

    for (const element of [D.querySelector('.mini'), D.getElementById('dock')]) {
      if (!element || !isVisible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.height > 0 && rect.top > vh * 0.4 && rect.bottom > 0) {
        bottom = Math.min(bottom, Math.round(rect.top));
      }
    }

    if (bottom - top < Math.min(100, vh * 0.25)) {
      top = 0;
      bottom = vh;
      left = 0;
    }

    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.right = '0px';
    el.style.bottom = Math.max(0, vh - bottom) + 'px';
    el.style.setProperty('--slant', Math.max(34, Math.round((bottom - top) * 0.105)) + 'px');
  }

  function setMark(info, visible) {
    const title = String(info && info.name || '').trim().toUpperCase();
    nameEl.textContent = '';

    for (const character of Array.from(title)) {
      const letter = node('span', '', nameEl);
      letter.textContent = character === ' ' ? '\u00a0' : character;
      if (visible) letter.style.opacity = '1';
    }

    nameEl.classList.toggle('long', title.length > 23);
    subEl.textContent = String(info && info.sub || '').trim();
  }

  function animate(nodeElement, keyframes, options, animations) {
    if (!nodeElement || typeof nodeElement.animate !== 'function') return null;
    const animation = nodeElement.animate(
      keyframes,
      Object.assign({ fill: 'both' }, options)
    );
    animations.push(animation);
    return animation;
  }

  async function applySwap(task) {
    if (!task || typeof task.swap !== 'function') return;
    let result;
    try {
      result = task.swap();
    } catch (error) {
      console.warn('[RONALL curtain] content swap:', error);
      return;
    }

    if (result && typeof result.then === 'function') {
      await Promise.race([
        Promise.resolve(result).catch(error => {
          console.warn('[RONALL curtain] content ready:', error);
        }),
        wait(CFG.swapLimit)
      ]);
    }
  }

  function directSwap(swap) {
    if (typeof swap !== 'function') return;
    try {
      const result = swap();
      if (result && typeof result.catch === 'function') {
        result.catch(error => console.warn('[RONALL curtain] direct swap:', error));
      }
    } catch (error) {
      console.warn('[RONALL curtain] direct swap:', error);
    }
  }

  async function play(info, swap) {
    const task = makeTask(info, swap);

    if (!D.body || !window.Element || !Element.prototype.animate ||
        D.hidden || root.classList.contains('rm') ||
        (window.FX && window.FX.reduce)) {
      directSwap(swap);
      return;
    }

    if (busy) {
      queued = task;
      return;
    }

    busy = true;
    const animations = [];
    let swapped = false;
    let cleaned = false;
    let activeTask = task;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;

      for (const animation of animations) {
        try { animation.cancel(); } catch (error) {}
      }

      if (el) {
        el.classList.remove('on');
        el.setAttribute('aria-hidden', 'true');
      }
      root.classList.remove('cu-run');
      busy = false;
    };

    try {
      build();
      measure();
      setMark(activeTask.info, false);

      el.classList.add('on');
      el.setAttribute('aria-hidden', 'false');
      root.classList.add('cu-run');

      Object.values(ASSETS).forEach(preload);

      const cover = animate(sheet, [
        { transform: 'translate3d(108%,0,0)' },
        { transform: 'translate3d(0,0,0)' }
      ], { duration: CFG.cover, easing: SWEEP }, animations);

      const motionDuration = CFG.cover + CFG.swapLimit + CFG.hold + CFG.open + 180;
      animate(chain, [
        { transform: 'translate3d(8%,0,0) scale(1.035)' },
        { transform: 'translate3d(-7%,0,0) scale(1.035)' }
      ], { duration: motionDuration, easing: 'linear' }, animations);

      animate(scratches, [
        { transform: 'translate3d(-2%,0,0)' },
        { transform: 'translate3d(4%,0,0)' }
      ], { duration: motionDuration, easing: 'linear' }, animations);

      animate(halftone, [
        { transform: 'translate3d(3%,0,0)' },
        { transform: 'translate3d(-4%,0,0)' }
      ], { duration: motionDuration, easing: 'linear' }, animations);

      animate(shimmer, [
        { transform: 'translate3d(-125%,0,0) skewX(-18deg)', opacity: 0 },
        { opacity: 1, offset: 0.48 },
        { transform: 'translate3d(125%,0,0) skewX(-18deg)', opacity: 0 }
      ], { duration: CFG.cover + CFG.open, delay: 80, easing: 'cubic-bezier(.2,0,.2,1)' }, animations);

      animate(flash, [
        { opacity: 0 },
        { opacity: 0.23, offset: 0.45 },
        { opacity: 0 }
      ], { duration: 250, delay: Math.max(0, CFG.cover - 125), easing: 'ease-out' }, animations);

      animate(mark, [
        { opacity: 0, transform: 'translate3d(0,12px,0) scale(.985)' },
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      ], { duration: 460, delay: Math.round(CFG.cover * 0.72), easing: OUT }, animations);

      animate(logo, [
        { opacity: 0, transform: 'scale(1.09)' },
        { opacity: 0.96, transform: 'scale(1)' }
      ], { duration: 500, delay: Math.round(CFG.cover * 0.76), easing: OUT }, animations);

      animate(frog, [
        { opacity: 0, transform: 'translate3d(0,7px,0)' },
        { opacity: 0.72, transform: 'translate3d(0,0,0)' }
      ], { duration: 360, delay: Math.round(CFG.cover * 0.8), easing: OUT }, animations);

      Array.from(nameEl.children).forEach((letter, index) => {
        animate(letter, [
          { opacity: 0, transform: 'translate3d(0,.38em,0)' },
          { opacity: 1, transform: 'translate3d(0,0,0)' }
        ], {
          duration: 390,
          delay: Math.round(CFG.cover * 0.84) + index * 8,
          easing: OUT
        }, animations);
      });

      animate(subEl, [
        { opacity: 0, transform: 'translateY(5px)' },
        { opacity: 0.72, transform: 'translateY(0)' }
      ], { duration: 360, delay: Math.round(CFG.cover * 0.9), easing: OUT }, animations);

      if (cover) {
        await Promise.race([finished(cover), wait(CFG.cover + 380)]);
      } else {
        await wait(CFG.cover);
      }

      // El último clic recibido mientras cubre gana: el cambio ocurre oculto.
      for (let attempt = 0; attempt < 3; attempt++) {
        if (queued) {
          activeTask = queued;
          queued = null;
          setMark(activeTask.info, true);
        }

        await Promise.race([activeTask.mediaReady, wait(340)]);

        if (!swapped || attempt > 0) {
          await applySwap(activeTask);
          swapped = true;
        }

        await wait(70);
        if (!queued) break;
      }

      await wait(CFG.hold);

      const opening = animate(sheet, [
        { transform: 'translate3d(0,0,0)' },
        { transform: 'translate3d(-108%,0,0)' }
      ], { duration: CFG.open, easing: SWEEP }, animations);

      animate(mark, [
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
        { opacity: 0, transform: 'translate3d(-2%,0,0) scale(.985)' }
      ], { duration: Math.round(CFG.open * 0.52), easing: 'cubic-bezier(.5,0,.85,.35)' }, animations);

      animate(flash, [
        { opacity: 0.08 },
        { opacity: 0 }
      ], { duration: 220, easing: 'ease-out' }, animations);

      if (opening) {
        await Promise.race([finished(opening), wait(CFG.open + 380)]);
      } else {
        await wait(CFG.open);
      }
    } catch (error) {
      console.warn('[RONALL curtain] transition fallback:', error);
      if (!swapped) {
        if (queued) {
          activeTask = queued;
          queued = null;
          setMark(activeTask.info, true);
        }
        await applySwap(activeTask);
        swapped = true;
      }
    } finally {
      cleanup();
      const next = queued;
      queued = null;
      if (next) Promise.resolve().then(() => play(next.info, next.swap));
    }
  }

  function ok() {
    return !!(
      D.body &&
      window.Element &&
      Element.prototype.animate &&
      !D.hidden &&
      !root.classList.contains('rm') &&
      !(window.FX && window.FX.reduce)
    );
  }

  window.CURT = {
    play,
    ok,
    CFG,
    get busy() { return busy; }
  };

  addEventListener('resize', () => {
    if (busy) measure();
  }, { passive: true });

  addEventListener('load', () => {
    setTimeout(() => {
      try {
        if (navigator.connection && navigator.connection.saveData) return;
      } catch (error) {}
      Object.values(ASSETS).forEach(preload);
      try {
        if (D.fonts && D.fonts.load) D.fonts.load('400 32px Kosmos').catch(() => {});
      } catch (error) {}
    }, 500);
  }, { once: true });
})();