import { readFile } from 'node:fs/promises';
import { afterEach, expect, it, vi } from 'vitest';
import { playRadio, radioFrames, webKitRadioCodecs } from './stream-decoder';

function frame(size: number, header: number[]) {
  const bytes = new Uint8Array(size);
  bytes.set(header);
  return bytes;
}

const mp3 = frame(417, [0xff, 0xfb, 0x90, 0]);
const padded = frame(418, [0xff, 0xfb, 0x92, 0]);
const mono = frame(240, [0xff, 0xf3, 0x94, 0xc0]);
const adts = frame(301, [0xff, 0xf1, 0x4c, 0x80, 37, 0xbf, 0xfc]);

it.each([
  { first: mp3, next: padded, codec: 'mp3', sampleRate: 44100, samples: 1152, numberOfChannels: 2 },
  { first: mono, next: mono, codec: 'mp3', sampleRate: 24000, samples: 576, numberOfChannels: 1 },
  { first: adts, next: adts, codec: 'mp4a.40.2', sampleRate: 48000, samples: 1024, numberOfChannels: 2 },
])('reassembles fragmented $codec packets at $sampleRate Hz', ({ first, next, ...expected }) => {
  const parse = radioFrames();
  const bytes = new Uint8Array([0x49, 0x44, 0x33, 0xff, 0x00, ...first, ...next, ...first]);
  const frames = [];
  for (let i = 0; i < bytes.length; i += 13) frames.push(...parse(bytes.subarray(i, i + 13)));
  expect(frames).toHaveLength(3);
  expect(frames[0]).toMatchObject(expected);
  expect(frames.map(f => f.data)).toEqual([first, next, first]);
});

it('bounds the search for a valid stream', () => {
  const parse = radioFrames();
  expect(() => [...parse(new Uint8Array(140000))]).toThrow(/MP3/);
});

afterEach(() => vi.unstubAllGlobals());

it('only enables direct decoding in WebKit with both required WebCodecs APIs', () => {
  vi.stubGlobal('navigator', { vendor: 'Apple Computer, Inc.' });
  vi.stubGlobal('AudioDecoder', undefined);
  vi.stubGlobal('EncodedAudioChunk', undefined);
  expect(webKitRadioCodecs()).toBeUndefined();
  vi.stubGlobal('AudioDecoder', class {});
  expect(webKitRadioCodecs()).toBeUndefined();
  vi.stubGlobal('EncodedAudioChunk', class {});
  expect(webKitRadioCodecs()).toEqual({ AudioDecoder, EncodedAudioChunk });
  vi.stubGlobal('navigator', { vendor: 'Google Inc.' });
  expect(webKitRadioCodecs()).toBeUndefined();
});

it('queues separate stereo channels only into the requested worklet input and releases them on abort', async () => {
  const cancelled = vi.fn();
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array([...mp3, ...mp3])); },
    cancel: cancelled,
  });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(stream)));
  const closed = vi.fn();
  const released = vi.fn();
  vi.stubGlobal('EncodedAudioChunk', class {});
  vi.stubGlobal('AudioDecoder', class {
    state = 'unconfigured';
    decodeQueueSize = 0;
    constructor(private init: AudioDecoderInit) {}
    configure() { this.state = 'configured'; }
    close = closed;
    decode() {
      this.init.output({
        numberOfChannels: 2, numberOfFrames: 2000, sampleRate: 8000, close: released,
        copyTo(dest: Float32Array, { planeIndex }: AudioDataCopyToOptions) { dest.fill(planeIndex ? -0.5 : 0.25); },
      } as unknown as AudioData);
    }
  });
  const input = { connect: vi.fn(), disconnect: vi.fn() };
  const connect = vi.fn(), start = vi.fn();
  const channels: Float32Array[][] = [];
  const context = {
    currentTime: 1,
    createGain: () => input,
    createBufferSource: () => ({ connect, start }),
    createBuffer(n: number, length: number, sampleRate: number) {
      const data = Array.from({ length: n }, () => new Float32Array(length));
      channels.push(data);
      return { sampleRate, numberOfChannels: n, length, duration: length / sampleRate, getChannelData: (i: number) => data[i] };
    },
  } as unknown as AudioContext;
  const controller = new AbortController();
  const target = {} as AudioNode;
  const playback = playRadio({ AudioDecoder, EncodedAudioChunk }, context, target, 2, 'https://example.org/live', controller.signal);
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2));
  expect(input.connect).toHaveBeenCalledWith(target, 0, 2);
  expect(connect.mock.calls).toEqual([[input], [input]]);
  expect(start.mock.calls[1][0] - start.mock.calls[0][0]).toBeCloseTo(0.2);
  expect(channels[1][0].every(x => x === 0.25)).toBe(true);
  expect(channels[1][1].every(x => x === -0.5)).toBe(true);
  controller.abort();
  await playback;
  expect(cancelled).toHaveBeenCalledOnce();
  expect(closed).toHaveBeenCalledOnce();
  expect(released).toHaveBeenCalledTimes(2);
  expect(input.disconnect).toHaveBeenCalledOnce();
});

it('decodes fragmented FLAC into the mixer on the direct WebKit path', async () => {
  // 1.6 s of mono silence at 8 kHz, encoded as FLAC.
  const bytes = await readFile(new URL('./fixtures/silence.flac', import.meta.url));
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 2));
      controller.enqueue(bytes.slice(2));
    },
  });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(stream)));
  vi.stubGlobal('AudioDecoder', class { close() {} });
  vi.stubGlobal('EncodedAudioChunk', class {});
  const input = { connect: vi.fn(), disconnect: vi.fn() };
  const start = vi.fn();
  const context = {
    currentTime: 0,
    createGain: () => input,
    createBufferSource: () => ({ connect: vi.fn(), start }),
    createBuffer: vi.fn((_channels, length, rate) => ({
      duration: length / rate, getChannelData: () => new Float32Array(length),
    })),
  };
  const controller = new AbortController();
  const playing = playRadio({ AudioDecoder, EncodedAudioChunk }, context as unknown as AudioContext,
    {} as AudioNode, 1, 'https://example.org/flac', controller.signal);
  await vi.waitFor(() => expect(start).toHaveBeenCalled());
  expect(context.createBuffer).toHaveBeenCalledWith(1, expect.any(Number), 8000);
  controller.abort();
  await playing;
  expect(input.disconnect).toHaveBeenCalledOnce();
});
