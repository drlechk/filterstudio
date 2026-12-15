# Editor guide

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

Try the steps below with the default filter, or open a project from [the examples](../../public/examples/). For live audio, continue with the [simulator](../simulation/README.md).

## Exploring a filter

1. Choose the filter family, response type (low-pass, high-pass, band-pass, or band-stop), prototype order, reference frequency, and input impedance. Band filters also have a bandwidth setting. Chebyshev I and Cauer filters add passband ripple and an equivalent maximum reflection coefficient in percent; Chebyshev II and Cauer add stopband attenuation. Cauer also offers the modular angle in degrees, linked to stopband attenuation.
2. Generate the structure. It appears as an editable circuit on the canvas.
3. Click components to change their values. Drag additional elements from the library onto the canvas or add them through the library.
4. Connect a right-hand terminal to a left-hand terminal. Select connections or components and press `Delete` or `Backspace` to remove them. The two ports are preserved.
5. Inspect the magnitude and phase of the S-parameters. The axis menu can switch to a range of 0 to −3 dB to reveal passband ripple. Calculations use the components actually connected in the circuit.
6. Open the ABCD matrix, S-matrix, and their rational polynomial expressions. Export LaTeX code for lecture notes or worksheets.
7. Switch to **WDF** to inspect the corresponding wave digital filter as adaptor blocks or a signal-flow graph. Set its sample rate, compare the digital and analog responses, and copy its symbolic or numerical difference equation as LaTeX.

### Design parameters

Click **01 / Filter characteristic** or **02 / Design** to collapse or expand that generator section independently. The arrow indicates its state; Enter and Space also toggle the focused heading. Inputs are preserved while collapsed, and each filter tab retains its section states when switching between the generator and component library.

**Source impedance** and **Load impedance** are separate controls in the generator and catalog. The source impedance scales the synthesized LC values. The load defaults to **Automatic**, using the prototype termination (including the unequal load required by even-order Chebyshev I and its reciprocal for the dual ladder). Choose **Custom** to specify the actual load independently, from 0.001 Ω to 1 GΩ. The resulting S-parameters, plots, WDF source/load ports and exports use those actual terminations. A custom load that differs from the prototype load changes the response: the generator does not synthesize an impedance-matching network, and the ideal ripple, reflection limit and tolerance mask are no longer guaranteed. The approximation view identifies this as a reference rather than a matching circuit. Project/API/MCP settings use `impedance` for the source and optional `loadImpedance` for the selected load; omitting the latter retains legacy automatic behavior. `project.z2` remains the actual circuit load. Editing the output-port impedance also records it as a custom load.

In parameter mode, **Max. reflection coefficient** specifies the amplitude ratio `100 × max |S₁₁|` in the lossless prototype's passband, not reflected power. It is synchronized with passband ripple using `Rp = −10 log10(1 − (ρ/100)²)`. Its supported range corresponds to the 0.001–3 dB ripple range (approximately 1.517–70.627%). **Modular angle** uses `θ = asin(1/Ωs)` in degrees for the normalized Cauer low-pass prototype. Editing θ holds order and ripple fixed and solves for stopband attenuation; editing attenuation, ripple, order, or Cauer class refreshes θ. The displayed angle range follows the supported attenuation limits for that order. These definitions follow [Analog Devices, Op Amp Applications, §5-4, p. 5.24](https://www.analog.com/media/en/training-seminars/design-handbooks/P2%20Ch5_final_PtA.pdf#page=26) and apply before low-pass, high-pass, band-pass, or band-stop transformation. The settings remain stored as `ripple` and `attenuation`, so existing project files and API/MCP clients remain compatible. Small-ripple inputs are supported directly: ρ = 2% gives Rp ≈ 0.0017375 dB and ρ = 15% gives Rp ≈ 0.09883234 dB. For example, ρ = 20%, θ = 30°, n = 5 gives Rp ≈ 0.177288 dB and Rs ≈ 61.426403 dB.

To start over, select **Clear circuit** above the canvas. This removes all components and signal connections while keeping both ports, their reference impedances, and the common ground rail. Project settings are preserved. **Undo** restores the previous circuit; **Redo** clears it again. The component library opens automatically: click an element to connect it between the empty ports, or drag elements onto the canvas and connect them manually. Empty workspaces can also be saved and reopened as JSON projects.

### Wiring and layout

The editor models a **cascade of two-port networks with a common ground**. Each block contains a series impedance or shunt admittance; shunt branches are drawn to ground. There must be exactly one continuous path from port 1 to port 2. Open or disconnected elements are reported as an incomplete circuit. Arbitrary branching networks with bridges or feedback loops are outside the scope of this model.

The diagram shows separate signal and ground terminals at each port. The lower port terminals sit directly on the straight, continuous ground rail connecting both ports and all shunt branches. No additional ground symbol is drawn. The rail follows panning and zooming and is included when fitting the circuit to the viewport.

**Circuit symbols** above the designer switches between **European (IEC)** and **American (ANSI)** symbols, including the inductors in LC blocks and the source/load resistors R1 and R2. European symbols use rectangular resistors and filled rectangular inductors; American symbols use zigzag resistors and coil inductors. Capacitors use the same two-plate symbol. The choice is saved in the browser, applies across filter tabs and initializes the export dialog, where it can still be overridden. It only changes the drawing; component values, positions, connections and calculations stay the same.

A subdued gray voltage source with series source resistance **R1** appears to the left of port 1, and the load resistance **R2** connects port 2 to the common return on the right. These symbols illustrate the source and load represented by the port reference impedances; they are not additional filter sections. They move with the ports and are included when fitting the entire circuit into view.

The **Source and load** switch above the designer shows or hides the voltage source, R1, R2 and their external leads together. The view fits the visible circuit after switching. Port terminals and the common return remain visible, and reference impedances and calculations are unchanged. This display preference is saved in the browser across filter tabs and initializes the corresponding export switch; the export setting can still be changed independently.

The visible grid, generated layouts, and component placement use the same spacing. Dropped and moved components snap to it, so their signal terminals can align horizontally with both ports. Near an existing signal row, components also align to that exact height, including off-grid port positions in older JSON projects. Imported layouts are preserved until individual elements are moved or **Straighten circuit** is selected. Drop placement accounts for the current zoom and pan.

New circuits use compact horizontal spacing while retaining full-size symbols: component origins are 132 canvas units apart, and the first component follows the narrower input port after 96 units. **Straighten circuit** above the canvas applies the same compact layout to existing circuits, orders components along their signal connections, aligns their terminals horizontally, and fits the drawing into view. Open chains keep visible gaps; loose parts beside a complete port-to-port path are placed on a separate row. Only positions change, so component values, connections and analysis are preserved. **Undo** restores the previous positions and **Redo** reapplies the layout.

### Components and rounding

Available elements include R, L, and C in series or shunt, as well as LC series and parallel resonators. The two component values of an LC block describe its internal circuit; the series/shunt setting determines how the entire block connects to the cascade.

The component inspector provides a unit selector next to each value, ordered from smallest to largest: **fF, pF, nF, µF, mF, F** for capacitors; **pH, nH, µH, mH, H** for inductors; and **µΩ, mΩ, Ω, kΩ, MΩ, GΩ** for resistors. LC resonators have separate selectors for inductance and capacitance. Selecting a different unit converts the displayed number without changing the physical value, response, or undo history. Entering a new number applies the selected unit. Decimal points, decimal commas, and scientific notation are accepted; grouping separators are not used. Calculations and JSON files continue to use farads, henries, and ohms. When opening a component's properties, a suitable initial display unit is chosen automatically.

Use **Rounding** above the circuit to control component precision independently in each filter tab. **Display** selects 1–15 significant digits or **No rounding · full precision** for the circuit labels and component list. Four digits remain the default. This only changes presentation: calculations and exports keep the stored component values. Property inputs and component tooltips always show the full available numeric precision; merely focusing an input or changing its unit does not commit a rounded value. Full precision means the browser's floating-point number representation, not exact symbolic arithmetic.

**Round component values → Apply to circuit** explicitly rounds every resistor, inductor, and capacitor in the current tab, including both values in LC resonators and disconnected components. Its digit count is independent of the display setting. For example, 4.918158 µH becomes 4.92 µH at three significant digits, regardless of the displayed unit. Ports and generator parameters are preserved. Responses, matrices, and exports then use the rounded physical values. **Undo** restores the previous values; generating a circuit again uses the full synthesis precision. Each JSON project saves its display setting as the optional `componentPrecision` field (`"full"` or an integer from 1 to 15); existing files remain compatible.

## Detached circuit and plot views

Use **Detach → New window / New tab** next to **Circuit / WDF / Live** to open only the current circuit canvas. This includes circuit editing and the component inspector, or the WDF adaptors and settings; the plots stay in their separate studio panels. **Detach plots** in the WDF frequency-response panel or the analog results toolbar opens just the plots in another window or tab. Analog S-parameter plots, the tolerance mask and WDF comparisons can be detached independently of the circuit. The browser's own preferences determine whether a requested window opens as a separate window or tab; allow popups for Filterstudio if needed.

All views share the original project's component values, connections, layout, WDF sample rate/root, and undo/redo history. Pending tolerance specifications and generator settings also stay synchronized, including edits made by dragging a detached tolerance mask. Circuits and plots can be opened side by side, and each detached view stays attached to its original project when switching project tabs. In Composer, **New window** and **New tab** can show the same view at the same time. Repeating the same command focuses the existing copy for that destination. **Dock back** selects the original project and corresponding circuit or plot panel, then closes the extra window. Closing an extra window alone does not close the project. Language, theme and symbol preferences stay synchronized; viewport, selection and plot display controls can be adjusted independently in each window.

Keep the original studio window open. Reloading a detached window reconnects while the original project remains open. Closing/reloading the studio or closing the original project disconnects its detached views, which retain their last displayed state as read-only and offer **Save project copy**. Detached URLs are temporary session links, not saved projects or share links. Concurrent edits are revision-checked so a stale view cannot overwrite a newer change.

## Plot scales

Both the **Frequency response** and **Tolerance mask** views provide independent horizontal and vertical scale controls. Frequency axes support **Linear** and **Logarithmic** spacing, including the phase plot. S-parameter magnitudes support **Logarithmic · dB** ($20\log_{10}\lvert S_{ij}\rvert$) and **Linear · |S|** (dimensionless magnitude from 0 to 1). Phase remains in degrees because signed angles do not have a meaningful logarithmic scale. The dB view retains its selectable full-range and passband ranges.

Scale choices are shared between the diagrams within each filter tab and retained when switching views or filter tabs. They are display preferences for the open tab, not changes to the circuit or saved JSON project. The defaults remain logarithmic frequency and dB magnitude/attenuation. Frequency samples, tick marks, markers, cursor readings and draggable tolerance boundaries follow the selected spacing. Exact cutoff/center and band-edge samples are retained in the response plot so ideal notches are not missed. CSV and Touchstone exports use the selected frequency spacing and retain complex S-parameters as real/imaginary values; the vertical display scale does not round or convert exported values. Standalone REST/MCP sweeps keep their existing logarithmic default.

## Projects and exports

Use **+ New filter** in the tab bar to design several filters in one window. Each tab keeps its own circuit, generator drafts, undo/redo history, selection, and plot and canvas views. Rename a tab using the project name above its circuit. **Open** loads a JSON project into a new tab, and exports always use the active tab. Language and appearance apply to all tabs.

Use the arrow keys, Home, and End on the tab bar to switch filters; Delete or the tab's × button closes it. Closing a tab with unsaved changes or an unapplied generator draft asks for confirmation. Closing the last tab starts a fresh filter. Tabs are kept for the current browser session only: download each project as JSON to keep it after closing or reloading the page.

Ready-to-use examples for Butterworth, Chebyshev, and Cauer filters, plus a Chebyshev band-pass and a Cauer band-stop filter, are available in [`public/examples/`](../../public/examples/) and can be loaded using **Open**.

**Export → Save project** downloads the complete project as JSON, including settings, component values, positions, connections, port impedances, and the frequency range. Import the JSON file to reopen the project. Imported files are checked for structural validity and allowed values. The format remains at version `1`. For band filters, `settings.bandwidth` contains the bandwidth in Hz, and `settings.cutoff` contains the center frequency in Hz. Existing low-pass and high-pass files without `bandwidth` remain valid; for those types, `cutoff` continues to represent the cutoff frequency.

### Reports and circuit drawings

**Export → Export LaTeX** and **Export PDF** produce a complete illustrated report for the active view. The analog report includes the schematic, a component list, a highlighted two-port chain for each derivation, the overall chain and scattering matrices, the characteristic function, the design reference when available, and magnitude and phase plots. The WDF view adds the adaptor network with its selected root, analog and WDF values, port resistances, independent multipliers and comparison plots. CSV and Touchstone remain available for numeric data.

**Export → Circuit as TikZ / PDF** opens a preview and allows a custom selection. Choose European (IEC) or American (ANSI) symbols. The **Source and load** switch controls the source, R1 and R2 in the analog drawing and parts list. The underlying analysis and termination impedances stay the same. Both formats show compact component references in electrical order. The table follows the selected display precision, with separate rows for the two parts of an LC resonator. Long lists repeat the headers on subsequent pages.

The matrix selector offers **No matrices**, **Typeset as equations** or **LaTeX comments only**. Component substitutions retain the stored precision. Enable **WDF implementation** for the adaptor and component pages. Its two comparison plots can be selected individually. The frequency axis is limited to Nyquist and includes the prewarp frequency when visible.

**Include plots** offers magnitude and phase for all four S-parameters, S21 attenuation and phase, and the WDF comparison. Plots follow the axis settings. In tolerance mode the S21 pages include the draft preview, optional current-circuit comparison and normalized axis setting. Shading marks forbidden regions. Each chart has its own page with editable TikZ paths.

**Download LaTeX** produces a standalone CircuiTikZ document for pdfLaTeX or LuaLaTeX. **Download PDF** renders vector graphics locally using MathJax, svg2pdf and jsPDF. Both formats share the page layout. Font and circuit symbol details can differ between renderers.

Compare the same sixth-order Butterworth design in [PDF](../../public/examples/reports/Butterworth-5kHz-en.pdf) and [LaTeX](../../public/examples/reports/Butterworth-5kHz-en.tex). For a signal-flow graph, see [Digital Playground](../simulation/README.md#digital-playground).

## Language and appearance

The interface opens in **English by default**. Use the language selector in the header to switch the entire interface between **English and German**. Labels, help text, error messages, and number formatting follow the selection. Custom project and component names are preserved. A previously saved language choice takes precedence over the default.

The sun/moon button switches between **light and dark mode**, including plots, formulas, and the circuit diagram. The landing page defaults to dark mode. Opening the editor directly without a saved theme follows the system preference. The language and any manually selected theme are stored locally in the browser; save the circuit itself using the JSON download.

## User manual

**Fundamentals** opens the bilingual manual in a separate tab. Append `?manual` to the studio URL for a direct link. For example, `?manual#playback` opens the playback chapter. The manual works on a static deployment and includes a searchable contents list, a cutoff experiment and a print layout.
