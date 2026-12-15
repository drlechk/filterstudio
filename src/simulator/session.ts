import { localBuffer } from './local-audio';
import { playRadio, webKitRadioCodecs } from './stream-decoder';
import workletUrl from './wdf.worklet.ts?worker&url';
import { canListen, clockRate, external, type Frame, type Source, type Signal } from './audio';
import type { FilterModel } from './processor';
import type { Factor } from './oversampling';
import type { Translator } from '../lib/preferences';

export function signals(sources: Source[]): Signal[] {
  return sources.map(({ file: _file, url: _url, stationName: _stationName, ...signal }) => signal);
}

export const incomplete = (s: Source) =>
  (s.kind === 'file' && !s.file) || (s.kind === 'stream' && (!/^https?:\/\//i.test(s.url) || !URL.canParse(s.url)));

export function clockInput(sources: Source[]) {
  return sources.find((s) => s.enabled && s.kind === 'mic') ?? sources.find((s) => s.enabled && external(s.kind));
}

/** Only called during playback. Reuse the worklet unless its port count or input clock must change. */
export function sourceTransition(
  current: Source[],
  next: Source[],
  { audible, auto, pending }: { audible: boolean; auto: boolean; pending: boolean },
) {
  const active = next.filter((s) => s.enabled);
  if (!active.length || (!audible && active.some((s) => external(s.kind)))) return 'stop';
  if (active.some(incomplete)) return 'wait';
  if (pending || current.length !== next.length) return 'restart';
  if (auto) {
    const before = clockInput(current);
    const after = clockInput(next);
    if (before?.id !== after?.id || before?.kind !== after?.kind ||
        before?.url !== after?.url || before?.file !== after?.file) return 'restart';
  }
  return 'update';
}

export const requestMicrophone = () =>
  navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 2,
    },
  });

type Connection = { source: Source; close: () => void };
export type Controls = { sources: Source[]; dry: boolean; volume: number };

export function startSession(
  model: FilterModel,
  factor: Factor,
  controls: Controls,
  receive: (b: Frame) => void,
  fail: (message: string) => void,
  ready: () => void,
  t: Translator,
  prepared?: { id: number; stream: MediaStream },
) {
  const rate = model.sampleRate / factor;
  const audible = canListen(rate);
  const context = new AudioContext({ sampleRate: clockRate(rate) });
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  let closed = false;
  let node: AudioWorkletNode | undefined;
  const connections = new Map<number, Connection>();

  async function connect(source: Source, i: number) {
    const current = connections.get(i);
    if (current) {
      const old = current.source;
      if (source.enabled && old.kind === source.kind && old.file === source.file && old.url === source.url) return;
      current.close();
      connections.delete(i);
    }
    if (!audible || !source.enabled || !external(source.kind)) return;
    const buffer = source.kind === 'file' && source.file && localBuffer(source.file);
    const codecs = source.kind === 'stream' && webKitRadioCodecs();
    const connection: Connection = { source, close: () => {} };
    connections.set(i, connection);
    const valid = () => !closed && connections.get(i) === connection;
    const error =
      source.kind === 'mic'
        ? t(
            'Kein Mikrofonzugriff. Prüfe Gerät und Berechtigung.',
            'Microphone unavailable. Check the device and permission.',
          )
        : source.kind === 'file'
          ? t('Die Audiodatei konnte nicht abgespielt werden.', 'Could not play the audio file.')
          : t(
              'Stream nicht verfügbar. Prüfe die direkte Audio-URL, das Format und die CORS-Freigabe.',
              'Stream unavailable. Check the direct audio URL, format and CORS permission.',
            );
    try {
      if (source.kind === 'mic') {
        const media = prepared?.id === source.id ? prepared.stream : await requestMicrophone();
        if (prepared?.id === source.id) prepared = undefined;
        const stop = () => media.getTracks().forEach((track) => track.stop());
        if (!valid()) return stop();
        connection.close = stop;
        const input = context.createMediaStreamSource(media);
        connection.close = () => {
          input.disconnect();
          stop();
        };
        media.getAudioTracks()[0].onended = () => {
          if (valid()) fail(error);
        };
        input.connect(node!, 0, i);
      } else if (buffer) {
        const input = context.createBufferSource();
        input.buffer = buffer;
        input.loop = true;
        input.connect(node!, 0, i);
        input.start();
        connection.close = () => {
          input.stop();
          input.disconnect();
        };
      } else if (codecs) {
        const controller = new AbortController();
        connection.close = () => controller.abort();
        await playRadio(codecs, context, node!, i, source.url, controller.signal);
      } else {
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.loop = source.kind === 'file';
        const url = audio.loop ? URL.createObjectURL(source.file!) : source.url;
        const input = context.createMediaElementSource(audio);
        connection.close = () => {
          input.disconnect();
          audio.onerror = null;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          if (audio.loop) URL.revokeObjectURL(url);
        };
        input.connect(node!, 0, i);
        audio.onerror = () => {
          if (valid()) fail(error);
        };
        audio.src = url;
        await audio.play();
      }
    } catch {
      if (valid()) fail(error);
    }
  }

  function replaceFilter(next: FilterModel, multiple: Factor) {
    // Moving a component or renaming a project must not reset filter state.
    if (closed || (multiple === factor && (next === model || JSON.stringify(next) === JSON.stringify(model)))) return;
    if (next.sampleRate !== rate * multiple) throw Error('Filter clock mismatch');
    model = next;
    factor = multiple;
    node?.port.postMessage({ model, factor });
  }

  function update(next: Controls) {
    controls = next;
    if (!node || closed) return;
    master.gain.setTargetAtTime(audible ? next.volume : 0, context.currentTime, 0.012);
    node.port.postMessage({ signals: signals(next.sources), dry: next.dry });
    next.sources.forEach((s, i) => void connect(s, i));
  }
  function stop() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    connections.forEach((c) => c.close());
    connections.clear();
    prepared?.stream.getTracks().forEach((track) => track.stop());
    prepared = undefined;
    node?.port.close();
    node?.disconnect();
    void context.close();
  }
  const timeout = window.setTimeout(() => {
    if (!closed && !node)
      fail(
        t(
          'Audiostart dauert zu lange. Prüfe Audioausgabe und Browser.',
          'Audio startup timed out. Check your output device and browser.',
        ),
      );
  }, 10000);
  async function run() {
    try {
      await Promise.all([context.resume(), context.audioWorklet.addModule(workletUrl)]);
      if (closed) return;
      node = new AudioWorkletNode(context, 'studio-wdf', {
        numberOfInputs: controls.sources.length,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: { model, factor, signals: signals(controls.sources) },
      });
      node.onprocessorerror = () => {
        if (!closed) fail(t('Signalverarbeitung abgebrochen.', 'Signal processing stopped.'));
      };
      node.port.onmessage = (event) => {
        if (!closed) receive(event.data);
      };
      node.connect(master);
      update(controls);
      clearTimeout(timeout);
      ready();
    } catch (e) {
      if (!closed)
        fail(
          t(
            'Audiostart fehlgeschlagen. HTTPS oder localhost erforderlich.',
            'Audio could not start. Use HTTPS or localhost.',
          ) +
            ' ' +
            String(e),
        );
    }
  }
  void run();
  return { stop, update, replaceFilter };
}
