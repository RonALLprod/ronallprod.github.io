/* V84 · fondo COMP con cadena de post real: escena → bloom de tres niveles → composición.
   Tipografía cinética con motion blur y profundidad de campo, humo con el color de la portada,
   onda de audio, cámara en mano, grano y líneas. Sin partículas ni aberración cromática. */
(() => {
'use strict';
const D = document, root = D.documentElement;
if (root.classList.contains('lite') || root.classList.contains('rm')) return;
const $ = s => D.querySelector(s);
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
`;
const SCENE = HEAD + `
uniform sampler2D uType,uWave;
uniform vec2 uRes,uArt,uShake,uPar;
uniform float uT,uE,uH,uScr,uRows,uTw,uVel;
uniform vec3 uL,uR,uU,uD;
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 ty(vec2 u){return texture2D(uType,u).rgb;}
void main(){
 vec2 vv=v+uShake;
 float asp=uRes.x/uRes.y;
 vec2 p=(vv-.5)*vec2(asp,1.), a=(uArt-.5)*vec2(asp,1.);
 vec3 tint=mix(mix(uL,uR,vv.x),mix(uD,uU,vv.y),.5);
 float E=uE, H=uH;
 vec2 q=p*1.3+vec2(uT*.03,-uT*.02)+uPar*.25;
 vec2 w=vec2(fbm(q+uT*.06),fbm(q+7.3-uT*.05));
 float sm=smoothstep(.26,.88,fbm(q+w*(1.8+H*1.4)));
 float glow=exp(-length(p-a)*1.8);
 vec3 col=tint*sm*(.16+glow*.6)*(.6+E);
 col+=tint*glow*glow*(.14+E*.3+H*.34);
 float ry=vv.y/uRows, id=floor(ry);
 float fy=fract(ry+sin(uT*.42+id*2.1)*.018);
 float dir=mod(id,2.)<1.?1.:-1.;
 float base=vv.x*uRes.x/(uTw*uRows*uRes.y)+id*.37+uPar.x*.04;
 float sp=uScr*.3+uT*.03;
 vec3 acc=vec3(0.);
 for(int i=0;i<6;i++){acc+=ty(vec2(fract(base+dir*(sp-uVel*float(i)/5.)),fy));}
 acc/=6.;
 float far=abs(vv.y-.5)*2., dof=smoothstep(.25,.9,far);
 float line=mix(acc.r,acc.b*.8,dof*.8), fill=acc.g*(1.-dof*.6), glw=acc.b;
 float mk=smoothstep(0.,.45,1.-abs(vv.y-.5)*1.85)*(.6+.4*smoothstep(.1,.7,vv.x));
 float band=exp(-pow((fract(vv.x*.6-vv.y*.4-uT*.06)-.5)*7.,2.));
 vec3 ivory=vec3(.96,.94,.9);
 col+=(ivory*line*(.34+E*.4+band*.6)+mix(ivory,tint*1.7,.6)*fill*H*.55+tint*1.5*glw*(.12+H*.5+E*.15))*mk;
 float st=exp(-abs(p.y-a.y)*52.)*exp(-abs(p.x-a.x)*.75)*H;
 col+=mix(tint,vec3(1.),.35)*st*.8;
 float wv=texture2D(uWave,vec2(vv.x,.5)).r*2.-1.;
 float d=abs(vv.y-.13-wv*.06*(.4+E))*uRes.y;
 float fade=smoothstep(0.,.12,vv.x)*smoothstep(1.,.88,vv.x);
 col+=mix(ivory,tint,.4)*(smoothstep(1.8,0.,d)*.55+exp(-d*.09)*.14*(.4+E))*fade;
 gl_FragColor=vec4(min(col,1.),1.);
}`;
const BRIGHT = HEAD + `uniform sampler2D uS;void main(){vec3 c=texture2D(uS,v).rgb;
 float l=max(c.r,max(c.g,c.b));
 gl_FragColor=vec4(c*smoothstep(.12,.5,l),1.);}`;
const BLUR = HEAD + `uniform sampler2D uS;uniform vec2 uD;void main(){vec3 c=texture2D(uS,v).rgb*.227;
 c+=(texture2D(uS,v+uD*1.385).rgb+texture2D(uS,v-uD*1.385).rgb)*.316;
 c+=(texture2D(uS,v+uD*3.231).rgb+texture2D(uS,v-uD*3.231).rgb)*.070;gl_FragColor=vec4(c,1.);}`;
const COMP = HEAD + `uniform sampler2D uS,uB0,uB1,uB2;uniform float uT,uE,uH,uBl;
void main(){
 vec3 s=texture2D(uS,v).rgb;
 vec3 bl=texture2D(uB0,v).rgb*.95+texture2D(uB1,v).rgb*.85+texture2D(uB2,v).rgb*.65;
 vec3 col=s+bl*uBl;
 col=1.-exp(-col*1.35);
 col*=1.+(h(vec2(floor(uT*24.),3.1))-.5)*.05+uH*.14;
 col*=1.-.62*pow(length(v-.5)*1.3,2.4);
 col*=.9+.1*(.5+.5*sin(gl_FragCoord.y*3.14159));
 col+=(h(gl_FragCoord.xy+fract(uT)*173.)-.5)*.055*(.6+uE*.6);
 gl_FragColor=vec4(max(col,0.),1.);
}`;

function boot() {
  const scene = $('.scene');
  if (!scene) return;
  const cv = D.createElement('canvas'); cv.className = 'bgcv'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const P = {};
  try {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const mk = (fs, names) => {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; names.forEach(k => u[k] = gl.getUniformLocation(p, k)); return { p, u };
    };
    P.scene = mk(SCENE, ['uType', 'uWave', 'uRes', 'uArt', 'uShake', 'uPar', 'uT', 'uE', 'uH', 'uScr', 'uRows', 'uTw', 'uVel', 'uL', 'uR', 'uU', 'uD']);
    P.bright = mk(BRIGHT, ['uS']); P.blur = mk(BLUR, ['uS', 'uD']);
    P.comp = mk(COMP, ['uS', 'uB0', 'uB1', 'uB2', 'uT', 'uE', 'uH', 'uBl']);
  } catch (e) { console.warn(e); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const mkTex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  };
  const tType = mkTex(), tWave = mkTex();
  const bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
  const mkFbo = (w, h) => {
    const t = mkTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  let sc = innerWidth > 900 ? .5 : .65, W = 0, Hh = 0, F = null;
  const alloc = () => {
    if (F) for (const k in F) { gl.deleteTexture(F[k].t); gl.deleteFramebuffer(F[k].f); }
    const s = d => [Math.max(2, Math.round(W / d)), Math.max(2, Math.round(Hh / d))];
    F = { S: mkFbo(W, Hh) };
    [['A0', 'B0', 2], ['A1', 'B1', 4], ['A2', 'B2', 8]].forEach(([a, b, d]) => { const [w, h] = s(d); F[a] = mkFbo(w, h); F[b] = mkFbo(w, h); });
  };
  const draw = dst => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null);
    gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : Hh);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const blurP = (src, dst, dx, dy) => {
    gl.useProgram(P.blur.p); bind(0, src.t); gl.uniform1i(P.blur.u.uS, 0);
    gl.uniform2f(P.blur.u.uD, dx / src.w, dy / src.h); draw(dst);
  };
  const size = () => {
    const w = Math.max(8, Math.round(innerWidth * sc)), h = Math.max(8, Math.round(innerHeight * sc));
    if (w !== W || h !== Hh) { W = cv.width = w; Hh = cv.height = h; alloc(); }
  };
  addEventListener('resize', size); size();

  /* título como textura: R contorno, G relleno, B resplandor */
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
    tcx.globalCompositeOperation = 'source-over'; tcx.fillStyle = '#000'; tcx.fillRect(0, 0, tc.width, 256);
    tcx.globalCompositeOperation = 'lighter'; tcx.font = fs + 'px ' + fam; tcx.textBaseline = 'alphabetic';
    const y = 128 + fs * .35;
    tcx.shadowColor = 'rgb(0,0,255)'; tcx.shadowBlur = 26; tcx.fillStyle = 'rgb(0,0,255)'; tcx.fillText(s, 0, y);
    tcx.shadowBlur = 0; tcx.shadowColor = 'transparent';
    tcx.fillStyle = 'rgb(0,255,0)'; tcx.fillText(s, 0, y);
    tcx.strokeStyle = 'rgb(255,0,0)'; tcx.lineWidth = 5; tcx.lineJoin = 'round'; tcx.strokeText(s, 0, y);
    tw = tc.width / 256;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    bind(0, tType); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
  };

  /* colores de los cuatro lados de la portada */
  const DEF = [[.55, .08, .1], [.8, .78, .74], [.35, .33, .32], [.5, .07, .09]];
  const cols = DEF.map(c => c.slice());
  let tgt = DEF.map(c => c.slice());
  const edgeColors = im => {
    const c = D.createElement('canvas'); c.width = c.height = 24;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, 24, 24);
    return [[0, 4, 8, 16], [16, 4, 8, 16], [4, 0, 16, 8], [4, 16, 16, 8]].map(([px, py, w, hh]) => {
      const p = x.getImageData(px, py, w, hh).data; let r = 0, g = 0, b = 0, Wt = 0;
      for (let i = 0; i < p.length; i += 4) {
        const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), k = .05 + ((mx - mn) / 255) * (mx / 255) * 3;
        r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; Wt += k;
      }
      const m = Math.max(r, g, b) / Wt || 1, boost = Math.min(2.2, 190 / m);
      return [r, g, b].map(q => Math.min(1, q / Wt * boost / 255));
    });
  };
  const img = $('#cimg'), art = $('#art');
  const readCover = () => { if (img && img.complete && img.naturalWidth) { try { tgt = edgeColors(img); } catch (e) {} } };
  if (img) { img.addEventListener('load', readCover); readCover(); }
  let tintStr = '';
  const setTint = () => {
    let r = 0, g = 0, b = 0;
    cols.forEach(c => { r += c[0]; g += c[1]; b += c[2]; });
    const m = Math.max(r, g, b) || 1, k = 255 / m, mix = .55;
    const s = [r, g, b].map(q => Math.round(255 * (1 - mix) + q * k * mix)).join(',');
    if (s !== tintStr) { tintStr = s; root.style.setProperty('--tint', s); }
  };

  let hit = 0, scr = 0, scrV = 0, jx = 0, jy = 0;
  const kick = s => { hit = Math.min(1, hit + s * .9); scrV += s * 2.4; jx += (Math.random() - .5) * .02 * s; jy += (Math.random() - .5) * .02 * s; };
  addEventListener('ron:hit', e => kick((e.detail && e.detail.s) || .6));
  let px = 0, py = 0, tpx = 0, tpy = 0;
  addEventListener('pointermove', e => { tpx = e.clientX / innerWidth - .5; tpy = .5 - e.clientY / innerHeight; }, { passive: true });
  let ttlT = 0;
  const retitle = () => { clearTimeout(ttlT); ttlT = setTimeout(() => { drawType(); kick(.6); }, 120); };
  const t0 = titleEl();
  if (t0) new MutationObserver(retitle).observe(t0, { childList: true, subtree: true, characterData: true });
  drawType();
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(drawType);

  const WV = new Uint8Array(256).fill(128), wf = new Float32Array(256).fill(128);
  let wb = null, sb = null, env = 0, floor = 0, peak = .12, prevE = 0, lastHit = 0;
  const audio = () => { const Rn = window.RON && RON.P, au = Rn && Rn.audio; return au && au._ron ? { au, R: au._ron } : null; };
  const wave = () => {
    const A = audio(), live = A && !A.au.paused && A.R.analyser;
    if (live) {
      if (!wb) wb = new Uint8Array(A.R.analyser.fftSize);
      A.R.analyser.getByteTimeDomainData(wb);
      for (let i = 0; i < 256; i++) wf[i] += (wb[i * 8] - wf[i]) * .55;
    } else for (let i = 0; i < 256; i++) wf[i] += (128 - wf[i]) * .15;
    for (let i = 0; i < 256; i++) WV[i] = wf[i];
    bind(1, tWave); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, WV);
  };
  const ownBass = (now, dt) => {
    const A = audio(); let raw = 0;
    if (A && !A.au.paused && A.R.detectors) {
      const an = A.R.detectors.sub.analyser;
      if (!sb) sb = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(sb);
      let sum = 0; const from = sb.length - 768;
      for (let i = from; i < sb.length; i++) sum += sb[i] * sb[i];
      raw = Math.sqrt(sum / 768);
    }
    peak = Math.max(raw, peak * Math.exp(-dt / 6), .06);
    const x = raw / peak;
    env = x > env ? env + (x - env) * (1 - Math.exp(-dt / .006)) : env + (x - env) * (1 - Math.exp(-dt / .09));
    floor += (env - floor) * (1 - Math.exp(-dt / (env > floor ? .16 : .06)));
    const rise = env - floor;
    if (rise > .16 && env > .42 && env > prevE && now - lastHit > 150) { lastHit = now; kick(Math.min(1, .35 + rise * 1.3)); }
    prevE = env;
    root.style.setProperty('--hit', Math.pow(env, 2.2).toFixed(2));
  };

  let ax = .72, ay = .5, tax = .72, tay = .5;
  const where = () => {
    if (art && art.offsetParent) {
      const r = art.getBoundingClientRect();
      tax = Math.min(1.1, Math.max(-.1, (r.left + r.width / 2) / innerWidth));
      tay = Math.min(1.2, Math.max(-.2, 1 - (r.top + r.height / 2) / innerHeight));
    } else { tax = .72; tay = .5; }
  };
  scene.appendChild(cv); root.classList.add('bg-on');
  let raf = 0, last = performance.now(), T = 0, TT = 0, tick = 0, slow = 0, skip = 0;
  const stop = () => { cancelAnimationFrame(raf); cv.remove(); root.classList.remove('bg-on'); root.style.removeProperty('--tint'); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  const frame = now => {
    raf = requestAnimationFrame(frame);
    if (D.hidden || root.classList.contains('license-window-open')) { last = now; return; }
    if (innerWidth < 700 && ((skip ^= 1))) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    T = (T + dt) % 600; TT += dt;
    if (!window.RonPost) ownBass(now, dt);
    const E0 = Math.min(1, parseFloat(root.style.getPropertyValue('--hit')) || 0);
    hit *= Math.exp(-dt / .2);
    scrV *= Math.exp(-dt * 4.5); scr += scrV * dt;
    const j = Math.exp(-dt / .15); jx *= j; jy *= j;
    const k = 1 - Math.exp(-dt * 3);
    for (let i = 0; i < 4; i++) for (let q = 0; q < 3; q++) cols[i][q] += (tgt[i][q] - cols[i][q]) * k;
    if ((tick++ & 7) === 0) { where(); setTint(); }
    const kk = 1 - Math.exp(-dt * 6);
    ax += (tax - ax) * kk; ay += (tay - ay) * kk; px += (tpx - px) * kk * .5; py += (tpy - py) * kk * .5;
    wave();
    gl.useProgram(P.scene.p); const u = P.scene.u;
    bind(0, tType); bind(1, tWave); gl.uniform1i(u.uType, 0); gl.uniform1i(u.uWave, 1);
    gl.uniform2f(u.uRes, W, Hh); gl.uniform2f(u.uArt, ax, ay);
    gl.uniform2f(u.uShake, Math.sin(TT * .9) * .0035 + Math.sin(TT * 2.3) * .0015 + jx, Math.cos(TT * .7) * .0035 + Math.sin(TT * 1.9) * .0012 + jy);
    gl.uniform2f(u.uPar, px, py);
    gl.uniform1f(u.uT, T); gl.uniform1f(u.uE, E0); gl.uniform1f(u.uH, hit); gl.uniform1f(u.uScr, scr);
    gl.uniform1f(u.uRows, W / Hh < 1 ? .15 : .3); gl.uniform1f(u.uTw, tw); gl.uniform1f(u.uVel, scrV * .3 * .066);
    gl.uniform3fv(u.uL, cols[0]); gl.uniform3fv(u.uR, cols[1]); gl.uniform3fv(u.uU, cols[2]); gl.uniform3fv(u.uD, cols[3]);
    draw(F.S);
    gl.useProgram(P.bright.p); bind(0, F.S.t); gl.uniform1i(P.bright.u.uS, 0); draw(F.A0);
    blurP(F.A0, F.B0, 1, 0); blurP(F.B0, F.A0, 0, 1);
    blurP(F.A0, F.A1, 1.2, 0); blurP(F.A1, F.B1, 0, 1.2); blurP(F.B1, F.A1, 1.2, 0); blurP(F.A1, F.B1, 0, 1.2);
    blurP(F.B1, F.A2, 1.4, 0); blurP(F.A2, F.B2, 0, 1.4);
    gl.useProgram(P.comp.p); const c = P.comp.u;
    bind(0, F.S.t); bind(1, F.A0.t); bind(2, F.B1.t); bind(3, F.B2.t);
    gl.uniform1i(c.uS, 0); gl.uniform1i(c.uB0, 1); gl.uniform1i(c.uB1, 2); gl.uniform1i(c.uB2, 3);
    gl.uniform1f(c.uT, T); gl.uniform1f(c.uE, E0); gl.uniform1f(c.uH, hit); gl.uniform1f(c.uBl, 1 + E0 * .7 + hit * .8);
    draw(null);
    slow = dt > (innerWidth < 700 ? .06 : .03) ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 90) { slow = 0; if (sc > .32) { sc *= .75; size(); } else stop(); }
  };
  raf = requestAnimationFrame(frame);
  D.addEventListener('visibilitychange', () => { last = performance.now(); });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
