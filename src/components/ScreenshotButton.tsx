import { useState } from 'react';
import { Camera } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { downloadFile } from '../lib/project';

// The camera belongs to its local panel, including in detached windows and
// when several workspaces with identical graphs are mounted at once.
export function ScreenshotButton({ name, scope = '.plot-capture', target }: {
  name: string;
  scope?: string;
  target?: string;
}) {
  const { t } = usePreferences();
  const [busy, setBusy] = useState(false);
  const label = t('Screenshot als PNG speichern', 'Save screenshot as PNG') + ' · ' + name;
  async function save(button: HTMLButtonElement) {
    setBusy(true);
    try {
      const panel = button.closest<HTMLElement>(scope);
      const element = target ? panel?.querySelector<HTMLElement>(target) : panel;
      if (!element) throw Error('Missing diagram');
      const { captureDiagram } = await import('../lib/screenshot');
      const png = await captureDiagram(element);
      downloadFile('filterstudio-' + name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '.png', png);
    } catch (error) {
      console.error(error);
      window.alert(t('Screenshot konnte nicht gespeichert werden.', 'Could not save screenshot.'));
    } finally {
      setBusy(false);
    }
  }
  return <button type="button" className="icon-button screenshot-button" title={label} aria-label={label}
    disabled={busy} onClick={event => void save(event.currentTarget)}><Camera size={16} /></button>;
}
