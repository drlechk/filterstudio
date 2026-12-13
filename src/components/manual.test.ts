import { expect, it } from 'vitest';
import { manual } from './manual';

it('keeps chapter links and contextual help destinations stable across both languages', () => {
  const de = manual((german) => german);
  const en = manual((_, english) => english);
  const ids = de.map((chapter) => chapter.id);
  expect(en.map((chapter) => chapter.id)).toEqual(ids);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual(expect.arrayContaining(['start', 'circuit', 'analysis', 'playback', 'bank', 'fft']));
  for (const chapter of [...de, ...en]) {
    expect(chapter.entries.length).toBeGreaterThan(0);
    expect(chapter.entries.every(([label, body]) => label && body)).toBe(true);
  }
});
