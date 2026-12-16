import { recordingCodec, recordingDecoder } from './ogg-flac';
import { decodeAu, decodeRaw, rawExtensions, type RawSettings } from './raw-audio';
import { FilePlayback } from './file-playback';

// The picker is a hint. Dragged files and formats recognized by the OS can
// also play even when the file has an unfamiliar or missing extension.
export const audioAccept = [
  ...rawExtensions.map(ext => '.' + ext),
  '.qoa', '.mod', '.xm', '.s3m', '.it', '.mptm', '.mtm', '.669', '.stm', '.mo3', '.umx',
  'audio/*', '.mp3', '.mp2', '.mpa', '.wav', '.wave', '.bwf', '.rf64', '.flac',
  '.ogg', '.oga', '.opus', '.spx', '.aac', '.adts', '.m4a', '.m4b', '.mp4', '.alac',
  '.webm', '.weba', '.mka', '.aif', '.aiff', '.aifc', '.caf', '.au', '.snd',
  '.amr', '.awb', '.gsm', '.wv', '.tta', '.mpc', '.mpp', '.wma', '.ac3', '.eac3', '.3gp', '.3ga',
].join(',');

// Keep only fallback PCM in memory. Native formats can play directly from the
// File, including recordings too large to keep fully decoded in memory.
const rawImports = new WeakMap<File, RawSettings>();
export const rawSettings = (file: File) => rawImports.get(file);
const buffers = new WeakMap<File, AudioBuffer>();
export const localBuffer = (file: File) => buffers.get(file);
const playbacks = new WeakMap<File, FilePlayback>();
export function filePlayback(file: File) {
  let playback = playbacks.get(file);
  if (!playback) {
    playback = new FilePlayback();
    playbacks.set(file, playback);
  }
  return playback;
}

function canPlayLocally(file: File, signal: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const cancel = () => finish(false);
    const timeout = setTimeout(cancel, 10000);
    function finish(ready: boolean) {
      if (ready) filePlayback(file).setDuration(audio.duration);
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      audio.oncanplay = audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      resolve(ready);
    }
    signal.addEventListener('abort', cancel, { once: true });
    audio.oncanplay = () => finish(true);
    audio.onerror = cancel;
    audio.preload = 'auto';
    audio.src = url;
  });
}

// These decoders are bundled with the standalone edition. Prefer the actual
// signature over the MIME type, which is often blank for local recordings.
export async function decodeRecording(bytes: Uint8Array, name: string) {
  const magic = String.fromCharCode(...bytes.subarray(0, 4));
  if (magic.startsWith('MP+') || magic === 'MPCK') return (await import('@audio/decode-mpc')).default(bytes);
  if (/\.(mod|xm|s3m|it|mptm|mtm|669|stm|mo3|umx)$/i.test(name))
    return (await import('@audio/decode-mod')).default(bytes);
  switch (magic) {
    case '.snd': return decodeAu(bytes);
    case 'qoaf': return (await import('@audio/decode-qoa')).default(bytes);
    case 'fLaC':
    case 'OggS': {
      const codec = recordingCodec(bytes);
      if (codec) return (await recordingDecoder(codec)).default(bytes);
      return;
    }
    case 'FORM': return (await import('@audio/decode-aiff')).default(bytes);
    case 'caff': return (await import('@audio/decode-caf')).default(bytes);
    case 'RIFF':
    case 'RF64':
    case 'RIFX': return (await import('@audio/decode-wav')).default(bytes);
    case 'wvpk': return (await import('@audio/decode-wavpack')).default(bytes);
    case 'TTA1': return (await import('@audio/decode-tta')).default(bytes);
    case '#!AM': return (await import('@audio/decode-amr')).default(bytes);
    default:
      // Raw GSM 06.10 has no file header.
      if (/\.gsm$/i.test(name) && bytes[0] >> 4 === 13)
        return (await import('@audio/decode-gsm')).default(bytes);
  }
}

export async function prepareLocalAudio(file: File, signal: AbortSignal, raw?: RawSettings) {
  signal.throwIfAborted();
  if (!file.size) throw Error('Empty recording');
  if (!raw && (buffers.has(file) || await canPlayLocally(file, signal))) return;
  signal.throwIfAborted();
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const bytes = new Uint8Array(data);
  const decoded = raw ? decodeRaw(bytes, raw) : await decodeRecording(bytes, file.name);
  signal.throwIfAborted();
  let buffer: AudioBuffer;
  if (decoded) {
    const { channelData, sampleRate } = decoded;
    const length = channelData[0]?.length;
    if (!length || channelData.some(channel => channel.length !== length)) throw Error('Invalid recording');
    buffer = new AudioBuffer({ numberOfChannels: channelData.length, length, sampleRate });
    channelData.forEach((channel, i) => buffer.getChannelData(i).set(channel));
  } else {
    // Web Audio can decode some files the media element cannot open.
    buffer = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(data);
  }
  signal.throwIfAborted();
  filePlayback(file).setDuration(buffer.duration);
  if (raw) rawImports.set(file, raw);
  buffers.set(file, buffer);
}
