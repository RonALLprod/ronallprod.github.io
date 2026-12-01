(() => {
  "use strict";

  const doc = document;
  const win = window;
  const root = doc.documentElement;
  const stage = doc.getElementById("stage");
  const title = doc.getElementById("ttl");
  const displacement = doc.getElementById("thFlowD");
  const offset = doc.getElementById("thFlowOffset");

  if (!stage || !title || !displacement || !offset) return;

  const filterUrl = new URL(doc.location.href);
  filterUrl.hash = "th-flow";
  stage.style.setProperty("--flow", 'url("' + filterUrl.href + '")');

  // Intensidad original por tema: no se alteran los valores visuales.
  const strength = {
    drill: 48, badbad: 54, epic: 52, fantom: 52, jay: 48,
    sad: 50, vhs: 38, cinema: 40, jamaica: 50, aurora: 51
  };

  let raf = 0;
  let lastDx = null;
  let lastDy = null;
  const reducedMotion = win.matchMedia
    ? win.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  function applyTheme() {
    const key = stage.dataset.th || "";
    displacement.setAttribute("scale", String(strength[key] || 42));
  }

  function canAnimate() {
    return !doc.hidden &&
      !(reducedMotion && reducedMotion.matches) &&
      !root.hasAttribute("data-lq");
  }

  function stop() {
    if (!raf) return;
    win.cancelAnimationFrame(raf);
    raf = 0;
  }

  function render(now) {
    raf = 0;
    if (!canAnimate()) return;

    const t = now / 1000;
    const dx = (55 * Math.sin(t * 1.08) + 20 * Math.sin(t * 1.82)).toFixed(2);
    const dy = (39 * Math.cos(t * 0.86) + 15 * Math.sin(t * 1.47)).toFixed(2);

    // No invalidar el filtro si el valor subpíxel no ha cambiado.
    if (dx !== lastDx) {
      offset.setAttribute("dx", dx);
      lastDx = dx;
    }
    if (dy !== lastDy) {
      offset.setAttribute("dy", dy);
      lastDy = dy;
    }

    raf = win.requestAnimationFrame(render);
  }

  function syncAnimation() {
    if (canAnimate()) {
      if (!raf) raf = win.requestAnimationFrame(render);
    } else {
      stop();
    }
  }

  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(stage, {
    attributes: true,
    attributeFilter: ["data-th"]
  });

  const qualityObserver = new MutationObserver(syncAnimation);
  qualityObserver.observe(root, {
    attributes: true,
    attributeFilter: ["data-lq"]
  });

  doc.addEventListener("visibilitychange", syncAnimation);
  win.addEventListener("pagehide", stop);
  win.addEventListener("pageshow", syncAnimation);

  if (reducedMotion) {
    if (typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", syncAnimation);
    } else if (typeof reducedMotion.addListener === "function") {
      reducedMotion.addListener(syncAnimation);
    }
  }

  applyTheme();
  syncAnimation();
})();