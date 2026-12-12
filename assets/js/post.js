/* V82 · POST cinematográfico: bloom multipasada, punch de cámara con motion blur real y luz ambiente.
   Todo lo mueve la envolvente del 808 (24–145 Hz). Sin música, todo queda quieto y limpio. */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || root.classList.contains('rm')) return;
const $ = s => D.querySelector(s);

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const HEAD = 'precision mediump float;varying vec2 v;uniform sampler2D uS,uB1,uB2,uOld,uSt;';
const BRIGHT = HEAD + `void main(){vec3 c=texture2D(uS,v).rgb;
 float l=max(dot(c,vec3(.299,.587,.114)),max(c.r,max(c.g,c.b))*.72);
 gl_FragColor=vec4(c*(c*1.3+.25)*smoothstep(.24,.8,l),1.);}`;
const BLUR = HEAD + `uniform vec2 uD;void main(){vec3 c=texture2D(uS,v).rgb*.227;
 c+=(texture2D(uS,v+uD*1.385).rgb+texture2D(uS,v-uD*1.385).rgb)*.316;
 c+=(texture2D(uS,v+uD*3.231).rgb+texture2D(uS,v-uD*3.231).rgb)*.070;gl_FragColor=vec4(c,1.);}`;
const COMP = HEAD + `uniform float uZ,uZv,uE,uMix,uT,uK;uniform vec2 uO,uOv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float rd(vec2 f){vec2 q=abs(f-.5)-vec2(.45);return length(max(q,0.))+min(max(q.x,q.y),0.)-.05;}
void main(){
 float j=h(v*517.+uT)-.5;
 vec2 d=(v-.5)*uK;
 vec2 f=d+.5;
 float dist=rd(f);
 float mk=1.-smoothstep(-.004,.004,dist);
 float fall=exp(-max(dist,0.)*7.5);
 vec3 col=vec3(0.);
 for(int i=0;i<16;i++){
  float s=(float(i)+j)/15.-.5;
  vec2 u=.5+d/(uZ+uZv*s)+uO+uOv*s;
  vec3 c=texture2D(uS,u).rgb;
  if(uMix<1.){vec3 o=texture2D(uOld,.5+(u-.5)/(1.+uMix*.35)).rgb;c=mix(o,c,smoothstep(0.,1.,uMix));}
  col+=c;
 }
 col=col/16.*mk;
 col*=1.-.38*pow(length(d)*1.3,3.);
 vec2 bu=.5+d/uZ+uO;
 vec3 bl=(texture2D(uB1,bu).rgb*.8+texture2D(uB2,bu).rgb*1.05)*fall;
 vec3 sk=max(texture2D(uSt,bu).rgb-.08,0.)*(.3+uE*.55)*fall;
 vec3 B=bl*(1.+uE*.45)+sk;
 float lm=dot(B,vec3(.299,.587,.114));
 B=max(mix(vec3(lm),B,1.35),0.);
 B=B/(1.+B*.9)*1.55;
 col=1.-(1.-min(col,1.))*(1.-min(B*.8,1.));
 col=mix(col,col*col*(3.-2.*col),.3);
 col+=((h(v*733.+uT)-.5)*.04+j/160.)*(mk+fall*.3);
 col=max(col,0.);
 float a=clamp(max(mk,max(col.r,max(col.g,col.b))),0.,1.);
 gl_FragColor=vec4(min(col,a),a);}`;

function makeArt(host) {
  const cv = D.createElement('canvas'); cv.className = 'post-art-cv'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = fs => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u = {}; for (const k of ['uS', 'uB1', 'uB2', 'uOld', 'uSt', 'uD', 'uZ', 'uZv', 'uK', 'uE', 'uMix', 'uT', 'uO', 'uOv']) u[k] = gl.getUniformLocation(p, k);
    return { p, u };
  };
  const tex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  };
  const fbo = n => {
    const t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, n };
  };
  let bright, blur, comp, cur, old, a, b, c, d, e, f;
  try {
    bright = prog(BRIGHT); blur = prog(BLUR); comp = prog(COMP);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    cur = tex(); old = tex(); a = fbo(256); b = fbo(256); c = fbo(96); d = fbo(96); e = fbo(256); f = fbo(256);
  } catch (e) { console.warn(e); return null; }
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = (pg, src, dst, dx, dy) => {
    gl.useProgram(pg.p); bind(0, src); gl.uniform1i(pg.u.uS, 0); if (pg.u.uD) gl.uniform2f(pg.u.uD, dx, dy);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.n, dst.n); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let prev = null;
  const o = { cv, ready: false };
  o.load = img => {
    const cn = D.createElement('canvas'); cn.width = cn.height = 1024;
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    cn.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 1024, 1024);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const put = (t, src) => { bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };
    put(old, prev || cn); put(cur, cn); prev = cn;
    /* el bloom solo se recalcula al cambiar de portada */
    pass(bright, cur, a);
    pass(blur, a.t, e, 4 / a.n, 0);
    for (let i = 0; i < 4; i++) { pass(blur, e.t, f, 4 / a.n, 0); pass(blur, f.t, e, 4 / a.n, 0); }
    for (let i = 1; i <= 2; i++) { pass(blur, a.t, b, i / a.n, 0); pass(blur, b.t, a, 0, i / a.n); }
    pass(blur, a.t, c, 1 / c.n, 0);
    for (let i = 1; i <= 3; i++) { pass(blur, c.t, d, 0, i * 1.4 / c.n); pass(blur, d.t, c, i * 1.4 / c.n, 0); }
    o.ready = true;
  };
  o.draw = (n, z, zv, e, mix, t, ox, oy, ovx, ovy) => {
    if (cv.width !== n) { cv.width = cv.height = n; }
    gl.useProgram(comp.p); const u = comp.u;
    bind(0, cur); bind(1, a.t); bind(2, c.t); bind(3, old); bind(4, e.t);
    gl.uniform1i(u.uS, 0); gl.uniform1i(u.uB1, 1); gl.uniform1i(u.uB2, 2); gl.uniform1i(u.uOld, 3); gl.uniform1i(u.uSt, 4);
    gl.uniform1f(u.uK, 1.36); gl.uniform1f(u.uZ, z); gl.uniform1f(u.uZv, zv); gl.uniform1f(u.uE, e); gl.uniform1f(u.uMix, mix); gl.uniform1f(u.uT, t);
    gl.uniform2f(u.uO, ox, oy); gl.uniform2f(u.uOv, ovx, ovy);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, n, n); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  cv.addEventListener('webglcontextlost', ev => { ev.preventDefault(); o.ready = false; cv.remove(); root.classList.remove('post-art'); });
  host.appendChild(cv);
  return o;
}

/* colores de los cuatro lados de la portada: de ahí sale la luz del fondo */
function edgeColors(img) {
  const c = D.createElement('canvas'); c.width = c.height = 24;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
  return [[0, 4, 8, 16], [16, 4, 8, 16], [4, 0, 16, 8], [4, 16, 16, 8]].map(([px, py, w, h]) => {
    const p = x.getImageData(px, py, w, h).data; let r = 0, g = 0, b = 0, W = 0;
    for (let i = 0; i < p.length; i += 4) {
      const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
      r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; W += k;
    }
    const m = Math.max(r, g, b) / W || 1, boost = Math.min(2.2, 190 / m);
    return [r, g, b].map(v => Math.round(v / W * boost)).join(',');
  });
}

function boot() {
  window.RonPost = true;
  const art = $('#art'), img = $('#cimg'), scene = $('.scene');
  if (!art || !img || !scene) return;
  let A = null;
  try { A = makeArt(art); } catch (e) {}
  const amb = D.createElement('div'); amb.className = 'post-amb'; amb.innerHTML = '<i></i><i></i><i></i><i></i>';
  scene.appendChild(amb); root.classList.add('post-bg');

  let mix = 1, src = '', last = 0, T = 0, TT = 0, raf = 0, slow = 0;
  const load = () => {
    if (!img.complete || !img.naturalWidth || img.src === src) return;
    const first = !src; src = img.src;
    try {
      edgeColors(img).forEach((c, i) => amb.children[i].style.setProperty('--c', c));
      if (A) { A.load(img); root.classList.add('post-art'); }
    } catch (e) { console.warn(e); return; }
    if (!first) { mix = 0; punch(.9); }
  };

  /* resorte de cámara: un golpe empuja, el resorte vuelve sin rebotar de más */
  const S = { z: 0, zv: 0, x: 0, xv: 0, y: 0, yv: 0 };
  let side = 1;
  const punch = s => {
    side = -side;
    dispatchEvent(new CustomEvent('ron:hit', { detail: { s } }));
    S.zv += 1.55 * s; S.xv += side * .28 * s; S.yv -= .2 * s;
  };
  const step = dt => {
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) for (const k of ['z', 'x', 'y']) {
      S[k + 'v'] += (-420 * S[k] - 30 * S[k + 'v']) * h; S[k] += S[k + 'v'] * h;
    }
  };

  /* seguidor del bajo: ataque inmediato, caída corta, normalizado al pico del propio beat */
  let eS = 0, env = 0, floor = 0, peak = .12, prevE = 0, lastHit = 0, buf = null;
  const bass = (now, dt) => {
    const P = window.RON && RON.P, au = P && P.audio, R = au && au._ron;
    let raw = 0;
    if (R && !au.paused && R.detectors) {
      const an = R.detectors.sub.analyser;
      if (!buf) buf = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(buf);
      let sum = 0; const from = buf.length - 768; /* solo los últimos ~17 ms: sin retraso */
      for (let i = from; i < buf.length; i++) sum += buf[i] * buf[i];
      raw = Math.sqrt(sum / 768);
    }
    peak = Math.max(raw, peak * Math.exp(-dt / 6), .06);
    const x = raw / peak;
    env = x > env ? env + (x - env) * (1 - Math.exp(-dt / .006)) : env + (x - env) * (1 - Math.exp(-dt / .09));
    floor += (env - floor) * (1 - Math.exp(-dt / (env > floor ? .16 : .06)));
    const rise = env - floor;
    if (rise > .16 && env > .42 && env > prevE && now - lastHit > 150) { lastHit = now; punch(Math.min(1, .35 + rise * 1.3)); }
    prevE = env;
    return Math.pow(env, 2.2);
  };

  /* los efectos viejos ya no sacuden nada */
  if (window.RonFX) window.RonFX.kick = window.RonFX.shake = window.RonFX.whip = window.RonFX.punch = window.RonFX.push = window.RonFX.flare = () => {};

  const ttl = $('#ttl');
  const enter = () => ttl && ttl.animate && ttl.animate([
    { transform: 'scale(1.16)', filter: 'blur(12px)', opacity: 0 }, { transform: 'scale(1)', filter: 'blur(0px)', opacity: 1 }
  ], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' });
  img.addEventListener('load', () => { load(); enter(); }); load();
  D.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && !b.classList.contains('on')) punch(.45); }, true);

  let shown = '';
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now; T = (T + dt) % 100; TT += dt;
    const e0 = bass(now, dt);
    eS += (e0 - eS) * (1 - Math.exp(-dt / (e0 > eS ? .03 : .14)));
    const e = Math.min(1, eS);
    step(dt);
    mix = Math.min(1, mix + dt / .5);
    const by = Math.sin(TT * .6) * 6 + Math.sin(TT * 1.3) * 2;
    const v = e.toFixed(2) + '|' + S.z.toFixed(3) + '|' + S.x.toFixed(3) + '|' + by.toFixed(1);
    if (v !== shown) {
      shown = v;
      root.style.setProperty('--hit', e.toFixed(2));
      root.style.setProperty('--z', Math.max(-.02, S.z).toFixed(4));
      root.style.setProperty('--sx', (S.x * 90).toFixed(2) + 'px');
      root.style.setProperty('--by', by.toFixed(1) + 'px');
    }
    if (A && A.ready && art.offsetParent && !root.classList.contains('license-window-open')) {
      const n = Math.min(1100, Math.round(art.offsetWidth * 1.36 * Math.min(devicePixelRatio || 1, 2)));
      if (n > 1) {
        const bz = Math.sin(TT * .53) * .007, bx = Math.sin(TT * .37) * .005 + Math.sin(TT * .91) * .003, byy = Math.cos(TT * .29) * .005 + Math.sin(TT * .73) * .003;
        A.draw(n, 1.045 + Math.max(-.03, S.z) * 1.5 + bz, S.zv * .045, e, mix, T,
          S.x * .5 + bx, S.y * .5 + byy, S.xv * .011, S.yv * .011);
      }
    }
    slow = dt > .038 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 180) { cancelAnimationFrame(raf); if (A) A.cv.remove(); amb.remove(); root.classList.remove('post-art', 'post-bg'); root.style.removeProperty('--hit'); }
  }
  raf = requestAnimationFrame(frame);
  D.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!D.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
