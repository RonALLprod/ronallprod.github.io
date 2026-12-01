(() => {
  "use strict";

  const doc = document;
  const root = doc.documentElement;
  const stage = doc.getElementById("stage");
  const title = doc.getElementById("ttl");
  const turbulence = doc.getElementById("thFlowT");
  const displacement = doc.getElementById("thFlowD");
  const offset = doc.getElementById("thFlowOffset");

  if (!stage || !title || !turbulence || !displacement || !offset) return;

  // Resolve the SVG filter against the private HTML document, not the CSS file.
  const filterUrl = new URL(doc.location.href);
  filterUrl.hash = "th-flow";
  stage.style.setProperty("--flow", 'url("' + filterUrl.href + '")');

  const strength = {
    drill: 23, badbad: 28, epic: 26, fantom: 26, jay: 23,
    sad: 25, vhs: 16, cinema: 17, jamaica: 24, aurora: 25
  };
  const mediaReduce = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  let raf = 0;
  let lastFrame = 0;
  let lastUpdate = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  let lowPerformance = false;
  let disposed = false;

  function applyTheme() {
    const key = stage.dataset.th || "";
    const base = strength[key] || 10;
    displacement.setAttribute("scale", String(base));
  }

  // Theme changes are independent from the audio/WebGL render loop.
  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(stage, { attributes: true, attributeFilter: ["data-th"] });

  function render(now) {
    if (disposed) return;
    raf = requestAnimationFrame(render);

    if (doc.hidden) {
      lastFrame = 0;
      lastUpdate = 0;
      return;
    }

    if (lastFrame) {
      const frameMs = now - lastFrame;
      if (frameMs > 42) {
        slowFrames++;
        fastFrames = 0;
      } else if (frameMs < 25) {
        slowFrames = Math.max(0, slowFrames - 1);
        fastFrames++;
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
        fastFrames = 0;
      }

      // Degrade update cadence instead of disabling the title distortion.
      if (slowFrames >= 30) {
        lowPerformance = true;
        slowFrames = 0;
        fastFrames = 0;
      } else if (lowPerformance && fastFrames >= 150) {
        lowPerformance = false;
        fastFrames = 0;
      }
    }
    lastFrame = now;

    const reduce = !!(mediaReduce && mediaReduce.matches);
    const interval = reduce ? 115 : lowPerformance ? 82 : 46;
    if (now - lastUpdate < interval) return;
    lastUpdate = now;

    const key = stage.dataset.th || "";
    const base = strength[key] || 10;
    const motionAmount = reduce ? 0.86 : lowPerformance ? 0.9 : 1;
    const t = now / 1000;

    // Use the same live displacement map on both title pseudo-elements:
    // text and bloom deform together instead of drifting apart.
    const scale = base * motionAmount * (0.9 + 0.1 * Math.sin(t * 0.23));
    displacement.setAttribute("scale", scale.toFixed(2));

    // La frecuencia queda fija y baja: el mapa se suaviza en el SVG antes
    // de desplazar la letra, evitando ruido granular y artefactos tipo píxel.
    // La sensación de flujo viene del movimiento continuo de este mapa.
    const dx = 30 * motionAmount * Math.sin(t * 0.22) + 9 * Math.sin(t * 0.43);
    const dy = 21 * motionAmount * Math.cos(t * 0.18) + 6 * Math.sin(t * 0.33);
    offset.setAttribute("dx", dx.toFixed(2));
    offset.setAttribute("dy", dy.toFixed(2));
  }

  function resetTiming() {
    lastFrame = 0;
    lastUpdate = 0;
  }

  doc.addEventListener("visibilitychange", resetTiming);
  if (mediaReduce && mediaReduce.addEventListener) {
    mediaReduce.addEventListener("change", resetTiming);
  }

  applyTheme();
  raf = requestAnimationFrame(render);

  window.addEventListener("pagehide", () => {
    disposed = true;
    cancelAnimationFrame(raf);
    themeObserver.disconnect();
    doc.removeEventListener("visibilitychange", resetTiming);
  }, { once: true });
})();