// Extraction spectrale de Key-Shift, héritée de What The Freq et Tune That Drum MF.
import { FFT } from "./fft";
const F_MIN = 70;
const F_MAX = 2100;
const PEAK_RANGE_DB = 40;
const ZERO_PAD = 4;

export interface Peak {
  f: number;
  a: number;
}

/** Trame d'environ 170 ms : 8192 à 48 kHz, 4096 à 22 050 Hz. */
export function frameSize(sampleRate: number): number {
  return 2 ** Math.round(Math.log2(sampleRate * 0.17));
}

const fftCache = new Map<number, FFT>();
function fftOf(n: number): FFT {
  let f = fftCache.get(n);
  if (!f) {
    f = new FFT(n);
    fftCache.set(n, f);
  }
  return f;
}

/** Pics spectraux de chaque trame assez forte du segment. */
export function framePeaks(x: Float32Array, sampleRate: number): Peak[][] {
  const n = frameSize(sampleRate);
  const hop = n / 2;
  const nfft = n * ZERO_PAD;
  const fft = fftOf(nfft);
  const win = new Float64Array(n);
  for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  const frame = new Float64Array(n);
  const pow = new Float64Array(nfft / 2 + 1);
  const binHz = sampleRate / nfft;
  const k0 = Math.max(2, Math.floor(F_MIN / binHz));
  const k1 = Math.min(nfft / 2 - 2, Math.ceil(F_MAX / binHz));

  // Énergie de chaque trame, pour ne garder que celles à moins de 20 dB de la plus forte.
  const starts: number[] = [];
  const last = x.length - n;
  if (last < 0) return [];
  for (let s = 0; s <= last; s += hop) starts.push(s);
  // Conserver la fin du geste, même si sa durée ne tombe pas sur un
  // pas de FFT. Ne pas donner deux voix à des trames quasi identiques.
  if (last - starts[starts.length - 1] >= hop / 3) starts.push(last);
  else starts[starts.length - 1] = last;
  const energies = starts.map((s) => {
    let e = 0;
    for (let i = 0; i < n; i++) e += x[s + i] * x[s + i];
    return e;
  });
  const eMax = Math.max(...energies);
  const out: Peak[][] = [];
  starts.forEach((s, idx) => {
    if (energies[idx] < eMax * 0.01 || energies[idx] <= 0) return;
    for (let i = 0; i < n; i++) frame[i] = x[s + i] * win[i];
    fft.powerSpectrum(frame, pow);
    let pMax = 0;
    for (let k = k0; k <= k1; k++) pMax = Math.max(pMax, pow[k]);
    if (pMax <= 0) return;
    const floor = pMax * 10 ** (-PEAK_RANGE_DB / 10);
    const peaks: Peak[] = [];
    for (let k = k0; k <= k1; k++) {
      const p = pow[k];
      if (p < floor || p <= pow[k - 1] || p < pow[k + 1]) continue;
      // Interpolation parabolique sur le log de la puissance.
      const a = Math.log(pow[k - 1] + 1e-30);
      const b = Math.log(p + 1e-30);
      const c = Math.log(pow[k + 1] + 1e-30);
      const d = a - 2 * b + c;
      const delta = d < 0 ? (0.5 * (a - c)) / d : 0;
      const peakLog = b - 0.25 * (a - c) * delta;
      peaks.push({ f: (k + delta) * binHz, a: Math.sqrt(Math.exp(peakLog)) });
    }
    out.push(peaks);
  });
  return out;
}

const centsFrom440 = (f: number) => 1200 * Math.log2(f / 440);

/** Écart moyen au tempérament (cents, −50 à +50), moyenne circulaire pondérée par l'amplitude. */
export function estimateTuning(frames: Peak[][]): number {
  let sx = 0;
  let sy = 0;
  for (const peaks of frames)
    for (const p of peaks) {
      const ang = (2 * Math.PI * centsFrom440(p.f)) / 100;
      sx += p.a * Math.cos(ang);
      sy += p.a * Math.sin(ang);
    }
  if (sx === 0 && sy === 0) return 0;
  return (Math.atan2(sy, sx) * 100) / (2 * Math.PI);
}
