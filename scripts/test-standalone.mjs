import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import manifest from '../package.json' with { type: 'json' };

const file = new URL('../dist-standalone/FilterStudio-' + manifest.version + '.html', import.meta.url);
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
);
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 980 } });
  const errors = [];
  context.on('weberror', (err) => errors.push(err.error().message));
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (
      !['blob:', 'data:', 'about:'].includes(url.protocol) &&
      !(url.protocol === 'file:' && url.pathname === file.pathname)
    )
      errors.push(url.href.slice(0, 180));
  });
  const page = await context.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const tab = (name) => page.getByRole('tab', { name, exact: true }).first().click();
  async function open() {
    await page.goto(file.href);
    await page.locator('#splash').waitFor({ state: 'hidden' });
    await page.locator('.react-flow').first().waitFor();
  }
  await open();
  await button('Detach');
  const detached = page.waitForEvent('popup');
  await button('New tab');
  const circuit = await detached;
  await circuit.getByText('Connected to studio').first().waitFor();
  await circuit.close();
  await button('Simulator');
  await button('Detach plots');
  const charts = page.waitForEvent('popup');
  await button('New tab');
  const analyzer = await charts;
  await analyzer.locator('.sim-detached').waitFor();
  await analyzer.close();
  await button('Start');
  await page.getByRole('button', { name: 'Stop', exact: true }).first().waitFor();
  await button('Stop');
  await button('Composer');
  await button('Export');
  const pdf = page.waitForEvent('download');
  await page
    .getByRole('button', { name: /Export PDF/ })
    .first()
    .click();
  assert.equal((await readFile(await (await pdf).path())).subarray(0, 5).toString(), '%PDF-');

  const popup = page.waitForEvent('popup');
  await page.getByText('Fundamentals', { exact: true }).click();
  const manual = await popup;
  await manual.locator('.manual-thumbnail').first().waitFor();
  for (const language of ['en', 'de']) {
    await manual.locator('.language-select').selectOption(language);
    for (let theme = 0; theme < 2; theme++) {
      await manual.locator('.manual-header .theme-toggle').click();
      await manual.evaluate(async () => {
        for (const image of document.querySelectorAll('.manual-thumbnail img')) await image.decode();
      });
    }
  }
  await manual.locator('.language-select').selectOption('en');
  const sample = manual.waitForEvent('download');
  await manual.locator('a[download="butterworth.filterstudio.json"]').click();
  assert.equal(JSON.parse(await readFile(await (await sample).path(), 'utf8')).settings.family, 'butterworth');
  await manual.close();

  // Sample the canvas and both sets of plots before releasing the slider.
  await open();
  const live = page.locator('.live-enable').first();
  await live.click();
  const slider = page.locator('.live-frequency').first();
  const bounds = await slider.boundingBox();
  const drag = fraction => page.mouse.move(bounds.x + bounds.width * fraction, bounds.y + bounds.height / 2);
  const component = page.locator('.circuit-component').first();
  const original = await component.getAttribute('title');
  await drag(.68);
  await page.mouse.down();
  await drag(.78);
  assert.notEqual(await component.getAttribute('title'), original);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Reset frequency' }).click();
  assert.equal(await component.getAttribute('title'), original);
  await page.locator('.circuit-view-switch').getByText('WDF', { exact: true }).click();
  async function wdfReadout() {
    return {
      reference: await page.locator('.project-summary b').first().innerText(),
      elements: await page.locator('.wdf-diagram .react-flow__nodes').textContent(),
      matrix: await page.locator('.wdf-matrix').innerText(),
      equation: await page.locator('.wdf-equation .math-card').last().textContent(),
      wdf: await page.locator('.wdf-response path[data-trace=wdf]').first().getAttribute('d'),
      analog: await page.locator('.response-content svg path[stroke-width="2.6"]').first().getAttribute('d'),
    };
  }
  await page.locator('.wdf-diagram .wdf-symbol').first().waitFor();
  const design = await wdfReadout();
  await drag(.68);
  await page.mouse.down();
  await drag(.78);
  const shifted = await wdfReadout();
  for (const key of Object.keys(design)) assert.notEqual(shifted[key], design[key], 'WDF did not update ' + key);
  await page.mouse.up();
  await live.click();
  assert.deepEqual(await wdfReadout(), design);

  // Only the frequency controls stay pinned, including when WDF details are expanded.
  await live.click();
  const pin = page.getByRole('button', { name: 'Pin on top', exact: true }).first();
  const bar = page.locator('.live-tuning-slot .live-tuning').first();
  const details = page.locator('.live-tuning-extra summary').first();
  await pin.click();
  await details.click();
  assert.equal(await pin.getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  assert.equal((await bar.boundingBox()).y, 0);
  assert.ok((await details.boundingBox()).y < 0);
  const pinnedSlider = await slider.boundingBox();
  await page.mouse.click(pinnedSlider.x + pinnedSlider.width * .42, pinnedSlider.y + pinnedSlider.height / 2);
  assert.notEqual((await wdfReadout()).reference, design.reference);
  assert.equal((await bar.boundingBox()).y, 0);
  await page.setViewportSize({ width: 390, height: 720 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  assert.equal((await bar.boundingBox()).y, 0);
  assert.ok((await slider.boundingBox()).y < 120);
  const tunedValue = await slider.inputValue();
  await pin.click();
  assert.equal(await pin.getAttribute('aria-pressed'), 'false');
  assert.ok((await bar.boundingBox()).y < 0);
  assert.equal(await slider.inputValue(), tunedValue);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await details.click();
  await live.click();

  // Delay paints for several updates without relying on the host's CPU speed.
  await live.click();
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => raf(time => setTimeout(() => callback(time), 85));
  });
  await drag(.68);
  await page.mouse.down();
  for (const fraction of [.7, .72, .74, .76]) {
    await drag(fraction);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
  }
  await page.locator('.live-slow').waitFor({ timeout: 2500 });
  const held = await wdfReadout();
  const before = await slider.inputValue();
  await drag(.84);
  assert.notEqual(await slider.inputValue(), before);
  assert.deepEqual(await wdfReadout(), held);
  await page.mouse.up();
  assert.notEqual((await wdfReadout()).reference, held.reference);

  // Compare the shifted circuit against the unchanged mask on both plots.
  await open();
  await page.locator('.circuit-view-switch').getByText('WDF', { exact: true }).click();
  await tab('Tolerance mask and attenuation response');
  const mask = page.locator('.tolerance-content:visible');
  const overlay = mask.locator('svg.tolerance-plot path[stroke-dasharray="5 4"]');
  const liveComparison = mask.getByRole('checkbox', { name: 'Compare live tuning' });
  const frequencyLimits = () => mask.locator('.frequency-zoom input').evaluateAll(inputs =>
    inputs.map(input => input.getAttribute('aria-valuetext')));
  const maskEdges = () => mask.locator('svg [role=slider]').evaluateAll(handles =>
    handles.map(handle => handle.getAttribute('aria-valuenow')));
  const originalLimits = await frequencyLimits();
  const originalEdges = await maskEdges();
  assert.equal(originalLimits.length, 4);
  assert.ok(originalEdges.length > 0);
  assert.equal(await overlay.count(), 0);
  await live.click();
  assert.ok(await liveComparison.isChecked());
  const originalCurves = await overlay.evaluateAll(paths => paths.map(path => path.getAttribute('d')));
  assert.equal(originalCurves.length, 2);
  const track = await slider.boundingBox();
  await page.mouse.move(track.x + track.width * .68, track.y + track.height / 2);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * .94, track.y + track.height / 2);
  const high = await frequencyLimits();
  assert.notEqual(high[1], originalLimits[1]);
  assert.deepEqual(high.slice(0, 2), high.slice(2));
  for (const [i, curve] of originalCurves.entries()) assert.notEqual(await overlay.nth(i).getAttribute('d'), curve);
  await page.mouse.up();
  const cutoff = page.locator('.live-tuning .frequency-value-control input').first();
  await cutoff.fill('40');
  await cutoff.press('Enter');
  assert.deepEqual(await frequencyLimits(), ['20 Hz', '4 kHz', '20 Hz', '4 kHz']);
  assert.deepEqual(await maskEdges(), originalEdges);
  await liveComparison.uncheck();
  await cutoff.fill('7000');
  await cutoff.press('Enter');
  assert.equal(await overlay.count(), 0);
  assert.deepEqual(await frequencyLimits(), originalLimits);
  await liveComparison.check();
  assert.deepEqual(await frequencyLimits(), ['500 Hz', '14 kHz', '500 Hz', '14 kHz']);
  await mask.locator('.zoom-end').first().press('ArrowLeft');
  const zoomedLimits = await frequencyLimits();
  assert.notEqual(zoomedLimits[1], '14 kHz');
  await cutoff.fill('16000');
  await cutoff.press('Enter');
  assert.deepEqual(await frequencyLimits(), ['500 Hz', '32 kHz', '500 Hz', '32 kHz']);
  await liveComparison.uncheck();
  await live.click();
  assert.equal(await overlay.count(), 0);
  assert.deepEqual(await frequencyLimits(), originalLimits);
  await live.click();
  assert.ok(await liveComparison.isChecked());
  assert.equal(await overlay.count(), 2);

  // S-parameters follow independently of the tolerance comparison.
  await liveComparison.uncheck();
  await tab('S-parameters');
  const response = page.locator('.response-content:visible');
  const limits = response.locator('.sweep-settings input');
  const sweep = () => limits.evaluateAll(inputs => inputs.map(input => Number(input.value)));
  const setHz = async hz => {
    await cutoff.fill(String(hz));
    await cutoff.press('Enter');
  };
  assert.deepEqual(await sweep(), [.1, 10]); // kHz
  await slider.scrollIntoViewIfNeeded();
  const tuningBar = await slider.boundingBox();
  await page.mouse.move(tuningBar.x + tuningBar.width * .68, tuningBar.y + tuningBar.height / 2);
  await page.mouse.down();
  await page.mouse.move(tuningBar.x + tuningBar.width * .98, tuningBar.y + tuningBar.height / 2);
  assert.ok((await sweep())[1] > 10);
  assert.equal(await response.locator('.cutoff-label').count(), 2);
  await page.mouse.up();
  await setHz(16000);
  assert.deepEqual(await sweep(), [.1, 32]);
  const csv = page.waitForEvent('download');
  await response.locator('.csv-button').first().click();
  const rows = (await readFile(await (await csv).path(), 'utf8')).trim().split('\n');
  assert.equal(Number(rows.at(-1).split(',')[0]), 32000);
  await limits.last().fill('24');
  await limits.last().press('Enter');
  assert.deepEqual(await sweep(), [.1, 24]);
  await setHz(40);
  assert.deepEqual(await sweep(), [.02, 10]);
  assert.equal(await response.locator('.cutoff-label').count(), 2);
  await response.locator('.plot-scale-controls select').first().selectOption('linear');
  assert.deepEqual(await sweep(), [.02, .4]);
  await button('Reset frequency');
  assert.deepEqual(await sweep(), [.1, 10]);
  await setHz(16000);
  await live.click();
  assert.deepEqual(await sweep(), [.1, 10]);

  await open();
  await page.locator('.source-trigger').first().click();
  const quick = page.locator('.quick-sources:visible').first();
  await quick.locator('select[aria-label$="Signal"]').selectOption('file');
  assert.match(await quick.locator('.audio-formats summary').innerText(), /WAV.*RAW/);
  await quick.locator('input[type=file][accept]').setInputFiles({
    name: 'test.s24be', mimeType: 'application/octet-stream', buffer: Buffer.alloc(6 * 48000),
  });
  const raw = quick.locator('.raw-import');
  assert.equal(await raw.getByLabel('Sample format').inputValue(), 's24');
  assert.equal(await raw.getByLabel('Byte order').inputValue(), 'be');
  await raw.getByRole('button', { name: 'Import', exact: true }).click();
  await quick.getByText('test.s24be', { exact: true }).waitFor();

  // Exercise switching stations offline, without contacting any radio service.
  await page.evaluate(() => {
    window.fetch = async () => Response.json(['One', 'Two'].map(name =>
      ({ name, url: 'https://radio.example.org/' + name, codec: 'MP3' })));
    window.Audio = class {
      canPlayType() { return 'probably'; }
      set src(url) {
        queueMicrotask(() => url.startsWith('blob:') ? this.onerror?.() : this.oncanplay?.());
      }
      removeAttribute() {}
      load() {}
    };
  });
  // Force the embedded FLAC decoder. HTML parsing must preserve its WASM bytes.
  await quick.locator('input[type=file][accept]').setInputFiles({
    name: 'silence.flac', mimeType: 'audio/flac',
    buffer: await readFile(new URL('../src/simulator/fixtures/silence.flac', import.meta.url)),
  });
  await quick.getByText('silence.flac', { exact: true }).waitFor();
  await quick.locator('select[aria-label$="Signal"]').selectOption('stream');
  await quick.getByText('Ambient', { exact: true }).click();
  for (const name of ['One', 'Two']) {
    await quick.locator('.radio-results button').filter({ hasText: name }).click();
    await quick.locator('.radio-results button[aria-pressed=true]').filter({ hasText: name }).waitFor();
    assert.equal(await quick.locator('input[type=search]').inputValue(), 'Ambient');
    assert.equal(await quick.locator('.radio-results button').count(), 2);
  }

  // A pending tolerance mask used to hide changes to the active filter.
  for (const kind of ['FIR', 'IIR']) {
    await open();
    await button(kind);
    await tab('Tolerance mask');
    const panel = page.locator('.digital-workspace .results-panel');
    async function read() {
      await tab(kind === 'FIR' ? 'Impulse response' : 'Biquads · H(z)');
      const diagram = await panel
        .locator(kind === 'FIR' ? '.sequence-plot svg' : '.roots-diagram svg')
        .last()
        .innerHTML();
      const detail = await panel.locator(kind === 'FIR' ? '.sample-equation' : '.roots-panel tbody').innerText();
      const flow = await page.locator('.digital-flow').innerText();
      await tab('Coefficients');
      return { diagram, detail, flow, values: await panel.locator(kind === 'FIR' ? 'pre' : 'tbody').innerText() };
    }
    const preview = await read();
    await tab('S-parameters');
    const maxHz = panel.locator('.design-span input[aria-label=Max]');
    await maxHz.fill('5000');
    await maxHz.press('Enter');
    const toggle = page.locator('.live-enable').first();
    await toggle.click();
    async function tune(hz) {
      const field = page.locator('.live-tuning input:not([type=range])').first();
      await field.fill(String(hz));
      await field.press('Enter');
      await panel
        .getByText(/· Live/)
        .first()
        .waitFor();
      return read();
    }
    const first = await tune(3000);
    const second = await tune(4000);
    for (const key of ['diagram', 'detail', 'flow', 'values'])
      assert.ok(first[key] !== second[key], kind + ' did not update ' + key);
    await tab('S-parameters');
    await setHz(8000);
    assert.equal(await maxHz.inputValue(), '16,000');
    assert.equal(await panel.locator('.response-plot .cutoff-label').count(), 2);
    await toggle.click();
    assert.equal(await maxHz.inputValue(), '5,000');
    assert.equal((await read()).values, preview.values);
  }
  await open();
  await button('FIR');
  const selectManual = () => page.locator('.design-mode button').filter({ hasText: /^Manual$/ }).click();
  await selectManual();
  async function coefficient(name, value) {
    const field = page.locator('.manual-stages').getByLabel(name, { exact: true });
    await field.fill(value);
    await field.press('Enter');
  }
  await coefficient('h[0]', '0,5');
  await button('Add tap');
  await coefficient('h[1]', '-0.5');
  await button('Add stage');
  await coefficient('h[0]', '2');
  await tab('Coefficients');
  assert.equal(await page.locator('.digital-workspace pre').last().textContent(), '0  1\n1  -1');
  await tab('Impulse response');
  assert.equal(await page.locator('.sequence-plot').count(), 2);
  await button('Move earlier');
  await button('Duplicate stage');
  await button('Remove stage');
  await button('IIR');
  await selectManual();
  await coefficient('a1', '-1.1');
  await page.locator('.manual-stages').getByText(/unstable/).first().waitFor();
  await coefficient('a1', '-0.5');
  await coefficient('b0', '0');
  await coefficient('b1', '0.5');
  await button('Add stage');
  await tab('Biquads · H(z)');
  assert.equal(await page.locator('.biquad-list button').count(), 2);
  assert.doesNotMatch(await page.locator('.digital-workspace').innerHTML(), /NaN|Infinity|merror/);
  await button('FIR');
  assert.equal(await page.locator('.manual-stages').getByLabel('h[0]', {exact:true}).inputValue(), '2');
  await page.locator('.manual-stages summary').click();
  await page.locator('.manual-stages textarea').fill('[0.25, 0.5, 0.25]');
  await button('Replace stage');
  assert.equal(await page.locator('.manual-stages').getByLabel('h[1]', {exact:true}).inputValue(), '0.5');
  await button('Start');
  await button('Stop');
  await tab('Tolerance mask');
  await selectManual();
  assert.equal(await page.locator('.manual-stages').getByLabel('h[0]', {exact:true}).inputValue(), '0.25');
  await button('Load all stages from parameters');
  assert.equal(await page.locator('.coefficient-inputs input').count(), 129);
  await button('Parameters');
  assert.equal(await page.locator('.manual-stages').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Offline startup, detached canvas, audio, PDF, manual, examples, RAW and FLAC import, station switching, custom IIR/FIR stages, live tuning and slow-frame fallback passed.');
} finally {
  await browser.close();
}
