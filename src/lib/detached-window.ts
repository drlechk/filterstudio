export type Destination = 'window' | 'tab';

// Keep the opener for the same-origin live session. Call synchronously from
// the menu click so the browser still has the user's activation.
export function openDetachedView(url: string, destination: Destination, width: number, height: number) {
  if (destination === 'tab') return window.open(url, '_blank');
  return window.open(
    url,
    'filterstudio-' + crypto.randomUUID(),
    `popup=yes,width=${width},height=${height},toolbar=no,menubar=no,resizable=yes,scrollbars=yes`,
  );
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
