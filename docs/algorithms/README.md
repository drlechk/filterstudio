# Filter algorithms and equations

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

Follow an analog design from its [prototype](#filter-synthesis) and [tolerance mask](#designing-with-a-tolerance-mask) to its [two-port response](#calculation-model) and [wave digital simulation](#wave-digital-filters). For sampled signals, jump to [IIR and FIR](#digital-filters), [Digital Playground](#digital-playground) or [spectrum analysis](#spectrum-analysis).

[LaTeX formula sheet](equations.tex) · [Worked 5 kHz design in LaTeX](../../public/examples/reports/Butterworth-5kHz-en.tex) · [References](../references/README.md) · [Source map](../implementation/README.md)

Frequency symbols depend on the design step. In the tolerance mask, $f_s$ denotes a stopband edge. In the digital and WDF sections it denotes the sample rate.

## Filter synthesis

| Family | Prototype orders | Parameters and meaning |
| --- | --- | --- |
| Butterworth | 1–100 | Maximally flat passband; for low-pass/high-pass filters, the reference frequency is the −3.0103 dB cutoff. |
| Bessel / Thomson | 1–20 | Maximally flat group delay of the low-pass prototype; half-power normalization, so the reference frequency is the −3.0103 dB cutoff. |
| Legendre / Papoulis (optimum L) | 1–20 | Monotonic magnitude response without ripple, optimized cutoff slope; the reference frequency is the −3.0103 dB cutoff. |
| Linkwitz–Riley | Even orders 2–100 | Squared Butterworth transfer of order n/2; each branch is at −6.0206 dB at the crossover frequency. |
| Chebyshev Type I | 1–100 | Adjustable passband ripple; for low-pass/high-pass filters, the reference frequency is the passband edge. |
| Chebyshev Type II / inverse | Odd orders 1–11 | Monotonic passband; stopband attenuation of 20–80 dB for orders 1/3, 30–80 dB for order 5, 60–80 dB for orders 7/9, and 80 dB for order 11. The reference frequency is the stopband edge at −Rs dB. |
| Cauer / elliptic | 2–19 | Odd orders use the classical elliptic response; even orders offer class B with unequal terminations or class C (default) with equal terminations. Passband ripple 0.001–3 dB; stopband attenuation 20–80 dB for orders 2–6 and 40–80 dB for orders 7–19. |

All seven families support **low-pass, high-pass, band-pass, and band-stop** responses. Frequency and impedance scaling produce component values in henries and farads. The orders listed above refer to the low-pass prototype: a low-pass or high-pass filter has order $n$, while a band-pass or band-stop filter has order $2n$. The number of two-port blocks drawn is not necessarily equal to the filter order.

**Ladder start** in the generator and catalog selects **Shunt First** (a branch to ground) or **Series First** (a branch in the signal path) for every family and response, including tolerance-mask designs. Generate the circuit to apply the selection. The opposite topology uses the dual LC network with the same complex transmission response, swapping series/shunt connections, L/C elements and resonator types. Even-order Chebyshev I and Cauer B also use the reciprocal normalized load termination. The selection is saved as `settings.ladderStart: "shunt" | "series"` and is supported by REST/MCP synthesis. Older projects and omitted API settings retain their original defaults: shunt first for Cauer/Chebyshev II, series first for the other families. Generated circuits carry the chosen topology into the analog and WDF views.

The maximum resulting band-filter order is therefore **200** for Butterworth/Chebyshev I/Linkwitz–Riley, **40** for Bessel/Legendre, **22** for Chebyshev II, and **38** for Cauer. The Cauer solver supports every prototype order from 2 through 19, so **19 is the closest supported order to 20**. Switching families selects the nearest supported order (ties use the lower order) and raises stopband attenuation to that order's minimum when necessary. These limits apply consistently to the editor, tolerance-mask design, project files, REST API and MCP tools. Circuits can contain up to 200 two-port blocks; the editor can zoom out to fit large generated circuits.

### Frequency transformations

For band filters, $f_0$ is the geometric center frequency, and $B$ is the difference between the upper and lower band edges. The edges therefore generally do not lie at $f_0\pm B/2$:

$$
f_0=\sqrt{f_\mathrm{lower}f_\mathrm{upper}},\qquad
B=f_\mathrm{upper}-f_\mathrm{lower},\qquad
f_\mathrm{upper}=\frac{\sqrt{B^2+4f_0^2}+B}{2},\qquad
f_\mathrm{lower}=\frac{f_0^2}{f_\mathrm{upper}}.
$$

For Butterworth, Bessel, and Legendre filters, both band edges correspond to the −3.0103 dB points. For Linkwitz–Riley, both band edges are at −6.0206 dB. For Chebyshev I and Cauer filters, they are the edges at the selected passband ripple. Cauer stopband attenuation is reached within the actual stopband, not at these passband edges. For Chebyshev II, both edges instead mark the stopband boundary at **−Rs dB**: the band-pass passband lies inside those edges, and the band-stop passbands lie outside them, separated by transition regions.

The implementation transforms the impedances and admittances of the LC ladder. A single L or C becomes an LC resonator. An existing Cauer or Chebyshev II resonator is split into two appropriate LC blocks. These blocks can be selected, modified, and connected in the same editor.

With $p=s/(2\pi f_0)$ and $b=B/f_0$, the normalized prototype variable $q$ is replaced by

$$
q_\mathrm{LP}=p,\qquad
q_\mathrm{HP}=\frac{1}{p},\qquad
q_\mathrm{BP}=\frac{p^2+1}{bp},\qquad
q_\mathrm{BS}=\frac{bp}{p^2+1}.
$$

These analog transformations produce geometrically symmetric band edges; see the primary descriptions of the [low-pass to band-pass](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lp2bp.html) and [low-pass to band-stop](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lp2bs.html) transformations.

Band filters require $B/f_0\ge 0.001$ (a relative bandwidth of at least 0.1%). Both band edges must lie between 1 Hz and 1 THz, and the bandwidth must not exceed 1 THz.

### Prototype construction

Even-order Cauer filters offer **class B** (unequal prototype terminations) and **modified class C** (equal terminations, the default). Select the class in the generator or catalog; it is saved as `settings.cauerVariant: "b" | "c"` and supported by REST/MCP and tolerance-mask design. Omitted settings retain class C; odd orders retain the classical elliptic response. A pure even-order elliptic response has finite high-frequency transmission and cannot be realized by this editor's ordinary LC ladder without coupled elements. Both classes shift the highest transmission-zero pair to infinity. Class B preserves the DC attenuation at −Rp dB; class C also shifts the lowest reflection zero to DC; the passband edge remains normalized to Ω = 1. Ripple and minimum stopband attenuation are preserved, while the transition becomes slightly wider. The transformation is described among the [even-order B/C ladder characteristics in this synthesis paper](https://sedici.unlp.edu.ar/bitstream/handle/10915/1465/Documento_completo.pdf?sequence=1). The implementation derives the transformed stable poles and zeros before fitting positive elements. Tolerance-mask design checks the **transformed** stopband edge when choosing the smallest supported order. The modular-angle input uses that same actual edge, θ = asin(1/Ωs). For class B, the automatic normalized load is `(1−ρ)/(1+ρ)` for shunt-first ladders and its reciprocal for series-first ladders, with `ρ = sqrt(1−10^(−Rp/10))`. A manual load overrides this termination and can change the specified response. Order 2 is the all-pole limit of both classes: it has no finite transmission zeros, and Rs specifies the reported stopband edge without changing its components. Independent SciPy reference fixtures validate complex responses for every even order 2–18; regenerate them with `scripts/generate-even-elliptic-reference.py` (C) and `scripts/generate-elliptic-b-reference.py` (B).

Cauer filters are synthesized numerically: an elliptic prototype based on Jacobi functions provides the poles and zeros, then positive LC values are determined by matching the complete complex denominator. Orders up to 7 with ripple at least 0.1 dB use polynomial coefficients. Higher orders and smaller ripples use factored pole evaluations and continuation from a near-all-pole prototype to avoid cancellation in expanded polynomials. The fit also constrains the reflection numerator, which stabilizes synthesis near unity transmission. Small-ripple regression tests use independent SciPy fixtures generated by `scripts/generate-small-ripple-reference.py`. The result is verified at additional passband and stopband frequencies. The elliptic calculations follow [S. J. Orfanidis, Introduction to Signal Processing, Chapter 13](https://eceweb1.rutgers.edu/~orfanidi/intro2sp/2e/orfanidis-isp2e-1up.pdf). The prototype definition matches the [SciPy documentation for `ellipap`](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ellipap.html). LC ladder structures and prototype scaling are described in [T. L. Wu's lecture slides, Chapter 3, pages 12–14](https://www.ntuemc.tw/upload/file/201103081523116f390.pdf). The JavaScript implementation does not require Python or SciPy at runtime. A parameter combination may be rejected if a sufficiently accurate passive realization with positive component values cannot be found in the supported topology. In that case, the app displays an error; it does not substitute another filter family. Stopband attenuation describes the elliptic prototype and, together with order and ripple, determines the transition width.

Chebyshev II uses an inverse-Chebyshev pole/zero prototype with the [stopband-edge normalization documented by SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.cheb2ap.html). A zero-shifting extraction produces shunt capacitors alternating with series parallel-LC resonators and equal source/load terminations. Different zero extraction orders are tried, and the complete complex response is verified independently against the pole factors before accepting positive component values. The supported order and attenuation ranges above are limits of this implementation's transformer-free passive ladder, not theoretical limits of Chebyshev II filters. No Python or SciPy runtime is needed. Unsupported or inaccurate realizations are rejected explicitly. In parameter mode, passband ripple is unused; the transition width follows from order and stopband attenuation.

For even-order Chebyshev I filters, the normalized termination resistances may differ. The appropriate output reference impedance is therefore generated with the filter. Changing the terminations later changes the response.

Bessel and Legendre use positive LC ladders with equal source and load impedances for every supported order, including even orders. In parameter mode they need no ripple or stopband-attenuation setting. Bessel uses the reverse Bessel polynomial with [magnitude normalization](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.besselap.html); its maximally flat group delay applies to the low-pass prototype. Frequency transformations change the group-delay behavior of high-pass and band filters. Legendre means the **Papoulis optimum-L** family derived from Legendre polynomials, as described by [Stamenkovic et al., section 2.2](https://www.radioeng.cz/fulltexts/2021/21_03_0569_0575.pdf), rather than using an ordinary Legendre polynomial directly as the loss function. API/MCP and project files use `"family":"bessel"` or `"family":"legendre"`.

[Linkwitz–Riley](https://www.linkwitzlab.com/crossovers.htm) uses `"family":"linkwitz-riley"` and even prototype orders 2–100. Its transfer is $H(q)=H_{\mathrm{Butterworth},\,n/2}^2(q)$, so $\lvert H(j\Omega)\rvert=\frac{1}{1+\Omega^n}$ and each branch is at −6.0206 dB for $\lvert\Omega\rvert=1$. The full positive LC ladder is synthesized with equal source/load impedances, accounting for loading throughout the circuit. Each project contains **one branch**. Complementary low-pass/high-pass branches with the same order and crossover frequency sum to unit magnitude with equal polarity for LR4/LR8/… and one branch inverted for LR2/LR6/… . This electrical result does not include loudspeaker driver responses or spatial alignment. Band-pass/band-stop designs are frequency transformations of the LR prototype. Parameter mode needs no ripple or attenuation setting; API/MCP requests default to LR4 when order is omitted.

The same generation script extracts all fifty LR ladders at 120-digit precision through n=20 and 500-digit precision above n=20 and verifies their complex responses against independent SciPy `buttap(n/2)` responses squared. Tests also verify crossover polarity, all four transformations, tolerance masks, project round-trips and export formulas.

The Bessel/Legendre prototype data are generated by [`scripts/generate-monotonic-prototypes.py`](../../scripts/generate-monotonic-prototypes.py). Exact rational polynomial construction, spectral factorization at 120 decimal digits, and continued-fraction extraction produce the component values. Every ladder must have positive elements and unit termination. The checked-in data are then frequency/impedance scaled in the browser. Tests compare all 40 prototypes against independent SciPy Bessel responses and numerical quadrature of the defining Legendre integral, including phase and group-delay checks for Bessel. To regenerate the data and fixtures, run this optional development script in a Python environment with `numpy==2.4.6`, `scipy==1.17.1`, and `mpmath==1.3.0`; Python is not required to use, build, or test Filterstudio.

### Numerical accuracy

High-order support is family-specific: Butterworth and Chebyshev I use analytic LC formulas through n=100; Linkwitz–Riley uses the verified high-precision tables through n=100 (even orders only). Bessel/Legendre retain their validated n≤20 tables, Chebyshev II its odd n≤11 ladder and Cauer its n=2–19 solver (even orders use class B or C). Higher orders in those families are rejected consistently by synthesis, project loading and the API. These are implementation limits, not theoretical filter-order limits.

Response plots evaluate the actual two-port cascade with separate binary exponents, including component edits. They never evaluate the expanded global polynomial or substitute the ideal design response. Expanded coefficients are useful for formulas/export, but suffer cancellation when used numerically at high orders; [SciPy also documents this sensitivity](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.butter.html). Tests compare independent complex pole-product references at n=21, 50, 99 and 100, all supported Butterworth/Chebyshev I magnitude responses, all fifty LR prototypes, narrow-band transformations, extreme impedances, n=100 tolerance masks, project round-trips and vector exports. Independent reference fixtures can be regenerated with `scripts/generate-high-order-reference.py`.

## Designing with a tolerance mask

Frequency inputs support **Hz, kHz, MHz, and GHz** for the cutoff/passband edge, both band edges, and the plot's start/end frequencies. Select the unit beside a field; it is shared with the tolerance controls within that filter tab and retained when switching views or tabs. Existing values are converted automatically (for example, $1\,\mathrm{MHz}=1000\,\mathrm{kHz}=0.001\,\mathrm{GHz}$), with no rounding of the stored frequency or change to the filter. Inputs accept decimal points, decimal commas, and scientific notation. Project files, API/MCP requests, and calculations continue to use Hz.

The generator can switch between **Parameters** and **Tolerance mask**. In tolerance mode, sliders specify passband edges $f_p$, stopband edges $f_s$, maximum passband attenuation $A_p$, and minimum stopband attenuation $A_s$. Frequency sliders are logarithmic; adjacent fields accept exact values in Hz, kHz, MHz, or GHz. The boundary lines and circular handles in the plot can also be dragged or moved with the arrow keys. Frequency boundaries cannot cross one another.

In Analog/WDF, IIR and FIR the range sliders below the attenuation and phase plots zoom both frequency axes together. Drag either handle or drag across the full track to select a range. Drag the selection to pan. The ticks mark the mask edges. Use **Shift + Arrow** on a focused handle or frequency boundary for finer steps. **Full range** restores the overview. Zooming leaves the mask specifications and the saved project unchanged.

### Catalog references

The **Catalog design** results tab, beside S-parameters and the tolerance mask, compares the smallest supported prototype orders across all seven families for the same specifications. Response type, frequency edges and units, passband loss, stopband attenuation, and reference impedance can be edited directly in the tab; these inputs share the same draft as the sidebar and tolerance plot. The catalog shows selectable family cards and the selected design's scaling frequency and load impedance. Use **View attenuation response** to inspect the synthesized response, or **Generate circuit** directly in the catalog to construct the scaled circuit. Unavailable candidates are disabled. Expand the calculated prototype to inspect its normalized low-pass ladder (1 rad/s, 1 Ω), normalized element values, load ratio and scaling explanation. Existing tolerance-mask project files remain compatible.

Catalog references now use an **explicit, source-backed registry**. Short codes are stored literally from the source; they are never constructed from filter parameters, interpolated, rounded into existence or extrapolated to other orders. The initial documented subset contains Butterworth orders 2–9 from LibreTexts Table 1; Chebyshev I orders 3, 5 and 7 at 0.1, 0.2, 1 and 3 dB from Table 2; and the explicitly named Zverev examples `CC 03 20 30` and `CC 05 20 30` on pp. 144–145. LibreTexts rows have a source/table/column reference, **no invented B/C short code**. Every entry carries its own evidence URL and location. This is not a complete digitization of Zverev or any other handbook.

A reference appears only when family, prototype order and applicable ripple/reflection/modular-angle parameters match a registered entry within numerical equality tolerances. Cauer matching uses the realized prototype's stopband ratio, not the requested mask edge. Frequency and impedance scaling and band transformations preserve the low-pass prototype reference. Unmatched designs explicitly show **No documented catalog entry is registered** and retain their ordinary synthesis functionality without a catalog number. The evidence identifies the filter prototype; the LC circuit is still numerically synthesized, so physical component comparisons also require matching topology and terminations.
The catalog links to [Zverev's publisher](https://www.wiley-vch.de/en/?isbn=978-0-471-74942-4&option=com_eshop&view=product) (paid book), [Butterworth/Chebyshev LC tables](https://eng.libretexts.org/Courses/Fontys_University_of_Applied_Sciences/Telecommunications/04:_Filters/4.07:_Butterworth_and_Chebyshev_Filters), [Analog Devices pole tables](https://www.analog.com/en/resources/app-notes/an-649.html), and [Winder's filter tables](https://uodiyala.edu.iq/uploads/PDF%20ELIBRARY%20UODIYALA/EL46/Analog_and_Digital_Filter_Design_2E.pdf) (Chebyshev II LC values, p. 72; Cauer poles/zeros, pp. 117–120). Cauer coordinates are explained by [Analog Devices, p. 5.24](https://www.analog.com/media/en/training-seminars/design-handbooks/P2%20Ch5_final_PtA.pdf#page=26). External tables cover selected orders and parameter grids; they do not establish an exact match for every generated design.

### Edge constraints and order selection

By default, the plot shows positive insertion loss in dB, $A(f)=-20\log_{10}\lvert S_{21}(f)\rvert$. The **Attenuation** selector switches between **Logarithmic · dB** and the **linear amplitude loss factor $1/\lvert S_{21}\rvert$**: 0 dB corresponds to a factor of 1, and 20 dB to a factor of 10. Hatched regions are forbidden: the passband must satisfy $A\le A_p$, and the stopband must satisfy $A\ge A_s$. Transition regions are unconstrained. Mask limits, their handles, labels and comparison curves are converted together; dragging a boundary converts back to the dB specification used by the synthesis controls and project files.

The **Frequency axis** selector switches between linear and logarithmic spacing. Independently, the axis can switch to $\Omega=f/f_{\mathrm{ref}}$, where $f_{\mathrm{ref}}$ is the passband edge for low-pass/high-pass filters and the geometric mean of the passband edges for band filters. Normalized frequency supports both spacings. This axis normalization is distinct from the low-pass prototype mapping shown in the **Polynomials** tab.

- Low-pass: $f_p<f_s$; high-pass: $f_s<f_p$.
- Band-pass: $f_{s1}<f_{p1}<f_{p2}<f_{s2}$.
- Band-stop: $f_{p1}<f_{s1}<f_{s2}<f_{p2}$.

For analog designs, order selection follows the conditions for [Butterworth](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.buttord.html), [Chebyshev I](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.cheb1ord.html), and [Cauer](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ellipord.html) filters. For band filters, both passband edges remain fixed, and the stricter transformed stopband edge determines the required prototype order. This finds a suitable realization for the fixed band transformation; it does not further optimize the passband edges to obtain the globally lowest band-stop order. The actual band-filter order is twice the prototype order.

For Butterworth filters, the natural 3 dB frequency or bandwidth is derived from $A_p$, so the specified passband edges actually occur at $A_p$. Chebyshev II derives its stopband frequency or bandwidth from $A_p$ and the selected stopband attenuation. Its theoretical order condition is the same as Chebyshev I; the smallest supported odd order satisfying the mask and the ladder's attenuation limits is selected. Attenuation can be raised to the order's minimum, but the requested mask is never relaxed. A manually overridden load is applied afterward and may cause the actual circuit to violate that mask; the synthesis notes explicitly flag this.

Bessel and Legendre search orders 1–20 in ascending order. Each candidate is scaled so that the specified passband edges occur at $A_p$; its factored pole response must then meet $A_s$ at the stricter transformed stopband edge. The selected half-power frequency or bandwidth is shown below the calculated order. This is a magnitude-mask design; it does not impose a separate group-delay tolerance. Bessel's gentle transition can make narrow masks unrealizable within the supported orders. Such masks are rejected without relaxing their requirements or substituting another family.

Linkwitz–Riley selects the smallest supported even order satisfying $n\ge\frac{\log\!\left((10^{A_s/20}-1)/(10^{A_p/20}-1)\right)}{\log\Omega_s}$. Scaling places the passband edges at $A_p$; the resulting −6 dB crossover frequency or bandwidth is shown below the order.

Supported ranges are 1 Hz to 1 THz, $A_p=0.001\ldots3\,\mathrm{dB}$, $A_s=20\ldots80\,\mathrm{dB}$, Butterworth/Chebyshev I prototype orders 1–100, Bessel/Legendre prototype orders 1–20, even Linkwitz–Riley prototype orders 2–100, odd Chebyshev II prototype orders 1–11, and Cauer prototype orders 2–19. The family-specific attenuation limits in the synthesis table also apply. For Cauer filters, the smallest available suitable order is selected; orders 7 and above use at least 40 dB if necessary. Specifications that cannot be realized are explained and cannot be generated.

The preview is calculated from the synthesized LC circuit. **Compare current circuit** overlays the response of the existing editor network as a dashed line. **Generate circuit** applies the design to the editor and stores the applied tolerance mask in the project. JSON export/import and undo/redo preserve this mask. Changes that have not yet been generated remain a preview and are not saved as the applied design. This feature runs entirely locally in the browser.

The **Tolerance mask and attenuation response** tab also shows the **S₂₁ phase response** below the attenuation plot, in degrees from −180° to +180°. Both plots use the same frequency samples, range, linear/log spacing and optional normalized frequency axis. The circuit comparison appears in both plots. Hover over the phase plot for the design and comparison phase values; undefined phase at transmission zeros and phase wraps leave gaps.

## Calculation model

Components are ideal, linear, time-invariant, and lumped. L and C are lossless; R represents resistive losses. Parasitics, frequency-dependent component models, component tolerance analysis, active filters, and transmission-line effects are not added automatically.

The ABCD (chain) matrix uses the convention

$$
\begin{bmatrix}V_1\\I_1\end{bmatrix}
= M\begin{bmatrix}V_2\\-I_2\end{bmatrix},
\qquad M=M_1M_2\cdots M_N.
$$

Both port currents point into the network, and $N$ is the number of two-port blocks. For a series impedance and a shunt admittance,

$$
M_Z=\begin{bmatrix}1&Z\\0&1\end{bmatrix},
\qquad
M_Y=\begin{bmatrix}1&0\\Y&1\end{bmatrix}.
$$

In the **ABCD matrices** view, each section identifies its component type, circuit label, and series/shunt placement before showing its matrix. The explanation includes the actual stored R, L and/or C values, the impedance $Z(s)$, the admittance $Y(s)=1/Z(s)$ for shunt branches, and the substitution $s=2\pi f_0p$ with numeric SI values. It then shows how the resulting expression enters $B=Z(p)$ or $C=Y(p)$, alongside the evaluated section matrix. LC resonators explicitly distinguish their internal series/parallel connection from the placement of the whole block in the ladder.

The overall cascaded matrix is shown compactly as

$$
M(p)=\begin{bmatrix}A(p)&B(p)\\C(p)&D(p)\end{bmatrix}
=\frac{1}{Q(p)}\begin{bmatrix}P_A(p)&P_B(p)\\P_C(p)&P_D(p)\end{bmatrix}.
$$

Separate formula cards give the common denominator $Q(p)$ and each entry as its numerator divided by $Q(p)$, followed by the expanded numerator polynomial. A and D are dimensionless, B is in ohms, and C is in siemens. Each card has its own LaTeX copy button; the LaTeX file export includes all five definitions. API/MCP analysis exposes the same representation in `latex.abcd`, `latex.abcdDenominator` and `latex.abcdEntries` (keys `A`, `B`, `C`, `D`). The common denominator belongs to the ABCD matrix; the scattering denominator $D(p)$ in the Polynomials tab is separate.

Component values in these derivations retain the full stored numeric precision regardless of the label-rounding setting. The $\approx$ sign marks matrix coefficients shortened to seven significant digits for display; calculations still use the original component values. Subscripts $R_i$, $L_i$ and $C_i$ refer to the section-matrix index in signal-path order. **Copy LaTeX**, the LaTeX file export, and API/MCP analysis (`latex.sections`) include the same value substitutions and derivations.

The **S-parameter magnitude response** and **S-parameter phase response** are displayed one below the other. The phase plot initially shows all four S-parameters (S11, S21, S12 and S22) in degrees from −180° to +180°, with gaps at phase wraps. Each plot has its own trace selection and cursor readouts. Both plots share the frequency range and linear/log frequency axis, and both CSV buttons export all four complex S-parameters as real/imaginary values. The magnitude plot retains its linear/dB controls and selectable dB range.

S-parameters use power waves referenced to real, positive port impedances. The conversion also accounts for different input and output reference impedances. For the reciprocal RLC two-port blocks used here, $S_{12}=S_{21}$; for a lossless LC network, the S-matrix is unitary. These relationships follow [Michael Steer's two-port relationships](https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/Microwave_and_RF_Design_III_-_Networks_(Steer)/02%3A_Chapter_2/2.7%3A_Scattering_Parameter_Two-Port_Relationships).

For source and load resistances $R_1,R_2$, define $\Delta=A R_2+B+C R_1R_2+D R_1$. Transmission and input reflection are

$$
S_{21}=\frac{2\sqrt{R_1R_2}}{\Delta},\qquad
S_{11}=\frac{A R_2+B-C R_1 R_2-D R_1}{\Delta}.
$$

With equal terminations and a through connection ($M=I$), these reduce to $S_{21}=1$ and $S_{11}=0$.

The polynomials use the dimensionless variable

$$
p=\frac{s}{2\pi f_0},\qquad p=j\frac{f}{f_0}.
$$

The scattering matrix is displayed compactly as

$$
S(p)=\frac{1}{D(p)}\begin{bmatrix}N_{11}(p)&N_{12}(p)\\N_{21}(p)&N_{22}(p)\end{bmatrix}.
$$

The four numerator polynomials and the common denominator are listed separately, so long expressions do not crowd the matrix. Each entry is $S_{ij}(p)=N_{ij}(p)/D(p)$; reciprocity gives $N_{12}(p)=N_{21}(p)$. The LaTeX export uses the same notation and includes all five polynomial definitions. API/MCP analysis returns the compact matrix in `latex.s`, the definitions in `latex.numerators` (keys `s11`, `s12`, `s21`, `s22`) and `latex.denominator`.

$f_0$ is the reference frequency set in the project. This normalization reduces scale-related numerical problems for very small or large component values. The polynomials are obtained by algebraically multiplying the individual ABCD matrices using floating-point coefficients; they are not fitted to a plotted curve. Displayed LaTeX coefficients are rounded. The overall polynomials are intended for presentation and LaTeX export. Their coefficients can be numerically ill-conditioned, particularly for narrow-band filters and high orders; direct substitution into the expanded form may then lose substantial accuracy. Simply displaying more decimal places does not resolve this conditioning problem. For numerical verification, use the individual two-port blocks and their component values.

Plots, CSV data, and Touchstone data are therefore calculated from the original cascade of individual RLC two-port blocks. Their impedance and admittance polynomials have low orders. Evaluation scales intermediate values and handles ideal resonances using limits. It continues to use the components actually connected in the circuit and their values.

Common factors may remain in the displayed rational expressions. In particular, Cauer band-stop filters can contain cancellable factors such as $(p^2+1)$: an unreduced numerator or denominator polynomial may therefore have a degree greater than the physical filter order $2n$.

At ideal resonances, individual impedances or ABCD entries may become infinite while the S-parameters have a finite limit. These removable singularities are handled using limits during evaluation. Very large networks and extreme value ratios remain subject to floating-point precision limits.

### Approximation reference in the Polynomials tab

In addition to the S-parameter polynomials, the app shows the approximation function of the selected low-pass prototype: $F_n(\Omega)=\Omega^n$ for Butterworth, the expanded Chebyshev polynomial $T_n(\Omega)$ for Type I, the reciprocal polynomial $1/T_n(1/\Omega)$ for Type II, or the elliptic rational function $R_n(\Omega)$ for Cauer. The desired ideal power response is approximated by $G_{\mathrm{ref}}(\Omega)=\frac{1}{1+\varepsilon^2 F_n^2(\Omega)}$. For Chebyshev II, $\varepsilon=\sqrt{10^{R_s/10}-1}$ and $\lvert\Omega\rvert=1$ marks the stopband edge. The display includes the selected order, ripple factor, and frequency mapping for low-pass, high-pass, band-pass, or band-stop filters. It follows [Julius O. Smith's Butterworth description](https://dsprelated.com/freebooks/filters/Recursive_Digital_Filter_Design.html) and [Wolfram's documentation of the elliptic rational function](https://resources.wolframcloud.com/FunctionRepository/resources/EllipticRationalR/).

For Linkwitz–Riley, the app shows $F_n^2(\Omega)=2\Omega^n+\Omega^{2n}$ with $\varepsilon=1$, the squared Butterworth transfer relationship, and the −6.0206 dB normalization.

For Bessel and Legendre, the app expands the **squared** characteristic $F_n^2(\Omega)$ with $\varepsilon=1$. Bessel shows $Q_n(\Omega^2)=\left|\frac{\theta_n(j\alpha_n\Omega)}{\theta_n(0)}\right|^2-1$, the reverse Bessel polynomial definition, and its half-power scaling $\alpha_n$. Legendre shows the optimum-L loss polynomial $L_n(\Omega^2)$. Both have unit loss polynomial at $\lvert\Omega\rvert=1$, hence half transmitted power. Expanded high-order coefficients are a formula display; numerical evaluation uses pole factors or the actual LC cascade to avoid cancellation.

The approximation reference follows the settings of the generated or loaded project. Changes in the generator are applied only when **Generate circuit** is selected. If component values, connections, or port impedances differ, the approximation is explicitly labeled as a design reference. The $D(p)$ and $N_{ij}(p)$ expressions below it continue to describe the actual connected circuit. All reference formulas can be copied as LaTeX and are included in the LaTeX export.

The tab also shows the **characteristic function of the current circuit** as an expanded rational expression: $\Psi(p)=\frac{S_{11}(p)}{S_{21}(p)}=\frac{N_{11}(p)}{N_{21}(p)}$. The common S-parameter denominator $D(p)$ cancels. For a lossless LC circuit, the frequency-axis relationships are $\lvert S_{21}(jx)\rvert^2=\frac{1}{1+\lvert\Psi(jx)\rvert^2}$ and $A(f)=10\log_{10}\!\left(1+\lvert\Psi(jf/f_0)\rvert^2\right)$ in dB. This definition follows the [introduction to the characteristic function at Fontys / LibreTexts](https://eng.libretexts.org/Courses/Fontys_University_of_Applied_Sciences/Telecommunications/04%3A_Filters/4.02%3A_Singly_and_Doubly_Terminated_Networks). For the selected prototype, $\lvert\Psi_{\mathrm{ref}}(jx)\rvert^2=\varepsilon^2 F_n^2(\Omega(x))$; $\Psi$ also contains phase information, whereas $F_n$ is the real approximation function. Component and termination changes update $\Psi$ immediately. The lossless power relationship is explicitly not applied when resistors are present. All these formulas are available as LaTeX and included in the export.

## Wave digital filters

Select **WDF** next to **Circuit / Live** to convert the current connected analog ladder into a wave digital filter. R, L, C, both LC resonator types, the resistive voltage source R1, and the load R2 are included. The **sample rate** accepts Hz, kHz, MHz, or GHz; its initial value is the larger of 48 kHz and twenty times the analog upper band edge/reference frequency.

Switch between **Adaptors** and **Signal-flow graph** in the canvas toolbar. The signal-flow view uses the compact structures in Table 4 (pp. 9–10) of Lech Kolonko, *Einführung in Wellendigitalfilter*, winter semester 2025/26 (reference manuscript supplied separately as `wdf-intro.pdf`). Shared sums/differences reduce an adapted three-port adaptor to **one gamma multiplier**, and a general three-port adaptor to **two**. The largest dependent coefficient is eliminated to retain tiny independent coefficients explicitly. The four adaptor diagrams retain the reference's central signal path and symmetric branches, with compact symbol spacing and readable mathematical labels.

Both WDF representations default to **Ladder layout**: source to load from left to right, with left/top/right ports on the main adaptors. LC resonators have a second adaptor above the main chain, with the reactive elements connected on its left and right. Changing the root preserves this physical placement and its external connections. **Tree layout** instead places the adapted port on the left and the child ports on the right. In the adaptor-block view, both layouts show **S1, S2, …** or **P1, P2, …** directly inside the blocks, together with the series/parallel adaptor type. Numbering follows the analog ladder with separate counters for each type, includes resonator adaptors, and remains stable when the root changes. The root is highlighted and labelled.

Signal paths are routed orthogonally on separate tracks. Shared branches have junction dots; unrelated crossings have bridges and no junctions. Adaptor internals are rotated or mirrored to face their physical ports, with aligned entry/exit leads and few bends. The source's incident and reflected wave lanes are arranged to avoid crossing inside the adjacent adaptor. Reactive blocks and the spaces between signal-flow nodes are compact. In the adaptor-block ladder, the two wave lines are spaced farther apart for readability. The signal-flow tree initially focuses on the root; **Whole graph** fits the complete filter and **Selected adaptor** zooms to the current selection. Switching representation changes only the view. Detaching, reloading and docking back retain the representation; plots stay separate.

Choose any series or parallel adaptor as the **root element**, including adaptors inside resonators. Select an adaptor to inspect its port resistances, coefficients and scattering matrix; **Set as root**, the root dropdown, or a double-click changes the root. Every other adaptor is matched at the port facing the root. Both representations mark that reflection-free port with a **T on its outgoing b-wave lead**, together with `*` on the port label. The adaptor blocks omit the redundant reflection-coefficient equation. The root has no imposed matching condition; its ports may still be matched by coincidence. Sample-rate, component and root changes regenerate the WDF.

Inside each signal-flow adaptor, the independent coefficients are named $\gamma_1$, or $\gamma_1$ and $\gamma_2$ when two multipliers are needed. Only these values appear at the bottom of the block; dependent coefficients are derived from them. The multiplier labels retain their signs, for example $-\gamma_1$, while the block footer states the value of $\gamma_1$. Hover for numerical values or select the adaptor for the complete port table. **This local coefficient numbering differs from port numbering:** the inspector, port formulas and JSON export use the actual port indices. For those port coefficients, $\gamma_i=\frac{2R_i}{\sum_k R_k}$ for series adaptors and $\gamma_i=\frac{2/R_i}{\sum_k 1/R_k}$ for parallel adaptors. A matched port has $\gamma_p=1$ and port reflection $\rho_p=S_{pp}=0$. The export's `coefficient` field and `coefficientConvention` describe these port coefficients.

Every sign inversion has its own labelled **−1 multiplier**, including series-port polarity conversions and the inductor's sign change. Multipliers are labelled circles; summing junctions contain **+**. Capacitors use a square $z^{-1}$ delay element, and inductors use the same delay followed by a separate −1 multiplier. In the signal-flow graph, matched resistive sources and resistors use the same semicircular termination symbol for their wave connections. In the adaptor-block view, their reflection-free connections use the same T marking as adapted adaptor ports, in both ladder and tree layouts; this includes the source and load. The source emits $V_s[n]$ and absorbs the returning wave; matched resistors reflect zero. The load's incident wave is multiplied by ½ to obtain $V_{\mathrm{out}}[n]$.

### Wave variables and prewarping

The voltage-wave convention is $a=v+Ri$, $b=v-Ri$. Capacitors use $R=\frac{1}{2f_sC}$ and reflection $z^{-1}$; inductors use $R=2f_sL$ and reflection $-z^{-1}$. Series adaptors retain their voltage orientations when rerooted (the port marked `−` has $\sigma=-1$). The two-pass sample processor in `src/lib/wdf-processor.ts` takes source voltage and returns load voltage. By default this is a bilinear discretization **without prewarping**: analog components are preserved, and analog frequency $f_a$ maps to $f_d=\frac{f_s}{\pi}\arctan\!\left(\frac{\pi f_a}{f_s}\right)$. The analysis tabs below the diagram continue to describe the analog filter.

Enable **Prewarping** in the WDF controls to compensate at a selectable **Match frequency** $f_p$, with $0<f_p<f_s/2$. It initially uses the analog reference frequency if below Nyquist, otherwise $f_s/4$. All inductors and capacitors, including both parts of LC resonators, are scaled for the WDF realization by

$$
k=\frac{\pi f_p/f_s}{\tan(\pi f_p/f_s)},\qquad L_{\mathrm{WDF}}=kL,\qquad C_{\mathrm{WDF}}=kC.
$$

Resistors, port terminations and the original analog circuit remain unchanged. **Prewarped component values** shows original and corrected L/C values and the resulting port resistances. Adaptors, signal-flow graphs, numerical difference equations, the sample processor, plots and exports all use the corrected realization. Relative to the original analog circuit the mapping becomes $s=2f_sk(1-z^{-1})/(1+z^{-1})$, giving $f_d=(f_s/\pi)\arctan(\pi f_a/(kf_s))$. Magnitude and phase match at $f_p$; this is a single-frequency correction, so both band edges cannot generally be matched simultaneously. The sample-rate input enforces Nyquist for the active match frequency; lower the match frequency or disable prewarping before reducing the sample rate further. This follows [J. O. Smith's frequency-warping derivation](https://www.dsprelated.com/freebooks/filters/Frequency_Warping.html).

### Difference equations

Below either WDF representation, **Symbolic difference equation · Vout / Vₛ** shows the input/output recurrence for zero initial states. $V_s$ is the source voltage before $R_1$, and $V_{\mathrm{out}}$ is the voltage across $R_2$. Independent adaptor coefficients use names such as $\gamma_{1,\mathrm{S1}}$, $\gamma_{2,\mathrm{S1}}$ and $\gamma_{1,\mathrm{P2}}$, matching the signal-flow blocks. Repeated expressions are grouped as $\kappa_i$; longer expressions use factored polynomial groups in the delay operator $q=z^{-1}$. All group definitions are included in the copied LaTeX. In general, the recurrence has the form

$$
V_{\mathrm{out}}[n]
=-\sum_{k=1}^{N}\frac{d_k}{d_0}V_{\mathrm{out}}[n-k]
+\sum_{k=0}^{N}\frac{b_k}{d_0}V_s[n-k],
\qquad d_k=[q^k]D(q),\quad b_k=[q^k]B(q).
$$

Here $B(q)$ and $D(q)$ are the WDF transfer numerator and denominator, and $[q^k]$ extracts the coefficient of $q^k$. Shared factors $(1-q)$ and $(1+q)$ are cancelled algebraically before forming the recurrence, including redundant delay factors in Cauer circuits. These WDF polynomials are separate from the analog polynomials in the results tabs.

**Difference equation with numerical values** substitutes the current coefficients and follows the project's **Rounding → Display** setting: 1–15 significant digits or full available precision. Rounding is applied after deriving and normalizing the equation. Identical taps share their multiplier in the displayed expression. Both equation cards provide **Show LaTeX code** and **Copy LaTeX** controls. Changes to components, sample rate, prewarping or root update the equations; rerooting changes the adaptor coefficients while preserving the input/output response.

`src/lib/wdf-signal-flow.ts` evaluates the same compact operations that are drawn, with simultaneous delay-state updates. Tests compare its scattering columns and sample-by-sample output with the independent matrix/tree processor. Difference-equation tests compare the recurrence against that executable graph across filter families, both ladder starts, root changes, resonators and multiple sample rates, including a filter with 200 delays.

Sample rate, preferred root and optional match frequency are saved in the project field `wdf: { sampleRate, rootId, prewarpFrequency }` (frequencies in Hz; omitting `prewarpFrequency` disables prewarping), including undo/redo and API project round-trips. Older project files remain compatible. If a saved root no longer exists after editing the circuit, the first ladder adaptor becomes the effective root and the view explains the fallback. **Export WDF** downloads a JSON model containing the full-precision port resistances, coefficients, orientation signs, scattering matrices, connection tree and wave conventions. The model also includes `componentScale` and, when enabled, `prewarpFrequency`; reactive elements contain corrected `value` and original `analogValue`. Port indices in this export are zero-based. The implementation follows [Smith's WDF adaptor derivation](https://www.dsprelated.com/freebooks/pasp/Adaptors_Wave_Digital_Elements.html) and the series/parallel connection conventions in [Werner, Smith & Abel, DAFx-15](https://dafx.de/paper-archive/2015/DAFx-15_submission_53.pdf).

In its own panel below the adaptor diagram, **WDF transfer function and analog reference** compares both magnitude and phase at the same physical frequencies. The solid WDF trace uses the exact bilinear frequency mapping (no finite impulse-response truncation); the dashed analog trace uses the original frequency. Both use the analog plots' power-wave normalization $S_{21}=2\sqrt{\frac{R_1}{R_2}}\,\frac{V_{\mathrm{out}}}{V_s}$. Frequency-axis scaling, magnitude scaling, and the dB display range are shared with the analog view. Each plot supports trace visibility, cursor readouts, and a CSV export containing both complex responses, amplitudes, dB values, phases, and the sample rate; an additional `prewarp_frequency_Hz` column records the match frequency when prewarping is enabled. The WDF frequency range is independent of the analog sweep and automatically bounded by $f_s/2$; **Up to Nyquist** shows the full positive digital band (including DC with a linear axis). The exact Nyquist limit is included, and phase is omitted at transmission zeros. The prewarping match frequency is included explicitly when enabled. Reference frequency, band edges, and LC resonances are sampled at both their analog and digitally mapped positions.

## Digital filters

[Digital design and response evaluation](../../src/lib/digital.ts) use $q=z^{-1}$. On the unit circle, $q=\exp(-j2\pi f/f_s)$.

### IIR sections

The Butterworth design stores five real coefficients per normalized second-order section. Multiplying the section responses gives the cascade response.

$$
H(z)=\prod_i\frac{b_{0,i}+b_{1,i}q+b_{2,i}q^2}{1+a_{1,i}q+a_{2,i}q^2}.
$$

For one section, the feedback terms enter with a minus sign.

$$
y[n]=\sum_{k=0}^2 b_k x[n-k]-\sum_{k=1}^2 a_k y[n-k].
$$

The design checks $|a_2|<1$ and $|a_1|<1+a_2$ after division by $a_0$. Keeping the sections separate avoids expanding a high-order denominator for response evaluation.

### Windowed FIR design

For odd tap count $N$, let $m=(N-1)/2$ and $r=n-m$. The low-pass kernel at cutoff $f_c$ is

$$
g_{f_c}(r)=
\begin{cases}
2f_c/f_s & r=0,\\
\sin(2\pi f_c r/f_s)/(\pi r) & r\ne 0.
\end{cases}
$$

Subtract the lower cutoff kernel from the upper one for a band-pass. Subtract the low-pass or band-pass kernel from the centered unit impulse for a high-pass or band-stop. Multiply by a Hann, Hamming or Blackman window to obtain $t[n]$.

$$
G=\sum_{n=0}^{N-1} t[n]\cos(2\pi f_{\rm ref}(n-m)/f_s),\qquad
h[n]=t[n]/G,\qquad H(z)=\sum_{n=0}^{N-1} h[n]q^n.
$$

The reference is DC for low-pass and band-stop, Nyquist for high-pass and the arithmetic midpoint of the two cutoffs for band-pass. If $G<10^{-10}$ the design requests more taps.

## Digital Playground

[Graph analysis](../../src/lib/playground-analysis.ts) treats each unit delay as a state. For input $u$, state vector $x$ and output $y$, the zero-state transfer follows directly from

$$
x[n+1]=Ax[n]+Bu[n],\qquad y[n]=Cx[n]+Du[n],
$$

$$
H(z)=D+qC(I-qA)^{-1}B.
$$

Projection onto the reachable subspace and a second pass on the transposed system remove unreachable and unobservable states. The Faddeev–LeVerrier recurrence computes the coefficients of $\det(I-qA)$ for the reduced system.

**Try a one-pole smoother.** Multiply the input by $1/4$. Add the output delayed by one sample and multiplied by $3/4$. The impulse response starts at $0.25$ and each following sample is three quarters of its predecessor.

$$
H(z)=\frac{1/4}{1-(3/4)q},\qquad h[n]=\tfrac14(\tfrac34)^n,\quad n\ge 0.
$$

The pole lies at $z=0.75$ and the DC gain is one. Check both in the [Playground](../simulation/README.md#digital-playground).

## Spectrum analysis

[The analyzer](../../src/simulator/analysis.ts) windows $N$ samples and pads to an FFT length $M$. Set $\mu$ to the frame mean when DC removal is enabled and to zero otherwise. The one-sided peak amplitude at $f_k=k f_s/M$ is

$$
A_k=\frac{c_k}{\sum_{n=0}^{N-1}w[n]}
\left|\sum_{n=0}^{N-1}w[n]\,(x[n]-\mu)e^{-j2\pi kn/M}\right|.
$$

Here $c_k=1$ at DC and Nyquist and $c_k=2$ at interior bins. For a positive amplitude in full-scale units the level is $20\log_{10} A_k$ dBFS. The spectrogram and waterfall show successive frames. A rising sweep traces a ramp on a linear frequency axis. Compare its level before and after the filter at the same time and frequency. See [measuring signals](../simulation/README.md#measuring-signals) for the controls.
