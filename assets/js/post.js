/* V80 · POST: comp estilo After Effects (bloom HDR, motion blur, distorsión, glitch) reactivo al kick.
   Dos canvas WebGL pequeños: fondo (baja resolución) y portada. Se apaga con html.lite / html.rm. */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || root.classList.contains('rm')) return;
const $ = s => D.querySelector(s);

const COMMON = `precision mediump float;varying vec2 v;uniform sampler2D uA,uB;uniform float uT,uK,uMix,uLv;uniform vec2 uRes,uP;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float lm(vec3 c){return dot(c,vec3(.299,.587,.114));}
const vec3 RED=vec3(.83,.08,.11),IVORY=vec3(.95,.93,.89);`;

/* portada: turbulent displace + zoom blur radial + aberración + glow + glitch */
const ART = COMMON + `
vec3 tex(vec2 u){u=clamp(u,.001,.999);if(uMix>=1.)return texture2D(uB,u).rgb;
 float m=smoothstep(0.,1.,clamp(uMix*1.8-n(vec2(u.y*9.,u.x*2.))*.8,0.,1.));
 return mix(texture2D(uA,u+vec2(m*.18,0.)).rgb,texture2D(uB,u-vec2((1.-m)*.18,0.)).rgb,m);}
void main(){
 float tr=1.-abs(uMix*2.-1.);
 vec2 c=vec2(.5)+uP*.04, u=v;
 u=(u-.5)*(.95-uK*.085-uLv*.03)+.5+uP*.012;
 u+=(vec2(n(v*4.+uT*.35),n(v*4.-uT*.3+9.))-.5)*(.008+uK*.034+uLv*.008+tr*.11);
 float band=floor(v.y*28.), g=step(.86,h(vec2(band,floor(uT*24.))))*max(uK-.3,tr*.8);
 u.x+=(h(vec2(band,3.))-.5)*.19*g;
 vec2 d=u-c; float amt=.012+uK*.17+uLv*.02+tr*.2, ca=.0055+uK*.038+uLv*.006+tr*.045+g*.04, j=h(v*uRes+uT)*.1;
 vec3 col=vec3(0.);
 for(int i=0;i<9;i++){float f=(float(i)+j*9.)/9.;vec2 s=c+d*(1.-amt*f);
  col+=vec3(tex(s+d*ca).r,tex(s).g,tex(s-d*ca).b);}
 col/=9.;
 vec3 glow=vec3(0.);
 for(int i=0;i<24;i++){float f=float(i), a=f*2.39996, r=.006+sqrt(f/24.)*(.055+uK*.03);
  vec3 s=tex(u+vec2(cos(a),sin(a))*r);float mx=max(s.r,max(s.g,s.b)),sat=mx-min(s.r,min(s.g,s.b));
  glow+=s*smoothstep(.3,.85,lm(s)+sat*.5);}
 glow/=24.;
 col=max((col-.5)*1.24+.47,0.);
 col*=.92+uK*.22;
 col=1.-(1.-clamp(col,0.,1.))*(1.-clamp(glow*(.85+uK*1.1+uLv*.4),0.,1.)); /* screen: no quema */
 col*=1.-.5*pow(length(v-.5)*1.2,3.);
 col*=.94+.06*sin(v.y*uRes.y*1.6);
 col+=(h(v*uRes+fract(uT*7.))-.5)*(.085+uK*.08);
 gl_FragColor=vec4(col,1.);}`;

/* fondo: la portada desenfocada en espejo + humo, haces volumétricos y destello anamórfico */
const BG = COMMON + `
void main(){
 vec2 q=(v-.5)*(.8-uK*.12)+.5+uP*.03; q.y=1.-q.y;
 vec3 c=vec3(0.);
 for(int i=0;i<24;i++){float f=float(i),a=f*2.39996,r=.02+sqrt(f/24.)*.16;
  vec3 s=texture2D(uB,q+vec2(cos(a),sin(a))*r).rgb;c+=s*s;}
 c=sqrt(c/24.);
 float l=lm(c);
 c=clamp(mix(vec3(l),c,1.25),0.,1.);
 float vg=1.-smoothstep(.15,.85,length((v-vec2(.62,.55))*vec2(1.,1.1)));
 vec3 col=c*c*vg*(.32+uK*.55+uLv*.15);
 col+=(h(v*uRes+fract(uT*5.))-.5)*.012;
 gl_FragColor=vec4(col,1.);}`;

function make(fs, cls) {
  const cv = D.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; }
    gl.attachShader(pr, o);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const k of ['uA', 'uB', 'uT', 'uK', 'uMix', 'uLv', 'uRes', 'uP']) u[k] = gl.getUniformLocation(pr, k);
  const tex = [0, 1].map(i => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t;
  });
  gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const o = { cv, gl, u, ready: false, last: null };
  o.load = img => {
    const put = (i, src) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };
    const c = D.createElement('canvas'); c.width = c.height = 1024; /* potencia de 2, recorte centrado */
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 1024, 1024);
    put(0, o.last || c); put(1, c); o.last = c; o.ready = true;
  };
  o.draw = (w, h, t, k, mix, lv, px, py) => {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uT, t); gl.uniform1f(u.uK, k); gl.uniform1f(u.uMix, mix);
    gl.uniform1f(u.uLv, lv); gl.uniform2f(u.uP, px, py); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); o.ready = false; cv.remove(); root.classList.remove('post-art', 'post-bg'); });
  return o;
}

function boot() {
  const art = $('#art'), img = $('#cimg'), scene = $('.scene');
  if (!art || !img || !scene) return;
  const A = make(ART, 'post-art-cv'), B = make(BG, 'post-bg-cv');
  if (A) art.appendChild(A.cv);
  const halo = D.createElement('img'); halo.className = 'post-halo'; halo.alt = ''; halo.setAttribute('aria-hidden', 'true');
  art.parentNode.insertBefore(halo, art);
  if (B) scene.appendChild(B.cv);

  let k = 0, mix = 1, px = 0, py = 0, tx = 0, ty = 0, src = '', last = 0, T = 0, bgSkip = 0, lastIdle = 0, slow = 0, raf = 0;
  const hit = a => { k = Math.max(k, Math.min(1, a)); };
  const load = () => {
    if (!img.complete || !img.naturalWidth || img.src === src) return;
    const first = !src; src = img.src; halo.src = src;
    try { if (A) { A.load(img); root.classList.add('post-art'); } if (B) { B.load(img); root.classList.add('post-bg'); } } catch (e) { return; }
    if (!first) { mix = 0; hit(.8); slam(); }
  };
  img.addEventListener('load', load); load();

  /* el detector 808 de ui.js llama a RonFX.kick */
  const FX = window.RonFX || (window.RonFX = {}), orig = FX.kick;
  FX.kick = function (a) { if (orig) orig.apply(FX, arguments); hit((a || .6) * 2.1); };

  /* título: entrada con motion blur direccional y rebote */
  const ttl = $('#ttl');
  function slam() {
    if (!ttl || !ttl.animate) return;
    ttl.animate([
      { transform: 'translateX(-9%) scaleX(1.35) skewX(-18deg)', filter: 'blur(14px)', opacity: 0 },
      { transform: 'translateX(1.2%) scaleX(.97) skewX(3deg)', filter: 'blur(1px)', opacity: 1, offset: .62 },
      { transform: 'none', filter: 'blur(0)', opacity: 1 }
    ], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
  }

  /* cambio de sección: barrido de obturador */
  const wipe = D.createElement('div'); wipe.className = 'post-wipe'; wipe.setAttribute('aria-hidden', 'true'); wipe.innerHTML = '<i></i><i></i>';
  const grain = D.createElement('div'); grain.className = 'post-grain'; grain.setAttribute('aria-hidden', 'true');
  D.body.append(wipe, grain);
  const gc = D.createElement('canvas'); gc.width = gc.height = 160;
  const gx = gc.getContext('2d'), gd = gx.createImageData(160, 160);
  for (let i = 0; i < gd.data.length; i += 4) { const val = Math.random() * 255; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = val; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
  D.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (!b || b.classList.contains('on')) return;
    wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go'); hit(.7);
  }, true);

  addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });

  let shown = -1;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T = (T + dt) % 600;
    const live = root.classList.contains('live');
    if (!live && now - lastIdle > 2600) { lastIdle = now; hit(.65); }
    k *= Math.exp(-dt * 5);
    mix = Math.min(1, mix + dt / .75);
    px += (tx - px) * dt * 4; py += (ty - py) * dt * 4;
    const lv = parseFloat(art.style.getPropertyValue('--lv')) || 0;
    const kk = k < .01 ? 0 : k;
    if (Math.abs(kk - shown) > .015) { shown = kk; root.style.setProperty('--hit', kk.toFixed(2)); }
    if (root.classList.contains('license-window-open')) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (A && A.ready && art.offsetParent) {
      const r = art.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const s = Math.min(720, Math.max(2, Math.round(art.offsetWidth * dpr)));
        A.draw(s, s, T, kk, mix, lv, px, py);
      }
    }
    if (B && B.ready && (kk > .08 || (bgSkip++ & 1) === 0)) {
      const sc = innerWidth < 700 ? .5 : .4;
      B.draw(Math.round(innerWidth * sc), Math.round(innerHeight * sc), T, kk, 1, lv, px, py);
    }
    /* equipo lento: se desmonta solo */
    slow = dt > .045 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 150) { cancelAnimationFrame(raf); A && A.cv.remove(); B && B.cv.remove(); wipe.remove(); grain.remove(); root.classList.remove('post-art', 'post-bg'); root.style.removeProperty('--hit'); }
  }
  raf = requestAnimationFrame(frame);
  D.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!D.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } });
  setTimeout(slam, 900);
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
