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
    await toggle.click();
    assert.equal((await read()).values, preview.values);
  }
  assert.deepEqual(errors, []);
  console.log('Offline startup, detached canvas, audio, PDF, manual, examples and live digital tuning passed.');
} finally {
  await browser.close();
}
