"use strict";

// Análisis 808 fuera del hilo principal para que decodificar/cambiar de beat
// no congele la interfaz. La señal llega ya reducida a ~8 kHz; el rango
// analizado (22–170 Hz) conserva margen suficiente y el resultado temporal
// mantiene la duración original.
function biquadCoefficients(type, cutoff, sampleRate, q = 0.707) {
  const w = Math.PI * 2 * cutoff / sampleRate;
  const c = Math.cos(w);
  const s = Math.sin(w);
  const alpha = s / (q * 2);
  let b0, b1, b2;
  if (type === "lp") {
    b0 = (1 - c) / 2;
    b1 = 1 - c;
    b2 = b0;
  } else {
    b0 = (1 + c) / 2;
    b1 = -(1 + c);
    b2 = b0;
  }
  const a0 = 1 + alpha;
  return [b0 / a0, b1 / a0, b2 / a0, c * -2 / a0, (1 - alpha) / a0];
}

function filterSignal(input, coefficients) {
  const [b0, b1, b2, a1, a2] = coefficients;
  const output = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    output[i] = y;
  }
  return output;
}

function fft(real, imaginary) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = real[i]; real[i] = real[j]; real[j] = t;
      t = imaginary[i]; imaginary[i] = imaginary[j]; imaginary[j] = t;
    }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = Math.PI * -2 / length;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (let start = 0; start < n; start += length) {
      let wr = 1, wi = 0;
      for (let j = 0; j < length / 2; j++) {
        const i = start + j;
        const k = i + length / 2;
        const tr = real[k] * wr - imaginary[k] * wi;
        const ti = real[k] * wi + imaginary[k] * wr;
        real[k] = real[i] - tr;
        imaginary[k] = imaginary[i] - ti;
        real[i] += tr;
        imaginary[i] += ti;
        const nextWr = wr * c - wi * s;
        wi = wr * s + wi * c;
        wr = nextWr;
      }
    }
  }
}

function analyzeBass(left, right, sampleRate) {
  const sampleCount = left.length;
  const stride = Math.max(1, Math.floor(sampleRate / 4000));
  const analysisRate = sampleRate / stride;

  const mono = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    mono[i] = (left[i] + (right ? right[i] : left[i])) * 0.5;
  }

  const lowPass = biquadCoefficients("lp", 450, sampleRate);
  const filtered = filterSignal(filterSignal(mono, lowPass), lowPass);
  const reduced = new Float32Array(Math.floor(sampleCount / stride));
  for (let i = 0; i < reduced.length; i++) reduced[i] = filtered[i * stride];

  const fftSize = 2048;
  const hop = 1024;
  const window = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    window[i] = 0.5 - Math.cos(Math.PI * 2 * i / fftSize) * 0.5;
  }

  const spectrum = new Float64Array(fftSize / 2);
  const real = new Float32Array(fftSize);
  const imaginary = new Float32Array(fftSize);
  for (let offset = 0; offset + fftSize <= reduced.length; offset += hop) {
    for (let i = 0; i < fftSize; i++) {
      real[i] = reduced[offset + i] * window[i];
      imaginary[i] = 0;
    }
    fft(real, imaginary);
    for (let i = 0; i < fftSize / 2; i++) {
      spectrum[i] += real[i] * real[i] + imaginary[i] * imaginary[i];
    }
  }

  const binSeconds = analysisRate / fftSize;
  const minBin = Math.ceil(24 / binSeconds);
  const maxBin = Math.floor(150 / binSeconds);
  let totalEnergy = 0;
  for (let i = minBin; i <= maxBin; i++) totalEnergy += spectrum[i];

  let cumulative = 0;
  let lowHz = 24;
  let highHz = 150;
  for (let i = minBin; i <= maxBin; i++) {
    cumulative += spectrum[i];
    if (cumulative < totalEnergy * 0.05) lowHz = i * binSeconds;
    if (cumulative < totalEnergy * 0.93) highHz = i * binSeconds;
  }
  lowHz = Math.max(22, lowHz - 3);
  highHz = Math.min(170, highHz + 10);
  if (highHz - lowHz < 26) {
    const center = (lowHz + highHz) / 2;
    lowHz = center - 13;
    highHz = center + 13;
  }

  let band = filterSignal(filterSignal(reduced, biquadCoefficients("hp", lowHz, analysisRate)), biquadCoefficients("hp", lowHz, analysisRate));
  band = filterSignal(filterSignal(band, biquadCoefficients("lp", highHz, analysisRate)), biquadCoefficients("lp", highHz, analysisRate));

  const attack = 1 - Math.exp(-1 / (analysisRate * 0.004));
  const release = 1 - Math.exp(-1 / (analysisRate * 0.05));
  const envelopeHop = Math.round(analysisRate * 0.005);
  const envelopeSamples = [];
  let envelope = 0;
  for (let i = 0; i < band.length; i++) {
    const magnitude = Math.abs(band[i]);
    envelope += (magnitude - envelope) * (magnitude > envelope ? attack : release);
    if (i % envelopeHop === 0) envelopeSamples.push(envelope);
  }

  const sorted = Float32Array.from(envelopeSamples).sort();
  const percentile = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const reference = percentile(0.97) || 1e-9;
  const normalized = Float32Array.from(envelopeSamples, value => Math.min(1.2, value / reference));
  const dt = envelopeHop / analysisRate;
  const p40 = percentile(0.4) / reference;
  const p80 = percentile(0.8) / reference;
  const on = Math.min(0.55, Math.max(0.32, (p40 + p80) / 2 + 0.07));
  const off = on * 0.62;
  const decay = Math.exp(-dt / 2);
  const hits = [];
  let armed = true;
  let peak = 0;
  for (let i = 4; i < normalized.length; i++) {
    const value = normalized[i];
    peak = Math.max(value, peak * decay);
    const threshold = Math.min(on, Math.max(0.17, peak * 0.5));
    const reset = threshold * 0.62;
    let hit = false;
    if (armed && value > threshold) {
      hit = true;
      armed = false;
    } else if (!armed && value < reset) {
      armed = true;
    } else if (!armed && value > 0.2 && value - normalized[i - 4] > 0.13 &&
      (hits.length === 0 || i * dt - hits[hits.length - 1].t > 0.012)) {
      hit = true;
    }
    if (hit) {
      let localPeak = value;
      for (let look = 1; look <= 8 && i + look < normalized.length; look++) {
        localPeak = Math.max(localPeak, normalized[i + look]);
      }
      const strength = Math.max(0.5, Math.min(1, 0.5 + (localPeak - threshold) * 0.5 / (1 - threshold)));
      const previous = hits[hits.length - 1];
      if (previous && i * dt - previous.t < 0.06) {
        previous.s = Math.max(previous.s, strength);
      } else {
        hits.push({ t: i * dt, s: strength });
      }
    }
  }

  return {
    lo: lowHz,
    hi: highHz,
    on,
    off,
    dt,
    env: normalized,
    hits,
    dur: sampleCount / sampleRate
  };
}

self.onmessage = event => {
  const { id, samples, sampleRate } = event.data || {};
  try {
    const analysis = analyzeBass(samples, null, sampleRate);
    self.postMessage({ id, analysis }, [analysis.env.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error && error.message || error) });
  }
};
