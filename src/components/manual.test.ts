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

it('links every workshop to a chapter and includes each language and theme of its illustrations', async () => {
  const { guides } = await import('./manual-guides');
  const files = import.meta.glob(['./manual-screens/*.webp', '../landing/screens/*.webp']);
  for (const language of ['en', 'de']) {
    const translate = (de: string, en: string) => (language === 'de' ? de : en);
    const ids = manual(translate).map((c) => c.id);
    for (const [id, guide] of Object.entries(guides(translate))) {
      expect(ids).toContain(id);
      for (const destination of guide.related ?? []) expect(ids).toContain(destination);
      if (guide.experiment) {
        expect(guide.experiment.steps.length).toBeGreaterThanOrEqual(2);
        expect(guide.experiment.result).toBeTruthy();
      }
      for (const [name, caption] of guide.figures ?? []) {
        expect(caption).toBeTruthy();
        for (const theme of name === 'report' ? [''] : ['', 'dark-']) {
          const file = language + '-' + theme + name + '.webp';
          expect(
            Object.keys(files).some((path) => path.endsWith('/' + file)),
            file,
          ).toBe(true);
        }
      }
    }
  }
});
