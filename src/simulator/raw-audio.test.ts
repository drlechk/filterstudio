import { expect, it } from 'vitest';
import { decodeAu, decodeRaw, rawDefaults, rawFrames } from './raw-audio';

const stereo = rawDefaults('test.pcm')!;

it('reads interleaved little-endian PCM with an offset and planar big-endian samples', () => {
  const pcm = decodeRaw(new Uint8Array([0, 0, 64, 0, 128, 0, 192, 0, 0]), { ...stereo, offset: 1 });
  expect(pcm.channelData.map(ch => [...ch])).toEqual([[0.5, -0.5], [-1, 0]]);
  const planar = decodeRaw(new Uint8Array([64, 0, 0, 192, 0, 0, 128, 0, 0, 0, 0, 0]),
    { ...rawDefaults('A.S24BE')!, planar: true });
  expect(planar.channelData).toEqual(pcm.channelData);
});

it('supports unsigned, float and G.711 recordings', () => {
  const read = (ext: string, bytes: Uint8Array) =>
    [...decodeRaw(bytes, { ...rawDefaults('audio.' + ext)!, channels: 1 }).channelData[0]];
  expect(read('u8', new Uint8Array([0, 128, 192]))).toEqual([-1, 0, 0.5]);
  expect(read('f32le', new Uint8Array([0, 0, 0, 63]))).toEqual([0.5]);
  expect(read('f64be', new Uint8Array([191, 224, 0, 0, 0, 0, 0, 0]))).toEqual([-0.5]);
  expect(read('ulaw', new Uint8Array([255, 127]))).toEqual([0, 0]);
  expect(read('alaw', new Uint8Array([213, 85]))).toEqual([8/32768, -8/32768]);
});

it('rejects misaligned data, non-finite floats and invalid rates', () => {
  expect(rawDefaults('example.wav')).toBeUndefined();
  expect(rawFrames(3, stereo)).toBe(0);
  expect(rawFrames(8, { ...stereo, sampleRate: 0 })).toBe(0);
  expect(() => decodeRaw(new Uint8Array(8).fill(255), rawDefaults('test.f32')!)).toThrow();
});

it('reads the channel count, clock and sample offset from a Sun AU header', () => {
  const bytes = new Uint8Array(30);
  const view = new DataView(bytes.buffer);
  [0x2e736e64, 28, 2, 3, 22050, 1].forEach((value,i) => view.setUint32(i * 4, value));
  view.setInt16(28, -8192);
  const audio = decodeAu(bytes);
  expect(audio.sampleRate).toBe(22050);
  expect(audio.channelData).toEqual([new Float32Array([-0.25])]);
  expect(() => decodeAu(bytes.slice(0, 29))).toThrow();
});
