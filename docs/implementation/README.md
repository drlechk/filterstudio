# Implementation

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

[Algorithms](../algorithms/README.md) · [Development and tests](../development/README.md) · [Server API](../api/README.md)

## Browser entry points

[The HTML bootstrap](../../index.html) selects a page before first paint. [The entry module](../../src/entry.ts) loads either the [landing page](../../src/landing/LandingPage.tsx) or [studio startup](../../src/startup.ts). This keeps the editor and report generators out of the landing page's initial load. The [preferences provider](../../src/lib/preferences.tsx) shares the language and theme between pages.

## From design to measurement

1. **Analog path.** A design starts with a family and edge frequencies or a tolerance mask. Synthesis creates editable two-port blocks. Analysis multiplies their chain matrices in circuit order. Editing a component changes the network being evaluated.
2. **Wave digital path.** The ladder becomes a tree of adaptors and reactive ports. The processor gathers reflected waves towards the root, propagates incident waves back towards the leaves and stores the next delay states.
3. **Digital path.** [IIR and FIR design](../../src/lib/digital.ts) produces second-order sections or taps. [Digital Playground](../../src/lib/playground-analysis.ts) derives a state model from a graph of gains, sums and delays.
4. **Measurement.** The simulator mixes source layers and processes the signal through the active design or bank. [Spectrum analysis](../../src/simulator/analysis.ts) measures input and output on the audio sample clock. Compare the measured response with the design at the same sample rate.
5. **Export.** The browser creates [circuit drawings](../../src/lib/circuit-export.ts), [WDF reports](../../src/lib/wdf-export.ts), [digital reports](../../src/lib/digital-export.ts) and [Playground PDFs](../../src/lib/playground-export.ts). JSON projects preserve the editable design.

## Source map

### Synthesis and analysis

- [`src/lib/synthesis.ts`](../../src/lib/synthesis.ts): normalized filter prototypes, frequency transformations, and component synthesis.
- [`src/lib/frequency.ts`](../../src/lib/frequency.ts): band edges, center frequency, and actual filter order.
- [`src/lib/tolerance.ts`](../../src/lib/tolerance.ts): tolerance masks, analog order selection, and design parameters.
- [`src/lib/network.ts`](../../src/lib/network.ts): complex arithmetic, rational polynomials, ABCD matrices, and S-parameters.
- [`src/lib/wdf.ts`](../../src/lib/wdf.ts): analog-to-WDF conversion, port resistances, scattering matrices, root adaptation, and WDF JSON export.
- [`src/lib/wdf-processor.ts`](../../src/lib/wdf-processor.ts) runs the two-pass native WDF tree shared by the preview and live audio.
- [`src/simulator/`](../../src/simulator/) contains the layer mixer, browser audio session, AudioWorklet, signal generators, FFT, sweep measurements and interactive plots.
- [`src/lib/wdf-signal-flow.ts`](../../src/lib/wdf-signal-flow.ts): independent gamma numbering, compact adaptor operations, and the executable signal-flow graph.
- [`src/lib/wdf-layout.ts`](../../src/lib/wdf-layout.ts): physical WDF ladder placement, including resonator branches, independent of the selected root.
- [`src/lib/wdf-signal-template.ts`](../../src/lib/wdf-signal-template.ts), [`src/lib/wdf-signal-layout.ts`](../../src/lib/wdf-signal-layout.ts), and [`src/lib/signal-routing.ts`](../../src/lib/signal-routing.ts): reference adaptor structures, internal signal layout, wire routing, junctions, and crossing bridges.
- [`src/lib/wdf-equation.ts`](../../src/lib/wdf-equation.ts) and [`src/lib/wdf-expression.ts`](../../src/lib/wdf-expression.ts): symbolic and numerical difference equations, shared expressions, delay-factor cancellation, and LaTeX generation.
- [`src/lib/wdf-response.ts`](../../src/lib/wdf-response.ts): bilinear frequency mapping, analog/WDF response comparisons, and comparison CSV export.
- [`src/lib/project.ts`](../../src/lib/project.ts): project format and import validation.
### Interface

- [`src/components/CircuitEditor.tsx`](../../src/components/CircuitEditor.tsx): graphical two-port cascade editor.
- [`src/components/WdfView.tsx`](../../src/components/WdfView.tsx): WDF controls, adaptor blocks in ladder/tree layouts, root selection, and the port/matrix inspector.
- [`src/components/WdfSignalGraph.tsx`](../../src/components/WdfSignalGraph.tsx), [`src/components/WdfSignalDrawing.tsx`](../../src/components/WdfSignalDrawing.tsx), and [`src/components/WdfAdaptedPort.tsx`](../../src/components/WdfAdaptedPort.tsx): signal-flow rendering, delay/multiplier/termination symbols, and reflection-free port markings.
- [`src/components/WdfEquation.tsx`](../../src/components/WdfEquation.tsx): symbolic and rounded numerical equation cards with LaTeX display and copying.
- [`src/components/WdfPlotPanel.tsx`](../../src/components/WdfPlotPanel.tsx) and [`src/components/WdfResponse.tsx`](../../src/components/WdfResponse.tsx): separate, detachable WDF magnitude/phase comparison plots.
- [`src/App.tsx`](../../src/App.tsx): studio interface, parameters, and exports.
### Optional server

- [`src/lib/use-remote-workspace.ts`](../../src/lib/use-remote-workspace.ts): optional browser connection and acknowledged remote commands.
- [`server/operations.ts`](../../server/operations.ts) and [`server/schemas.ts`](../../server/schemas.ts): shared REST/MCP operations and validation.
- [`server/app.ts`](../../server/app.ts), [`server/openapi.ts`](../../server/openapi.ts), [`server/mcp.ts`](../../server/mcp.ts): HTTP server, Swagger/OpenAPI and MCP transport.
- [`server/mcp-stdio.ts`](../../server/mcp-stdio.ts): local stdio bridge for desktop LLM apps.
### Tests

- [`server/api.test.ts`](../../server/api.test.ts): REST, real MCP clients and browser-connection integration tests.
- `src/lib/wdf*.test.ts`, [`src/lib/signal-routing.test.ts`](../../src/lib/signal-routing.test.ts), and `src/components/wdf*.test.ts*`: WDF processing, equations, responses, routing, layout, and rendering checks.
- `src/lib/*.test.ts`: filter calculation and project tests.
