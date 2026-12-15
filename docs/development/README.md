# Development and contributions

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

## Check out the project

Use Git, npm and Node.js 24 to match CI. The project runtime supports `^22.12.0 || ^24.0.0 || >=26`. On Node.js 22 the development tools need 22.13 or later for ESLint 10.

```sh
git clone https://github.com/drlechk/filterstudio.git
cd filterstudio
npm ci
npm run dev
```

Open the URL Vite prints. Add `?studio` to work in the editor or `?manual` to open the manual. For the optional local server, use the [API guide](../api/README.md).

## Test and build

```sh
npm run test
npm run build
npm run preview
```

`npm test` checks known filter responses, reciprocity, energy conservation, project validation, and REST/MCP/WebSocket integration. High-order Cauer tests compare complex responses against checked-in reference data generated independently with SciPy (`scripts/generate-elliptic-reference.py`); running the tests does not require Python. Integration tests open temporary loopback ports. `npm run build` checks TypeScript and writes the production website to `dist/` and the optional server to `dist-server/`. `npm run preview` serves only the website for local inspection. Open the app over HTTP; double-clicking `dist/index.html` is not supported because the app uses JavaScript modules.

For a focused run, pass a test file to Vitest through npm.

```sh
npm run test -- src/landing/LandingPage.test.tsx
```

## Check browser compatibility without launching a browser

```sh
npm run check:compat
npm run compat:targets
npm run test -- src/simulator/stream-decoder.test.ts
```

The first command runs locally after `npm ci`. The Pages and standalone workflows run it before testing and building. A compatibility error fails the job and identifies the source file and line.

- **Browser APIs.** [Browserslist](https://github.com/browserslist/browserslist) resolves `baseline widely available` in [package.json](../../package.json). The second command prints the current targets. [eslint-plugin-compat](https://github.com/amilajack/eslint-plugin-compat) checks Web APIs and JavaScript built-ins in browser sources under `src/`, including TSX and the audio worklet. Server code, declarations and test files are excluded.
- **Styles.** [ESLint CSS](https://github.com/eslint/css/blob/main/docs/rules/use-baseline.md) checks stylesheets against Baseline Widely Available. Use `@supports` for enhancements. The [ESLint configuration](../../eslint.config.js) lists optional styling that can fall back to browser defaults. Keep essential selectors separate from optional ones.
- **Syntax.** The production builds use Vite's JavaScript syntax target. Transpilation alone cannot provide a missing browser API. The target lists can change with time and dependency updates.

Static checks cannot verify permissions, media routing, codec behavior, every dynamically accessed method or code inside dependencies. The final command exercises the radio path with simulated WebCodecs and audio nodes, including missing APIs, fragmented MP3 and AAC frames, stereo scheduling and cancellation. The existing offline release test separately checks the packaged HTML.

## Build the standalone HTML

```sh
npm run build:standalone
npm run test:standalone
```

Open `dist-standalone/FilterStudio-<version>.html` directly in a modern desktop browser. This build starts in Composer. It embeds the editor, styles, fonts, audio processor, manual screenshots, example files, PDF and LaTeX samples, license and attribution. Live radio, online references and optional server integrations need their usual connections. Browser permissions still apply to microphone input, downloads and popups.

The browser test uses an installed Google Chrome, or a Chromium executable specified via `CHROME_PATH`. It opens the file with networking disabled, checks detached views, playback, PDF generation and the bilingual manual, then tests live FIR and IIR updates with a pending mask.

The [standalone release workflow](../../.github/workflows/standalone.yml) runs when a GitHub release is published. It verifies the tag against `package.json`, runs the test suite, builds the HTML and uploads the tested file to that release. Only the upload job has write access. For a same-version refresh, use **Actions → Publish standalone Filterstudio → Run workflow** on the desired branch. The manual run updates the HTML asset on the existing `v<version>` release. It leaves the tag and other assets unchanged.

## Contribute a change

1. Fork the repository if you need a writable remote. Clone your fork in place of the URL above, then create a branch with `git switch -c improve-sweep-plot`.
2. Use the [implementation map](../implementation/README.md) to find the module and its tests. For a bug, add a small case that reproduces it. For numerical changes, record the expected result, units, tolerance and source.
3. Check interface changes in English and German, in both themes and on a narrow screen. Update the relevant guide and keep examples reproducible.
4. Run `npm run acknowledgements:check`, `npm run check:compat`, `npm run test` and `npm run build`. Inspect the result with `npm run preview`.
5. Review your diff, commit the intended files and push your branch with `git push -u origin HEAD`. Open a pull request against `main`. Describe the behavior, include test results and add screenshots for visible changes.

## Maintain the documentation

Each chapter lives in `docs/<topic>/README.md`. Keep the [project overview](../../README.md) short and link new chapters from it. Check the [references](../references/README.md) when adding numerical methods. Compile the [formula sheet](../algorithms/equations.tex) with `pdflatex -output-directory=/tmp docs/algorithms/equations.tex` on systems with a writable `/tmp`.

For dependency changes, update [the project catalogue](../../src/lib/acknowledgements.ts) and lockfile, then run `npm run acknowledgements`. Commit the generated [credits](../licenses/README.md), [package inventory](../../THIRD_PARTY_PACKAGES.md) and [frontend data](../../src/data/third-party-packages.json) together. The build regenerates them automatically.

## GitHub and deployment

The project is hosted at [github.com/drlechk/filterstudio](https://github.com/drlechk/filterstudio). The published application is available at **[drlechk.github.io/filterstudio/](https://drlechk.github.io/filterstudio/)**.

The static site opens on a bilingual landing page. Use **Open Filterstudio** or bookmark the [editor](https://drlechk.github.io/filterstudio/?studio) to go straight to the workspace. The [manual](https://drlechk.github.io/filterstudio/?manual) also has a direct link. The landing page starts in English and dark mode unless you have saved preferences. Language and theme carry over to the editor. The local API server still opens the editor directly.

A shared footer at the bottom of the studio and Credits page shows the deployment build's date and time in UTC and links to the GitHub repository. The Pages workflow records `DEPLOY_TIME` when building the deployment artifact; local builds use their build time, and the development server labels its startup timestamp as a development build. The timestamp is embedded in the bundle and stays unchanged when the page reloads. Other deployment pipelines can supply an ISO timestamp through `DEPLOY_TIME`.

The workflow in [`.github/workflows/pages.yml`](../../.github/workflows/pages.yml) uses Node.js 24 and installs locked dependencies with `npm ci`. It runs all tests, TypeScript checks, and the Vite production build:

- **Pull requests targeting `main`:** run tests and build to validate the change.
- **Pushes to `main`:** automatically publish `dist/` to GitHub Pages after successful checks.
- **Manual runs:** start the workflow again under [Actions → Publish Filterstudio to GitHub Pages](https://github.com/drlechk/filterstudio/actions/workflows/pages.yml). Only the `main` branch is published.

GitHub Pages uses **GitHub Actions** as its source under **Settings → Pages → Build and deployment → Source**. The deployment job uses the `github-pages` environment and the workflow's short-lived GitHub permissions; no additional credentials are required as repository secrets.

For GitHub Pages, the pipeline sets the repository path with `npm run build -- --base=/filterstudio/`. This command also reproduces the published build locally. Without this option, `vite.config.ts` continues to use `base: './'`, allowing a regular build to be deployed on other static hosts. The static application requires neither a backend server nor server-side routes. GitHub Pages publishes only `dist/`; it cannot host the optional Node.js API, Swagger or MCP endpoints. Use a regular `npm run build` followed by `npm start` for the local server at `/`.

The process follows the [Vite guide to static deployment](https://vite.dev/guide/static-deploy.html) and [GitHub's instructions for custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
