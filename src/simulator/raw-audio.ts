// Headerless samples need an explicit clock and layout. Extension hints only
// prefill the controls, so ambiguous binary data is never played automatically.
export const sampleBytes = {
  s8: 1, u8: 1, s16: 2, u16: 2, s24: 3, u24: 3, s32: 4, u32: 4,
  f32: 4, f64: 8, alaw: 1, mulaw: 1,
};
export type SampleFormat = keyof typeof sampleBytes;
export type RawSettings = {
  format: SampleFormat;
  sampleRate: number;
  channels: number;
  littleEndian: boolean;
  planar: boolean;
  offset: number;
};

const aliases: Record<string, SampleFormat> = {
  raw: 's16', pcm: 's16', bin: 's16', dat: 's16', l16: 's16',
  f32: 'f32', float: 'f32', float32: 'f32', float64: 'f64',
  ulaw: 'mulaw', ul: 'mulaw', mu: 'mulaw', al: 'alaw',
};
export const rawExtensions = [
  ...new Set([...Object.keys(aliases), ...Object.entries(sampleBytes).flatMap(([key, size]) =>
    size === 1 ? [key] : [key, key + 'le', key + 'be'])]),
];

export function rawDefaults(name: string, rate = 48000): RawSettings | undefined {
  const ext = name.split('.').at(-1)!.toLowerCase();
  if (!rawExtensions.includes(ext)) return;
  const format = aliases[ext] ?? ext.replace(/(le|be)$/, '') as SampleFormat;
  const phone = format === 'alaw' || format === 'mulaw';
  return { format, channels: phone ? 1 : 2, sampleRate: phone ? 8000 : rate,
    littleEndian: ext !== 'l16' && !ext.endsWith('be'), planar: false, offset: 0 };
}

export function rawFrames(size: number, settings: RawSettings) {
  const { offset, channels, format, sampleRate } = settings;
  const length = (size - offset) / (channels * sampleBytes[format]);
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(channels) || channels < 1 || channels > 32 ||
      !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000 ||
      !Number.isInteger(length) || length <= 0) return 0;
  return length;
}

function readSample(view: DataView, format: SampleFormat, le: boolean) {
  const width = sampleBytes[format];
  switch (format) {
    case 'f32': return (p: number) => view.getFloat32(p, le);
    case 'f64': return (p: number) => view.getFloat64(p, le);
    case 'mulaw': return (p: number) => {
      const code = view.getUint8(p) ^ 255;
      const value = ((code & 15) * 8 + 132) << ((code >> 4) & 7);
      return (code & 128 ? 132 - value : value - 132) / 32768;
    };
    case 'alaw': return (p: number) => {
      const code = view.getUint8(p) ^ 85, exponent = (code >> 4) & 7;
      const value = ((code & 15) * 16 + 8 + (exponent ? 256 : 0)) << Math.max(0, exponent - 1);
      return (code & 128 ? value : -value) / 32768;
    };
    default: {
      const midpoint = 2 ** (width * 8 - 1);
      const signed = format.startsWith('s');
      return (p: number) => {
        const word = width === 1 ? view.getUint8(p) : width === 2 ? view.getUint16(p, le)
          : width === 4 ? view.getUint32(p, le)
          : le ? view.getUint16(p, true) + view.getUint8(p + 2) * 65536
          : view.getUint16(p) * 256 + view.getUint8(p + 2);
        return signed ? word / midpoint - (word >= midpoint ? 2 : 0) : word / midpoint - 1;
      };
    }
  }
}

export function decodeRaw(bytes: Uint8Array, settings: RawSettings) {
  const length = rawFrames(bytes.length, settings);
  if (!length) throw Error('Invalid PCM length or format');
  const { channels, sampleRate, format, planar, littleEndian, offset } = settings;
  const read = readSample(new DataView(bytes.buffer, bytes.byteOffset, bytes.length), format, littleEndian);
  const width = sampleBytes[format];
  const stride = width * (planar ? 1 : channels);
  const channelData = Array.from({ length: channels }, (_, ch) => {
    const samples = new Float32Array(length);
    let pos = offset + ch * width * (planar ? length : 1);
    for (let i = 0; i < length; i++, pos += stride) {
      const sample = read(pos);
      if (!Number.isFinite(sample)) throw Error('Invalid PCM sample');
      samples[i] = Math.max(-1, Math.min(1, sample));
    }
    return samples;
  });
  return { channelData, sampleRate };
}

// Sun/NeXT AU uses big-endian samples after the header and optional annotation.
export function decodeAu(bytes: Uint8Array) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const offset = header.getUint32(4), size = header.getUint32(8);
  const encodings: Record<number, SampleFormat> = {
    1: 'mulaw', 2: 's8', 3: 's16', 4: 's24', 5: 's32', 6: 'f32', 7: 'f64', 27: 'alaw',
  };
  const format = encodings[header.getUint32(12)];
  const end = size === 0xffffffff ? bytes.length : offset + size;
  if (!format || offset < 24 || end > bytes.length) throw Error('Invalid AU recording');
  return decodeRaw(bytes.subarray(0, end), {
    format, offset, channels: header.getUint32(20), sampleRate: header.getUint32(16), littleEndian: false, planar: false,
  });
}
