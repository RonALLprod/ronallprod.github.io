/* V83 · fondo COMP: tipografía cinética con el nombre del beat, humo con el color de la portada,
   onda de audio, partículas, grano y líneas. Negro de base; todo reacciona al 808.
   Un solo canvas WebGL a media resolución; se apaga solo si el equipo va lento. */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || root.classList.contains('rm')) return;
const $ = s => D.querySelector(s);

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform sampler2D uType,uWave;
uniform vec2 uRes,uArt;
uniform float uT,uE,uH,uScr,uRows,uTw;
uniform vec3 uL,uR,uU,uD;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float tx(vec2 u){return texture2D(uType,u).r;}
void main(){
 float asp=uRes.x/uRes.y;
 vec2 p=(v-.5)*vec2(asp,1.), a=(uArt-.5)*vec2(asp,1.);
 vec3 tint=mix(mix(uL,uR,v.x),mix(uD,uU,v.y),.5);
 float E=uE, H=uH;

 /* humo con el color de la portada, más denso cerca de ella */
 vec2 q=p*1.3+vec2(uT*.018,-uT*.011);
 vec2 w=vec2(fbm(q+uT*.04),fbm(q+7.3-uT*.03));
 float sm=smoothstep(.28,.9,fbm(q+w*(1.7+H*1.3)));
 float glow=exp(-length(p-a)*1.8);
 vec3 col=tint*sm*(.14+glow*.55)*(.55+E);
 col+=tint*glow*glow*(.12+E*.28+H*.3);

 /* tipografía cinética: el título en filas que se deslizan en sentidos opuestos */
 float ry=v.y/uRows, id=floor(ry), fy=fract(ry);
 float dir=mod(id,2.)<1.?1.:-1.;
 float x=v.x*uRes.x/(uTw*uRows*uRes.y)+uScr*dir*.3+uT*.01*dir+id*.37;
 float ca=H*.012;
 vec2 tu=vec2(fract(x),fy);
 vec2 dx=vec2(1.5/(uTw*256.),0.), dy=vec2(0.,1.5/256.);
 float c=tx(tu);
 float e=abs(c-.25*(tx(tu+dx)+tx(tu-dx)+tx(tu+dy)+tx(tu-dy)))*3.4;
 float gl2=.25*(tx(tu+dx*7.)+tx(tu-dx*7.)+tx(tu+dy*7.)+tx(tu-dy*7.));
 vec3 tc=vec3(tx(vec2(fract(x+ca),fy)),c,tx(vec2(fract(x-ca),fy)));
 float mk=smoothstep(0.,.45,1.-abs(v.y-.5)*1.85)*(.55+.45*smoothstep(.1,.7,v.x));
 vec3 ivory=vec3(.96,.94,.9);
 col+=(ivory*e*(.09+E*.1)+tc*mix(ivory,tint*1.6,.55)*H*.2+tint*1.4*gl2*H*.22)*mk;

 /* destello anamórfico horizontal en cada golpe */
 float st=exp(-abs(p.y-a.y)*48.)*exp(-abs(p.x-a.x)*.8)*H;
 col+=mix(tint,vec3(1.),.3)*st*.5;

 /* onda del audio abajo */
 float wv=texture2D(uWave,vec2(v.x,.5)).r*2.-1.;
 float d=abs(v.y-.13-wv*.06*(.4+E))*uRes.y;
 float fade=smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x);
 col+=mix(ivory,tint,.4)*(smoothstep(1.6,0.,d)*.34+exp(-d*.07)*.1*(.4+E))*fade;

 /* partículas que suben */
 vec3 pt=vec3(0.);
 for(int i=0;i<2;i++){
  float sc=float(i)*14.+22.;
  vec2 g=vec2(v.x*asp,v.y)*sc; g.y-=uT*(.35+float(i)*.25);
  vec2 ii=floor(g), f=fract(g)-.5;
  float r=h(ii+float(i)*31.7);
  vec2 o=vec2(h(ii+3.1),h(ii+9.7))-.5;
  float tw=.5+.5*sin(uT*(1.+r*3.)+r*40.);
  pt+=vec3(smoothstep(.07,.0,length(f-o*.6))*step(.82,r)*tw)*(.25+E*.7);
 }
 col+=pt*ivory*.55;

 /* gradación final: curva suave, viñeta, líneas y grano */
 col=1.-exp(-col*1.25);
 col*=1.-.6*pow(length(v-.5)*1.3,2.4);
 col*=.92+.08*(.5+.5*sin(gl_FragCoord.y*3.14159));
 col+=(h(gl_FragCoord.xy+fract(uT)*173.)-.5)*.05*(.6+E*.6);
 gl_FragColor=vec4(max(col,0.),1.);
}`;

function boot() {
  const scene = $('.scene');
  if (!scene) return;
  const cv = D.createElement('canvas'); cv.className = 'bgcv'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return;

  let prog;
  try {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn(e); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const k of ['uType', 'uWave', 'uRes', 'uArt', 'uT', 'uE', 'uH', 'uScr', 'uRows', 'uTw', 'uL', 'uR', 'uU', 'uD']) U[k] = gl.getUniformLocation(prog, k);

  const mkTex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  };
  const tType = mkTex(), tWave = mkTex();
  const bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };

  /* ── título como textura ── */
  const tc = D.createElement('canvas'), tcx = tc.getContext('2d');
  let tw = 8;
  const titleEl = () => $('#ttl') || $('#bp-ttl');
  const drawType = () => {
    const t = titleEl();
    const s = ((t && t.textContent) || 'RONALL PROD').replace(/\s+/g, ' ').trim().toUpperCase() || 'RONALL PROD';
    const fam = (t && getComputedStyle(t).fontFamily) || 'sans-serif';
    let fs = 190;
    tcx.font = fs + 'px ' + fam;
    let w = tcx.measureText(s).width;
    if (w + 140 > 4000) { fs *= 4000 / (w + 140); w = w * fs / 190; }
    tc.width = Math.ceil(w + 140); tc.height = 256;
    tcx.fillStyle = '#000'; tcx.fillRect(0, 0, tc.width, 256);
    tcx.font = fs + 'px ' + fam; tcx.fillStyle = '#fff'; tcx.textBaseline = 'alphabetic';
    tcx.fillText(s, 0, 128 + fs * .35);
    tw = tc.width / 256;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    bind(0, tType); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
  };

  /* ── colores de los cuatro lados de la portada ── */
  const DEF = [[.55, .08, .1], [.8, .78, .74], [.35, .33, .32], [.5, .07, .09]];
  let cols = DEF.map(c => c.slice()), tgt = DEF.map(c => c.slice());
  const edgeColors = img => {
    const c = D.createElement('canvas'); c.width = c.height = 24;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
    return [[0, 4, 8, 16], [16, 4, 8, 16], [4, 0, 16, 8], [4, 16, 16, 8]].map(([px, py, w, hh]) => {
      const p = x.getImageData(px, py, w, hh).data; let r = 0, g = 0, b = 0, W = 0;
      for (let i = 0; i < p.length; i += 4) {
        const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
        r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; W += k;
      }
      const m = Math.max(r, g, b) / W || 1, boost = Math.min(2.2, 190 / m);
      return [r, g, b].map(q => Math.min(1, q / W * boost / 255));
    });
  };
  const img = $('#cimg'), art = $('#art');
  const readCover = () => {
    if (!img || !img.complete || !img.naturalWidth) return;
    try { tgt = edgeColors(img); } catch (e) {}
  };
  if (img) { img.addEventListener('load', readCover); readCover(); }

  /* ── estado animado ── */
  let hit = 0, scr = 0, scrV = 0;
  const kick = s => { hit = Math.min(1, hit + s * .9); scrV += s * 2.4; };
  addEventListener('ron:hit', e => kick((e.detail && e.detail.s) || .6));

  let ttlT = 0;
  const retitle = () => { clearTimeout(ttlT); ttlT = setTimeout(() => { drawType(); kick(.6); }, 120); };
  const t0 = titleEl();
  if (t0) new MutationObserver(retitle).observe(t0, { childList: true, subtree: true, characterData: true });
  drawType();
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(drawType);

  /* ── onda de audio ── */
  const WV = new Uint8Array(256).fill(128), wf = new Float32Array(256).fill(128);
  let wb = null;
  const wave = () => {
    const P = window.RON && RON.P, au = P && P.audio, R = au && au._ron;
    const live = R && au && !au.paused && R.analyser;
    if (live) {
      if (!wb) wb = new Uint8Array(R.analyser.fftSize);
      R.analyser.getByteTimeDomainData(wb);
      for (let i = 0; i < 256; i++) wf[i] += (wb[i * 8] - wf[i]) * .55;
    } else for (let i = 0; i < 256; i++) wf[i] += (128 - wf[i]) * .15;
    for (let i = 0; i < 256; i++) WV[i] = wf[i];
    bind(1, tWave); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, WV);
    return !!live;
  };

  /* ── tamaño, centro de la portada y bucle ── */
  let sc = innerWidth > 900 ? .5 : .65, W = 0, Hh = 0;
  const size = () => {
    const w = Math.max(2, Math.round(innerWidth * sc)), h = Math.max(2, Math.round(innerHeight * sc));
    if (w !== W || h !== Hh) { W = cv.width = w; Hh = cv.height = h; gl.viewport(0, 0, W, Hh); }
  };
  addEventListener('resize', size); size();
  let ax = .72, ay = .5, tax = .72, tay = .5;
  const where = () => {
    if (art && art.offsetParent) {
      const r = art.getBoundingClientRect();
      tax = (r.left + r.width / 2) / innerWidth; tay = 1 - (r.top + r.height / 2) / innerHeight;
      tax = Math.min(1.1, Math.max(-.1, tax)); tay = Math.min(1.2, Math.max(-.2, tay));
    } else { tax = .72; tay = .5; }
  };

  scene.appendChild(cv); root.classList.add('bg-on');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });

  let raf = 0, last = performance.now(), T = 0, tick = 0, slow = 0, skip = 0;
  const stop = () => { cancelAnimationFrame(raf); cv.remove(); root.classList.remove('bg-on'); };
  const frame = now => {
    raf = requestAnimationFrame(frame);
    if (D.hidden || root.classList.contains('license-window-open')) { last = now; return; }
    const E0 = parseFloat(root.style.getPropertyValue('--hit')) || 0;
    const playing = E0 > .01 || hit > .02;
    if (!playing && (skip ^= 1)) return; /* en reposo, 30 cuadros por segundo */
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    T = (T + dt) % 600;
    hit *= Math.exp(-dt / .2);
    scrV *= Math.exp(-dt * 4.5); scr += scrV * dt;
    const k = 1 - Math.exp(-dt * 3);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cols[i][j] += (tgt[i][j] - cols[i][j]) * k;
    if ((tick++ & 7) === 0) where();
    ax += (tax - ax) * (1 - Math.exp(-dt * 6)); ay += (tay - ay) * (1 - Math.exp(-dt * 6));
    wave();
    bind(0, tType); bind(1, tWave);
    gl.uniform1i(U.uType, 0); gl.uniform1i(U.uWave, 1);
    gl.uniform2f(U.uRes, W, Hh); gl.uniform2f(U.uArt, ax, ay);
    gl.uniform1f(U.uT, T); gl.uniform1f(U.uE, Math.min(1, E0)); gl.uniform1f(U.uH, hit); gl.uniform1f(U.uScr, scr);
    gl.uniform1f(U.uRows, W / Hh < 1 ? .15 : .3); gl.uniform1f(U.uTw, tw);
    gl.uniform3fv(U.uL, cols[0]); gl.uniform3fv(U.uR, cols[1]); gl.uniform3fv(U.uU, cols[2]); gl.uniform3fv(U.uD, cols[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* calidad adaptable: primero baja la resolución, si aun así va lento, se apaga */
    if (playing) {
      slow = dt > .03 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 90) { slow = 0; if (sc > .32) { sc *= .75; size(); } else stop(); }
    }
  };
  raf = requestAnimationFrame(frame);
  D.addEventListener('visibilitychange', () => { last = performance.now(); });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
