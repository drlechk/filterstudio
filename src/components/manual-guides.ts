import type { Translator } from '../lib/preferences';

export type Experiment = { title: string; steps: string[]; result: string };
export type Illustration = [name: string, caption: string];
export type Guide = { figures?: Illustration[]; experiment?: Experiment; related?: string[] };

export function guides(t: Translator): Record<string, Guide> {
  return {
    start: {
      figures: [
        [
          'meters',
          t(
            'Bei 1 kHz liegt der Ausgang rund 3 dB unter dem Eingang. Die Anzeigen funktionieren auch bei stummem Lautsprecher.',
            'At 1 kHz the output is about 3 dB below the input. The meters also work with the speaker muted.',
          ),
        ],
      ],
      related: ['playback', 'glossary'],
    },
    projects: {
      figures: [
        [
          'analog',
          t(
            'Links wählst du den Entwurf, rechts bearbeitest du die Schaltung. Darunter folgen die Ergebnisse für das aktive Projekt.',
            'Choose the design on the left and edit the circuit on the right. The results below belong to the active project.',
          ),
        ],
      ],
      experiment: {
        title: t('Zwei Varianten sichern', 'Keep two versions of a design'),
        steps: [
          t(
            'Benenne den aktiven Tab in „Original“ um. Wähle Exportieren → Projekt speichern.',
            'Rename the active tab “Original”. Choose Export → Save project.',
          ),
          t(
            'Lade dieselbe JSON-Datei mit Öffnen. Nenne den neuen Tab „Variante“ und ändere nur hier ein Bauteil.',
            'Use Open to load the same JSON file. Rename the new tab “Variant” and change one component there.',
          ),
          t(
            'Wechsle zurück zum Original und prüfe den Wert. Speichere die Variante unter ihrem eigenen Namen.',
            'Switch back to the original and inspect the value. Save the variant under its own name.',
          ),
        ],
        result: t(
          'Beide Tabs bleiben unabhängig. Nach einem Neuladen kannst du beide Stände über ihre Dateien wiederherstellen.',
          'Each tab is independent. You can reopen both files after a reload.',
        ),
      },
      related: ['examples', 'export'],
    },
    examples: {
      figures: [
        [
          'bandpass',
          t(
            'Das Chebyshev-Beispiel hat vier LC-Zweige. Jeder Resonator trägt zwei reaktive Bauteile zur achten Ordnung bei.',
            'The Chebyshev example has four LC sections. Each resonator contributes two reactive components to the eighth-order filter.',
          ),
        ],
      ],
      experiment: {
        title: t('Die Bandgrenzen aus der Mittenfrequenz bestimmen', 'Find the edges from the center frequency'),
        steps: [
          t(
            'Öffne Chebyshev-Bandpass. Lies die Mittenfrequenz 1 MHz und die Bandbreite 500 kHz im Generator ab.',
            'Open the Chebyshev band-pass. Check the center frequency of 1 MHz and bandwidth of 500 kHz in the generator.',
          ),
          t(
            'Zeige unter S-Parameter nur S₂₁ an. Wähle die dB-Ansicht für das Durchlassband und fahre mit der Maus auf beiden Seiten bis zur Grenze der Welligkeit von 0,5 dB.',
            'Show only S₂₁ under S-parameters. Select the passband dB range and hover on each outer slope at the 0.5 dB ripple limit.',
          ),
          t(
            'Dividiere die Frequenzen in Hz durch 1000. Bilde ihre Differenz und die Quadratwurzel aus ihrem Produkt.',
            'Convert the frequencies from Hz to kHz. Calculate their difference and the square root of their product.',
          ),
        ],
        result: t(
          'Die Grenzen liegen bei etwa 780,8 und 1280,8 kHz. Ihre Differenz ist 500 kHz, ihr geometrisches Mittel 1000 kHz. Auf der logarithmischen Achse liegen sie symmetrisch.',
          'The edges are about 780.8 and 1280.8 kHz. Their difference is 500 kHz and their geometric mean is 1000 kHz. They are symmetric on a logarithmic axis.',
        ),
      },
      related: ['families', 'analysis'],
    },
    composer: {
      figures: [
        [
          'circuit',
          t(
            'Der voreingestellte Tiefpass beginnt mit L1 in Serie. C2 bildet den ersten Querzweig zur gemeinsamen Masse.',
            'The default low-pass starts with L1 in series. C2 forms the first shunt to the common ground.',
          ),
        ],
      ],
      experiment: {
        title: t('Einen Tiefpass von Hand überprüfen', 'Check a low-pass by hand'),
        steps: [
          t(
            'Öffne in einem neuen Tab Analog · WDF. Wähle Butterworth, Tiefpass und Parameter. Stelle die Ordnung auf 1.',
            'Open Analog · WDF in a new tab. Select Butterworth, Low-pass and Parameters. Set the order to 1.',
          ),
          t(
            'Wähle 1 kHz, Serienbeginn, 50 Ω Quellimpedanz und automatischen Lastabschluss. Erzeuge die Schaltung.',
            'Choose 1 kHz, Series First, a 50 Ω source and Automatic load. Generate the circuit.',
          ),
          t(
            'Öffne die Bauteilliste. Vergleiche L1 mit L = R/(π f₀). Lies bei 1 kHz den Betrag von S₂₁ ab.',
            'Open Component list. Compare L1 with L = R/(π f₀). Read the magnitude of S₂₁ at 1 kHz.',
          ),
        ],
        result: t(
          'Du erhältst 15,92 mH und etwa −3,01 dB. Bei 2 kHz sinkt der Betrag auf rund −6,99 dB.',
          'Expect 15.92 mH and about −3.01 dB. At 2 kHz the magnitude falls to about −6.99 dB.',
        ),
      },
      related: ['mask', 'circuit', 'wdf'],
    },
    families: {
      experiment: {
        title: t('Ordnung und Welligkeit getrennt vergleichen', 'Compare order and ripple separately'),
        steps: [
          t(
            'Erzeuge zwei Butterworth-Tiefpässe mit 1 kHz und 50 Ω in getrennten Tabs. Wähle die Ordnungen 3 und 5.',
            'Generate two 1 kHz, 50 Ω Butterworth low-pass filters in separate tabs. Use orders 3 and 5.',
          ),
          t(
            'Lies S₂₁ jeweils bei 1 und 2 kHz ab. Stelle für beide Diagramme denselben dB-Bereich ein.',
            'Read S₂₁ at 1 and 2 kHz for both designs. Use the same dB range on both plots.',
          ),
          t(
            'Erzeuge in einem dritten Tab Chebyshev I mit Ordnung 5 und 0,5 dB Welligkeit. Vergrößere das Durchlassband.',
            'In a third tab, generate Chebyshev I with order 5 and 0.5 dB ripple. Zoom into the passband.',
          ),
        ],
        result: t(
          'Bei 2 kHz erreichen die Butterworth-Filter ungefähr −18,13 und −30,11 dB. Beide liegen bei 1 kHz bei −3,01 dB. Chebyshev I hat dort seine Welligkeitsgrenze bei −0,5 dB.',
          'At 2 kHz the Butterworth filters reach about −18.13 and −30.11 dB. Both reach −3.01 dB at 1 kHz. Chebyshev I reaches its ripple limit of −0.5 dB there.',
        ),
      },
      related: ['mask', 'analysis'],
    },
    mask: {
      figures: [
        [
          'mask',
          t(
            'Die schraffierten Flächen sind gesperrt. Die Vorschau berührt links bei 1 kHz die Grenze und verläuft rechts bei 2 kHz oberhalb von 40 dB.',
            'Hatching marks forbidden regions. The preview touches the limit at 1 kHz and reaches more than 40 dB at 2 kHz.',
          ),
        ],
      ],
      experiment: {
        title: t('Die kleinste Butterworth-Ordnung finden', 'Find the minimum Butterworth order'),
        steps: [
          t(
            'Wähle beim analogen Butterworth-Tiefpass Toleranzmaske. Setze die Durchlassgrenze auf 1 kHz und die Sperrgrenze auf 2 kHz.',
            'Select Tolerance mask for an analog Butterworth low-pass. Set the passband edge to 1 kHz and the stopband edge to 2 kHz.',
          ),
          t(
            'Trage 0,5 dB als maximalen Verlust und 40 dB als minimale Sperrdämpfung ein. Lies die Ordnung und die abgeleitete Frequenz ab.',
            'Enter 0.5 dB maximum loss and 40 dB minimum rejection. Read the order and the derived frequency.',
          ),
          t(
            'Vergleiche die Familien im Katalog. Kehre zu Butterworth zurück, erzeuge die Schaltung und vergleiche die berechnete Kurve mit der Maske.',
            'Compare families in Catalog design. Return to Butterworth, generate the circuit and compare its response with the mask.',
          ),
        ],
        result: t(
          'Die kleinste Ordnung ist 9. Die −3-dB-Frequenz liegt bei etwa 1,124 kHz. Bei 1 kHz sind erst 0,5 dB Verlust erlaubt.',
          'The minimum order is 9. The −3 dB frequency is about 1.124 kHz because only 0.5 dB of loss is allowed at 1 kHz.',
        ),
      },
      related: ['composer', 'digital'],
    },
    circuit: {
      figures: [
        [
          'edit',
          t(
            'Ein Klick auf L1 öffnet den Inspektor unter der Schaltung. Kontrolliere Zahlenwert, Einheit und Einbauart gemeinsam.',
            'Select L1 to open the inspector below the circuit. Check the number, unit and connection together.',
          ),
        ],
      ],
      experiment: {
        title: t(
          'Die Grenzfrequenz durch einen Bauteilwechsel halbieren',
          'Halve the cutoff by changing one component',
        ),
        steps: [
          t(
            'Beginne mit dem Tiefpass erster Ordnung aus dem Kapitel zum analogen Entwurf. Klicke auf die einzige Spule.',
            'Start with the first-order low-pass from the analog design chapter. Select its only inductor.',
          ),
          t(
            'Wähle mH und setze den Wert auf 31,83. Bestätige mit Enter. Lass die Generatorfelder unverändert.',
            'Select mH, enter 31.83 and press Enter. Leave the generator fields unchanged.',
          ),
          t(
            'Suche den −3-dB-Punkt in der S₂₁-Kurve. Wähle Rückgängig und beobachte, wie der Punkt zurückwandert.',
            'Find the −3 dB point on S₂₁. Choose Undo and watch the point move back.',
          ),
        ],
        result: t(
          'Die doppelte Induktivität verschiebt die Grenze von 1 kHz auf etwa 500 Hz. Erneutes Generieren würde deine manuelle Änderung ersetzen.',
          'Doubling the inductance moves the edge from 1 kHz to about 500 Hz. Regenerating the circuit would replace the manual edit.',
        ),
      },
      related: ['composer', 'analysis'],
    },
    analysis: {
      figures: [
        [
          'response',
          t(
            'Bei 1 kHz schneiden sich Durchlass und Reflexion des verlustlosen Butterworth-Tiefpasses bei rund −3 dB.',
            'Transmission and reflection of the lossless Butterworth low-pass intersect near −3 dB at 1 kHz.',
          ),
        ],
      ],
      experiment: {
        title: t('Die Leistungsbilanz überprüfen', 'Check the power balance'),
        steps: [
          t(
            'Lass beim voreingestellten Tiefpass nur S₂₁ und S₁₁ sichtbar. Stelle den Betrag auf die lineare Skala.',
            'On the default low-pass, leave S₂₁ and S₁₁ visible. Select the linear magnitude scale.',
          ),
          t(
            'Lies die beiden Werte bei 1 kHz ab. Quadriere beide Beträge und addiere die Ergebnisse.',
            'Read both values at 1 kHz. Square both magnitudes and add the results.',
          ),
          t(
            'Wiederhole den Versuch bei 2 kHz. Öffne anschließend ABCD-Matrizen und verfolge die Faktoren von L1 bis L5.',
            'Repeat at 2 kHz. Open ABCD matrices and follow the factors from L1 to L5.',
          ),
        ],
        result: t(
          'Bei 1 kHz ergeben zweimal 0,707² zusammen ungefähr 1. Bei 2 kHz wird fast die gesamte Leistung reflektiert. Die Summe bleibt beim idealen LC-Netzwerk eins.',
          'At 1 kHz, twice 0.707² is approximately 1. At 2 kHz nearly all power is reflected. The sum stays at one for this ideal LC network.',
        ),
      },
      related: ['circuit', 'wdf', 'formats'],
    },
    wdf: {
      figures: [
        [
          'wdf',
          t(
            'Vom analogen Leiter zum WDF. Wähle einen Adaptor, um die zugehörigen Tore zu prüfen.',
            'From the analog ladder to a WDF. Select an adaptor to inspect its ports.',
          ),
        ],
        [
          'adaptor',
          t(
            'Der Inspektor ordnet jedem Tor den Widerstand und die Koeffizienten zu. Rechts steht die Streumatrix.',
            'The inspector pairs each port with its resistance and coefficients. The scattering matrix is on the right.',
          ),
        ],
        [
          'mapping',
          t(
            'Bei 48 kHz Abtastrate wird 1 kHz ohne Vorverzerrung auf etwa 998,58 Hz abgebildet.',
            'At a sample rate of 48 kHz, 1 kHz maps to about 998.58 Hz without prewarping.',
          ),
        ],
      ],
      experiment: {
        title: t('Die analoge und digitale Grenzfrequenz zur Deckung bringen', 'Match the analog and digital cutoffs'),
        steps: [
          t(
            'Öffne beim voreingestellten 1-kHz-Tiefpass WDF. Wähle 48 kHz Abtastrate und schalte die Vorverzerrung aus.',
            'Open WDF for the default 1 kHz low-pass. Set the rate to 48 kHz and turn off Prewarping.',
          ),
          t(
            'Vergleiche im WDF-Frequenzgang die beiden Frequenzangaben. Aktiviere die Vorverzerrung und setze die Abgleichfrequenz auf 1 kHz.',
            'Compare the two frequency labels in the WDF response. Enable Prewarping and set Match frequency to 1 kHz.',
          ),
          t(
            'Prüfe die korrigierten L- und C-Werte. Öffne den Signalflussgraphen und verfolge eine Verzögerung bis zu ihrem Adaptor. Wechsle dann zurück zur Schaltung.',
            'Inspect the corrected L and C values. Open the signal-flow graph and trace one delay to its adaptor. Return to Circuit.',
          ),
        ],
        result: t(
          'Die beiden Kurven stimmen nun bei 1 kHz überein. Weiter oben bleibt die Frequenzverzerrung sichtbar. Die ursprüngliche analoge Bauteilliste bleibt erhalten.',
          'The two curves now agree at 1 kHz. Warping remains visible at higher frequencies. The original analog component list is preserved.',
        ),
      },
      related: ['analysis', 'playback', 'sweep'],
    },
    digital: {
      figures: [
        [
          'iir',
          t(
            'IIR vierter Ordnung mit zwei Biquads. Der markierte Block bestimmt, welche Koeffizienten im Signalfluss stehen.',
            'A fourth-order IIR with two biquads. The selected block determines which coefficients appear in the signal flow.',
          ),
        ],
        [
          'fir',
          t(
            'Beim FIR-Tiefpass sind die mittleren Verzögerungsglieder abgekürzt. Unter Koeffizienten stehen alle Gewichte.',
            'The FIR low-pass omits the middle delays from the drawing. Coefficients lists every weight.',
          ),
        ],
      ],
      experiment: {
        title: t('Live-Abstimmung bei 2 und 4 kHz vergleichen', 'Compare live tuning at 2 and 4 kHz'),
        steps: [
          t(
            'Wähle IIR, Tiefpass, 48 kHz, Ordnung 4 und 2000 Hz. Öffne Biquads · H(z) und wähle die erste Stufe.',
            'Choose IIR, Low-pass, 48 kHz, order 4 and 2000 Hz. Open Biquads · H(z) and select the first stage.',
          ),
          t(
            'Aktiviere Live-Abstimmung. Gib 4000 Hz ein. Vergleiche die Kreuze im Polbild und den Wert b₀ in der ersten Koeffizientenzeile.',
            'Enable Live tuning and enter 4000 Hz. Compare the crosses on the pole plot and b₀ in the first coefficient row.',
          ),
          t(
            'Schalte die Abstimmung aus. Wechsle zu FIR mit Hamming und 129 Taps. Öffne Impulsantwort. Wiederhole die Änderung von 2 auf 4 kHz und prüfe h[64].',
            'Turn tuning off. Switch to FIR with Hamming and 129 taps. Open Impulse response. Repeat the change from 2 to 4 kHz and inspect h[64].',
          ),
        ],
        result: t(
          'Beim IIR steigt b₀ der ersten Stufe von etwa 0,01375 auf 0,04582. Die Pole wandern, die Tiefpass-Nullstellen bleiben bei −1. Beim FIR verdoppelt sich das mittlere Gewicht ungefähr. Die Fensterform und die Laufzeit von 64 Samples bleiben gleich.',
          'IIR stage one changes b₀ from about 0.01375 to 0.04582. The poles move while the low-pass zeros stay at −1. The middle FIR weight roughly doubles. The window shape and delay of 64 samples stay the same.',
        ),
      },
      related: ['feedback', 'playback'],
    },
    playground: {
      figures: [
        [
          'average',
          t(
            'Der obere Weg liefert den aktuellen Wert, der untere den vorherigen. Nach dem Addierer wird durch zwei geteilt.',
            'The upper path carries the current value and the lower path the previous one. The divider halves their sum.',
          ),
        ],
      ],
      experiment: {
        title: t('Einen gleitenden Mittelwert selbst verdrahten', 'Wire a moving average from scratch'),
        steps: [
          t(
            'Lade Leere Fläche. Füge einen Verzögerer z⁻¹, einen Addierer und einen Divisor ein. Stelle den Divisor auf 2.',
            'Load Empty canvas. Add a delay z⁻¹, an adder and a divider. Set the divisor to 2.',
          ),
          t(
            'Ziehe vom Ausgang x[n] eine Leitung zum oberen Eingang des Addierers und eine zweite zum Verzögerer. Verbinde dessen Ausgang mit dem unteren Eingang des Addierers.',
            'Connect x[n] to the upper input of the adder. Run a second wire from x[n] to the delay. Connect the delayed output to the lower input of the adder.',
          ),
          t(
            'Verbinde die Summe über den Divisor mit y[n]. Klicke Ausrichten. Vergleiche die Impulsantwort mit der Vorlage FIR · Mittelwert. Speichere vorher deinen Graphen.',
            'Route the sum through the divider to y[n]. Click Straighten graph. Save your graph before comparing its impulse response with the FIR · Moving average example.',
          ),
        ],
        result: t(
          'y[n] = (x[n] + x[n−1])/2. Auf einen Einheitsimpuls folgen zwei Werte von 0,5 und dann Nullen. Bei 48 kHz liegt die Nullstelle bei 24 kHz.',
          'y[n] = (x[n] + x[n−1])/2. A unit impulse produces two samples of 0.5 followed by zeros. At a 48 kHz sample rate the null is at 24 kHz.',
        ),
      },
      related: ['feedback', 'export'],
    },
    feedback: {
      figures: [
        [
          'play',
          t(
            'Die Vorlage IIR · Glättung führt den Ausgang über Verzögerung und Faktor 0,75 zum Addierer zurück.',
            'IIR · Smoothing feeds the output back to the adder through a delay and a gain of 0.75.',
          ),
        ],
      ],
      experiment: {
        title: t('Die Einschwingzeit verlängern', 'Increase the settling time'),
        steps: [
          t(
            'Lade IIR · Glättung. Lies den Pol und die ersten drei Werte der Impulsantwort ab. Zu Beginn gilt y[n] = 0,25 x[n] + 0,75 y[n−1].',
            'Load IIR · Smoothing. Inspect the pole and the first three impulse samples. Initially y[n] = 0.25 x[n] + 0.75 y[n−1].',
          ),
          t(
            'Stoppe die Wiedergabe. Setze den Eingangsfaktor auf 0,1 und den Rückkopplungsfaktor auf 0,9. Prüfe die Impulsantwort erneut.',
            'Stop playback. Change the input gain to 0.1 and the feedback gain to 0.9. Check the impulse response again.',
          ),
          t(
            'Wähle im Simulator den Playground und die Quelle Sprung. Vergleiche die Annäherung an den Endwert in der Wellenform.',
            'In Simulator choose Digital Playground and the Step source. Compare the approach to the final value in Waveform.',
          ),
        ],
        result: t(
          'Die erste Folge beginnt mit 0,25 · 0,1875 · 0,140625. Die zweite beginnt mit 0,1 · 0,09 · 0,081 und klingt langsamer ab. Beide Verstärkungen bei Gleichspannung sind eins.',
          'The first sequence begins 0.25, 0.1875, 0.140625. The second begins 0.1, 0.09, 0.081 and decays more slowly. Both have unity DC gain.',
        ),
      },
      related: ['playground', 'digital'],
    },
    bank: {
      figures: [
        [
          'bank',
          t(
            'Zwei Kopien desselben IIR-Tiefpasses laufen parallel. Die Vorzeichen rechts bestimmen, ob sich die Ausgänge addieren oder aufheben.',
            'Two copies of the same IIR low-pass run in parallel. The signs on the right determine whether their outputs add or cancel.',
          ),
        ],
      ],
      experiment: {
        title: t('Zwei Zweige zur Auslöschung bringen', 'Cancel two parallel branches'),
        steps: [
          t(
            'Beginne mit einem neuen IIR-Tiefpass. Öffne Filterbank und wähle Erster Block. Füge denselben Filter mit Parallelzweig erneut hinzu.',
            'Start with a fresh IIR low-pass. Open Filter bank and choose First block. Add the same filter again using Parallel branch.',
          ),
          t(
            'Belasse beide Zweige bei 100 %. Wähle im zweiten Zweig das Minuszeichen. Lass beide Blöcke eingeschaltet.',
            'Leave both branches at 100%. Select the minus sign on branch two. Keep both blocks enabled.',
          ),
          t(
            'Wähle im Simulator die Filterbank und einen 1-kHz-Sinus. Prüfe erst den Eingang, dann den Ausgang. Stelle danach beide Zweige auf +50 %.',
            'Select Filter bank in Simulator and use a 1 kHz sine. Inspect input and output in turn. Then set both branches to +50%.',
          ),
        ],
        result: t(
          'Bei +100 % und −100 % verschwindet das Signal. Mit zweimal +50 % entspricht die Summe wieder einem einzelnen Filter. Ein überbrückter Block leitet sein Eingangssignal weiter.',
          'At +100% and −100% the output cancels. Two +50% branches restore the response of one filter. A bypassed block passes its input through.',
        ),
      },
      related: ['playback', 'measure'],
    },
    playback: {
      figures: [
        [
          'tune',
          t(
            'Der Frequenzregler ändert die laufende Simulation. Der Rückstellpfeil rechts stellt die Ausgangsfrequenz wieder her.',
            'The frequency control changes the running simulation. The reset arrow on the right restores the design frequency.',
          ),
        ],
      ],
      related: ['digital', 'sources', 'trouble'],
    },
    sources: {
      figures: [
        [
          'mix',
          t(
            'Zwei Sinustöne in einem Layer. Das Multiplikationszeichen zwischen den Quellen erzeugt die beiden Spektrallinien.',
            'Two sines in one layer. The multiplication sign between the sources produces two spectral lines.',
          ),
        ],
        [
          'layers',
          t(
            'Mehrere Layer lassen sich einzeln ein- und ausschalten. Kontrolliere vor dem Abhören die Summe am Eingang.',
            'Switch layers on and off independently. Check the combined input level before listening.',
          ),
        ],
      ],
      experiment: {
        title: t('Einen Träger zum Seitenbandpaar hinzufügen', 'Add a carrier to the sidebands'),
        steps: [
          t(
            'Wähle 48 kHz und im ersten Layer Sinus, 1000 Hz, 50 %. Füge mit Quelle hinzufügen einen Sinus mit 100 Hz und 25 % hinzu. Klicke dazwischen auf ×.',
            'Set 48 kHz. In the first layer choose Sine, 1000 Hz, 50%. Use Add source for a second sine at 100 Hz and 25%. Select × between them.',
          ),
          t(
            'Wähle Spektrum und Eingang. Vergrößere den Bereich 800 bis 1200 Hz. Setze mit Layer hinzufügen einen zweiten Layer auf +.',
            'Choose Spectrum and Input. Zoom to 800–1200 Hz. Use Add layer and set the operation between layers to +.',
          ),
          t(
            'Wähle im neuen Layer 1000 Hz und 25 %. Schalte den zweiten Layer abwechselnd ein und aus.',
            'Set the new sine to 1000 Hz and 25%. Toggle the second layer off and on.',
          ),
        ],
        result: t(
          'Nur die mittlere Linie bei 1000 Hz verschwindet beim Ausschalten. Die Linien bei 900 und 1100 Hz stammen aus dem Produkt der beiden ersten Quellen.',
          'Only the center line at 1000 Hz disappears when you turn the layer off. The product of the first two sources produces the lines at 900 and 1100 Hz.',
        ),
      },
      related: ['fft', 'measure'],
    },
    fft: {
      figures: [
        [
          'spectrum',
          t(
            'Ein einzelner Sinus erzeugt eine schmale Spitze. Die glatte Referenzkurve zeigt den berechneten Filterverlauf.',
            'A single sine produces a narrow peak. The smooth reference curve shows the predicted filter response.',
          ),
        ],
        [
          'water-chart',
          t(
            'Im Wasserfall entspricht die Höhe dem Pegel. Die vorderste Kurve ist die neueste Messung.',
            'In Waterfall, height represents level. The front curve is the latest measurement.',
          ),
        ],
      ],
      experiment: {
        title: t('Warum zeigt die FFT 996 Hz statt 1 kHz?', 'Why does the FFT show 996 Hz for a 1 kHz tone?'),
        steps: [
          t(
            'Stelle 48 kHz, 4096 Samples, Hann und einfaches Padding ein. Wähle einen Sinus mit 1000 Hz.',
            'Select 48 kHz, 4096 samples, Hann and 1× padding. Choose a 1000 Hz sine.',
          ),
          t(
            'Teile 48 000 durch 4096. Multipliziere den Abstand von 11,71875 Hz mit 85.',
            'Divide 48,000 by 4096. Multiply the resulting bin spacing of 11.71875 Hz by 85.',
          ),
          t(
            'Ändere den Sinus auf 1500 Hz. Dieser Ton passt genau auf Bin 128. Vergleiche die Spitzenfrequenzen.',
            'Set the sine to 1500 Hz. This tone fits bin 128 exactly. Compare the peak frequencies.',
          ),
        ],
        result: t(
          'Bin 85 liegt bei 996,09375 Hz und damit am nächsten an 1 kHz. Padding verdichtet das Frequenzraster. Für eine längere Beobachtung musst du die Samplezahl erhöhen.',
          'Bin 85 is at 996.09375 Hz, closest to 1 kHz. Padding makes the frequency grid finer. Increase the sample count for a longer observation.',
        ),
      },
      related: ['measure', 'glossary'],
    },
    sweep: {
      figures: [
        [
          'spectro-chart',
          t(
            'Vier lineare Rampen im Spektrogramm. Am Ausgang verblasst die Spur oberhalb der Grenzfrequenz.',
            'Four linear ramps in the spectrogram. The output trace fades above the cutoff.',
          ),
        ],
      ],
      experiment: {
        title: t(
          'Den 5-kHz-Tiefpass aus dem Beispielbericht vermessen',
          'Measure the 5 kHz filter from the sample report',
        ),
        steps: [
          t(
            'Erstelle einen IIR-Tiefpass sechster Ordnung mit 48 kHz Abtastrate und 5000 Hz Grenzfrequenz. Wähle im Simulator den Composer-Filter.',
            'Create a sixth-order IIR low-pass at 48 kHz with a 5000 Hz cutoff. In Simulator select the Composer filter.',
          ),
          t(
            'Wähle Linearer Sweep, Start 20 Hz, Ende 19 200 Hz, Periode 1,25 s. Stelle Spektrogramm, Eingang und Ausgang, 2048 Samples und die Farbskala Studio ein. Drücke Start.',
            'Choose Linear sweep, start 20 Hz, end 19,200 Hz, period 1.25 s. Select Spectrogram, input and output, 2048 samples and the Studio color map. Press Start.',
          ),
          t(
            'Friere das Bild nach fünf Sekunden ein. Löse die Anzeige wieder, verlängere die Periode auf 10 s und wechsle zu Sweep-Pegel. Prüfe anschließend bei 5000 Hz mit einem Sinus und den RMS-Anzeigen nach.',
            'Freeze after five seconds. Resume the display, extend the period to 10 s and switch to Sweep levels. Cross-check at 5000 Hz with a sine and the RMS meters.',
          ),
        ],
        result: t(
          'Am Eingang siehst du die ganze Rampe. Am Ausgang schwächen sich hohe Frequenzen ab. Beim stationären Sinus liegt der Ausgang rund 3 dB unter dem Eingang.',
          'The input shows the entire ramp. The output loses level at high frequencies. With a steady sine at the cutoff the output is about 3 dB below the input.',
        ),
      },
      related: ['fft', 'formats'],
    },
    measure: {
      figures: [
        [
          'markers',
          t(
            'A und B liegen auf echten Eingangsspitzen. „Aus − Ein“ zeigt die Filterwirkung getrennt für jeden Ton.',
            'A and B sit on input peaks. “Out − In” gives the filter gain separately for each tone.',
          ),
        ],
      ],
      experiment: {
        title: t('Zwei Frequenzen mit A und B vergleichen', 'Compare two frequencies with A and B'),
        steps: [
          t(
            'Nutze den voreingestellten 1-kHz-Tiefpass mit 48 kHz. Addiere im Simulator zwei Sinustöne mit 750 Hz bei 50 % und 1500 Hz bei 25 %.',
            'Use the default 1 kHz low-pass at 48 kHz. In Simulator add two sines at 750 Hz and 50%, and 1500 Hz and 25%.',
          ),
          t(
            'Stelle Spektrum, 4096 Samples und Eingang + Ausgang ein. Aktiviere A/B und setze A auf 750 Hz, B auf 1,5 kHz. Vergrößere zur Feinabstimmung den Ausschnitt.',
            'Choose Spectrum, 4096 samples and Input + Output. Enable A/B and place A at 750 Hz and B at 1.5 kHz. Zoom in for fine adjustment.',
          ),
          t(
            'Lies für jeden Messpunkt Aus − Ein ab. Vergleiche erst danach die beiden Ergebnisse.',
            'Read Out − In for each marker, then compare the two results.',
          ),
        ],
        result: t(
          'A zeigt etwa −0,24 dB, B etwa −17,82 dB. Der direkte Vergleich der Ausgangspegel würde zusätzlich den Unterschied der beiden Quellen von 6,02 dB enthalten.',
          'A reads about −0.24 dB and B about −17.82 dB. Comparing output peaks alone would include the 6.02 dB difference between the sources.',
        ),
      },
      related: ['fft', 'sweep'],
    },
    export: {
      figures: [
        [
          'export',
          t(
            'Die Vorschau der Schaltung zeigt die gewählten Symbole und Abschlüsse. Unten wählst du die zusätzlichen Diagramme.',
            'The circuit preview shows the selected symbols and terminations. Choose additional plots at the bottom.',
          ),
        ],
      ],
      experiment: {
        title: t('Ein Schaltbild für einen Laborbericht vorbereiten', 'Prepare a schematic for a lab report'),
        steps: [
          t(
            'Öffne eine vollständige analoge Schaltung. Wähle Exportieren → Schaltung als TikZ / PDF.',
            'Open a complete analog circuit. Choose Export → Circuit as TikZ / PDF.',
          ),
          t(
            'Wähle IEC, blende Quelle und Last ein und setze die Matrizen als Formeln. Ergänze den S₂₁-Dämpfungsverlauf.',
            'Choose IEC, show source and load and typeset the matrices as equations. Include the S₂₁ attenuation response.',
          ),
          t(
            'Speichere PDF und LaTeX. Öffne das PDF zur Kontrolle und übersetze die .tex-Datei mit pdfLaTeX und installierten TikZ- und CircuiTikZ-Paketen.',
            'Save both PDF and LaTeX. Check the PDF and compile the .tex file with pdfLaTeX and the TikZ and CircuiTikZ packages installed.',
          ),
        ],
        result: t(
          'Das PDF ist direkt druckbar. Der Quelltext enthält die Zeichnung zum Weiterbearbeiten. Sichere die Schaltung zum späteren Öffnen in Filterstudio zusätzlich als Projekt.',
          'The PDF is ready to print. The source contains an editable drawing. Also save the project to reopen the circuit in Filterstudio.',
        ),
      },
      related: ['formats', 'examples'],
    },
    formats: {
      figures: [
        [
          'report',
          t(
            'Ausschnitt aus dem 5-kHz-Beispielbericht mit Signalfluss, Polbild und Übertragungsfunktion der ersten Stufe.',
            'Excerpt from the 5 kHz report with signal flow, pole-zero diagram and transfer function for stage one.',
          ),
        ],
      ],
      related: ['sweep', 'export'],
    },
    automation: {
      experiment: {
        title: t('Eine Berechnung ohne Änderung am Projekt testen', 'Test a calculation without modifying a project'),
        steps: [
          t(
            'Starte den lokalen Server. Öffne http://127.0.0.1:4310/docs. Klappe POST /api/filters/synthesize auf.',
            'Start the local server. Open http://127.0.0.1:4310/docs. Expand POST /api/filters/synthesize.',
          ),
          t(
            'Wähle Try it out, ersetze den Anfrageinhalt durch {} und klicke Execute.',
            'Choose Try it out, replace the request body with {} and click Execute.',
          ),
          t(
            'Suche in der Antwort nach project, settings, nodes und wires. Vergleiche die Werte mit dem analogen Ausgangsentwurf.',
            'Find project, settings, nodes and wires in the response. Compare the values with the default analog design.',
          ),
        ],
        result: t(
          'Die Antwort enthält den berechneten Entwurf. Deine offenen Tabs bleiben unverändert. Für die Standalone-Datei ist dieser Server optional.',
          'The response contains the synthesized design. Your open tabs stay unchanged. The standalone file can run independently of this server.',
        ),
      },
    },
    trouble: { related: ['projects', 'circuit', 'playback', 'formats'] },
  };
}
