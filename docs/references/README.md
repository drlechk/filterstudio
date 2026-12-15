# Technical references

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

Use this index alongside the [algorithms](../algorithms/README.md). Each link leads to the publication, documentation or service cited in the corresponding chapter. The [software credits](../licenses/README.md) list package versions and license identifiers separately.

## Prototypes and frequency transformations

- [SciPy on low-pass to band-pass](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lp2bp.html)
- [SciPy on low-pass to band-stop](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lp2bs.html)
- [Even-order Cauer synthesis and class B/C ladders](https://sedici.unlp.edu.ar/bitstream/handle/10915/1465/Documento_completo.pdf?sequence=1)
- [S. J. Orfanidis, Introduction to Signal Processing, Chapter 13](https://eceweb1.rutgers.edu/~orfanidi/intro2sp/2e/orfanidis-isp2e-1up.pdf)
- [SciPy documentation for `ellipap`](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ellipap.html)
- [T. L. Wu's lecture slides, Chapter 3, pages 12–14](https://www.ntuemc.tw/upload/file/201103081523116f390.pdf)
- [SciPy on Chebyshev II stopband-edge normalization](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.cheb2ap.html)
- [SciPy on Bessel magnitude normalization](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.besselap.html)
- [Stamenkovic et al., section 2.2](https://www.radioeng.cz/fulltexts/2021/21_03_0569_0575.pdf)
- [Linkwitz–Riley](https://www.linkwitzlab.com/crossovers.htm)

## Catalogs, ripple and order selection

- [Zverev's publisher](https://www.wiley-vch.de/en/?isbn=978-0-471-74942-4&option=com_eshop&view=product)
- [Butterworth/Chebyshev LC tables](https://eng.libretexts.org/Courses/Fontys_University_of_Applied_Sciences/Telecommunications/04:_Filters/4.07:_Butterworth_and_Chebyshev_Filters)
- [Analog Devices pole tables](https://www.analog.com/en/resources/app-notes/an-649.html)
- [Winder's filter tables](https://uodiyala.edu.iq/uploads/PDF%20ELIBRARY%20UODIYALA/EL46/Analog_and_Digital_Filter_Design_2E.pdf)
- [Analog Devices, p. 5.24](https://www.analog.com/media/en/training-seminars/design-handbooks/P2%20Ch5_final_PtA.pdf#page=26)
- [Butterworth](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.buttord.html)
- [Chebyshev I](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.cheb1ord.html)
- [Cauer](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ellipord.html)

## Network analysis and numerical stability

- [Michael Steer's two-port relationships](https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/Microwave_and_RF_Design_III_-_Networks_(Steer)/02%3A_Chapter_2/2.7%3A_Scattering_Parameter_Two-Port_Relationships)
- [Julius O. Smith's Butterworth description](https://dsprelated.com/freebooks/filters/Recursive_Digital_Filter_Design.html)
- [Wolfram's documentation of the elliptic rational function](https://resources.wolframcloud.com/FunctionRepository/resources/EllipticRationalR/)
- [Introduction to the characteristic function at Fontys / LibreTexts](https://eng.libretexts.org/Courses/Fontys_University_of_Applied_Sciences/Telecommunications/04%3A_Filters/4.02%3A_Singly_and_Doubly_Terminated_Networks)
- [SciPy on numerical stability of high-order transfer functions](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.butter.html)

## Wave digital filters

- Lech Kolonko, *Einführung in Wellendigitalfilter*, winter semester 2025/26, Table 4, pp. 9–10. The manuscript is supplied separately. The [WDF chapter](../algorithms/README.md#wave-digital-filters) describes how the compact adaptor structures are used.
- [J. O. Smith's frequency-warping derivation](https://www.dsprelated.com/freebooks/filters/Frequency_Warping.html)
- [Smith's WDF adaptor derivation](https://www.dsprelated.com/freebooks/pasp/Adaptors_Wave_Digital_Elements.html)
- [Werner, Smith & Abel, DAFx-15](https://dafx.de/paper-archive/2015/DAFx-15_submission_53.pdf)

## Signal sources

- [Radio Browser catalog](https://www.radio-browser.info/)
- [Radio Browser API](https://api.radio-browser.info/)

## Usage and permissions

These are citations. The Filterstudio license covers the project code. Consult the linked publisher or service for the terms of a specific text, figure, dataset or stream. For the libraries used to generate numerical fixtures, see [reference-data generation](../licenses/README.md#reference-data-generation).
