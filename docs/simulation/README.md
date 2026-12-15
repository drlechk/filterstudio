# Simulation and measurement

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

[Digital Playground](#digital-playground) · [Filter banks](#digital-designs-and-filter-banks) · [Signal sources](#sources-and-layers) · [Measurements](#measuring-signals) · [WDF conversion](../algorithms/README.md#wave-digital-filters)

## Composer, Filter bank and Simulator

**Composer** offers analog circuits (WDF) and digital IIR and FIR designs. Generate a filter or connect a custom ladder, then open **Simulator** in the top navigation. Each project tab uses its own circuit and mixer. Pending generator changes take effect after generation. Use **Start** or **Stop** in Composer or Simulator to control the same session. Moving between Composer, Filter bank and Simulator keeps playback and detached measurements running. Valid edits replace the filter with a short crossfade while retaining the source and its clock. An incomplete circuit keeps the last working filter playing until it is repaired. A changed project sample rate takes effect on the next start. Switching project tabs stops playback and releases microphone tracks while retaining mixer settings. Project JSON stores the circuit, WDF settings, active digital design and any filter bank. The simulator's source files, URLs, live measurements and temporary rate selection stay in the current browser session.

Click the active project tab or press **F2** to rename it. Press Enter or click outside to save, or Escape to cancel. Camera buttons save individual Composer plots, circuit views and filter structures as PNG images. Pan or zoom the circuit to frame the screenshot. Scrollable digital structures and filter banks include all stages in the image.

During playback, select **Filter** to bypass the entire signal path, including oversampling. Sources keep running and the analyzer shows the dry output. Select **Bypass** to resume filtering. Stop resets the global switch. Each filter bank block also has a switch on its card and in Simulator below the analyzer. Bypassed blocks pass their input through unchanged. Branch gains still apply. The project saves these individual switches.

New projects start with a fifth-order 1 kHz Butterworth low-pass and a 48 kHz WDF sample rate. For a first listening experiment, open Simulator, choose **White noise** and press **Start**. Unmute at low volume and switch between **Input** and **Output · WDF**. The orange spectrum should fall above the cutoff while the blue spectrum continues. Use headphones with the microphone.

### Digital filter analysis

Select a stage in the miniature IIR cascade to inspect its transposed direct form II graph, transfer function, difference equation and pole-zero diagram. The FIR view shows the ideal sequence, selected window and normalized impulse response at the same sample index. **Export** downloads the displayed design as a vector PDF or an editable standalone TikZ document for pdfLaTeX. Both include the signal flow, magnitude and phase, all coefficients and the tolerance mask when available.

### Digital Playground

Open **Digital Playground** below the filter selector to experiment with signal-flow graphs. Start with a moving average, a feedback smoother or an empty canvas. Drop a block or click its name, then connect a right output to a left input. Multipliers and dividers use editable constants. Subtractors subtract their lower input. Feedback requires a delay. The analyzer follows the output path through up to 32 active delays and computes H(z), finite poles and zeros, frequency response and the first 128 impulse samples. Project JSON preserves unfinished graphs.

In Digital Playground, choose **Export → Export PDF** for a local vector report of the current graph. It includes H(z), magnitude and phase with the selected scales, the impulse response, poles, zeros and coefficients. If the graph cannot be analyzed, the PDF shows the drawing and a diagnostic instead.

Blocks snap to the same grid as the analog circuit editor. **Straighten graph** arranges the signal path from left to right and routes feedback around the blocks. Dots show junctions and bridges indicate crossings without a connection. Select a block or wire and press **Delete** or click **Delete selection** below the canvas. **Clear graph** keeps the input, output and sample rate. Use **Undo** to restore the previous graph.

Choose a source in the Playground toolbar and press **Start** to run the graph in stereo. Open **Simulator** for the same live session, meters, analyzer and oversampling controls. The **Simulate** selector switches between Digital Playground, the Composer filter and an available filter bank. Each delay represents one sample at the internal filter rate. Valid edits take effect live. If a connection is missing or feedback becomes unstable, playback keeps the last valid graph until you fix the problem or press **Stop**.

### Live tuning

Composer and Simulator share the same playback controls, including mute and volume. Simulator also offers sample rate, monitoring and filter bank selection. Turn on **Live tuning** in either view. Choose **Logarithmic** (default) for equal frequency ratios or **Linear** for equal steps in hertz beside the slider. Switching scales keeps the current frequency and playback unchanged. Move the slider or enter an exact frequency while listening or watching the analyzer. Low-pass and high-pass filters use the cutoff, band-pass and band-stop filters use the center.

When a bank exists, **Filter bank · Live** or **Composer · Live** identifies the active playback target. **Preview** means playback is stopped. Opening the bank keeps the current source running. An empty bank passes both input channels through unchanged, including when you remove its last block. Oversampling resumes when you add a block. Click a block card to switch to the bank and adjust that block, or choose **Filter block** in Simulator with the bank selected.

Each block retains its live frequency when you select another block or move it within a branch. **Duplicate** inserts an independent copy at the original design frequency. The branch and total response plots follow the combined adjustments. The reset arrow restores the selected block. **Reset all** or switching tuning off restores the entire bank. These adjustments leave the project, tolerance mask and undo history unchanged.

- **WDF** scales every inductance and capacitance in the connected ladder inversely with the frequency ratio. This preserves analog relative bandwidth, edited component ratios, resistors, terminations and the scattering root. For custom ladders the generator reference anchors the shift. The live tables show the scaled analog and WDF values, port resistances and adaptor coefficients. A prewarp frequency matching the original reference tracks the control. Other match frequencies stay fixed. The WDF readout shows the mapped digital frequency.
- **IIR and FIR** recalculate coefficients at the running sample rate with fixed order or tap count. Band edges scale together in the bilinear prewarped domain for IIR and in Hz for FIR. The temporary response can fall outside the original tolerance mask.
- The analyzer reference and the audio model use the same shift. During rapid changes the audio engine finishes each 10 ms stereo crossfade and then takes the latest requested filter. Sources, levels and the playback clock keep running.

### Digital designs and filter banks

Use **IIR** for even orders from 2 through 20. Low-pass and high-pass designs use Butterworth sections. Band-pass and band-stop designs offer a cascade of identical biquads with bandwidth compensation or a Butterworth band transformation. **FIR** uses a symmetric windowed sinc with 3 to 1025 odd taps and a Hann, Hamming or Blackman window. Larger tap counts sharpen the transition and increase group delay. Check the actual passband and stopband on the plots. Digital designs expose their coefficients and can be saved as projects.

Use **Signal-flow graph** to show or hide the structure above the plots. Select an IIR biquad to inspect its transposed direct form II, including the signed feedback gains. Long FIR delay lines show representative taps separated by ellipses. **Coefficients** lists every value. With **Live tuning** enabled, the graph, FIR impulse response, IIR poles and zeros, coefficients, S-parameters and reports follow the active filter. Turn tuning off to inspect a pending draft again. At matching sample rates the tolerance mask can overlay the live response. Its dB axis fits both visible curves, with ideal transmission zeros drawn at the upper edge.

For either technology choose **Tolerance mask** to set passband and stopband edges below Nyquist and specify maximum passband loss (0.001–3 dB) and minimum stopband attenuation (20–80 dB). Drag the plot handles or enter values directly. **Apply design** commits the preview and saves the mask in `digital.tolerance`, independently of the analog mask. Manual parameter edits clear the digital mask. Undo, redo and project files preserve applied masks. A filter bank or simulator running at a different sample rate redesigns the block for that rate using the same mask.

- **IIR** prewarps the edges, selects the smallest supported even Butterworth order and places the half-power cutoff inside the allowed interval. For band filters, the inner edges set the warped center and the stricter outer edge determines the order. The order limit of 20 applies to the complete digital filter.
- **FIR** fixes each cutoff at the midpoint of its transition and tests odd lengths in ascending order with the selected window. It checks the edges and scans the constrained bands, refining local extrema numerically. If no length through 1025 meets the mask, try another window or widen the transitions.

In **Filter bank**, select the active filter, another open project's Composer filter, or **Load files**. **First block** starts a branch, **+** at the right of a branch appends a filter in series, and **Parallel branch** starts another path from the same input. Adjust the sign and gain of each branch, reorder stages with the arrows and remove individual blocks with ×. Each bank holds up to 32 blocks. Blocks are snapshots of individual designs, so subsequent edits and closing source tabs leave the bank intact. Save the project to keep the bank. Choose **Start** to run it. Open **Simulator** to switch between the bank and the current design.

Branches share a sample rate. The first block sets the initial clock. All blocks are recalculated at the selected rate, preserving design frequencies in Hz. Set the rate above twice the highest digital edge and WDF prewarp frequency. The plots show either the combined output or one weighted branch. The transfer is the signed sum of the complex products along each branch. The signal model assumes matched, isolated stages with S₁₁ = S₂₂ = S₁₂ = 0. Each WDF uses its own source and load. A physical ladder with interacting port impedances belongs in the analog circuit editor. Watch the output levels when summing branches.

### Clock and audio

The default clock follows the selected design or filter bank. **Auto (input)** checks the active microphone track at start. Without a microphone it checks the first enabled external source (MP3, ADTS AAC or WAV header when available), then falls back to the browser clock. The transport shows the selected rate. A notice above the meters explains any fallback. Other inputs are converted to the shared rate by Web Audio. During playback, Auto detects a new clock source and resumes automatically. The simulator can temporarily select a standard audio rate from 8 to 192 kHz, subject to browser support. This rebuilds the WDF using the actual component values at that sample rate. The prewarp frequency must be below Nyquist. Changing rates stops the session. If the previous tone would exceed Nyquist, check the replacement frequency in the source controls.

For non-audio rates such as 20 MHz, playback and external audio inputs are disabled. The simulation advances at 48,000 model samples per wall-clock second. Spectrum frequencies and scope times use model units. Generator cycle durations use wall-clock seconds. A MHz cutoff can be well outside the audible range even after choosing an audio sample rate.

Live processing uses an AudioWorklet on HTTPS or localhost. Each stereo channel maintains independent filter state. Analog blocks run native WDF trees with an upward and downward pass per sample. IIR blocks use cascaded second-order sections and FIR blocks use a circular delay line. The measured output applies the same power-wave normalization as the Composer S₂₁ plot, multiplying the load voltage by 2√(R₁/R₂). Monitoring and volume follow the two digital measurement taps. The optional reference curve combines bilinear WDF responses and digital coefficient responses. High circuit orders, sample rates and FFT settings increase CPU demand.

### Sources and layers

In Composer, click the source next to **Start** or **Stop** to change the signal, frequency and level. The card shares the simulator’s mixer. With multiple sources, select the one you want to edit. **More options and analysis in Simulator** opens the full mixer and analyzer.

During playback the new signal or station plays automatically. For a local file, choose the file first. Press Enter or leave the field to confirm a custom stream URL. **Stop** cancels a pending switch.

- Collapse individual sources or whole layers with the arrow in each header. Source summaries show signal settings. Layer summaries show the active count and mix. Collapsing controls leaves playback unchanged.
- Choose **Constant** for a signed value on both channels. The slider covers −1 to +1 and the number field accepts larger values. The value enters the mix directly. For example, add 0.1 for a DC offset or multiply by −1 to invert a signal. **Show DC** includes 0 Hz in the spectrum.
- Rename layers in their headers. For other source types, edit the level as a percentage or in amplitude dB, with 100% equal to 0 dB.
- **Add source** adds an operand to the layer. **Add layer** starts a new group. Choose +, − or × between operands. The mixer evaluates each layer from top to bottom and combines the layer results in the same order. For example, place S1 and S2 in Layer 1 with × and add Layer 2 with S3 to obtain (S1 × S2) + S3.
- Use the arrows to reorder sources or layers. With multiple layers the assignment menu moves a source between them. The mixer skips disabled sources and empty layers. The first enabled operand sets the starting value at each level. Watch the expression and stereo RMS meters. Lower source levels if the mix clips.
- Choose sine, triangle, square, sawtooth, white/pink/brown noise, a repeating linear or logarithmic sweep, impulse or step. A stopped generator mix has an 8192-sample preview. Press **Start** for continuous data and longer analysis windows.
- In **MP3 / AAC Stream**, submit a station name or topic to search the public [Radio Browser catalog](https://www.radio-browser.info/). The search uses the [Radio Browser API](https://api.radio-browser.info/) and lists direct HTTPS MP3/AAC streams. Selecting a result contacts that station to check playback before switching. If the check fails, the previous selection remains active. The same controls are available in the quick source menu.
- Local audio files loop in the browser. ID3 title, artist and album appear in the source panel when available. Stream presets and custom direct MP3/AAC URLs use the browser's media decoder. The station must allow cross-origin audio access (CORS). Availability, codec support and HTTPS restrictions vary. Short browser requests check for ICY station information and track titles while playing, refreshing every 30 seconds. Which metadata is readable depends on the provider and its CORS headers. There is no audio proxy or file upload.
- Microphone input requires browser permission. Start with the microphone enabled or enable it during playback. Stop or disable the input to release it. Switching to the microphone mutes monitoring to avoid feedback.

### Measuring signals

Use **Detach plots** repeatedly to open independent tabs or windows. They share the original PCM feed. Each view has its own display type, FFT, markers and freeze controls. Keep the original Simulator open.

Select the left or right stereo channel and input, output or both. Spectrum, bars, waveform and sweep levels support overlay, side-by-side and stacked views. Spectrogram and Waterfall use two separate panels when both signals are selected. **Freeze display** pauses the graph independently of the audio. **A/B** measures bin or sample positions, including differences between signals. Click a plot to place the nearest cursor. Add more markers with **+ Marker**, then select any pair to compare or zoom in. **CSV** exports the selected channel's two traces in linear full-scale units.

For A → B, choose the signed difference (B − A), absolute distance, ratio (B / A) or arithmetic mean in the displayed units. Amplitude ratios always use linear values. **Slope** shows each signal’s change in dB per octave and decade, or FS per second for waveforms. For **Bandwidth and Q**, place the markers on the two band edges. Q is their geometric center frequency divided by their separation.

**Spectrogram** displays the latest spectrum at the top. **Waterfall** places the latest spectrum at the front. Both views share the same history and **Time span** control (0.5–60 seconds). Choose Studio, Viridis, Magma, Inferno, Turbo or Gray beside the time slider. Both plots and PNG captures use the selected color map and level range. **Signal** in Waterfall restores the separate input and output colors. The history groups samples by peak for longer spans. Drag the grip below the plots to adjust height or use the arrow keys. **Reset height** restores automatic sizing.

**PNG** saves a high-resolution plot with axes, legend, filter, source, sample rate, measurement settings, marker values and a local timestamp. Freeze the display to capture a specific moment. The image includes the project name and excludes local file paths and stream URLs.

The readings below the spectrum show the strongest visible FFT bin and its peak level for each signal independently. Input and output peaks may occur at different frequencies. Click the heading for an explanation of the units.

Drag the handles below the analyzer to select a frequency band. Use the handles on the left for the level range, the spectrogram color scale or the waveform amplitude interval. Drag the colored segment to pan. **Full range** resets the frequency axis and the arrow resets the level axis. The controls work on frozen plots and preserve Peak Hold. Detached views start with the selected ranges and can be adjusted independently.

The FFT reports one-sided peak amplitude with window gain correction. Choose a window, DC removal, overlap, frequency span and linear or logarithmic axes. **FFT Zoom** increases the actual number of full-rate samples observed, up to 131072 transform points including padding. **Zero Padding** only refines the frequency grid. **Peak Hold** collects per-bin maxima. Select **Measure peaks** to inspect them. Spectrogram cursor levels refer to the current spectrum or the held maxima.

Use **Sweep levels** with a single enabled sweep for a sinusoidal amplitude estimate from √2 times RMS over complete input periods. Slower sweeps reduce transient effects. Increase the sample count for low frequencies. Gaps indicate missing measurements. In waveform view use **Auto T** for sweeps and **Auto Y** or a manual scale. A/B cursors can also measure horizontal amplitude levels.

For the equations behind these plots, see [digital filters](../algorithms/README.md#digital-filters) and [spectrum analysis](../algorithms/README.md#spectrum-analysis).
