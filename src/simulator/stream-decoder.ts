import { openStreamDecoder } from './ogg-flac';

// Some WebKit live media elements play outside the Web Audio graph. Keep the
// media player out of this path and send decoded PCM only to the mixer input.
const mpeg1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const mpeg2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const adtsRates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

function header(bytes: Uint8Array, i: number) {
  const h = bytes[i + 1], b = bytes[i + 2], c = bytes[i + 3];
  if (bytes[i] !== 255 || (h & 224) !== 224) return;
  if ((h & 246) === 240) {
    const sampleRate = adtsRates[(b >> 2) & 15];
    const numberOfChannels = ((b & 1) << 2) | (c >> 6);
    const length = ((c & 3) << 11) | (bytes[i + 4] << 3) | (bytes[i + 5] >> 5);
    if (!sampleRate || !numberOfChannels || length <= 7) return;
    return { codec: 'mp4a.40.2', length, sampleRate, numberOfChannels, samples: 1024 * (1 + (bytes[i + 6] & 3)) };
  }
  const version = (h >> 3) & 3;
  const kbps = (version === 3 ? mpeg1 : mpeg2)[b >> 4];
  const base = [44100, 48000, 32000][(b >> 2) & 3];
  if (version === 1 || (h & 6) !== 2 || !base || !kbps) return;
  const sampleRate = base / (version === 3 ? 1 : version === 2 ? 2 : 4);
  const samples = version === 3 ? 1152 : 576;
  const length = Math.floor(samples * 125 * kbps / sampleRate) + ((b >> 1) & 1);
  return { codec: 'mp3', length, sampleRate, numberOfChannels: c >> 6 === 3 ? 1 : 2, samples };
}

// Transport chunks can start halfway through a frame. Confirm the next sync
// before locking on so a partial first frame or a tag cannot select the codec.
export function radioFrames() {
  let tail = new Uint8Array();
  let codec: string | undefined;
  let skipped = 0;
  return function* parse(chunk: Uint8Array) {
    const bytes = new Uint8Array(tail.length + chunk.length);
    bytes.set(tail);
    bytes.set(chunk, tail.length);
    let i = 0;
    while (i + 7 <= bytes.length) {
      const frame = header(bytes, i);
      if (frame && (!codec || codec === frame.codec)) {
        const end = i + frame.length;
        if (end + (codec ? 0 : 7) > bytes.length) break;
        if (codec || header(bytes, end)?.codec === frame.codec) {
          codec = frame.codec;
          skipped = 0;
          yield { ...frame, data: bytes.subarray(i, end) };
          i = end;
          continue;
        }
      }
      if (++skipped > 131072) throw Error('Expected MP3 or ADTS audio');
      i++;
    }
    tail = bytes.slice(i);
  };
}

export function webKitRadioCodecs() {
  if (navigator.vendor === 'Apple Computer, Inc.' &&
      typeof AudioDecoder === 'function' && typeof EncodedAudioChunk === 'function')
    return { AudioDecoder, EncodedAudioChunk };
}

export async function playRadio(
  codecs: NonNullable<ReturnType<typeof webKitRadioCodecs>>,
  context: AudioContext, target: AudioNode, port: number, url: string, signal: AbortSignal,
) {
  const response = await fetch(url, { signal, credentials: 'omit' });
  if (signal.aborted) return;
  if (!response.ok || !response.body) throw Error('Radio unavailable');
  const reader = response.body.getReader();
  const parse = radioFrames();
  const input = context.createGain();
  input.connect(target, 0, port);
  // Batch PCM into 200 ms buffers. Contiguous starts on the context clock
  // avoid a new sample-rate conversion boundary for every compressed frame.
  let buffer: AudioBuffer | undefined;
  let offset = 0, start = 0, timestampUs = 0;
  let failure: Error | undefined;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  function schedule(pcm: AudioBuffer) {
    const source = context.createBufferSource();
    source.buffer = pcm;
    source.connect(input);
    if (start <= context.currentTime) start = context.currentTime + 0.35;
    source.start(start);
    start += pcm.duration;
  }
  const decoder = new codecs.AudioDecoder({
    error(error) {
      failure = error;
      cancel();
    },
    output(frame) {
      try {
        if (signal.aborted || failure) return;
        if (buffer && (buffer.sampleRate !== frame.sampleRate || buffer.numberOfChannels !== frame.numberOfChannels))
          throw Error('Radio format changed');
        for (let pos = 0; pos < frame.numberOfFrames;) {
          buffer ??= context.createBuffer(frame.numberOfChannels, Math.round(frame.sampleRate / 5), frame.sampleRate);
          const count = Math.min(buffer.length - offset, frame.numberOfFrames - pos);
          for (let ch = 0; ch < frame.numberOfChannels; ch++) {
            frame.copyTo(buffer.getChannelData(ch).subarray(offset, offset + count), {
              planeIndex: ch, format: 'f32-planar', frameOffset: pos, frameCount: count,
            });
          }
          pos += count;
          offset += count;
          if (offset === buffer.length) {
            schedule(buffer);
            offset = 0;
            buffer = undefined;
          }
        }
      } catch (error) {
        failure = error instanceof Error ? error : Error(String(error));
        cancel();
      } finally {
        frame.close();
      }
    },
  });
  const stop = () => {
    input.disconnect();
    if (decoder.state !== 'closed') decoder.close();
    cancel();
  };
  signal.addEventListener('abort', stop, { once: true });
  let first = true;
  let bundled: Awaited<ReturnType<typeof openStreamDecoder>>;
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (signal.aborted) return;
      if (done) throw failure ?? Error('Radio stream ended');
      let chunk = value;
      if (first) {
        first = false;
        // Allow a fragmented Ogg identification header, even with 255 laces.
        while (chunk.length < 4 || (chunk[0] === 0x4f && chunk.length < 295)) {
          const next = await reader.read();
          if (signal.aborted) return;
          if (next.done) throw Error('Incomplete radio header');
          const joined = new Uint8Array(chunk.length + next.value.length);
          joined.set(chunk);
          joined.set(next.value, chunk.length);
          chunk = joined;
        }
        bundled = await openStreamDecoder(chunk);
      }
      if (bundled) {
        // Use the same offline codecs as file playback and route only PCM
        // through the filter. Limit how far a fast station can queue ahead.
        for (let i = 0; i < chunk.length; i += 8192) {
          while (!signal.aborted && start > context.currentTime + 3)
            await new Promise(resolve => setTimeout(resolve, 40));
          if (signal.aborted) return;
          const { channelData, sampleRate } = bundled.decode(chunk.subarray(i, i + 8192));
          const length = channelData[0]?.length;
          if (!length) continue;
          const pcm = context.createBuffer(channelData.length, length, sampleRate);
          channelData.forEach((samples, ch) => pcm.getChannelData(ch).set(samples));
          schedule(pcm);
        }
        continue;
      }
      for (const packet of parse(chunk)) {
        // Bound both the decoder queue and the scheduled audio, even if
        // the context is suspended or the station sends a large burst.
        while (!signal.aborted && !failure && (decoder.decodeQueueSize > 32 || start > context.currentTime + 3))
          await new Promise(resolve => setTimeout(resolve, 40));
        if (signal.aborted) return;
        if (failure) throw failure;
        if (decoder.state === 'unconfigured') {
          const { codec, sampleRate, numberOfChannels } = packet;
          decoder.configure({ codec, sampleRate, numberOfChannels });
        }
        decoder.decode(new codecs.EncodedAudioChunk({ type: 'key', timestamp: Math.round(timestampUs), data: packet.data }));
        timestampUs += 1e6 * packet.samples / packet.sampleRate;
      }
    }
  } finally {
    bundled?.free();
    signal.removeEventListener('abort', stop);
    if (!signal.aborted) stop();
  }
}
