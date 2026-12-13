/* RONALL FX · worker de análisis
   Entrada: audio mono (Float32) + sampleRate. Salida: envolventes por banda cada 5 ms y listas de golpes.
   · sub    25–120 Hz   → 808 / kick (envolvente, golpes con fuerza, tono y sostenido)
   · mid    200–2200 Hz → snares / claps
   · hat    5 kHz +     → hi-hats / brillo
   · lvl    nivel general, energy: nivel lento (secciones del beat)
   · drops  regreso fuerte tras un silencio/valle de energía */
'use strict';
let DT = 0.005;   // paso real: hop entero de muestras / sr (se fija en analyze)

function biquad(type, f0, sr, q = 0.7071) {
  const w = 2 * Math.PI * Math.min(f0, sr * 0.45) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  const a0 = 1 + al;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: -2 * c / a0, a2: (1 - al) / a0 };
}
function filt(x, k) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], o = k.b0 * v + k.b1 * x1 + k.b2 * x2 - k.a1 * y1 - k.a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
  }
  return y;
}
// pasa-banda de orden 4 (dos HP + dos LP en cascada)
function band(x, sr, lo, hi, order = 2) {
  let y = x;
  for (let i = 0; i < order; i++) { if (lo) y = filt(y, biquad('hp', lo, sr)); if (hi) y = filt(y, biquad('lp', hi, sr)); }
  return y;
}
function envelope(x, sr, atk, rel) {
  const hop = Math.max(1, Math.round(sr * DT)), n = Math.floor(x.length / hop);
  const a = 1 - Math.exp(-1 / (sr * atk)), r = 1 - Math.exp(-1 / (sr * rel)), out = new Float32Array(n);
  let e = 0;
  for (let i = 0; i < x.length; i++) {
    const m = Math.abs(x[i]); e += (m - e) * (m > e ? a : r);
    if (i % hop === 0) { const k = (i / hop) | 0; if (k < n) out[k] = e; }
  }
  return out;
}
function norm(env, p = 0.97) {
  const s = Float32Array.from(env).sort(), ref = s[Math.min(s.length - 1, Math.floor(p * s.length))] || 1e-9;
  const o = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) o[i] = Math.min(1.25, env[i] / ref);
  return o;
}
function pct(a, p) { const s = Float32Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0; }

// Picos de subida de la envolvente (onsets) con umbral adaptativo y re-armado
function onsets(env, { rise = 3, minGap = 0.09, floor = 0.16, k = 1.6 } = {}) {
  const n = env.length, d = new Float32Array(n);
  for (let i = 1; i < n; i++) d[i] = Math.max(0, env[i] - env[Math.max(0, i - rise)]);
  const ref = pct(d, 0.9) || 0.05, out = [];
  let last = -1e9;
  for (let i = 1; i < n - 2; i++) {
    const thr = Math.max(floor * 0.5, ref * 0.6 * k * 0.5);
    if (d[i] > thr && d[i] >= d[i - 1] && d[i] >= d[i + 1] && env[i] > floor && i * DT - last > minGap) {
      out.push({ i, d: d[i] }); last = i * DT;
    }
  }
  return out;
}
// estimación del tono: cruces por cero del sub en una ventana tras el golpe
function pitch(sub, sr, t) {
  const a = Math.floor((t + 0.03) * sr), b = Math.min(sub.length - 1, Math.floor((t + 0.16) * sr));
  if (b - a < 64) return 55;
  let z = 0, prev = sub[a];
  for (let i = a + 1; i <= b; i++) { const v = sub[i]; if ((prev < 0) !== (v < 0) && Math.abs(v - prev) > 1e-6) z++; prev = v; }
  const hz = z / 2 / ((b - a) / sr);
  return Math.max(28, Math.min(130, hz || 55));
}

function analyze(x, sr, right) {
  if (right && right.length === x.length) {
    const mono = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) mono[i] = (x[i] + right[i]) * 0.5;
    x = mono;
  }
  DT = Math.max(1, Math.round(sr * 0.005)) / sr;
  const sub = band(x, sr, 25, 120, 2), mid = band(x, sr, 200, 2200, 2), hatS = band(x, sr, 5000, 0, 2);
  const eSub = norm(envelope(sub, sr, 0.004, 0.05)), eMid = norm(envelope(mid, sr, 0.003, 0.05)), eHat = norm(envelope(hatS, sr, 0.002, 0.03));
  const eAll = norm(envelope(x, sr, 0.004, 0.09), 0.98);
  const n = eSub.length;
  // energía lenta (≈ 1.2 s) para secciones
  const energy = new Float32Array(n); let a = 0; const k = 1 - Math.exp(-DT / 1.2);
  for (let i = 0; i < n; i++) { a += (eAll[i] - a) * k; energy[i] = a; }

  // golpes de 808/kick
  const hits = [];
  for (const o of onsets(eSub, { rise: 3, minGap: 0.09, floor: 0.22, k: 1.5 })) {
    let peak = 0, pi = o.i;
    for (let j = o.i; j < Math.min(n, o.i + 14); j++) if (eSub[j] > peak) { peak = eSub[j]; pi = j; }
    if (peak < 0.28) continue;
    let end = pi; const cut = peak * 0.35, lim = Math.min(n, pi + Math.round(1.4 / DT));
    while (end < lim && eSub[end] > cut) end++;
    // inicio real: retrocede por la subida hasta ~15% del pico (el umbral dispara tarde)
    let st = o.i; const lo = peak * 0.15;
    while (st > 1 && eSub[st - 1] < eSub[st] && eSub[st] > lo) st--;
    const len = (end - pi) * DT, t = Math.max(0, st * DT - 0.006);
    const s = Math.max(0.45, Math.min(1, 0.45 + peak * 0.55));
    hits.push({ t, s: +s.toFixed(3), len: +len.toFixed(3), hz: Math.round(pitch(sub, sr, t)), k: len < 0.17 ? 0 : 1 });
  }
  // snares / claps (medios), ignorando clicks de kick salvo que sean muy fuertes
  const snares = [];
  for (const o of onsets(eMid, { rise: 2, minGap: 0.11, floor: 0.2, k: 2.0 })) {
    let peak = 0; for (let j = o.i; j < Math.min(n, o.i + 10); j++) peak = Math.max(peak, eMid[j]);
    if (peak < 0.4) continue;
    let st = o.i; const lo = peak * 0.2;
    while (st > 1 && eMid[st - 1] < eMid[st] && eMid[st] > lo) st--;
    const t = Math.max(0, st * DT - 0.004);
    if (peak < 0.85 && hits.some(h => Math.abs(h.t - t) < 0.03)) continue;
    snares.push({ t, s: +Math.min(1, 0.4 + peak * 0.6).toFixed(3) });
  }
  // drops: el nivel se hunde ≥ 0.4 s y vuelve de golpe
  const drops = []; let lowN = 0, lastDrop = -1e9;
  const sm = new Float32Array(n); let b = 0; const kk = 1 - Math.exp(-DT / 0.12);
  for (let i = 0; i < n; i++) { b += (eAll[i] - b) * kk; sm[i] = b; }
  for (let i = 0; i < n; i++) {
    if (sm[i] < 0.2) lowN++;
    else { if (lowN * DT > 0.4 && sm[i] > 0.45 && i * DT - lastDrop > 3) { drops.push({ t: Math.max(0, i * DT - 0.02), s: Math.min(1, 0.6 + Math.min(1, lowN * DT / 2) * 0.4) }); lastDrop = i * DT; } lowN = 0; }
  }
  return { dt: DT, dur: x.length / sr, sub: eSub, mid: eMid, hat: eHat, lvl: eAll, energy, hits, snares, drops };
}

self.onmessage = e => {
  const { id, samples, right, sr } = e.data || {};
  try {
    const a = analyze(samples, sr, right);
    self.postMessage({ id, a }, [a.sub.buffer, a.mid.buffer, a.hat.buffer, a.lvl.buffer, a.energy.buffer]);
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
