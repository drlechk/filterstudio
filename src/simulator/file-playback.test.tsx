import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import { FilePlayback } from './file-playback';
import { FileSeek, playbackTime } from './FileSeek';
import { filePlayback } from './local-audio';
import { newSource } from './Sources';

afterEach(() => vi.unstubAllGlobals());

it('queues a seek until metadata loads, tracks native playback and rewinds on Stop', () => {
  const clock = new FilePlayback();
  clock.setDuration(75);
  const audio = { currentTime: 0, duration: 75 } as HTMLAudioElement;
  clock.seek(12);
  const detach = clock.attachMedia(audio);
  clock.seek(20);
  expect(clock.position).toBe(20);
  expect(audio.currentTime).toBe(0);
  audio.onloadedmetadata!(new Event('loadedmetadata'));
  expect(audio.currentTime).toBe(20);
  audio.currentTime = 31.25;
  expect(clock.position).toBe(31.25);
  Object.defineProperty(audio, 'duration', { value: 74 });
  audio.ondurationchange!(new Event('durationchange'));
  clock.seek(99);
  expect(audio.currentTime).toBe(74);
  clock.seek(-1);
  expect(audio.currentTime).toBe(0);
  clock.seek(30);
  detach();
  expect(clock.position).toBe(0);
  expect(audio.onloadedmetadata).toBeNull();
  expect(audio.ondurationchange).toBeNull();
});

it('seeks decoded audio on the original mixer input and follows the context clock across loops', () => {
  const clock = new FilePlayback();
  const inputs = Array.from({ length: 2 }, () => ({
    start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(), loop: false,
  }));
  const context = {
    currentTime: 2,
    createBufferSource: vi.fn().mockReturnValueOnce(inputs[0]).mockReturnValueOnce(inputs[1]),
  };
  const bus = {} as AudioNode;
  clock.setDuration(12);
  clock.seek(7);
  const close = clock.playBuffer(context as unknown as AudioContext, { duration: 12 } as AudioBuffer, bus, 3);
  expect(inputs[0].start).toHaveBeenCalledWith(2, 7);
  context.currentTime = 8.5;
  expect(clock.position).toBe(1.5);
  clock.seek(3);
  expect(inputs[0].stop).toHaveBeenCalledOnce();
  expect(inputs[0].disconnect).toHaveBeenCalledOnce();
  expect(inputs[1].connect).toHaveBeenCalledWith(bus, 0, 3);
  expect(inputs[1].start).toHaveBeenCalledWith(8.5, 3);
  expect(inputs[1].loop).toBe(true);
  context.currentTime = 9;
  expect(clock.position).toBe(3.5);
  close();
  expect(inputs[1].stop).toHaveBeenCalledOnce();
  expect(inputs[1].disconnect).toHaveBeenCalledOnce();
  expect(clock.position).toBe(0);
});

it.each(['en', 'de'])('only shows a %s timeline for loaded audio files and keeps tracks independent', lang => {
  vi.stubGlobal('location', new URL('https://example.test/?lang=' + lang));
  const one = newSource(48000);
  const two = newSource(48000, 2);
  const render = () => renderToStaticMarkup(
    <PreferencesProvider><FileSeek sources={[one, two]} /></PreferencesProvider>,
  );
  expect(render()).toBe('');
  one.kind = 'file';
  expect(render()).toBe('');
  one.file = new File([], 'track.wav');
  filePlayback(one.file).setDuration(3661);
  expect(render()).toContain('−1:01:01');
  expect(render()).toContain(lang === 'de' ? 'Wiedergabeposition' : 'Playback position');
  filePlayback(one.file).seek(3641.5);
  expect(render()).toContain('−00:20');
  expect(render()).not.toContain('<select');
  two.kind = 'file';
  two.file = new File([], 'track.wav');
  filePlayback(two.file).setDuration(120);
  one.enabled = false;
  expect(render()).toContain('S2 · track.wav');
  expect(render()).toContain('−02:00');
  expect(filePlayback(one.file).position).toBe(3641.5);
  expect(playbackTime(0)).toBe('00:00');
});
