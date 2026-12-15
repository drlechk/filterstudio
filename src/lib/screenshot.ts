import { toBlob } from 'html-to-image';

const controls = [
  '.screenshot-button', '.csv-button', '.react-flow__controls', '.react-flow__minimap',
  '.bank-heading .canvas-actions', '.bank-stage > div button:not(.filter-power)', '.bank-chain > button',
].join(',');

// Expand horizontal scrollers on a disposable copy. The visible editor keeps
// its scroll position, focus and layout while the PNG is rendered.
function expandStructure(element: HTMLElement) {
  const scrollers = element.querySelectorAll<HTMLElement>('.bank-chain, .flow-scroll');
  const extra = Math.max(0, ...Array.from(scrollers, el => el.scrollWidth - el.clientWidth));
  if (!extra) return element;
  const copy = element.cloneNode(true) as HTMLElement;
  Object.assign(copy.style, {
    position: 'fixed', left: '0', top: '0', transform: 'translateX(-200%)', width: element.offsetWidth + extra + 'px',
    maxWidth: 'none', height: 'auto', pointerEvents: 'none',
  });
  copy.setAttribute('aria-hidden', 'true');
  const selects = element.querySelectorAll('select');
  copy.querySelectorAll('select').forEach((el, i) => { el.value = selects[i].value; });
  element.after(copy);
  return copy;
}

export async function captureDiagram(element: HTMLElement) {
  const node = expandStructure(element);
  try {
    const canvas = node.matches('.react-flow');
    const plot = node.matches('.plot-capture');
    const backgroundColor = getComputedStyle(node).getPropertyValue(canvas ? '--canvas-bg' : '--surface').trim();
    const blob = await toBlob(node, {
      backgroundColor,
      pixelRatio: Math.min(2, Math.sqrt(16_000_000 / (node.offsetWidth * node.offsetHeight))),
      width: node.offsetWidth + (plot ? 24 : 0),
      height: node.offsetHeight + (plot ? 24 : 0),
      style: {
        position: canvas ? 'relative' : 'static', transform: 'none', margin: '0',
        ...(plot && { padding: '12px', boxSizing: 'border-box' }),
      },
      filter: child => !(child instanceof Element && child.matches(controls)),
    });
    if (!blob) throw Error('Empty diagram');
    return blob;
  } finally {
    if (node !== element) node.remove();
  }
}
