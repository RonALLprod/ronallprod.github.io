(() => {
  "use strict";

  const doc = document;
  const stage = doc.getElementById("stage");
  const title = doc.getElementById("ttl");
  const displacement = doc.getElementById("thFlowD");
  const offset = doc.getElementById("thFlowOffset");

  if (!stage || !title || !displacement || !offset) return;

  const filterUrl = new URL(doc.location.href);
  filterUrl.hash = "th-flow";
  stage.style.setProperty("--flow", 'url("' + filterUrl.href + '")');

  // Distorsión deliberadamente visible, con formas amplias y orgánicas.
  const strength = {
    drill: 48, badbad: 54, epic: 52, fantom: 52, jay: 48,
    sad: 50, vhs: 38, cinema: 40, jamaica: 50, aurora: 51
  };

  let lqSkip = false, frameN = 0;
  let raf = 0;
  let disposed = false;

  function applyTheme() {
    const key = stage.dataset.th || "";
    displacement.setAttribute("scale", String(strength[key] || 42));
  }

  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(stage, { attributes: true, attributeFilter: ["data-th"] });

  function render(now) {
    if (disposed) return;
    raf = requestAnimationFrame(render);
    if (doc.hidden || !title.offsetParent) return;
    if ((frameN = (frameN + 1) | 0) & 1) return;   // 30 fps: el desplazamiento es lento y el filtro es caro
    // calidad baja: sigue moviéndose, pero actualiza un fotograma sí y otro no
    if (doc.documentElement.hasAttribute("data-lq") && (lqSkip = !lqSkip)) return;

    // Actualización en cada frame: sin temporizador de 46/82/115 ms ni
    // reducción automática de cadencia que hacía entrecortado el movimiento.
    const t = now / 1000;
    const dx = 55 * Math.sin(t * 1.08) + 20 * Math.sin(t * 1.82);
    const dy = 39 * Math.cos(t * 0.86) + 15 * Math.sin(t * 1.47);
    offset.setAttribute("dx", dx.toFixed(2));
    offset.setAttribute("dy", dy.toFixed(2));
  }

  function onVisibilityChange() {
    if (!doc.hidden && !disposed) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    }
  }

  doc.addEventListener("visibilitychange", onVisibilityChange);
  applyTheme();
  raf = requestAnimationFrame(render);

  window.addEventListener("pagehide", () => {
    disposed = true;
    cancelAnimationFrame(raf);
    themeObserver.disconnect();
    doc.removeEventListener("visibilitychange", onVisibilityChange);
  }, { once: true });
})();
