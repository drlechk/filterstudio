import { build } from 'vite';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import manifest from '../package.json' with { type: 'json' };

// Start the downloaded file in Composer. Loading the landing page's global
// styles alongside the editor would change the layout of the controls.
const bundle = await build({
  mode: 'standalone',
  base: '/',
  publicDir: false,
  plugins: [
    {
      name: 'standalone-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html
            .replace('/src/entry.ts', '/src/startup.ts')
            .replace('<html lang="en">', '<html lang="en" data-standalone>')
            .replace('./favicon.svg', data('image/svg+xml', readFileSync('public/favicon.svg')));
        },
      },
    },
  ],
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
  },
});

function data(type, bytes) {
  return 'data:' + type + ';base64,' + Buffer.from(bytes).toString('base64');
}

const files = bundle.output;
const entry = files.find((item) => item.type === 'chunk' && item.isEntry);
const index = files.find((item) => item.fileName === 'index.html');
const style = files.find((item) => item.fileName.endsWith('.css'));
const audio = files.find(
  (item) => item.fileName.endsWith('.js') && item.type === 'asset' && item.fileName.includes('wdf.worklet'),
);
const other = files.filter(
  (item) => ![entry, index, style, audio].includes(item) && !['LICENSE', 'NOTICE'].includes(item.fileName),
);
if (!entry || !index || !style || !audio || other.length || entry.imports.length || entry.dynamicImports.length)
  throw new Error('Unexpected standalone bundle layout: ' + files.map((item) => item.fileName).join(', '));

const samples = {};
const mime = { '.json': 'application/json', '.tex': 'application/x-tex', '.pdf': 'application/pdf' };
for (const name of readdirSync('public/examples', { recursive: true })) {
  if (mime[extname(name)])
    samples[name.replaceAll('\\', '/')] = data(mime[extname(name)], readFileSync('public/examples/' + name));
}

function inline(source, pattern, replacement) {
  if (!(typeof pattern === 'string' ? source.includes(pattern) : pattern.test(source)))
    throw new Error('Missing standalone reference ' + pattern);
  return source.replaceAll(pattern, () => replacement);
}
// HTML replaces literal NULs in inline scripts with U+FFFD. The FLAC and
// Vorbis WASM payloads use simple-yenc, which reads Unicode escapes even in
// String.raw templates. Preserve the encoded bytes through HTML parsing.
const js = inline(entry.code, '/' + audio.fileName, data('text/javascript', audio.source))
  .replaceAll('\0', '\\u0000');
let html = inline(index.source, /<script [^>]*src="[^"]+"[^>]*><\/script>/g, '');
html = inline(html, /<link rel="stylesheet"[^>]*>/g, '<style>' + style.source + '</style>');
html = inline(
  html,
  '</body>',
  [
    '<script id="embedded-examples" type="application/json">' + JSON.stringify(samples) + '</script>',
    '<script id="notice" type="text/plain">' + readFileSync('NOTICE', 'utf8') + '</script>',
    '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
    '</body>',
  ].join('\n'),
);
if (html.includes('/assets/') || /<script [^>]*src=|<link rel="(?:modulepreload|stylesheet)"/.test(html))
  throw new Error('Standalone HTML still contains an external asset');
const out = 'dist-standalone/FilterStudio-' + manifest.version + '.html';
mkdirSync('dist-standalone', { recursive: true });
writeFileSync(out, html);
console.log(out, Buffer.byteLength(html), 'bytes');
