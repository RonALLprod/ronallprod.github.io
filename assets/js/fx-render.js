/* RONALL FX · render WebGL2
   Dos lienzos, un mismo motor:
   · #fx-bg   (detrás de la UI): fondo cinematográfico HDR derivado de la portada, con cámara, motion blur,
              bloom, aberración cromática solo en bordes, tonemap que conserva el tono y dither.
   · #fx-glow (encima de la UI, mezcla aditiva): "glow" tipo After Effects de lo que de verdad brilla en el DOM
              (portadas, títulos, botón de play…). Es solo luz: nunca tapa ni altera el contenido.
   Bloom en espacio lineal HDR (RGBA16F), cadena de mips (dual filter). El color se conserva:
   blanco → glow blanco, rojo → glow rojo (sin halation ni tintes). */
(() => {
  'use strict';
  const FX = window.FX; if (!FX) return;
  const D = document, root = D.documentElement;
  const { S, cfg, Q, clamp, lerp, sstep } = FX;

  /* ───────── utilidades GL ───────── */
  const HDR = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n';
  const VS_FULL = '#version 300 es\nout vec2 vUv;\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  const VS_QUAD = `#version 300 es
uniform vec4 uRect;uniform float uRot;uniform vec2 uView;
out vec2 vUv;out vec2 vP;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));
  vUv=c;vec2 q=(c*2.-1.)*uRect.zw;vP=q;
  float cs=cos(uRot),sn=sin(uRot);q=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y);
  vec2 px=uRect.xy+q;
  gl_Position=vec4(px.x/uView.x*2.-1.,1.-px.y/uView.y*2.,0.,1.);
}`;

  const sh = (gl, type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('shader: ' + e); }
    return s;
  };
  const prog = (gl, vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, HDR + fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  const mkFbo = (gl, w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer HDR incompleto');
    return { t, f, w, h };
  };
  const freeFbo = (gl, o) => { if (!o) return; gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); };
  const bindTex = (gl, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  // Textura sRGB con mips (el hardware linealiza al muestrear)
  const texFrom = (gl, src) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const texAlpha = (gl, canvas) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  /* ───────── shaders ───────── */
  const FS_DOWN = `
uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uPre,uThr,uKnee;
in vec2 vUv;out vec4 o;
vec3 T(vec2 p){vec3 c=texture(uSrc,p).rgb;if(uPre>.5){float m=max(c.r,max(c.g,c.b));c*=smoothstep(uThr,uThr+uKnee,m);}return c;}
void main(){
  vec2 t=uTexel,u=vUv;
  vec3 a=T(u+t*vec2(-2.,2.)),b=T(u+t*vec2(0.,2.)),c=T(u+t*vec2(2.,2.));
  vec3 d=T(u+t*vec2(-2.,0.)),e=T(u),f=T(u+t*vec2(2.,0.));
  vec3 g=T(u+t*vec2(-2.,-2.)),h=T(u+t*vec2(0.,-2.)),i=T(u+t*vec2(2.,-2.));
  vec3 j=T(u+t*vec2(-1.,1.)),k=T(u+t*vec2(1.,1.)),l=T(u+t*vec2(-1.,-1.)),m=T(u+t*vec2(1.,-1.));
  o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);
}`;
  const FS_UP = `
uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uRadius,uW;
in vec2 vUv;out vec4 o;
void main(){
  vec2 t=uTexel*uRadius,u=vUv;
  vec3 a=texture(uSrc,u+t*vec2(-1.,1.)).rgb,b=texture(uSrc,u+t*vec2(0.,1.)).rgb,c=texture(uSrc,u+t*vec2(1.,1.)).rgb;
  vec3 d=texture(uSrc,u+t*vec2(-1.,0.)).rgb,e=texture(uSrc,u).rgb,f=texture(uSrc,u+t*vec2(1.,0.)).rgb;
  vec3 g=texture(uSrc,u+t*vec2(-1.,-1.)).rgb,h=texture(uSrc,u+t*vec2(0.,-1.)).rgb,i=texture(uSrc,u+t*vec2(1.,-1.)).rgb;
  o=vec4((e*4.+(b+d+f+h)*2.+(a+c+g+i))/16.*uW,1.);
}`;

  const FS_SCENE = `
uniform sampler2D uCur,uPrev;uniform vec2 uRes;uniform vec4 uCam,uAud;
uniform float uFlash,uBright,uMix,uVig,uSweep,uHasPrev,uSat,uBlur,uZoom,uPosY;
in vec2 vUv;out vec4 o;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// portada a pantalla completa: en horizontal ajusta al ancho, en vertical ajusta al alto
vec3 plate(sampler2D t,vec2 uv,float asp){
  vec2 q=asp>1.?vec2(uv.x,(uv.y-.5)/asp+.5+uPosY):vec2((uv.x-.5)*asp+.5,uv.y);
  q=(q-.5)/uZoom+.5;q.y=1.-q.y;
  float lod=max(0.,uBlur-1.),r=uBlur*.0035;
  vec3 c=textureLod(t,q,lod).rgb;
  for(int i=1;i<13;i++){float f=float(i),a=f*2.39996;c+=textureLod(t,q+vec2(cos(a),sin(a))*r*sqrt(f),lod).rgb;}
  return c/13.;
}
void main(){
  float asp=uRes.x/uRes.y;
  vec2 p=(vUv-.5)*vec2(asp,1.);
  vec2 uv=rot(uCam.w)*p/uCam.z/vec2(asp,1.)+.5+uCam.xy*.35;
  vec3 col=plate(uCur,uv,asp);
  if(uMix<.999&&uHasPrev>.5)col=mix(plate(uPrev,uv,asp),col,uMix);
  col+=col*pow(luma(col),2.)*(uAud.x*1.4+uAud.y*.6);
  col=mix(vec3(luma(col)),col,uSat);
  col*=uBright;
  float sw=dot(p,vec2(.8,.6))-uSweep;
  col+=vec3(exp(-sw*sw*7.)*(.010+.085*uAud.z+.016*uAud.w));
  col*=mix(1.,smoothstep(1.25,.2,length(vUv-.5)*2.),clamp(uVig,0.,1.));
  col*=1.+uFlash*1.5+uAud.x*.5+uAud.y*.22;
  o=vec4(col,1.);
}`;

  const FS_TONE = `
float acesS(float x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tone(vec3 c,float white){
  float m=max(c.r,max(c.g,c.b));if(m<1e-5)return c;
  float f=acesS(m);vec3 r=c*(f/m);
  float w=smoothstep(3.,10.,m)*white;
  return mix(r,vec3(f),w*w);
}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;

  const FS_COMP_BG = `
uniform sampler2D uScene,uBloom;uniform vec2 uVel;uniform float uBloomI,uCA,uMB,uExp,uTime,uCon;
in vec2 vUv;out vec4 o;
${FS_TONE}
void main(){
  vec2 uv=vUv,d=uv-.5;vec2 ca=d*dot(d,d)*uCA;
  vec3 c;
  if(uMB>1.5){
    c=vec3(0.);
    for(float i=0.;i<16.;i++){
      if(i>=uMB)break;
      vec2 s=uVel*(i/(uMB-1.)-.5);
      c.r+=texture(uScene,uv+ca+s).r;c.g+=texture(uScene,uv+s).g;c.b+=texture(uScene,uv-ca+s).b;
    }
    c/=uMB;
  }else c=vec3(texture(uScene,uv+ca).r,texture(uScene,uv).g,texture(uScene,uv-ca).b);
  vec3 bl=vec3(texture(uBloom,uv+ca*1.5).r,texture(uBloom,uv).g,texture(uBloom,uv-ca*1.5).b);
  c=(c+bl*uBloomI)*uExp;
  c=tone(c,.3);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.06);
  c=pow(max(c,0.),vec3(1./2.2));
  c=clamp((c-.5)*uCon+.5,0.,1.);
  c=mix(c,c*c*(3.-2.*c),.22);
  c+=(hash(gl_FragCoord.xy+uTime)-.5)/255.*1.6;
  o=vec4(c,1.);
}`;

  const FS_EMIT = `
uniform sampler2D uTex;uniform int uMode;uniform vec3 uColor;uniform vec2 uHalf;
uniform float uGain,uThr,uKnee,uAlpha,uRadius,uSheen,uSheenPos,uVigI,uVigS,uFall;uniform vec2 uPadR;
in vec2 vUv;in vec2 vP;out vec4 o;
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  float d=rr(vP,uHalf,uRadius);float m=1.-smoothstep(-1.,.6,d);
  vec3 c=vec3(1.);float w=1.;
  if(uMode==0){
    c=texture(uTex,vUv).rgb;
    float mx=max(c.r,max(c.g,c.b));
    w=smoothstep(uThr,uThr+uKnee,mx);w*=w;
    float band=exp(-pow((vUv.x*.8+vUv.y*.6)-uSheenPos,2.)*22.);
    w*=1.+uSheen*band;
    w*=1.-uVigI*smoothstep(uVigS,1.4,length(vUv*2.-1.));
  }else if(uMode==4){
    c=textureLod(uTex,clamp((vUv-.5)*uPadR+.5,0.,1.),4.5).rgb;m=1.;
    w=exp(-max(d,0.)/max(uFall,1.));
  }else if(uMode==1){c=uColor;}
  else if(uMode==3){c=uColor;m=smoothstep(-1.7,-.5,d)*(1.-smoothstep(-.3,1.1,d));}
  else{c=uColor*texture(uTex,vUv).a;}
  o=vec4(c*w*uGain*m*uAlpha,uMode==0?m*uAlpha:0.);   // alfa 0 = texto: solo aporta al bloom, nunca como copia directa
}`;

  const FS_COMP_GLOW = `
uniform sampler2D uE,uBloom;uniform float uSelf,uBloomI,uCA,uGamma,uTime;
in vec2 vUv;out vec4 o;
${FS_TONE}
void main(){
  vec2 uv=vUv,d=uv-.5;vec2 ca=d*dot(d,d)*uCA;
  vec3 bl=vec3(texture(uBloom,uv+ca).r,texture(uBloom,uv).g,texture(uBloom,uv-ca).b)*uBloomI;
  vec4 e=texture(uE,uv);
  vec3 x=e.rgb*uSelf*step(.5,e.a)+bl;
  float m=max(x.r,max(x.g,x.b));
  x*=m>1e-4?(1.-exp(-m))/m:1.;
  x=pow(x,vec3(uGamma));
  x+=max(0.,hash(gl_FragCoord.xy+uTime)-.5)/255.;
  o=vec4(x,1.);
}`;

  /* ───────── pipeline base (contexto + bloom) ───────── */
  class Pipe {
    constructor(canvas) {
      this.c = canvas;
      const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) throw new Error('WebGL2 no disponible');
      if (!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('sin render a float');
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      this.down = prog(gl, VS_FULL, FS_DOWN); this.up = prog(gl, VS_FULL, FS_UP);
      this.W = 0; this.H = 0; this.L = []; this.frameN = 0;
    }
    alloc(W, H, levels) {
      const gl = this.gl;
      this.L.forEach(o => freeFbo(gl, o)); this.L = [];
      for (let i = 0; i < levels; i++) this.L.push(mkFbo(gl, Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
      this.W = W; this.H = H; this.c.width = W; this.c.height = H;
    }
    pass(p, target, w, h) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
      gl.viewport(0, 0, w, h); gl.useProgram(p.p);
    }
    // Cadena de mips (dual filter). Devuelve el nivel 0 con todos los lóbulos sumados.
    bloom(src, { pre = false, thr = 0, knee = 0.3, radius = 1, wide = 1, reach = 99 }) {
      const gl = this.gl, L = this.L, n = L.length;
      gl.disable(gl.BLEND);
      for (let i = 0; i < n; i++) {
        const s = i ? L[i - 1] : src, d = L[i];
        this.pass(this.down, d, d.w, d.h);
        gl.uniform2f(this.down.U.uTexel, 1 / s.w, 1 / s.h);
        gl.uniform1f(this.down.U.uPre, i === 0 && pre ? 1 : 0); gl.uniform1f(this.down.U.uThr, thr); gl.uniform1f(this.down.U.uKnee, knee);
        bindTex(gl, 0, s.t); gl.uniform1i(this.down.U.uSrc, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const b = 0.9 * wide, W = j => j ? (j === n - 1 ? b : Math.pow(b, -j)) * clamp(reach - j + 1, 0, 1) : 1;
      for (let i = n - 1; i >= 1; i--) {
        const s = L[i], d = L[i - 1];
        const below = W(i - 1), w = below > 0 ? W(i) / below : 0;
        this.pass(this.up, d, d.w, d.h);
        gl.uniform2f(this.up.U.uTexel, 1 / s.w, 1 / s.h); gl.uniform1f(this.up.U.uRadius, radius); gl.uniform1f(this.up.U.uW, w);
        bindTex(gl, 0, s.t); gl.uniform1i(this.up.U.uSrc, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      return L[0];
    }
    dispose() {
      const gl = this.gl; if (!gl) return;
      this.L.forEach(o => freeFbo(gl, o)); this.L = [];
    }
  }

  /* ───────── fondo ───────── */
  class BG extends Pipe {
    constructor(canvas) {
      super(canvas);
      const gl = this.gl;
      this.scene = prog(gl, VS_FULL, FS_SCENE); this.comp = prog(gl, VS_FULL, FS_COMP_BG);
      this.sceneF = null; this.cur = null; this.prev = null; this.hasPrev = false; this.pending = null;
    }
    resize(W, H, levels) { this.alloc(W, H, levels); freeFbo(this.gl, this.sceneF); this.sceneF = mkFbo(this.gl, W, H); }
    setCover(img) {
      const gl = this.gl;
      const t = texFrom(gl, img);
      // Sustitución inmediata: no conservar el beat anterior en un crossfade de más de un segundo.
      if (this.prev) gl.deleteTexture(this.prev);
      if (this.cur) gl.deleteTexture(this.cur);
      this.prev = null; this.hasPrev = false; this.cur = t;
      S.mix = 1;
    }
    draw() {
      const gl = this.gl, T = Q.tier, W = this.W, H = this.H;
      if (!this.cur || !this.sceneF) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
      const c = S.cam, ease = sstep(0, 1, S.mix);
      // 1 · escena HDR
      this.pass(this.scene, this.sceneF, W, H);
      const U = this.scene.U;
      gl.uniform2f(U.uRes, W, H);
      gl.uniform4f(U.uCam, c.x * 3.5, c.y * 3.5, 1.06 + c.z * 1.5, c.r * 1.8);
      gl.uniform4f(U.uAud, S.kick, S.sub, S.hat, S.energy);
      gl.uniform1f(U.uFlash, S.flash * 0.9); gl.uniform1f(U.uBright, cfg.bgBright * cfg.exposure); gl.uniform1f(U.uSat, cfg.bgSat); gl.uniform1f(U.uBlur, cfg.bgBlur); gl.uniform1f(U.uZoom, cfg.bgZoom); gl.uniform1f(U.uPosY, cfg.bgY);
      gl.uniform1f(U.uMix, ease); gl.uniform1f(U.uVig, cfg.bgVig); gl.uniform1f(U.uHasPrev, this.hasPrev ? 1 : 0);
      gl.uniform1f(U.uSweep, ((S.tA * 0.045) % 1) * 3.6 - 1.8);
      bindTex(gl, 0, this.cur); gl.uniform1i(U.uCur, 0);
      bindTex(gl, 1, this.prev || this.cur); gl.uniform1i(U.uPrev, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 2 · bloom (solo lo que brilla de verdad)
      const bl = this.bloom(this.sceneF, { pre: true, thr: 0.22, knee: 0.35, radius: cfg.bgRadius, wide: 1.06 * cfg.wide });
      // 3 · composición: motion blur + CA + tonemap + grade + dither
      this.pass(this.comp, null, W, H);
      const C = this.comp.U;
      const sp = Math.hypot(S.vel.x, S.vel.y);
      const mb = T.mb && cfg.mblur > 0 && sp > 0.02 ? Math.min(T.mb, 4 + Math.round(sp * 60)) : 0;
      const k = clamp(1 / 60, 0, 0.05) * 0.5 * cfg.mblur;           // fracción de cuadro: obturador ~180°
      gl.uniform2f(C.uVel, clamp(S.vel.x * k, -0.012, 0.012), clamp(S.vel.y * k, -0.012, 0.012));
      gl.uniform1f(C.uMB, mb);
      gl.uniform1f(C.uBloomI, 0.55 * cfg.bloom * (1 + S.sub * 0.5 + S.kick * 0.6 + S.flash * 0.6));
      gl.uniform1f(C.uCA, T.ca ? 0.010 * cfg.ca * (1 + S.kick * 1.2) : 0);
      gl.uniform1f(C.uExp, 1); gl.uniform1f(C.uCon, cfg.contrast); gl.uniform1f(C.uTime, (this.frameN++ % 997) * 0.37);
      bindTex(gl, 0, this.sceneF.t); gl.uniform1i(C.uScene, 0);
      bindTex(gl, 1, bl.t); gl.uniform1i(C.uBloom, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ───────── glow sobre el DOM ───────── */
  /* mode 0 = imagen · 1 = forma rellena · 2 = texto. color: 'auto' (fondo) | 'text' (color del texto) | [r,g,b] lineal.
     Blanco → glow blanco, rojo → glow rojo: se toma siempre el color real del elemento. */
  /* mode 0 = imagen (glow por luces reales) · 1 = forma sólida · 2 = texto (con el color real del texto)
     chrome:true → fuera del escenario (rail, barra, dock), sin recorte; rs:true → tamaño tomado del rectángulo (escalas) */
  const RULES = [
    { sel: '.art img', mode: 0, gain: 1.15, react: 'img' },
    { sel: '.bc-i img', mode: 0, gain: 0.85, react: 'img' },
    { sel: '#ttl,#bp-ttl', mode: 2, gain: 0.45, react: 'title' },
    { sel: '.view .h2,.sec-h', mode: 2, gain: 0.45, react: 'title' },
    { sel: '.kicker,.meta span,.tgs button,.tgs a', mode: 2, gain: 0.4, react: 'ui' },
    { sel: '.buy .tot,.bc-pr,.ci-p .nv', mode: 2, gain: 0.55, react: 'ui' },
    { sel: '.bc-b h3', mode: 2, gain: 0.45, react: 'ui' },
    { sel: '.lnk,.bc-go,.foot a', mode: 2, gain: 0.35, react: 'ui' },
    { sel: '#mq span', mode: 2, gain: 0.5, react: 'ui' },
    { sel: '.play', mode: 1, color: [1, 1, 1], gain: 0.3, react: 'ui', circle: true },
    { sel: '.btn.fill,.chip.on,.cnt', mode: 1, color: 'auto', gain: 0.45, react: 'ui' },
    { sel: '.ib svg,.cartb svg,.nav svg,.dock svg,.btn:not(.fill) svg,.sbx svg', mode: 2, svg: true, gain: 0.5, react: 'ui' },
    { sel: '.glass,.pane,.buy,.priv,.btn:not(.fill):not(.license-launch),.ib,.cartb,.sbx,.chip,.seg,.lic,.bc,.play', mode: 3, gain: 0.55, react: 'ui' },
    { sel: '.eq i', mode: 1, color: [1, 1, 1], gain: 1.1, react: 'ui', rs: true },
    { sel: '.brand b,.nav button:not(.on) span,.nav a:not(.on) span,.cartb .cl', mode: 2, gain: 0.4, react: 'ui', chrome: true },
    { sel: '.mini b,.mini small,#mt,#md', mode: 2, gain: 0.4, react: 'ui' },
    { sel: '.mini svg', mode: 2, svg: true, gain: 0.55, react: 'ui' },
    { sel: '.mini button,.mini .tk img', mode: 3, gain: 0.6, react: 'ui' },
    { sel: '#mpp', mode: 1, color: [1, 1, 1], gain: 0.3, react: 'ui', circle: true },
    { sel: '.mini .bar i,.mini input[type=range]', mode: 1, color: 'auto', gain: 1.2, react: 'ui', range: true },
    { sel: '.btn:not(.license-launch),.lic.on,.lic.sel,.cnt,.window-led', mode: 1, color: 'auto', gain: 0.55, react: 'ui' },
    { sel: '.lic.on,.lic.sel', mode: 3, gain: 1, react: 'ui' },
    { sel: '.nav .ind.on', mode: 1, color: [0.9, 0.88, 0.84], gain: 0.12, react: 'ui', chrome: true },
    { sel: '.brand img', mode: 0, gain: 0.7, react: 'ui', chrome: true }
  ];
  const MAXITEMS = 160;
  const srgb2lin = v => Math.pow(v / 255, 2.2);
  const parseRGB = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const scratch = D.createElement('canvas'), tcanvas = D.createElement('canvas');

  class Glow extends Pipe {
    constructor(canvas) {
      super(canvas);
      const gl = this.gl;
      this.emit = prog(gl, VS_QUAD, FS_EMIT); this.comp = prog(gl, VS_FULL, FS_COMP_GLOW);
      this.E = null; this.items = new Map(); this.texCache = new Map(); this.viewEls = new WeakMap();
      this.stage = D.getElementById('main'); this.shown = true; this.idleN = 0;
      this.lastModal = null; this.snap = 0;
    }
    resize(W, H, levels) { this.alloc(W, H, levels); freeFbo(this.gl, this.E); this.E = mkFbo(this.gl, W, H); }

    imgTex(it, img) {
      const source = img.src || img.currentSrc || '';
      const key = img.currentSrc || img.src;
      if (it.imageSrc !== source) {
        it.imageSrc = source;
        it.imagePending = true;
        it.a = 0;
      }
      // currentSrc puede seguir apuntando a la portada anterior mientras carga src nuevo.
      if (!source || !key || key !== source || !img.complete || !img.naturalWidth) return null;
      let e = this.texCache.get(key);
      if (e) {
        this.texCache.delete(key); this.texCache.set(key, e.t);
        if (it.imagePending) { it.imagePending = false; it.a = 1; }
        return e.t;
      }
      let src = img;
      const mx = Math.max(img.naturalWidth, img.naturalHeight);
      if (mx > 640) { const scale = 640 / mx; scratch.width = Math.round(img.naturalWidth * scale); scratch.height = Math.round(img.naturalHeight * scale); scratch.getContext('2d').drawImage(img, 0, 0, scratch.width, scratch.height); src = scratch; }
      const t = texFrom(this.gl, src);
      this.texCache.set(key, { t });
      if (this.texCache.size > 20) { const k = this.texCache.keys().next().value; this.gl.deleteTexture(this.texCache.get(k).t); this.texCache.delete(k); }
      if (it.imagePending) { it.imagePending = false; it.a = 1; }
      return t;
    }
    sty(it, el) {
      if (it.sty && this.snap <= 0 && (this.tick + ((it.seed * 3) | 0)) % 6) return it.sty;
      const c = getComputedStyle(el), p = it.r && (it.r.mode === 0 || it.r.mode === 4) ? el.parentElement : null;
      return (it.sty = { borderTopLeftRadius: c.borderTopLeftRadius, color: c.color, backgroundColor: c.backgroundColor, borderTopColor: c.borderTopColor, borderTopWidth: c.borderTopWidth, pRadius: p ? getComputedStyle(p).borderTopLeftRadius : '' });
    }
    textTex(it) {
      // El texto se lee primero: si cambió, descartamos la textura anterior en este mismo cuadro.
      const el = it.el, raw = el.textContent || '';
      if (it.raw !== raw) {
        it.raw = raw; it.key = ''; it.wait = 0; it.a = 0;
        if (it.tex) this.gl.deleteTexture(it.tex);
        it.tex = null;
        it.textPending = true;
      }
      if (it.tex && it.key && !it.textPending && this.snap <= 0 && (this.tick + ((it.seed * 7) | 0)) % 6) return it.tex;
      const w = el.offsetWidth, h = el.offsetHeight;
      if (w < 4 || h < 4 || !raw.trim() || raw.length > 140) return null;
      const cs = getComputedStyle(el);
      const key = [raw, w, h, cs.fontFamily, cs.fontSize, cs.fontWeight, cs.letterSpacing].join('|');
      if (it.key === key && it.tex) { it.textPending = false; return it.tex; }
      // No conservar el texto anterior durante la animación de entrada: capturamos el estado actual.
      it.wait = 0;
      const turn = el.style.rotate; el.style.rotate = '';
      const er = el.getBoundingClientRect(), sc = Math.min(2, 2048 / w);
      tcanvas.width = Math.ceil(w * sc); tcanvas.height = Math.ceil(h * sc);
      const x = tcanvas.getContext('2d'); x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = '#fff';
      const range = D.createRange(), walk = D.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        const c = getComputedStyle(n.parentElement);
        x.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
        const asc = x.measureText('Hg').fontBoundingBoxAscent || parseFloat(c.fontSize) * 0.85;
        for (let i = 0; i < n.data.length; i++) {
          if (!n.data[i].trim()) continue;
          range.setStart(n, i); range.setEnd(n, i + 1);
          const r = range.getClientRects()[0]; if (!r) continue;
          const ch = c.textTransform === 'uppercase' ? n.data[i].toUpperCase() : n.data[i];
          x.fillText(ch, (r.left - er.left) * w / er.width, (r.top - er.top) * h / er.height + asc);
        }
      }
      el.style.rotate = turn;
      if (it.tex) this.gl.deleteTexture(it.tex);
      it.key = key; it.tex = texAlpha(this.gl, tcanvas); it.tw = w; it.th = h;
      if (it.textPending) { it.textPending = false; it.a = 1; }
      return it.tex;
    }
    svgTex(it) {
      if (it.tex && it.key && this.snap <= 0 && (this.tick + ((it.seed * 11) | 0)) % 8) return it.tex;
      const str = it.el.outerHTML;
      if (it.key !== str) {
        it.key = str;
        const img = new Image();
        img.onload = () => {
          if (!it.el.isConnected) return;
          tcanvas.width = tcanvas.height = 96;
          tcanvas.getContext('2d').drawImage(img, 0, 0, 96, 96);
          if (it.tex) this.gl.deleteTexture(it.tex);
          it.tex = texAlpha(this.gl, tcanvas);
        };
        const svg = new XMLSerializer().serializeToString(it.el).replace(/currentColor/g, '#fff').replace(/ (width|height)="[^"]*"/g, '').replace('<svg', '<svg width="96" height="96"');
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      }
      return it.tex;
    }

    scan(force) {
      const seen = new Set();
      RULES.forEach((r, ri) => {
        D.querySelectorAll(r.sel).forEach(el => {
          const ks = el.__fxk || (el.__fxk = []), k = ks[ri] || (ks[ri] = {});
          seen.add(k);
          let it = this.items.get(k);
          if (!it && this.items.size >= MAXITEMS) return;
          if (!it) { it = { el, r, a: 0, tex: null, key: '', seed: Math.random() * 10, view: el.closest('.view') }; this.items.set(k, it); }
          if (force) it.key = '';
        });
      });
      for (const [k, it] of this.items) if (!seen.has(k) || !it.el.isConnected) { if (it.tex) this.gl.deleteTexture(it.tex); this.items.delete(k); }
    }

    draw() {
      this.tick = (this.tick || 0) + 1;
      const gl = this.gl, W = this.W, H = this.H, vw = innerWidth, vh = innerHeight;
      const st = { left: 0, top: 0, right: vw, bottom: vh };
      // 1 · emisores → buffer HDR
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.E.f); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const sx = W / vw, sy = H / vh; let scis = -1;
      const scissor = on => { if (on === scis) return; scis = on; if (on) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(Math.max(0, st.left) * sx), Math.floor(Math.max(0, vh - st.bottom) * sy), Math.ceil(Math.max(0, st.right - st.left) * sx), Math.ceil(Math.max(0, st.bottom - st.top) * sy)); } else gl.disable(gl.SCISSOR_TEST); };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.emit.p);
      const U = this.emit.U;
      gl.uniform2f(U.uView, vw, vh);
      let drawn = 0;
      const dt = S.dt;
      const modal = D.querySelector('.license-layer:not([hidden]),.drawer.on');
      // Reserva el espacio de las barras fijas: el glow del contenido no invade rail, dock ni mini-player.
      // Los modales siguen usando todo el viewport para que sus propios controles también brillen.
      if (!modal) {
        const cached = this.clipBounds;
        if (!cached || cached.w !== vw || cached.h !== vh || this.tick % 3 === 0) {
          let top = 0, bottom = vh;
          for (const node of [D.getElementById('top'), D.getElementById('dock'), D.querySelector('.mini')]) {
            if (!node) continue;
            const b = node.getBoundingClientRect();
            if (b.height < 2 || b.bottom <= 0 || b.top >= vh) continue;
            if ((b.top + b.bottom) * 0.5 < vh * 0.5) top = Math.max(top, b.bottom);
            else bottom = Math.min(bottom, b.top);
          }
          if (bottom < top + 1) { top = 0; bottom = vh; }
          this.clipBounds = { top, bottom, w: vw, h: vh };
        }
        st.top = this.clipBounds.top; st.bottom = this.clipBounds.bottom;
      } else this.clipBounds = null;
      const zi = modal ? 200 : ''; if (this.zi !== zi) { this.zi = zi; this.c.style.zIndex = zi; }
      if (modal !== this.lastModal) { this.lastModal = modal; this.snap = 3; this.scan(true); }
      for (const [, it] of this.items) {
        if (modal && !modal.contains(it.el)) { it.a = 0; continue; }
        const el = it.el, v = it.view;
        const vis = !v || v.classList.contains('active') || v.classList.contains('leave');
        let rect = null;
        if (vis) {
          rect = el.getBoundingClientRect();
          if (rect.width < 4 || rect.height < 4 || rect.bottom < st.top - 260 || rect.top > st.bottom + 260 || rect.right < -260 || rect.left > vw + 260) rect = null;
        }
        if (rect && (modal || it.op === undefined || ((this.tick + it.seed * 5) | 0) % 4 === 0)) {   // el glow sigue la opacidad de la entrada (reveal)
          const an = el.closest('.st,.rvb,.rv,.reveal,.bc,.mini,.license-window,.drawer'); const o = an ? parseFloat(getComputedStyle(an).opacity) : 1; it.op = isNaN(o) ? 1 : o;
        }
        const act = !v || v.classList.contains('active');
        if (!act && vis) it.a = Math.min(it.a, 0.001 + it.a * Math.exp(-dt * 60));   // vista saliente: fuera de golpe
        if (this.snap > 0) it.a = rect ? 1 : 0;
        else if (act || !vis) it.a += ((rect ? 1 : 0) - it.a) * (1 - Math.exp(-dt * (rect ? 3.2 : 14)));
        if (!rect || it.a < 0.01) continue;
        const r = it.r; scissor(r.chrome ? 0 : 1);
        let tex = null, color = [1, 1, 1], radius = 0, hw = el.offsetWidth / 2, hh = el.offsetHeight / 2, rot = 0, sc = 1;
        if (r.mode === 0 || r.mode === 4) {
          tex = this.imgTex(it, el); if (!tex) continue;
          const sv = this.sty(it, el);
          let bw = parseFloat(sv.borderTopLeftRadius) || 0;
          if (!bw) bw = parseFloat(sv.pRadius) || 0;
          radius = bw;
          const f = el.closest('.art'); if (f && f.__fx) { rot = f.__fx.rot; sc = f.__fx.scale; }
        } else if (r.mode === 2) {
          tex = r.svg ? this.svgTex(it) : this.textTex(it); if (!tex) continue; if (r.svg) { hw = rect.width / 2; hh = rect.height / 2; } else { hw = it.tw / 2; hh = it.th / 2; }
          const sv = this.sty(it, el);
          if (!it.cc || (this.tick + it.seed * 7 | 0) % 24 === 0) {   // color real del texto (se relee de vez en cuando)
            const c = parseRGB(sv.color), mx = c ? Math.max(c.r, c.g, c.b) / 255 : 0;
            it.cc = c && c.a > 0.2 && mx > 0.3 ? [srgb2lin(c.r) / srgb2lin(mx * 255), srgb2lin(c.g) / srgb2lin(mx * 255), srgb2lin(c.b) / srgb2lin(mx * 255)] : 'none';
          }
          if (it.cc === 'none') continue; color = it.cc;
          const tc = parseRGB(sv.color);
          if (tc) { const a = Math.min(1, tc.a); color = [srgb2lin(tc.r) * a, srgb2lin(tc.g) * a, srgb2lin(tc.b) * a]; }
          if (Math.max(color[0], color[1], color[2]) < 0.08) continue;     // texto oscuro: no emite
        } else if (r.mode === 3) {
          const cs = this.sty(it, el), c = parseRGB(cs.borderTopColor);
          if (!c || c.a < 0.05 || parseFloat(cs.borderTopWidth) < 0.5) continue;
          const mx = Math.max(c.r, c.g, c.b, 1), k = Math.min(1, c.a * 3) * (mx > 64 ? 1 : 0.2);
          color = [k * srgb2lin(c.r) / srgb2lin(mx), k * srgb2lin(c.g) / srgb2lin(mx), k * srgb2lin(c.b) / srgb2lin(mx)];
          const br = cs.borderTopLeftRadius; radius = Math.min(br.includes('%') ? 1e4 : parseFloat(br) || 0, hw, hh);
        } else {
          const cs = this.sty(it, el);
          if (r.color === 'auto' || r.color === 'text') {
            let c = parseRGB(r.color === 'text' ? cs.color : cs.backgroundColor);
            if (r.range) c = { r: 230, g: 30, b: 45, a: 1 };
            else if (!c || c.a < 0.25) c = { r: 230, g: 30, b: 45, a: 1 };
            const l = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255, mx = Math.max(c.r, c.g, c.b) / 255;
            if (l < 0.28 && mx < 0.5) continue;
            color = [srgb2lin(c.r), srgb2lin(c.g), srgb2lin(c.b)];
          } else color = r.color;
          if (r.rs) { hw = rect.width / 2; hh = rect.height / 2; }
          radius = r.circle ? Math.min(hw, hh) : (parseFloat(cs.borderTopLeftRadius) || 0);
          const f = el.closest('.art'); if (f && f.__fx) { rot = f.__fx.rot; sc = f.__fx.scale; }
        }
        if (r.mode === 2 && el.style.rotate) rot = parseFloat(el.style.rotate) || 0;
        let ox = 0;
        if (r.range) {
          const k = el.tagName === 'INPUT' ? el.value / (el.max || 100) : 1;
          hw = rect.width * k / 2; ox = hw - rect.width / 2; hh = el.tagName === 'INPUT' ? 2 : rect.height / 2; radius = hh; if (hw < 1) continue;
        }
        if (modal) {
          const kx = rect.width / Math.max(1, el.offsetWidth);
          if (!r.svg && !r.range && r.mode !== 0 && kx > 0.3 && kx < 2.5 && Math.abs(kx - 1) > 0.01) sc = kx;
          const box = (el.closest('.license-window-body') || el.closest('.license-window,.drawer') || modal).getBoundingClientRect();
          if (rect.bottom < box.top + 4 || rect.top > box.bottom - 4 || (r.mode === 3 && el.matches('.glass,.pane,.buy'))) continue;
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(Math.floor((box.left - 14) * sx), Math.floor((vh - box.bottom - 8) * sy), Math.ceil((box.width + 28) * sx), Math.ceil((box.height + 16) * sy));
          scis = -1;
        }
        let boost = modal ? 0.6 : 1;
        if (r.react === 'img') boost *= 1 + S.pop * 0.55 + S.kick * 0.35 + S.flash * 0.5;
        else if (r.react === 'title') boost *= 1 + S.titleE * 1.5 + S.pop * 0.45 + S.kick * 0.25 + S.flash * 0.4;
        else boost *= 1 + S.pop * 0.3 + S.flash * 0.25;
        const cx = rect.left + rect.width / 2 + ox, cy = rect.top + rect.height / 2;
let pw = 0, ph = 0, fall = 1;
        if (r.mode === 4) { const pd = cfg.imgBloomRadius * Math.min(hw, hh) * sc * 0.6; pw = ph = pd; fall = pd * 0.45; }
        gl.uniform4f(U.uRect, cx, cy, hw * sc + pw, hh * sc + ph); gl.uniform2f(U.uHalf, hw * sc, hh * sc);
        gl.uniform2f(U.uPadR, (hw * sc + pw) / (hw * sc), (hh * sc + ph) / (hh * sc)); gl.uniform1f(U.uFall, fall);
        gl.uniform1f(U.uVigI, r.mode === 0 && el.closest('.art') ? cfg.imgVig : 0); gl.uniform1f(U.uVigS, cfg.imgVigSize);
        gl.uniform1f(U.uRot, rot); gl.uniform1i(U.uMode, r.mode); gl.uniform3f(U.uColor, color[0], color[1], color[2]);
        const redK = (color[0] > 1.6 * Math.max(color[1], color[2], 1e-3) && color[0] > 0.3) ? cfg.redGain : 1;
        gl.uniform1f(U.uGain, r.gain * cfg.glow * boost * redK * (r.mode === 4 ? cfg.imgBloom : 1)); gl.uniform1f(U.uThr, cfg.thr); gl.uniform1f(U.uKnee, cfg.knee);
        gl.uniform1f(U.uAlpha, it.a * it.a * (3 - 2 * it.a) * (it.op === undefined ? 1 : it.op)); gl.uniform1f(U.uRadius, radius * sc);
        gl.uniform1f(U.uSheen, r.react === 'img' ? 0.9 : 0); gl.uniform1f(U.uSheenPos, ((S.tA * 0.06 + it.seed) % 1.6) - 0.3 + S.px * 0.12);
        if (tex) { bindTex(gl, 0, tex); gl.uniform1i(U.uTex, 0); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        drawn++;
      }
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
      if (this.snap > 0) this.snap--;
      // Sin emisores, ocultar de inmediato: el framebuffer compuesto anterior no debe quedar pegado.
      if (!drawn) {
        this.idleN = 0;
        if (this.shown) { this.c.style.visibility = 'hidden'; this.shown = false; }
        return;
      }
      this.idleN = 0;
      if (!this.shown) { this.c.style.visibility = ''; this.shown = true; }
      // 3 · bloom + composición aditiva
      const bl = this.bloom(this.E, { pre: false, radius: cfg.glowRadius, wide: 1.12 * cfg.wide, reach: (this.L.length - 1) * Math.min(1, cfg.glowRadius / 0.3) });
      this.pass(this.comp, null, W, H);
      const C = this.comp.U;
      gl.uniform1f(C.uSelf, cfg.selfGlow * cfg.glow); gl.uniform1f(C.uBloomI, 0.42 * cfg.glow);
      gl.uniform1f(C.uCA, Q.tier.ca ? 0.006 * cfg.ca * (1 + S.kick) : 0); gl.uniform1f(C.uGamma, 1 / 1.85); gl.uniform1f(C.uTime, (this.frameN++ % 997) * 0.37);
      bindTex(gl, 0, this.E.t); gl.uniform1i(C.uE, 0);
      bindTex(gl, 1, bl.t); gl.uniform1i(C.uBloom, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ───────── orquestación ───────── */
  let bg = null, glow = null, bgC = null, glowC = null, lost = false, pendingCover = null, firstDraw = true, rsT = 0;
  const grain = { el: null, n: 0 };

  const dims = (scale) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = clamp(Math.round(innerWidth * scale * (0.75 + 0.25 * dpr)), 320, 1400);
    return [W, Math.max(180, Math.round(W * innerHeight / Math.max(1, innerWidth)))];
  };
  function sizeAll() {
    const T = Q.tier;
    if (bg) { const [w, h] = dims(T.bg); if (w !== bg.W || h !== bg.H || bg.L.length !== T.levels) bg.resize(w, h, T.levels); }
    if (glow) { const [w, h] = dims(T.glow); if (w !== glow.W || h !== glow.H || glow.L.length !== T.levels) glow.resize(w, h, T.levels); }
  }

  /* ajustes de página: contraste, línea de los contenedores, sombras y HDR de las imágenes */
  FX.look = () => {
    const st = root.style;
    st.setProperty('--gray', cfg.imgGray); st.setProperty('--line-a', cfg.line); st.setProperty('--sh', Math.min(1, cfg.shadow)); st.setProperty('--shy', cfg.shadowY + 'px'); st.setProperty('--shb', cfg.shadowBlur + 'px'); st.setProperty('--grain', cfg.grain); st.setProperty('--red', cfg.redGlow); st.setProperty('--reds', cfg.redSize); st.setProperty('--redp', cfg.redSpread); st.setProperty('--ivg', cfg.imgVig); st.setProperty('--ivs', cfg.imgVigSize); st.setProperty('--bbl', cfg.btnBloom); st.setProperty('--bsp', Math.max(0.05, cfg.btnSpeed)); st.setProperty('--tsh', cfg.titleShadow); st.setProperty('--tshy', cfg.titleShadowY + 'px'); st.setProperty('--tshb', cfg.titleShadowBlur + 'px'); st.setProperty('--btx', cfg.btnTex); st.setProperty('--bpw', cfg.btnPower);
    st.filter = '';
    let svg = D.getElementById('fx-svg');
    if (!svg) { svg = D.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'fx-svg'; svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0'; D.body.appendChild(svg); }
    const a = cfg.hdr, g = 1 - 0.22 * Math.min(2, a), f = ch => `<feFunc${ch} type="gamma" exponent="${g}" amplitude="1"/>`;
    // claridad local (máscara de enfoque amplia) + sombras levantadas + saturación
    svg.innerHTML = `<filter id="fx-hdr" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${cfg.hdrRadius}" edgeMode="duplicate" result="b"/><feComposite in="SourceGraphic" in2="b" operator="arithmetic" k2="${1 + a}" k3="${-a}"/><feComponentTransfer>${f('R')}${f('G')}${f('B')}</feComponentTransfer><feColorMatrix type="saturate" values="${cfg.hdrSat}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
    root.classList.toggle('fx-hdr', a > 0.01);
  };

  const R = FX.render = {
    name: 'render', critical: true,
    init() {
      const scene = D.querySelector('.scene');
      bgC = D.createElement('canvas'); bgC.id = 'fx-bg'; bgC.setAttribute('aria-hidden', 'true');
      (scene || D.body).appendChild(bgC);
      bg = new BG(bgC);
      bgC.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
      bgC.addEventListener('webglcontextrestored', () => { lost = false; R.rebuild(); });
      try {
        glowC = D.createElement('canvas'); glowC.id = 'fx-glow'; glowC.setAttribute('aria-hidden', 'true');
        D.body.appendChild(glowC);
        glow = new Glow(glowC);
        glowC.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
        glowC.addEventListener('webglcontextrestored', () => { lost = false; R.rebuild(); });
      } catch (e) { console.warn('[RONALL FX] glow no disponible:', e && e.message); if (glowC) glowC.remove(); glow = null; glowC = null; root.classList.add('fx-noglow'); }
      sizeAll();
      if (glow) glow.scan();
      if (pendingCover) { const i = pendingCover; pendingCover = null; bg.setCover(i); }
      else if (window.__fxCover) FX.scene.setCover(window.__fxCover);
      else if (!lastCoverUrl) {
        // Respaldo para la portada inicial si la selección ocurrió antes de que el módulo FX terminara de arrancar.
        const heroImage = D.getElementById('cimg');
        const initialCover = heroImage && (heroImage.currentSrc || heroImage.src);
        if (initialCover) FX.scene.setCover(initialCover);
      }
      // capas de acabado (CSS): viñeta y grano fino a resolución real
      if (!D.getElementById('fx-vig')) {
        const v = D.createElement('div'); v.id = 'fx-vig'; v.setAttribute('aria-hidden', 'true');
        const g = D.createElement('div'); g.id = 'fx-grain'; g.setAttribute('aria-hidden', 'true');
        D.body.append(v, g); grain.el = g;
        const c = D.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), id = x.createImageData(192, 192);
        for (let i = 0; i < id.data.length; i += 4) { const n = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 150; id.data[i] = id.data[i + 1] = id.data[i + 2] = n > 128 ? 255 : 0; id.data[i + 3] = Math.min(255, Math.abs(n - 128) * 2.4); }
        x.putImageData(id, 0, 0); g.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
      }
      let mo = 0;
      const main = D.body;
      if (main && glow && 'MutationObserver' in window) new MutationObserver(() => { clearTimeout(mo); mo = setTimeout(() => glow && glow.scan(), 90); }).observe(main, { childList: true, subtree: true });
      addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { sizeAll(); glow && glow.scan(true); }, 120); }, { passive: true });
      if (D.fonts && D.fonts.ready) D.fonts.ready.then(() => glow && glow.scan(true)).catch(() => {});
      D.fonts && D.fonts.addEventListener && D.fonts.addEventListener('loadingdone', () => glow && glow.scan(true));
    },
    rebuild() {
      try {
        const cur = bgC; if (!cur) return;
        const covers = bg && bg.cur ? pendingCover : null;
        bg.dispose && bg.dispose(); glow && glow.dispose();
        bg = new BG(bgC); if (glowC) { glow = new Glow(glowC); glow.scan(true); }
        sizeAll();
        if (lastCoverImg) bg.setCover(lastCoverImg);
      } catch (e) { FX.off('rebuild: ' + (e && e.message)); }
    },
    scan(force) { glow && glow.scan(force); },
    resize() { try { sizeAll(); } catch (e) { console.warn('[RONALL FX] resize:', e && e.message); } },
    update() {},
    draw() {
      if (lost || !bg) return;
      sizeAll();
      bg.draw();
      if (glow) { try { glow.draw(); } catch (e) { console.warn('[RONALL FX] glow:', e && e.message); glow = null; glowC && glowC.remove(); root.classList.add('fx-noglow'); } }
      // grano: 12 fps de pasos, sin gasto de GPU
      if (grain.el && !FX.reduce && (++grain.n & 3) === 0) grain.el.style.transform = `translate3d(${((Math.random() * 160) | 0) - 80}px,${((Math.random() * 160) | 0) - 80}px,0)`;
      if (firstDraw) { firstDraw = false; FX.on = true; root.classList.add('fx-on'); root.classList.remove('fx-off'); }
    }
  };
  let lastCoverImg = null, lastCoverUrl = '', coverSeq = 0, coverPending = 0;

  /* Portada → fondo cinematográfico */
  FX.scene = {
    setCover(url) {
      if (!url) return;
      const abs = new URL(url, D.baseURI).href;
      if (abs === lastCoverUrl && (coverPending || lastCoverImg)) return;
      const seq = ++coverSeq; coverPending = seq; lastCoverUrl = abs;
      root.style.setProperty('--fx-cover', `url("${abs}")`);
      const img = new Image(); img.decoding = 'async';
      img.onload = () => {
        if (seq !== coverSeq) return; // una carga lenta de un beat anterior no puede pisar el nuevo.
        coverPending = 0; lastCoverImg = img;
        if (!bg) { pendingCover = img; return; }
        const had = !!bg.cur;
        try { bg.setCover(img); } catch (e) { console.warn('[RONALL FX] portada:', e && e.message); return; }
        if (had && FX.motion) FX.motion.beatChange();
      };
      img.onerror = () => { if (seq === coverSeq) coverPending = 0; };
      img.src = abs;
    }
  };

  /* Arranque */
  const kill = (() => { try { return localStorage.getItem('ronFx') === 'off' || new URLSearchParams(location.search).get('fx') === 'off'; } catch (e) { return false; } })();
  const boot = () => {
    if (kill) { root.classList.add('fx-off'); return; }
    try {
      R.init();
      FX.look();
      FX.mods.push(R);
      FX.start();
    } catch (e) { FX.off(e && e.message); }
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
