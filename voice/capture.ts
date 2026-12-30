// Keep the original profile's Blackman FFT and 32 bands, but only examine
// the newest 10 ms for speech boundaries. The full window smears short gaps.
export function capture(ctx: AudioContext, fft: AnalyserNode) {
  fft.fftSize = 2 ** Math.round(Math.log2(ctx.sampleRate * 0.032));
  fft.smoothingTimeConstant = 0;
  const wave = new Float32Array(fft.fftSize);
  const freq = new Float32Array(fft.frequencyBinCount);
  const edges = Array.from({ length: 33 }, (_, i) =>
    Math.round(((62.5 + i * 187.5) * fft.fftSize) / ctx.sampleRate),
  );
  const start = wave.length - Math.round(ctx.sampleRate / 100);
  return {
    energy() {
      fft.getFloatTimeDomainData(wave);
      let sum = 0,
        recent = 0;
      for (let i = 0; i < wave.length; i++) {
        const square = wave[i] * wave[i];
        sum += square;
        if (i >= start) recent += square;
      }
      return {
        rms: Math.sqrt(sum / wave.length),
        recent: Math.sqrt(recent / (wave.length - start)),
      };
    },
    spectrum() {
      fft.getFloatFrequencyData(freq);
      let peak = -Infinity;
      for (let j = 0; j < freq.length; j++) if (freq[j] > peak) peak = freq[j];
      const bands = new Array<number>(32);
      let total = 0;
      for (let i = 0; i < 32; i++) {
        let max = -Infinity;
        for (let j = edges[i]; j < edges[i + 1]; j++)
          if (freq[j] > max) max = freq[j];
        const v = Math.max(0, 45 + max - peak) || 0;
        bands[i] = v;
        total += v * v;
      }
      const scale = 1 / (Math.sqrt(total) || 1);
      for (let i = 0; i < 32; i++) bands[i] *= scale;
      return bands;
    },
  };
}
