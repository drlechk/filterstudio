import { afterEach, expect, it, vi } from 'vitest';
import { DetachedViews, openDetachedView } from './detached-window';

const url = 'https://example.test/#canvas=project&view=response';
const child = () => ({ location: { href: url }, closed: false, focus: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

it.each(['tab', 'window'] as const)('keeps a separate Composer tab and window when opening %s first', first => {
  const tab = child(), popup = child();
  const open = vi.fn((_url: string, _name: string, features?: string) => features ? popup : tab);
  vi.stubGlobal('window', { open });
  const views = new DetachedViews();
  views.open(url, first);
  views.open(url, first === 'tab' ? 'window' : 'tab');
  expect(open).toHaveBeenCalledWith(url, '_blank');
  expect(open).toHaveBeenCalledWith(url, expect.stringMatching(/^filterstudio-/), expect.stringContaining('popup=yes'));
  views.open(url, 'tab');
  expect(tab.focus).toHaveBeenCalledTimes(2);
  expect(popup.focus).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(2);
  popup.closed = true;
  views.open(url, 'window');
  expect(open).toHaveBeenCalledTimes(3);
});

it('requests distinct Analyzer windows and reports blocked popups without opening a tab', () => {
  const open = vi.fn().mockReturnValue(null);
  vi.stubGlobal('window', { open });
  for (let i = 0; i < 2; i++) expect(openDetachedView(url, 'window', 1120, 780)).toBeNull();
  expect(open).toHaveBeenCalledTimes(2);
  expect(open.mock.calls[0][1]).not.toBe(open.mock.calls[1][1]);
});
