export type Destination = 'window' | 'tab';

// Local files have opaque origins. A second file navigation would isolate the
// popup from the live session. Capture the static shell before React mounts
// and start it in a blank child that inherits the opener's origin.
const localShell = import.meta.env.MODE === 'standalone' && location.protocol === 'file:'
  ? document.documentElement.cloneNode(true) as HTMLElement : null;

// Keep the opener for the same-origin live session. Call synchronously from
// the menu click so the browser still has the user's activation.
export function openDetachedView(url: string, destination: Destination, width: number, height: number) {
  const target = localShell ? 'about:blank' : url;
  const child = destination === 'tab' ? window.open(target, '_blank') : window.open(
    target,
    'filterstudio-' + crypto.randomUUID(),
    `popup=yes,width=${width},height=${height},toolbar=no,menubar=no,resizable=yes,scrollbars=yes`,
  );
  if (localShell && child) {
    child.document.open();
    child.document.write('<!doctype html>' + localShell.outerHTML);
    child.document.close();
    child.location.hash = new URL(url).hash;
  }
  return child;
}

// Composer keeps one copy per view and destination. Analyzer windows have
// independent display settings, so they always get a fresh browsing context.
export class DetachedViews {
  private children = new Map<Window, Destination>();

  open(url: string, destination: Destination) {
    for (const [child, target] of this.children) {
      try {
        if (child.closed) this.children.delete(child);
        else if (target === destination && child.location.href === url) {
          child.focus();
          return true;
        }
      } catch {
        this.children.delete(child);
      }
    }
    const child = openDetachedView(url, destination, 1280, 850);
    if (!child) return false;
    this.children.set(child, destination);
    child.focus();
    return true;
  }
}
