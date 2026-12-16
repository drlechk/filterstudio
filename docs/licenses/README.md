# Frameworks and licenses

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

[Complete package inventory](../../THIRD_PARTY_PACKAGES.md) · [Technical references](../references/README.md) · [Credits in the editor](https://drlechk.github.io/filterstudio/#acknowledgements)

## License

Filterstudio is available under the custom **[Filterstudio No-Sale License 1.0](../../LICENSE)** (`LicenseRef-Filterstudio-No-Sale-1.0`). You may use, study, copy, modify, and share the software without license fees, including in a business. The software, modified versions, and covered portions must not be sold, rented, included in paid bundles, or offered through paid downloads, subscriptions, or hosted access. Redistribution must retain this license and its no-sale condition.

Your own circuit designs, results, plots, and exports are not subject to this restriction and may be used commercially or sold. Voluntary donations and independent support, training, or consulting are permitted when payment is not required to obtain or use the software. Third-party libraries, fonts, and icons retain their respective licenses.

The license follows reused Filterstudio code through modifications, forks, and inclusion in other programs. Every redistributed modified version and covered portion must retain the same license, the no-sale condition, and the attribution requirements. Include [NOTICE](../../NOTICE) and credit **Filterstudio by drlechk and contributors**, with a link to the [original project](https://github.com/drlechk/filterstudio). Interactive and hosted versions must make the credit and license accessible in Credits, About, or an equivalent view. Mark modifications clearly. Private copies must retain the notices, but private use does not require publication. Merely using Filterstudio to calculate or export your own work does not apply the software license to that work.

The complete English text in [LICENSE](../../LICENSE) is authoritative. It is also available under **Credits → Filterstudio license**, and both production builds include LICENSE and NOTICE. Because the license prohibits selling the software, Filterstudio is **source-available**, not open source under the [Open Source Definition](https://opensource.org/osd).

### Other licenses considered

The custom license preserves commercial use while prohibiting sale and requiring attribution and inheritance of the license on redistributed covered code. The reviewed standard alternatives differ: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en) restricts commercial uses more broadly, and [Creative Commons recommends against using its licenses for software](https://creativecommons.org/faq/#can-i-apply-a-creative-commons-license-to-software); [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) restricts commercial use without an equivalent ShareAlike requirement for recipients' own modifications; the [Aladdin Free Public License](https://spdx.org/licenses/Aladdin.html) permits some paid distribution. None of these is adopted as Filterstudio's license.

<!-- acknowledgements:start -->
## Credits

Filterstudio is built with the following open-source projects. Thank you to their authors and maintainers. The same overview is available through **Credits** at the bottom of the editor's left sidebar, or directly at `#acknowledgements`.

### Interface and fonts

| Project | Packages used | Purpose | License identifiers |
| --- | --- | --- | --- |
| [React & React DOM](https://react.dev/) · [Source](https://github.com/react/react) | [`react@19.3.1`](https://www.npmjs.com/package/react/v/19.3.1), [`react-dom@19.3.1`](https://www.npmjs.com/package/react-dom/v/19.3.1) | Components, application state and interface rendering. | MIT |
| [React Flow / xyflow](https://reactflow.dev/) · [Source](https://github.com/xyflow/xyflow) | [`@xyflow/react@12.12.0`](https://www.npmjs.com/package/@xyflow/react/v/12.12.0) | Interactive circuit editor with nodes, connections, zooming and panning. | MIT |
| [KaTeX](https://katex.org/) · [Source](https://github.com/KaTeX/KaTeX) | [`katex@0.19.1`](https://www.npmjs.com/package/katex/v/0.19.1) | Typesetting mathematical formulas and matrices. | MIT |
| [MathJax](https://www.mathjax.org/) · [Source](https://github.com/mathjax/MathJax-src) | [`mathjax-full@3.2.1`](https://www.npmjs.com/package/mathjax-full/v/3.2.1) | Vector equations for circuit previews and local PDF export. | Apache-2.0 |
| [html-to-image](https://github.com/bubkoo/html-to-image) · [Source](https://github.com/bubkoo/html-to-image) | [`html-to-image@1.11.11`](https://www.npmjs.com/package/html-to-image/v/1.11.11) | Local PNG screenshots of plots and circuits. | MIT |
| [ml-matrix](https://github.com/mljs/matrix) · [Source](https://github.com/mljs/matrix) | [`ml-matrix@6.15.1`](https://www.npmjs.com/package/ml-matrix/v/6.15.1) | Eigenvalues for poles and zeros in Digital Playground. | MIT |
| [jsPDF](https://github.com/parallax/jsPDF) · [Source](https://github.com/parallax/jsPDF) | [`jspdf@4.2.1`](https://www.npmjs.com/package/jspdf/v/4.2.1) | PDF creation directly in the browser. | MIT |
| [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) · [Source](https://github.com/yWorks/svg2pdf.js) | [`svg2pdf.js@2.9.0`](https://www.npmjs.com/package/svg2pdf.js/v/2.9.0) | Converting circuit and equation graphics to PDF vectors. | MIT |
| [Lucide](https://lucide.dev/) · [Source](https://github.com/lucide-icons/lucide) | [`lucide-react@0.468.0`](https://www.npmjs.com/package/lucide-react/v/0.468.0) | SVG icons for controls and navigation. | ISC |
| [DM Sans / Fontsource](https://fontsource.org/fonts/dm-sans) · [Source](https://github.com/fontsource/font-files/tree/main/fonts/variable/dm-sans) | [`@fontsource-variable/dm-sans@5.3.0`](https://www.npmjs.com/package/@fontsource-variable/dm-sans/v/5.3.0) | Locally bundled variable typeface for text and controls. | OFL-1.1 |
| [Manrope / Fontsource](https://fontsource.org/fonts/manrope) · [Source](https://github.com/fontsource/font-files/tree/main/fonts/variable/manrope) | [`@fontsource-variable/manrope@5.3.0`](https://www.npmjs.com/package/@fontsource-variable/manrope/v/5.3.0) | Locally bundled variable typeface for headings and the wordmark. | OFL-1.1 |

### Local audio decoders

| Project | Packages used | Purpose | License identifiers |
| --- | --- | --- | --- |
| [audiojs / decode](https://audio.js.org/modules/decode/) · [Source](https://github.com/audiojs/decode) | [`@audio/decode-aiff@1.3.1`](https://www.npmjs.com/package/@audio/decode-aiff/v/1.3.1), [`@audio/decode-amr@1.3.1`](https://www.npmjs.com/package/@audio/decode-amr/v/1.3.1), [`@audio/decode-caf@1.4.2`](https://www.npmjs.com/package/@audio/decode-caf/v/1.4.2), [`@audio/decode-flac@2.0.0`](https://www.npmjs.com/package/@audio/decode-flac/v/2.0.0), [`@audio/decode-gsm@0.1.0`](https://www.npmjs.com/package/@audio/decode-gsm/v/0.1.0), [`@audio/decode-mod@1.0.0`](https://www.npmjs.com/package/@audio/decode-mod/v/1.0.0), [`@audio/decode-mpc@1.0.0`](https://www.npmjs.com/package/@audio/decode-mpc/v/1.0.0), [`@audio/decode-opus@1.3.3`](https://www.npmjs.com/package/@audio/decode-opus/v/1.3.3), [`@audio/decode-qoa@2.0.0`](https://www.npmjs.com/package/@audio/decode-qoa/v/2.0.0), [`@audio/decode-tta@2.0.0`](https://www.npmjs.com/package/@audio/decode-tta/v/2.0.0), [`@audio/decode-vorbis@1.3.4`](https://www.npmjs.com/package/@audio/decode-vorbis/v/1.3.4), [`@audio/decode-wav@2.0.1`](https://www.npmjs.com/package/@audio/decode-wav/v/2.0.1), [`@audio/decode-wavpack@2.0.0`](https://www.npmjs.com/package/@audio/decode-wavpack/v/2.0.0) | Local playback of additional audio formats when the browser cannot open them directly. | MIT, Apache-2.0, BSD-3-Clause |

### API and MCP server

| Project | Packages used | Purpose | License identifiers |
| --- | --- | --- | --- |
| [Model Context Protocol TypeScript SDK](https://modelcontextprotocol.io/) · [Source](https://github.com/modelcontextprotocol/typescript-sdk) | [`@modelcontextprotocol/sdk@1.32.2`](https://www.npmjs.com/package/@modelcontextprotocol/sdk/v/1.32.2) | MCP tools and HTTP/stdio connections for LLM apps. | MIT |
| [Express](https://expressjs.com/) · [Source](https://github.com/expressjs/express) | [`express@5.3.0`](https://www.npmjs.com/package/express/v/5.3.0) | Local HTTP server and REST endpoints. | MIT |
| [Zod](https://zod.dev/) · [Source](https://github.com/colinhacks/zod) | [`zod@4.6.7`](https://www.npmjs.com/package/zod/v/4.6.7) | API input validation and shared schemas for OpenAPI and MCP. | MIT |
| [Swagger UI](https://swagger.io/open-source/swagger-ui/) · [Source](https://github.com/swagger-api/swagger-ui) | [`swagger-ui-dist@5.34.1`](https://www.npmjs.com/package/swagger-ui-dist/v/5.34.1) | Interactive documentation of the OpenAPI endpoints. | Apache-2.0 |
| [ws](https://github.com/websockets/ws) · [Source](https://github.com/websockets/ws) | [`ws@8.22.1`](https://www.npmjs.com/package/ws/v/8.22.1) | WebSocket connection between the local server and open filter tabs. | MIT |

### Development and testing

| Project | Packages used | Purpose | License identifiers |
| --- | --- | --- | --- |
| [TypeScript](https://www.typescriptlang.org/) · [Source](https://github.com/microsoft/TypeScript) | [`typescript@5.9.3`](https://www.npmjs.com/package/typescript/v/5.9.3) | Type system and static checking of the source code. | Apache-2.0 |
| [Vite & React plugin](https://vite.dev/) · [Source](https://github.com/vitejs/vite) | [`vite@7.3.7`](https://www.npmjs.com/package/vite/v/7.3.7), [`@vitejs/plugin-react@5.2.0`](https://www.npmjs.com/package/@vitejs/plugin-react/v/5.2.0) | Development server, React refresh and production build of the browser app. | MIT |
| [esbuild](https://esbuild.github.io/) · [Source](https://github.com/evanw/esbuild) | [`esbuild@0.28.2`](https://www.npmjs.com/package/esbuild/v/0.28.2) | Bundling the HTTP server and stdio MCP bridge. | MIT |
| [tsx](https://tsx.hirok.io/) · [Source](https://github.com/privatenumber/tsx) | [`tsx@4.23.15`](https://www.npmjs.com/package/tsx/v/4.23.15) | Running TypeScript in the development server and utility scripts. | MIT |
| [Browserslist](https://browsersl.ist/) · [Source](https://github.com/browserslist/browserslist) | [`browserslist@4.29.6`](https://www.npmjs.com/package/browserslist/v/4.29.6) | Browser targets for static compatibility checks. | MIT |
| [ESLint](https://eslint.org/) · [Source](https://github.com/eslint/eslint) | [`eslint@10.17.0`](https://www.npmjs.com/package/eslint/v/10.17.0) | Static browser compatibility checks. | MIT |
| [ESLint CSS](https://eslint.org/docs/latest/use/languages/css) · [Source](https://github.com/eslint/css) | [`@eslint/css@2.0.1`](https://www.npmjs.com/package/@eslint/css/v/2.0.1) | CSS compatibility against Web Platform Baseline. | Apache-2.0 |
| [typescript-eslint](https://typescript-eslint.io/) · [Source](https://github.com/typescript-eslint/typescript-eslint) | [`@typescript-eslint/parser@8.76.0`](https://www.npmjs.com/package/@typescript-eslint/parser/v/8.76.0) | TypeScript and TSX parser for ESLint. | MIT |
| [eslint-plugin-compat](https://www.npmjs.com/package/eslint-plugin-compat) · [Source](https://github.com/amilajack/eslint-plugin-compat) | [`eslint-plugin-compat@7.0.2`](https://www.npmjs.com/package/eslint-plugin-compat/v/7.0.2) | Web and JavaScript API checks for the target browsers. | MIT |
| [Playwright](https://playwright.dev/) · [Source](https://github.com/microsoft/playwright) | [`playwright-core@1.66.0`](https://www.npmjs.com/package/playwright-core/v/1.66.0) | Offline browser checks for the standalone release. | Apache-2.0 |
| [Vitest](https://vitest.dev/) · [Source](https://github.com/vitest-dev/vitest) | [`vitest@5.0.5`](https://www.npmjs.com/package/vitest/v/5.0.5) | Tests for filter calculations, projects and integrations. | MIT |
| [Supertest](https://github.com/forwardemail/supertest) · [Source](https://github.com/forwardemail/supertest) | [`supertest@7.3.1`](https://www.npmjs.com/package/supertest/v/7.3.1) | HTTP integration tests for REST endpoints and Swagger delivery. | MIT |
| [DefinitelyTyped](https://definitelytyped.org/) · [Source](https://github.com/DefinitelyTyped/DefinitelyTyped) | [`@types/express@5.0.6`](https://www.npmjs.com/package/@types/express/v/5.0.6), [`@types/katex@0.16.8`](https://www.npmjs.com/package/@types/katex/v/0.16.8), [`@types/node@24.19.2`](https://www.npmjs.com/package/@types/node/v/24.19.2), [`@types/react@19.3.0`](https://www.npmjs.com/package/@types/react/v/19.3.0), [`@types/react-dom@19.3.0`](https://www.npmjs.com/package/@types/react-dom/v/19.3.0), [`@types/supertest@7.2.1`](https://www.npmjs.com/package/@types/supertest/v/7.2.1), [`@types/swagger-ui-dist@3.30.6`](https://www.npmjs.com/package/@types/swagger-ui-dist/v/3.30.6), [`@types/ws@8.18.2`](https://www.npmjs.com/package/@types/ws/v/8.18.2) | TypeScript definitions for the libraries used here and Node.js. | MIT |

### Reference-data generation

These optional Python libraries generate the checked-in numerical test fixtures. They are not required to build or run Filterstudio or to run its tests.

| Project | Version | Purpose | License identifier |
| --- | --- | --- | --- |
| [SciPy](https://scipy.org/) · [Source](https://github.com/scipy/scipy) | 1.17.1 | Independent elliptic reference filters for checked-in test data; not a runtime dependency. | BSD-3-Clause |
| [NumPy](https://numpy.org/) · [Source](https://github.com/numpy/numpy) | 2.4.6 | Frequency arrays and complex numbers during reference-data generation; not a runtime dependency. | BSD-3-Clause |

### Complete dependency inventory

All **442 package/version combinations** recorded in the lockfile, including transitive, development and platform-specific dependencies, are listed with package links and license identifiers in [THIRD_PARTY_PACKAGES.md](../../THIRD_PARTY_PACKAGES.md). They can also be searched on the Credits page. This inventory includes build/server tools that are not shipped in the browser bundle. License identifiers come from package metadata in `package-lock.json`; the upstream packages contain the full license texts and notices.

The runtime and package manager are [Node.js](https://nodejs.org/) and [npm](https://www.npmjs.com/). See the [technical references](../references/README.md) for the mathematical sources.

After changing dependencies, run `npm run acknowledgements`. It updates this section, the complete inventory and the frontend data from the shared project catalogue and lockfile. The development server and browser build also run this command automatically. `npm run acknowledgements:check` checks that these files are current and every direct dependency is credited.
<!-- acknowledgements:end -->
