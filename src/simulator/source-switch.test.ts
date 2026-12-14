import { expect, it } from 'vitest';
import { kinds, type Source } from './audio';
import { sourceTransition } from './session';

const sine: Source = {
  id: 1, layer: 1, op: '+', layerOp: '+', enabled: true, kind: 'sine',
  frequency: 1000, end: 19000, seconds: 5, level: 0.5, url: 'https://example.org/radio',
};
const radio: Source = { ...sine, kind: 'stream' };
const playing = { audible: true, auto: false, pending: false };

it('switches every ready source in place on the project clock', () => {
  for (const kind of kinds) {
    const source = { ...sine, kind, file: new File([], 'tone.wav') };
    expect(sourceTransition([sine], [source], playing)).toBe('update');
    expect(sourceTransition([source], [sine], playing)).toBe('update');
  }
  expect(sourceTransition([radio], [{ ...radio, url: 'https://example.org/other' }], playing)).toBe('update');
});

it('keeps playback pending until a file or custom stream is selected', () => {
  const file: Source = { ...sine, kind: 'file' };
  const blank = { ...radio, url: '' };
  expect(sourceTransition([sine], [file], playing)).toBe('wait');
  expect(sourceTransition([radio], [blank], playing)).toBe('wait');
  const pending = { ...playing, pending: true };
  expect(sourceTransition([blank], [radio], pending)).toBe('restart');
  expect(sourceTransition([file], [{ ...file, file: new File([], 'tone.wav') }], pending)).toBe('restart');
  expect(sourceTransition([file], [sine], pending)).toBe('restart');
});

it('restarts automatically for clock or port changes and preserves the clock for level edits', () => {
  const auto = { ...playing, auto: true };
  expect(sourceTransition([sine], [radio], auto)).toBe('restart');
  expect(sourceTransition([radio], [sine], auto)).toBe('restart');
  expect(sourceTransition([radio], [{ ...radio, url: 'https://example.org/other' }], auto)).toBe('restart');
  expect(sourceTransition([radio], [{ ...radio, level: 0.25 }], auto)).toBe('update');
  expect(sourceTransition([radio], [radio, { ...sine, id: 2 }], playing)).toBe('restart');
});

it('stops when there is no active input or external audio cannot play', () => {
  expect(sourceTransition([sine], [{ ...sine, enabled: false }], playing)).toBe('stop');
  expect(sourceTransition([sine], [radio], { ...playing, audible: false })).toBe('stop');
});
