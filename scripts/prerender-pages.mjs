import assert from "node:assert/strict";
import { access, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

// Use Vite for the server render too, so import.meta.glob resolves to the
// same hashed screenshot URLs as the client build.
const base = "/filterstudio/";
await build({
  configFile: false,
  publicDir: false,
  base,
  esbuild: { jsx: "automatic" },
  build: {
    ssr: "scripts/render-landing.tsx",
    outDir: "dist-server/prerender",
    rollupOptions: { output: { entryFileNames: "render-landing.mjs" } },
  },
});
const { landing } = await import("../dist-server/prerender/render-landing.mjs");
const manifest = JSON.parse(await readFile("dist/.vite/manifest.json", "utf8"));
const styles = manifest["src/landing/main.tsx"].css;
const html = await readFile("dist/index.html", "utf8");
const root = '<div id="root" inert></div>';
assert(html.includes(root) && html.includes("</head>"));
assert(styles.length && landing.includes("<h1") && landing.includes('href="?studio"'));
assert(landing.includes('src="' + base + 'assets/en-dark-'));
for (const [, src] of landing.matchAll(/<img [^>]*src="([^"]+)"/g)) {
  assert(src.startsWith(base));
  await access("dist/" + src.slice(base.length));
}

// The studio and manual share this HTML. Remove the preview and its global
// styles for those routes before startup mounts the workspace.
const links = styles.map(file =>
  `<link data-landing rel="stylesheet" crossorigin href="${base}${file}">`
).join("\n");
const preview = `<div id="root">${landing}</div>
    <script>
      if (document.documentElement.dataset.page === "studio") {
        document.querySelectorAll("link[data-landing]").forEach(link => link.remove());
        const root = document.getElementById("root");
        root.replaceChildren();
        root.inert = true;
      }
    </script>`;
await writeFile("dist/index.html", html
  .replace("</head>", `${links}\n<noscript><style>#splash { display: none }</style></noscript>\n</head>`)
  .replace(root, () => preview));
