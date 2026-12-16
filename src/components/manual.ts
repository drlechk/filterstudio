import type { Translator } from '../lib/preferences';

export type Chapter = { id: string; title: string; entries: [string, string][] };

export function manual(t: Translator): Chapter[] {
  return [
    {
      id: 'start',
      title: t('Erster Hörtest', 'First listening test'),
      entries: [
        [
          t('1. Starte im Composer', '1. Start in Composer'),
          t(
            'Ein neuer Tab enthält einen Butterworth-Tiefpass 5. Ordnung mit 1 kHz Grenzfrequenz und 50 Ω. Klicke neben dem Projektnamen auf Start. Die Simulation läuft mit 48 kHz. Die Tonausgabe ist zunächst stumm.',
            'A new tab contains a fifth-order Butterworth low-pass with a 1 kHz cutoff and 50 Ω ports. Click Start next to the project name. The simulation runs at 48 kHz with the monitor initially muted.',
          ),
        ],
        [
          t('2. Vergleiche Eingang und Ausgang', '2. Compare input and output'),
          t(
            'Öffne Simulator. Der voreingestellte Sinus liegt bei 1 kHz und 50 %. Die RMS-Anzeigen sollten etwa −9 dBFS am Eingang und −12 dBFS am Ausgang zeigen. Schalte den Lautsprecher bei geringer Lautstärke ein. Wechsle zwischen Eingang und Ausgang.',
            'Open Simulator. The default sine is set to 1 kHz at 50%. Expect about −9 dBFS input and −12 dBFS output on the RMS meters. Unmute at low volume. Switch between input and output.',
          ),
        ],
        [
          t('3. Höre eine Änderung', '3. Listen to a change'),
          t(
            'Wähle weißes Rauschen und höre den Ausgang ab. Kehre zum Composer zurück, ändere die Grenzfrequenz auf 500 Hz und generiere die Schaltung. Das Rauschen klingt jetzt dunkler. Stopp beendet die Wiedergabe in beiden Ansichten.',
            'Choose white noise and monitor the output. Return to Composer, change the cutoff to 500 Hz and generate the circuit. The noise should sound darker. Stop ends playback in both views.',
          ),
        ],
      ],
    },
    {
      id: 'projects',
      title: t('Projekte und Navigation', 'Projects and navigation'),
      entries: [
        [
          t('Im Browser oder offline starten', 'Start online or offline'),
          t(
            'Auf der Website führt Studio öffnen direkt in den Composer. Für den Offline-Betrieb lade unter Releases auf GitHub die Datei FilterStudio mit Versionsnummer und Endung .html herunter. Öffne sie per Doppelklick im Browser. Handbuch, Beispiele, Schriften, Signalverarbeitung und Export sind eingebettet. Für Internetradio und externe Links brauchst du weiterhin Internet. Das statische ZIP ist für einen Webserver gedacht.',
            'On the website, Open studio takes you to Composer. To work offline, download the versioned FilterStudio .html file from GitHub Releases. Double-click the file to open it in your browser. The manual, examples, fonts, audio processor and exports are built in. Internet radio and external links still need a connection. The static ZIP is for web hosting.',
          ),
        ],
        [
          t('Das Handbuch nutzen', 'Use this manual'),
          t(
            'Grundlagen öffnet dieses Handbuch in einem neuen Tab. Gib einen Suchbegriff wie „750“ oder „Mittelwert“ ein, um Kapitel und Versuche zu finden. Klicke ein Bild an und wähle Originalgröße. Mit Esc schließt du die Ansicht. Über Drucken kannst du das ganze Handbuch als PDF sichern, wenn dein Browser dies anbietet.',
            'Fundamentals opens this manual in a separate tab. Search for a value such as “750” or a term such as “average” to find chapters and experiments. Click a screenshot and choose Actual size. Press Escape to close it. Use Print to save the complete manual as PDF if your browser supports it.',
          ),
        ],
        [
          t('Arbeitsbereiche', 'Work areas'),
          t(
            'Composer entwirft einen Filter. Filterbank verbindet fertige Entwürfe. Simulator speist Signale ein und vergleicht Ein- und Ausgang. Der Schalter oben links im Composer wählt Analog · WDF, IIR oder FIR. Lege für unabhängige Varianten je einen eigenen Projekt-Tab an.',
            'Composer designs one filter. Filter bank connects finished designs. Simulator supplies signals and compares input and output. Select Analog · WDF, IIR or FIR at the top left of Composer. Use separate project tabs to keep independent variants.',
          ),
        ],
        [
          t('Projekt-Tabs', 'Project tabs'),
          t(
            'Mit + Neuer Filter öffnest du ein Projekt. Klicke auf den aktiven Tab oder drücke dort F2, um das Projekt umzubenennen. Eingabe oder ein Klick außerhalb übernimmt den Namen. Esc verwirft die Änderung. In der Tableiste wechseln Pfeiltasten, Pos1 und Ende den Tab. × oder Entf schließt ihn. Ein Punkt kennzeichnet ungesicherte Änderungen. Speichere vor einem Neuladen als JSON.',
            'Use + New filter to open a project. Click the active tab or press F2 on it to rename the project. Press Enter or click outside to save the name. Escape cancels the edit. In the tab bar use the arrow keys, Home and End to switch projects. Use × or Delete to close one. A dot marks unsaved changes. Save as JSON before reloading.',
          ),
        ],
        [
          t('Sprache und Darstellung', 'Language and appearance'),
          t(
            'Die Kopfzeile schaltet zwischen Deutsch und Englisch sowie hellem und dunklem Design um. Anzeigeeinheiten ändern den dargestellten Zahlenwert. Die Datei enthält Frequenzen in Hz und Bauteilwerte in Ω, H und F. Bestätige eine Eingabe mit Enter oder verlasse das Feld.',
            'Use the header to switch between German and English and light and dark themes. Display units change the number you see. Files store frequencies in Hz and components in Ω, H and F. Press Enter or leave a field to apply an edit.',
          ),
        ],
      ],
    },
    {
      id: 'examples',
      title: t('Beispielprojekte öffnen', 'Open example projects'),
      entries: [
        [
          t('Ein Projekt laden', 'Load a project'),
          t(
            'Lade eine JSON-Datei aus der Liste herunter. Wechsle ins Studio und wähle oben Öffnen. Wähle die Datei aus deinem Download-Ordner. Sie erscheint in einem eigenen Projekt-Tab. Dein bisheriger Entwurf bleibt im anderen Tab erhalten.',
            'Download a JSON file from the list. In the studio, choose Open in the header and pick the file from your Downloads folder. It opens in a separate project tab. Switch back to the original tab to keep working on your own design.',
          ),
        ],
        [
          t('Auf die Einheiten achten', 'Check the units'),
          t(
            'Die fünf Beispiele arbeiten bei 1 MHz. Nutze dafür die berechneten Kurven. Für einen Hörversuch stelle im Generator eine Frequenz in kHz ein, passe bei Bandfiltern auch die Bandbreite an und erzeuge die Schaltung neu.',
            'The five examples use a 1 MHz reference. Explore them with the calculated plots. For listening, change the generator frequency to the audio range in kHz, scale the bandwidth too for a band design and generate the circuit again.',
          ),
        ],
      ],
    },
    {
      id: 'composer',
      title: t('Analogen Filter entwerfen', 'Design an analog filter'),
      entries: [
        [
          t('Generator', 'Generator'),
          t(
            'Wähle Charakteristik und Filtertyp. Tiefpass und Hochpass lassen Frequenzen unterhalb bzw. oberhalb der Grenze passieren. Beim Bandpass liegt der Durchlass zwischen den Bandgrenzen, bei der Bandsperre außen. Stelle Ordnung, Frequenzen, Impedanz und bei Bedarf Welligkeit oder Sperrdämpfung ein.',
            'Choose a family and response. Low-pass and high-pass pass frequencies below and above the edge respectively. Band-pass passes the band between two edges, band-stop passes the surrounding bands. Set order, frequencies, impedance and, where applicable, ripple or stopband attenuation.',
          ),
        ],
        [
          t('Leiterbeginn und Abschluss', 'Ladder start and termination'),
          t(
            'Serie zuerst beginnt im Signalpfad, Parallel zuerst mit einem Querzweig zur Masse. Übernimm zuerst den vorgeschlagenen Lastwiderstand. Bei manchen geraden Ordnungen unterscheiden sich die Abschlusswiderstände. Eine andere Last verändert den Frequenzgang.',
            'Series first starts in the signal path. Shunt first starts with a branch to ground. Begin with the suggested load resistance. Some even orders require unequal terminations. A different load changes the response.',
          ),
        ],
        [
          t('Schaltung generieren', 'Generate circuit'),
          t(
            'Die Generatorfelder sind ein Entwurf. Schaltung generieren ersetzt die bestehende Leiter einschließlich manueller Änderungen. Rückgängig und Wiederholen wechseln zwischen den Bearbeitungsständen. Bei Bandfiltern gilt f₀ = √(f₁ · f₂) und B = f₂ − f₁. Die Ordnung verdoppelt sich gegenüber dem Prototyp. Die relative Bandbreite muss mindestens 0,1 % betragen.',
            'Generator fields form a draft. Generate circuit replaces the ladder including manual edits. Use Undo and Redo to move between revisions. For band filters f₀ = √(f₁ · f₂) and B = f₂ − f₁. The order doubles relative to the prototype. Relative bandwidth must be at least 0.1%.',
          ),
        ],
      ],
    },
    {
      id: 'families',
      title: t('Filterfamilien und Ordnung', 'Filter families and order'),
      entries: [
        [
          'Butterworth · 1–100',
          t(
            'Maximal flacher Durchlass. Die Bezugsfrequenz liegt bei −3,01 dB. Eine höhere Ordnung macht den Übergang steiler.',
            'Maximally flat passband. The reference frequency is at −3.01 dB. Higher orders steepen the transition.',
          ),
        ],
        [
          'Bessel / Thomson · 1–20',
          t(
            'Flache Gruppenlaufzeit des Tiefpass-Prototyps. Für Impulsversuche geeignet. Die Normierung setzt die Grenze auf −3,01 dB.',
            'Flat group delay of the low-pass prototype. Useful for pulse experiments. The edge is normalized to −3.01 dB.',
          ),
        ],
        [
          'Legendre / Papoulis · 1–20',
          t(
            'Monotoner Betrag mit optimierter Steigung an der Grenze bei −3,01 dB.',
            'Monotonic magnitude with optimized slope at the −3.01 dB edge.',
          ),
        ],
        [
          'Chebyshev I · 1–100',
          t(
            'Mit der Durchlasswelligkeit Rₚ stellst du den Kompromiss zwischen flachem Durchlass und scharfem Übergang ein. f₀ bezeichnet die Durchlassgrenze.',
            'Passband ripple Rₚ trades passband flatness against transition steepness. f₀ is the passband edge.',
          ),
        ],
        [
          'Chebyshev II · 1, 3, 5, 7, 9, 11',
          t(
            'Monotoner Durchlass mit Übertragungsnullstellen im Sperrband. f₀ ist die Sperrbandgrenze bei −Rₛ dB. Die Mindestdämpfung hängt von der Ordnung ab.',
            'Monotonic passband with transmission zeros in the stopband. f₀ is the stopband edge at −Rₛ dB. Minimum attenuation depends on order.',
          ),
        ],
        [
          'Cauer · 2–19',
          t(
            'Welligkeit in beiden Bändern ermöglicht schmale Übergänge. Bei gerader Ordnung hat Typ B ungleiche und Typ C gleiche Prototypabschlüsse. Die Durchlassgrenze liegt bei −Rₚ dB.',
            'Ripple in both bands permits narrow transitions. For even orders, class B has unequal and class C equal prototype terminations. The passband edge is at −Rₚ dB.',
          ),
        ],
        [
          'Linkwitz–Riley · 2, 4, …, 100',
          t(
            'Jeder Zweig hat am Übergang −6,02 dB. Für eine Frequenzweiche in der Filterbank kombiniere Tief- und Hochpass gleicher Ordnung und Frequenz. Bei Ordnung 4, 8, … addieren, bei 2, 6, … einen Zweig invertieren.',
            'Each branch is at −6.02 dB at crossover. For a crossover in Filter bank, combine low-pass and high-pass of equal order and frequency. Add for orders 4, 8, … and invert one branch for 2, 6, … .',
          ),
        ],
      ],
    },
    {
      id: 'mask',
      title: t('Toleranzmaske und Katalog', 'Tolerance mask and catalog'),
      entries: [
        [
          t('Vorgaben setzen', 'Set requirements'),
          t(
            'Wähle im Generator Toleranzmaske. Gib die maximal erlaubte Dämpfung im Durchlass und die minimal geforderte Dämpfung im Sperrband als positive dB-Werte ein. Ziehe die Grenzen im Diagramm oder nutze die Zahlenfelder. Beim Tiefpass muss die Durchlassgrenze unter der Sperrgrenze liegen, beim Hochpass darüber.',
            'Choose Tolerance mask in the generator. Enter maximum passband loss and minimum stopband attenuation as positive dB values. Drag the edges on the plot or use the numeric fields. The passband edge must be below the stopband edge for low-pass and above it for high-pass.',
          ),
        ],
        [
          t('Live-Abstimmung vergleichen', 'Compare live tuning'),
          t(
            'Bei Analog/WDF zeigt die Toleranzmaske den Entwurf durchgezogen und die live abgestimmte Schaltung gestrichelt. Dämpfung und Phase teilen sich eine Frequenzachse, die sich bei Bedarf erweitert. Die Maskengrenzen bleiben gleich. Mit „Live-Abstimmung vergleichen“ kannst du beide gestrichelten Kurven ausblenden, während du weiter abstimmst.',
            'In Analog/WDF, the tolerance mask shows the design as a solid line and the tuned circuit as a dashed line. Attenuation and phase share a frequency axis that expands as needed. The mask edges stay fixed. Clear “Compare live tuning” to hide both dashed curves while you continue tuning.',
          ),
        ],
        [
          t('Frequenzbereich vergrößern', 'Zoom in on a frequency range'),
          t(
            'Bei Analog/WDF, IIR und FIR steuern die Regler unter Dämpfung und Phase denselben Ausschnitt. Ziehe die beiden Griffe oder markiere in der Gesamtansicht einen Bereich auf der Leiste. Ziehe den markierten Bereich zum Verschieben. Die kleinen Striche zeigen die Maskengrenzen. Mit den Pfeiltasten und gedrückter Umschalttaste stellst du die Griffe und Frequenzgrenzen feiner ein. „Gesamt“ zeigt wieder den ganzen Bereich.',
            'In Analog/WDF, IIR and FIR, the sliders below attenuation and phase control the same frequency range. Drag either handle or select an interval on the full track. Drag the selection to pan. Small ticks mark the mask edges. Hold Shift with the arrow keys to fine-tune the handles and frequency edges. Choose “Full range” to reset the zoom.',
          ),
        ],
        [
          t('Beispiel mit vier Grenzen', 'Four-edge example'),
          t(
            'Ein Bandpass soll von 800 bis 1200 Hz durchlassen. Setze die Sperrgrenzen beispielsweise auf 500 und 1800 Hz. Für eine Bandsperre liegen die beiden Sperrgrenzen innen. Die normierte Achse Ω zeigt die Frequenz relativ zur Referenz. Vergleiche die Vorschau mit der aktuellen Schaltung.',
            'For a band-pass from 800 to 1200 Hz, try stopband edges at 500 and 1800 Hz. For band-stop the two stopband edges go inside the passband edges. The normalized Ω axis shows frequency relative to the reference. Compare the preview with the current circuit.',
          ),
        ],
        [
          t('Entwurf auswählen', 'Choose a design'),
          t(
            'Im Katalog siehst du die kleinsten unterstützten Ordnungen für dieselbe Maske. Wähle eine passende Familie und generiere die Schaltung. Bei unerreichbaren Vorgaben verbreitere den Übergang oder reduziere die geforderte Sperrdämpfung. Eine Katalognummer erscheint nur bei einem dokumentierten Treffer.',
            'The catalog compares the smallest supported orders for the same mask. Choose a suitable family and generate the circuit. If requirements cannot be met, widen the transition or reduce required stopband attenuation. A catalog number appears only for documented matches.',
          ),
        ],
      ],
    },
    {
      id: 'circuit',
      title: t('Schaltung bearbeiten', 'Edit the circuit'),
      entries: [
        [
          t('Bauelemente ergänzen', 'Add components'),
          t(
            'Öffne Bauelemente. Ein Klick fügt ein Element vor Tor 2 ein. Ziehen platziert es auf der Zeichenfläche. R, L, C und LC-Resonatoren können im Signalweg oder als Querzweig liegen. Beim LC-Block lässt sich zusätzlich die interne Serien- oder Parallelschaltung wählen.',
            'Open Components. Click to insert before port 2 or drag onto the canvas. R, L, C and LC resonators can be in series or in a shunt branch. An LC block also has an internal series or parallel connection.',
          ),
        ],
        [
          t('Verbinden und trennen', 'Connect and disconnect'),
          t(
            'Markiere eine Leitung und drücke Entf. Ziehe vom rechten Signalanschluss zum linken Anschluss des nächsten Blocks. Die Verbindungen bestimmen die Reihenfolge. Von Tor 1 zu Tor 2 braucht es genau einen durchgehenden Pfad. Die untere Leitung ist gemeinsame Masse. Unabhängige Signalzweige erstellst du in der Filterbank.',
            'Select a wire and press Delete. Drag from the right signal terminal to the next block’s left terminal. Connections determine the order. There must be exactly one continuous path from port 1 to port 2. The bottom rail is common ground. Create independent signal paths in Filter bank.',
          ),
        ],
        [
          t('Werte und Layout', 'Values and layout'),
          t(
            'Wähle ein Element, ändere den Wert und prüfe die Einheit. Wähle ein Tor, um seine Bezugsimpedanz zu ändern. Ausrichten ordnet die Blöcke entlang der Verbindungen. Zoome und verschiebe die Ansicht. IEC/ANSI und Quelle und Last ändern die Zeichnung, die Berechnung bleibt gleich.',
            'Select a component, edit its value and check its unit. Select a port to edit its reference impedance in the inspector. Straighten circuit aligns the connected blocks. Pan and zoom as needed. IEC/ANSI and Source and load change the drawing while keeping the calculation unchanged.',
          ),
        ],
        [
          t('Rundung', 'Rounding'),
          t(
            'Die Anzeige verwendet 1–15 signifikante Stellen oder volle Genauigkeit. Erst das Anwenden der Rundung auf die Schaltung ändert die gespeicherten Werte. Prüfe danach erneut die Maske und nutze bei Bedarf Rückgängig.',
            'Display precision uses 1–15 significant digits or full precision. Applying rounding to the circuit changes the stored values. Check the mask again and use Undo if needed.',
          ),
        ],
      ],
    },
    {
      id: 'analysis',
      title: t('S-Parameter, Phase und Matrizen', 'S-parameters, phase and matrices'),
      entries: [
        [
          t('Kurven lesen', 'Read the curves'),
          t(
            'S₂₁ ist die Vorwärtsübertragung, S₁₂ die Rückübertragung. S₁₁ und S₂₂ beschreiben die Reflexion am Eingang und Ausgang. In der idealen reziproken RLC-Leiter gilt S₁₂ = S₂₁. Schalte Kurven in der Legende einzeln ein und bewege den Zeiger über das Diagramm, um Zahlenwerte abzulesen.',
            'S₂₁ is forward transmission and S₁₂ is reverse transmission. S₁₁ and S₂₂ describe input and output reflection. The ideal reciprocal RLC ladder has S₁₂ = S₂₁. Toggle traces in the legend and hover over the plot for numeric values.',
          ),
        ],
        [
          t('Skalen und Phase', 'Scales and phase'),
          t(
            'Wähle den Frequenzausschnitt und eine lineare oder logarithmische Achse. Der Betrag in dB ist 20 log₁₀ |S|. Die Toleranzmaske zeigt die Dämpfung mit umgekehrtem Vorzeichen. Die entfaltete Phase verbindet volle Umdrehungen. An einer exakten Nullstelle ist die Phase undefiniert.',
            'Choose a span and a linear or logarithmic axis. Magnitude in dB is 20 log₁₀ |S|. The tolerance mask uses the opposite sign for attenuation. Unwrapped phase tracks full turns. Phase is undefined at an exact zero.',
          ),
        ],
        [
          t('Frequenzbereich bei der Live-Abstimmung', 'Frequency range during live tuning'),
          t(
            'Wenn du den Regler bewegst, passen Betrag und Phase ihren gemeinsamen Frequenzbereich an die Grenzfrequenz oder beide Bandgrenzen an. Du kannst den Ausschnitt von Hand ändern. Beim nächsten Verschieben folgt die Achse wieder dem Regler. Setze die Frequenz zurück oder schalte die Live-Abstimmung aus, um zum ursprünglichen Bereich zurückzukehren.',
            'As you move the slider, magnitude and phase share a range that follows the cutoff or both band edges. You can edit the range by hand. Tracking resumes when you move the slider again. Reset the frequency or turn off live tuning to restore the original range.',
          ),
        ],
        [
          t('Rechenweg', 'Calculation'),
          t(
            'Die ABCD-Matrizen verbinden Spannung und Strom an den Toren. Die Gesamtmatrix ist das geordnete Produkt der Teilmatrizen. Die S-Matrix verwendet Leistungswellen. Die Polynome sind mit p = s/(2πf₀) normiert. Ψ = S₁₁/S₂₁ beschreibt die aktuelle Schaltung. Die Approximation bleibt die Referenz des zuletzt generierten Entwurfs.',
            'ABCD matrices relate voltage and current at the ports. Multiply the section matrices in order to get the overall matrix. The S-matrix uses power waves. Polynomials use p = s/(2πf₀). Ψ = S₁₁/S₂₁ describes the current circuit. The approximation remains a reference to the last generated design.',
          ),
        ],
      ],
    },
    {
      id: 'wdf',
      title: t('Wellen-Digitalfilter', 'Wave digital filters'),
      entries: [
        [
          t('Abtastrate und Vorverzerrung', 'Sample rate and prewarping'),
          t(
            'Wechsle über der Schaltung zu WDF. Die automatische Rate ist mindestens 48 kHz und sonst das Zwanzigfache der Bezugsfrequenz bzw. oberen Bandgrenze. Die bilineare Abbildung verschiebt hohe Frequenzen. Aktiviere Vorverzerrung, um Analog- und WDF-Antwort an einer Frequenz zwischen 0 und fₛ/2 zur Deckung zu bringen.',
            'Choose WDF above the circuit. The default rate is 20 times the reference frequency or upper band edge, with a 48 kHz minimum. The bilinear mapping shifts high frequencies. Enable Prewarping to match the analog and WDF responses at a frequency between 0 and fₛ/2.',
          ),
        ],
        [
          t('Adaptoren und Signalfluss', 'Adaptors and signal flow'),
          t(
            'Wähle Leiter- oder Baumansicht. Ein Klick auf einen Adaptor zeigt Portwiderstände, Koeffizienten und Streumatrix. Per Doppelklick oder Auswahl änderst du die Wurzel und damit die Rechenreihenfolge. Der Signalfluss zeigt Summen, Multiplikatoren und Verzögerungen. Ein Punkt verbindet Leitungen, eine Brücke trennt sie.',
            'Choose ladder or tree layout. Select an adaptor for port resistances, coefficients and scattering matrix. Double-click or select a new root to change processing order. The signal-flow graph shows sums, multipliers and delays. A dot joins wires and a bridge separates them.',
          ),
        ],
        [
          t('Differenzengleichung und Vergleich', 'Difference equation and comparison'),
          t(
            'Der native WDF berechnet für jedes Sample vorlaufende und rücklaufende Wellen. Kondensatoren speichern eine Verzögerung, Spulen kehren zusätzlich das Vorzeichen um. Die Gleichung zeigt Vout/Vₛ. Für S₂₁ wird dieses Verhältnis mit 2√(R₁/R₂) multipliziert. Vergleiche im Diagramm die durchgezogene WDF-Kurve mit der gestrichelten analogen Referenz.',
            'The native WDF computes incident and reflected waves for each sample. Capacitors store one delay and inductors also invert the sign. The equation gives Vout/Vₛ. Multiply this ratio by 2√(R₁/R₂) for S₂₁. Compare the solid WDF trace with the dashed analog reference.',
          ),
        ],
      ],
    },
    {
      id: 'digital',
      title: t('IIR und FIR', 'IIR and FIR'),
      entries: [
        [
          t('Eigene Stufen', 'Custom stages'),
          t(
            'Wähle Manuell. Die erste Stufe lässt das Signal unverändert durch. Über Stufe hinzufügen schaltest du bis zu zwölf Stufen in Reihe. Wähle eine Stufe im Graphen oder in der Liste. Gib einzelne Werte ein und bestätige mit Enter oder füge eine ganze Liste mit Dezimalpunkten ein. „Alle Stufen aus Parametern laden“ ersetzt die Kaskade durch den berechneten Entwurf.',
            'Choose Manual. The first stage passes the signal through unchanged. Use Add stage to connect up to twelve stages in series. Select a stage in the graph or list. Confirm individual values with Enter or paste a list using decimal points. “Load all stages from parameters” replaces the cascade with the calculated design.',
          ),
        ],
        [
          t('Koeffizienten bearbeiten', 'Edit coefficients'),
          t(
            'FIR akzeptiert gerade und ungerade Längen bis zu 1024 Verzögerungen insgesamt. IIR verwendet b0, b1, b2, a1 und a2 mit a0 = 1. Für ein Filter erster Ordnung setzt du b2 und a2 auf null. Instabile IIR-Stufen kannst du untersuchen. Bei laufender Wiedergabe bleibt der letzte gültige Filter aktiv. Manuelle Koeffizienten bleiben bei einer anderen Abtastrate gleich und haben keinen Live-Grenzfrequenzregler.',
            'FIR accepts even and odd lengths with up to 1024 delays in total. IIR uses b0, b1, b2, a1 and a2 with a0 = 1. Set b2 and a2 to zero for a first-order stage. You can inspect unstable IIR stages. During playback the last valid filter remains active. Manual coefficients stay fixed at other sample rates and have no live cutoff slider.',
          ),
        ],
        [
          t('Digitale Grenzfrequenzen', 'Digital cutoff frequencies'),
          t(
            'Wähle IIR oder FIR, dann Abtastrate, Filtertyp und Grenzfrequenzen. Beide Bandgrenzen müssen aufsteigend unter fₛ/2 liegen. Bei 48 kHz ist die Obergrenze 24 kHz. Die Diagramme aktualisieren sich nach einer gültigen Eingabe. Unter Koeffizienten findest du die berechneten Zahlenwerte.',
            'Choose IIR or FIR, then sample rate, response and edges. Band edges must increase and stay below fₛ/2. At 48 kHz the limit is 24 kHz. Plots update after a valid edit. Open the Coefficients tab to inspect the calculated values.',
          ),
        ],
        [
          t('Signalflussgraph', 'Signal-flow graph'),
          t(
            'Über den Schalter im eigenen Bereich Signalflussgraph blendest du den Graphen ein oder aus. Bei IIR wählst du eine Biquad-Stufe aus. Die Rückkopplungen enthalten das Minuszeichen. Bei FIR zeigen die Punkte ausgelassene Verzögerungsstufen an. Der Reiter Koeffizienten enthält alle Werte. Die dB-Achse der Toleranzmaske passt sich den sichtbaren Kurven an.',
            'Use the switch in the separate signal-flow panel to toggle the graph. For IIR, select a biquad stage. The feedback gains include the minus sign. For FIR, dots indicate omitted delay stages. The Coefficients tab lists all values. The tolerance mask adjusts its dB axis to the visible traces.',
          ),
        ],
        [
          t('Entwurf mit Toleranzmaske', 'Design with a tolerance mask'),
          t(
            'Wähle Toleranzmaske und lege Durchlass- und Sperrgrenzen unter der halben Abtastrate fest. Die Linien und Kreise im Diagramm lassen sich verschieben. Gib die maximale Durchlassdämpfung und die minimale Sperrdämpfung in dB ein. IIR berechnet die kleinste passende gerade Butterworth-Ordnung bis 20. FIR setzt die Grenzfrequenzen in die Mitte der Übergänge und sucht mit dem gewählten Fenster die erste passende ungerade Länge bis 1025. „Entwurf übernehmen“ speichert Filter und Maske im Projekt. Bis dahin verwendet der Simulator den bisherigen Filter.',
            'Choose Tolerance mask and place the passband and stopband edges below half the sample rate. Drag the lines and circles in the plot or enter the edges and attenuation limits directly. IIR selects the smallest suitable even Butterworth order up to 20. FIR uses transition midpoints and searches for the first matching odd length up to 1025 with the selected window. Choose “Apply design” to store the filter and mask in the project. Until then the simulator uses the current filter.',
          ),
        ],
        [
          'IIR',
          t(
            'Wähle eine gerade Ordnung von 2 bis 20. Tief- und Hochpass verwenden Butterworth-Abschnitte. Bei Bandpass und Bandsperre stehen die Biquad-Kaskade mit angepasster Bandbreite und die Butterworth-Transformation zur Wahl. Jede Koeffizientenzeile enthält b₀, b₁, b₂, a₁ und a₂ bei a₀ = 1. Unter „Biquads · H(z)“ wählst du eine Stufe aus. Graph, Pol-Nullstellen-Diagramm und Differenzengleichung zeigen dieselbe Stufe. Die Gesamtübertragung ist das Produkt aller Stufen. Die Herleitung erklärt den Filtergrad und die Stufenzahl.',
            'Choose an even order from 2 to 20. Low-pass and high-pass use Butterworth sections. Band-pass and band-stop offer cascaded biquads with bandwidth compensation or a Butterworth transformation. Each row lists b₀, b₁, b₂, a₁ and a₂ with a₀ = 1. Choose a stage under Biquads · H(z). The flow graph, pole-zero diagram and difference equation show the same stage. The overall transfer is the product of all stages. The derivation explains the order and stage count.',
          ),
        ],
        [
          'FIR',
          t(
            'Wähle eine ungerade Anzahl von 3 bis 1025 Koeffizienten und ein Hann-, Hamming- oder Blackman-Fenster. Die Fenster verändern Übergangsbreite und Nebenkeulen. Mehr Koeffizienten schärfen meist den Übergang und erhöhen die Verzögerung. Unter „Impulsantwort“ zeigt der gemeinsame Zeiger für jeden Index den idealen Wert, das Fenstergewicht und den normierten Koeffizienten. Bei 129 Taps beträgt die Gruppenlaufzeit (129 − 1)/2 = 64 Samples, also 1,33 ms bei 48 kHz.',
            'Choose an odd tap count from 3 to 1025 and a Hann, Hamming or Blackman window. Windows trade transition width against sidelobes. More taps usually sharpen the transition and add delay. At 129 taps the group delay is (129 − 1)/2 = 64 samples, or 1.33 ms at 48 kHz.',
          ),
        ],
        [
          t('LaTeX und PDF', 'LaTeX and PDF'),
          t(
            'Klicke in der kleinen IIR-Kaskade auf ein Rechteck, um die Stufe im Detail zu sehen. „Exportieren“ erstellt für IIR und FIR ein Vektor-PDF oder eine bearbeitbare TikZ-Datei für pdfLaTeX. Der Export enthält den angezeigten Entwurf samt Signalfluss, Betrag, Phase und allen Koeffizienten. Bei aktiver Live-Abstimmung enthält der Bericht den Live-Filter. Schalte die Abstimmung aus, um eine gültige Vorschau zu exportieren. IIR zeigt jede Stufe mit Polen und Nullstellen, FIR die ideale Folge, das Fenster und die Impulsantwort.',
            'Click a rectangle in the small IIR cascade to inspect its stage. Export creates a vector PDF or an editable TikZ file for pdfLaTeX. It includes the displayed design, signal flow, magnitude, phase and all coefficients. With Live tuning on, the report uses the live filter. Switch it off to export a valid draft. IIR includes the poles and zeros of each stage. FIR includes the ideal sequence, window and impulse response.',
          ),
        ],
      ],
    },
    {
      id: 'playground',
      title: 'Digital Playground',
      entries: [
        [
          t('Signalweg aufbauen', 'Build a signal path'),
          t(
            'Unter Analog/WDF, IIR und FIR öffnest du den Digital Playground. Wähle eine Vorlage oder ziehe Bausteine auf die leere Fläche. Verbinde den rechten Ausgang mit einem linken Eingang. Beim Subtrahierer wird der untere Eingang abgezogen. Klicke auf einen Multiplikator oder Divisor, um die Konstante zu ändern. Jede Rückkopplung braucht mindestens einen Verzögerer. Der Playground analysiert den Pfad zu y[n] mit bis zu 32 Verzögerern und zeigt H(z), Pole, Nullstellen, Frequenzgang und Impulsantwort. „Projekt speichern“ sichert auch unfertige Graphen. Wähle oben eine Quelle und drücke Start. Beim Wechsel in den Simulator bleibt der Graph ausgewählt. Unter „Simulation von“ kannst du das Ziel wechseln. Bei einer offenen Verbindung oder instabilen Rückkopplung läuft der letzte gültige Graph weiter, bis du die Schaltung korrigierst oder Stopp drückst.',
            'Open Digital Playground below Analog/WDF, IIR and FIR. Load an example or drag blocks onto the empty canvas. Connect a right output to a left input. A subtractor subtracts the lower input. Click a multiplier or divider to edit its constant. Each feedback loop needs at least one delay. The Playground analyzes the path to y[n] with up to 32 delays and shows H(z), poles, zeros, frequency response and impulse response. Save project also saves unfinished graphs. Choose a source at the top and press Start. The graph stays selected when you open Simulator. Use Simulate to switch targets. If you disconnect a wire or introduce unstable feedback during playback, the last valid graph keeps playing until you fix it or press Stop.',
          ),
        ],
        [
          t('Graph ausrichten und bearbeiten', 'Arrange and edit the graph'),
          t(
            'Beim Einfügen und Verschieben rasten die Bausteine im Punktraster ein. „Ausrichten“ ordnet den Signalweg von links nach rechts an und führt die Rückkopplungen außen herum. Ein Punkt kennzeichnet eine Verzweigung, ein kleiner Bogen eine Kreuzung ohne Verbindung. Wähle einen Baustein oder eine Leitung und klicke unter dem Graphen auf „Auswahl löschen“ oder drücke Entf. „Graph leeren“ behält nur Ein- und Ausgang. Über „Rückgängig“ kannst du die vorherige Anordnung wiederherstellen.',
            'Blocks snap to the dot grid when added or moved. Straighten graph arranges the signal path from left to right and routes feedback around the blocks. A dot marks a branch. A small bridge marks a crossing without a connection. Select a block or wire and click Delete selection below the graph or press Delete. Clear graph keeps only the input and output. Use Undo to restore the previous layout.',
          ),
        ],
        [
          t('PDF im Digital Playground', 'Digital Playground PDF'),
          t(
            '„Exportieren“ → „PDF exportieren“ speichert den Signalflussgraphen als Vektorgrafik. Bei einem vollständigen Signalweg enthält das PDF auch H(z), Betrag und Phase mit den gewählten Achsen, Impulsantwort, Pole, Nullstellen und Koeffizienten. Bei einem unvollständigen Graphen steht der Prüfhinweis unter der Zeichnung.',
            'Choose Export → Export PDF to save the signal-flow graph as a vector drawing. A complete signal path also includes H(z), magnitude and phase with the selected scales, impulse response, poles, zeros and coefficients. For an incomplete graph, the report shows the diagnostic below the drawing.',
          ),
        ],
      ],
    },
    {
      id: 'feedback',
      title: t('Rückkopplung und Stabilität', 'Feedback and stability'),
      entries: [
        [
          t('Zustand und Verzögerung', 'State and delay'),
          t(
            'Ein z⁻¹-Block gibt beim nächsten Abtastschritt den aktuellen Eingangswert aus. So lässt sich der vorherige Ausgangswert für die nächste Berechnung verwenden. Eine Schleife ohne Verzögerung kann der Playground nicht in dieser Reihenfolge auswerten.',
            'A z⁻¹ block outputs its current input one sample later. This lets you use the previous output to calculate the next one. A feedback loop without a delay has no such evaluation order in the Playground.',
          ),
        ],
        [
          t('Pol-Nullstellen-Diagramm', 'Pole-zero diagram'),
          t(
            'Der Kreis hat Radius eins. Für einen stabilen kausalen Filter müssen alle verbleibenden Pole innerhalb dieses Kreises liegen. Je näher ein Pol am Rand liegt, desto langsamer klingt sein Anteil an der Impulsantwort ab. Eine Nullstelle auf dem Kreis unterdrückt die zugehörige Frequenz.',
            'The circle has radius one. For a stable causal filter, all remaining poles must lie inside it. As a pole approaches the circle, its contribution to the impulse response decays more slowly. A zero on the circle removes the corresponding frequency.',
          ),
        ],
      ],
    },
    {
      id: 'bank',
      title: t('Filterbank und Kaskaden', 'Filter bank and cascades'),
      entries: [
        [
          t('Blöcke zusammenstellen', 'Assemble blocks'),
          t(
            'Eine leere Filterbank leitet das Eingangssignal ohne Filterung und Oversampling weiter. Das gilt auch beim Entfernen des letzten Blocks während der Wiedergabe. Wähle einen geöffneten Entwurf oder lade gespeicherte Projekte mit Dateien laden. Erster Block legt einen Zweig an. Das + rechts im Zweig hängt den gewählten Filter in Reihe an. Mit Pfeilen verschiebst du Blöcke, mit × entfernst du sie. Duplizieren fügt rechts eine unabhängige Kopie mit der ursprünglichen Entwurfsfrequenz ein. Beim Verschieben behält jeder Block seine eigene Abstimmung. Für spätere Änderungen ersetze den Block.',
            'An empty filter bank passes the input through without filtering or oversampling. This also applies when you remove the last block during playback. Select an open design or use Load files for saved projects. First block creates a branch. The + on the right appends the chosen filter in series. Move blocks with the arrows and remove them with ×. Duplicate inserts an independent copy to the right at the original design frequency. Moving a block preserves its own tuning. Replace the block to use a revised design.',
          ),
        ],
        [
          t('Blöcke schalten', 'Switch individual blocks'),
          t(
            'Mit dem Schalter auf jeder Blockkarte oder im Simulator unter dem Diagramm überbrückst du einen Block. Sein Eingang geht unverändert an die nächste Stufe. Sind alle Blöcke eines Zweigs aus, bleibt dessen Verstärkung aktiv. Stelle den Zweig auf 0 %, um ihn stummzuschalten. Die Projektdatei speichert die Schalterstellungen.',
            'Use the switch on each block card or below the plot in Simulator to bypass a block. Its input passes straight to the next stage. Branch gain still applies when every block is off. Set the gain to 0% to mute a branch. The project file stores each block switch.',
          ),
        ],
        [
          t('Parallel verarbeiten', 'Process in parallel'),
          t(
            'Parallelzweig führt dasselbe Eingangssignal durch eine weitere Kette. Stelle je Zweig + oder − und 0 bis 400 % ein. In Reihe multiplizieren sich die komplexen Übertragungen. Parallel werden sie gewichtet und summiert. Zwei gleiche Zweige mit +100 % und −100 % löschen sich aus. Unterschiedliche Phasen oder Laufzeiten ändern die Summe.',
            'Parallel branch sends the same input into another chain. Set + or − and 0 to 400% per branch. Complex transfers multiply in series. Parallel outputs are weighted and summed. Identical branches at +100% and −100% cancel. Different phases or delays change the sum.',
          ),
        ],
        [
          t('Prüfen und simulieren', 'Inspect and simulate'),
          t(
            'Bis zu 32 Blöcke teilen sich eine Abtastrate. Der erste Block gibt sie vor. Alle Entwürfe werden dafür neu berechnet. Wähle im Diagramm einen Zweig oder den Gesamtausgang. Das Modell hat entkoppelte, angepasste Anschlüsse mit S₁₁ = S₂₂ = S₁₂ = 0. Start beginnt die Wiedergabe. „Filterbank · Live“ oder „Composer · Live“ zeigt, welcher Signalweg gerade läuft. Bei „Vorschau“ ist die Wiedergabe gestoppt. Klicke auf eine Blockkarte, um zur Filterbank zu wechseln und den Block abzustimmen. Im Simulator kannst du bei laufender Quelle zwischen Filterbank und Composer wechseln.',
            'Up to 32 blocks share one rate, initially set by the first block. Designs are recalculated at that rate. Select a branch or the total output in the plots. The model uses isolated, matched ports with S₁₁ = S₂₂ = S₁₂ = 0. Start begins playback. Filter bank · Live or Composer · Live shows which signal path is running. Preview means playback is stopped. Click a block card to switch to the bank and tune that block. Simulator lets you switch between the bank and Composer while the source keeps playing.',
          ),
        ],
      ],
    },
    {
      id: 'playback',
      title: t('Start, Stopp und Abhören', 'Playback and monitoring'),
      entries: [
        [
          t('Filter ein- und ausschalten', 'Switch filter processing on and off'),
          t(
            'Klicke während der Wiedergabe auf Filter. Im Bypass laufen die Quellen weiter und der Simulator zeigt am Ausgang das Eingangssignal. Auch das Oversampling pausiert. Klicke auf Bypass, um den aktuellen Entwurf wieder zu hören. Stopp beendet den Bypass.',
            'Click Filter during playback. In Bypass, sources continue and the simulator shows the input signal at the output. Oversampling pauses too. Click Bypass to hear the current design again. Stop clears the bypass.',
          ),
        ],
        [
          t('Während der Wiedergabe entwerfen', 'Edit during playback'),
          t(
            'Composer und Simulator steuern denselben Lauf. Die Quellen laufen beim Wechsel weiter. Änderungen an Bauelementen und gültige digitale Einstellungen werden direkt übernommen. Generatorentwürfe hörst du nach Schaltung generieren. Bei einer offenen Verbindung läuft der letzte gültige Filter weiter. Eine im Composer geänderte Abtastrate gilt beim nächsten Start.',
            'Composer and Simulator share one session. Sources keep playing when you switch views. Component edits and valid digital settings take effect live. Generator drafts take effect after Generate circuit. An open connection keeps the last valid filter running. A sample rate changed in Composer takes effect at the next start.',
          ),
        ],
        [
          t('Live-Abstimmung', 'Live tuning'),
          t(
            'Aktiviere die Live-Abstimmung in der Wiedergabesteuerung. Signalfluss, Koeffizienten, FIR-Impulsantwort und IIR-Polstellen folgen der Live-Abstimmung. Die Toleranzmaske behält deinen Entwurf zum Vergleich. Verschiebe beim Tief- oder Hochpass die Grenzfrequenz, beim Bandpass oder der Bandsperre die Mittenfrequenz. Wähle neben dem Schieber „Logarithmisch“ für gleiche Frequenzverhältnisse oder „Linear“ für gleiche Schritte in Hertz. Beim Umschalten bleibt die Frequenz erhalten. Für genaue Werte gibt es ein Eingabefeld. Mit „Oben anheften“ bleibt der Regler beim Scrollen sichtbar. Ein weiterer Klick löst ihn wieder. Klicke in der Filterbank auf eine Blockkarte oder wähle im Simulator unter „Filterblock“ den Zweig und die Blocknummer. Die anderen Blöcke behalten ihre Live-Frequenzen. Der Rückstellpfeil setzt den gewählten Block zurück, „Alle zurücksetzen“ die gesamte Bank. Bei Analog/WDF folgen Schaltung, Signalflussgraph, Bauteilliste, Gleichungen und Frequenzgänge dem Schieber. Die aufklappbaren Tabellen zeigen die aktuellen Bauteilwerte, Torwiderstände und unabhängigen Koeffizienten des Signalflussgraphen. Bei reflexionsfreien Dreitoradaptoren erscheint nur γ₁, bei allgemeinen γ₁ und γ₂. Die Werte werden mit voller Rechengenauigkeit angezeigt. Eine auf die Bezugsfrequenz eingestellte Vorverzerrung folgt der Verschiebung. Wenn die Live-Berechnung wiederholt zu langsam ist, zeigt der Regler einen Hinweis und übernimmt die Frequenz beim Loslassen. Die Abstimmung ist temporär. Ausschalten stellt den ursprünglichen Filter wieder her.',
            'Enable Live tuning in the playback controls. Signal flow, coefficients, the FIR impulse response and IIR poles follow live tuning. The tolerance mask keeps your draft for comparison. Move the cutoff for a low-pass or high-pass, or the center frequency for a band-pass or band-stop. Choose Logarithmic for equal frequency ratios or Linear for equal steps in hertz. Switching scales preserves the current frequency. You can also type an exact value. Select “Pin on top” to keep the slider visible while scrolling. Select it again to unpin. Click a card in the filter bank or select its branch and block number under Filter block in Simulator. Each block keeps its own live frequency. The reset arrow restores the selected block. Reset all restores the whole bank. In Analog/WDF the circuit, signal-flow graph, component list, equations and frequency responses follow the slider. Expand the live tables to see component values, port resistances and independent signal-flow coefficients. Adapted three-port adaptors show only γ₁. General ones show γ₁ and γ₂. The coefficients are displayed at full precision. Prewarping matched to the reference follows the shift. If updates are repeatedly too slow, a note appears beside the slider and the frequency takes effect on release. Tuning is temporary. Switch it off to restore the original filter.',
          ),
        ],
        [
          t('Abhören oder messen', 'Monitor or measure'),
          t(
            'Die Vorschau zeigt intern erzeugte Signale im Stillstand. Start verarbeitet fortlaufend. Wähle Eingang für das direkte Signal oder Ausgang für das gefilterte Signal. Stumm und Lautstärke gelten für beide Ansichten und wirken nur auf das Abhören. CLIP bedeutet, dass mindestens ein Spitzenwert Vollaussteuerung erreicht. Senke die Quell- oder Zweigpegel.',
            'Preview shows generated signals while stopped. Start processes continuously. Choose Input for the dry mix or Output for the filtered signal. Mute and volume are shared between views and only affect monitoring. CLIP means a peak has reached full scale. Reduce source or branch levels.',
          ),
        ],
        [
          t('Takt wählen', 'Choose a clock'),
          t(
            'Auto (Eingang) prüft beim Start zuerst das aktive Mikrofon, sonst die erste aktive externe Quelle und danach die Browserrate. Weitere Eingänge werden an den gemeinsamen Takt angepasst. Bei einer ungeeigneten Rate beachte die angezeigte Ersatzrate. Manuell stehen Audio-Raten von 8 bis 192 kHz je nach Gerät bereit.',
            'Auto (input) checks the active microphone at start, then the first enabled external source if there is no microphone, then the browser clock. Other inputs adapt to the selected rate. Check the displayed fallback if a rate is unavailable. Manual audio rates range from 8 to 192 kHz depending on device support.',
          ),
        ],
        [
          t('Oversampling', 'Oversampling'),
          t(
            'Wähle unter Eingangssignale den Faktor 2×, 4×, 8× oder 16×. Die Abtastrate oben gilt für Ein- und Ausgang. Bei 48 kHz und 4× wird die gesamte Stereomischung auf 192 kHz hochgetastet. Alle Filter und Zweige laufen mit 192 kHz. Ein Tiefpass begrenzt das Signal vor der Rückkehr auf 48 kHz. Der Analyzer misst vor und nach der Umwandlung, die Referenzkurve zeigt den Filter allein. Oversampling erhöht die Rechenlast und verzögert den Ausgang um 80 bis 94 Eingangssamples. Mit „Aus“ umgehst du beide Wandler.',
            'Under Input signals, select 2×, 4×, 8× or 16×. The sample rate at the top sets the input and output clock. With 48 kHz and 4×, the entire stereo mix is upsampled to 192 kHz. All filters and branches run at 192 kHz. A low-pass filter limits the signal before downsampling to 48 kHz. The analyzer measures before and after conversion. The reference curve shows the filter alone. Oversampling increases CPU load and delays the output by 80 to 94 input samples. Select Off to bypass both converters.',
          ),
        ],
        [
          t('Hohe Abtastraten', 'High sample rates'),
          t(
            'Liegt die Eingangsrate außerhalb der Audio-Raten, arbeiten nur interne Generatoren und Messungen. Pro realer Sekunde verarbeitet die Simulation 48 000 Eingangssamples. Für Ton, Mikrofon und Streams wähle eine Audio-Rate und erhöhe bei Bedarf den Filtertakt mit Oversampling. Ein manueller Wechsel der Eingangsrate beendet die Wiedergabe. Beim Wechsel des Projekt-Tabs endet der Lauf.',
            'When the input rate is outside the audio range, only internal generators and analysis are available. The simulation processes 48,000 input samples per wall-clock second. For monitoring, microphone and streams, select an audio rate and use oversampling to raise the filter clock as needed. Manually changing the input rate stops playback. Switching project tabs ends the session.',
          ),
        ],
      ],
    },
    {
      id: 'sources',
      title: t('Quellen, Layer und Pegel', 'Sources, layers and levels'),
      entries: [
        [
          t('Schnellauswahl im Composer', 'Quick selection in Composer'),
          t(
            'Klicke neben Start oder Stopp auf die Quelle, anfangs Sinus. Wähle das Signal und stelle den Pegel ein. Bei laufender Wiedergabe hörst du den Wechsel direkt. Wähle für eine Audiodatei zuerst die Datei aus oder bestätige eine eigene Stream-URL mit Enter. Der Link unten öffnet die Mischung und Analyse im Simulator.',
            'Click the source next to Start or Stop, initially Sine. Choose a signal and adjust its level. Playback follows your selection. For a local file, choose the file first. Press Enter to confirm a custom stream URL. The link at the bottom opens mixing and analysis in Simulator.',
          ),
        ],
        [
          t('Testsignal wählen', 'Choose a test signal'),
          t(
            'Sinus testet eine Frequenz. Rechteck, Dreieck und Sägezahn enthalten Oberwellen. Weißes, rosa und braunes Rauschen verteilen Energie unterschiedlich über die Frequenz. Impuls und Sprung zeigen das Einschwingverhalten. Lineare und logarithmische Sweeps durchlaufen Start- und Endfrequenz in der eingestellten Zeit.',
            'Sine tests a single frequency. Square, triangle and sawtooth contain harmonics. White, pink and brown noise distribute energy differently across frequencies. Impulse and step reveal transients. Linear and logarithmic sweeps traverse the start and end frequencies over the selected duration.',
          ),
        ],
        [
          t('Konstante', 'Constant'),
          t(
            'Wähle „Konstante“ und stelle den Wert mit dem Regler von −1 bis +1 ein. Im Zahlenfeld kannst du auch größere Beträge eingeben. Die Konstante geht direkt in die Mischung ein. Addiere 0,1 für einen Gleichanteil oder multipliziere mit −1, um das Vorzeichen umzukehren. Mit „DC anzeigen“ siehst du im Spektrum auch 0 Hz.',
            'Choose Constant and use the slider from −1 to +1. The number field also accepts larger magnitudes. The constant enters the mix directly. Add 0.1 for a DC offset or multiply by −1 to invert the signal. Use Show DC to include 0 Hz in the spectrum.',
          ),
        ],
        [
          t('Quellen und Layer einklappen', 'Collapse sources and layers'),
          t(
            'Über den Pfeil links im Kopf einer Quelle oder eines Layers klappst du die Einstellungen ein und aus. Die Wiedergabe läuft weiter. Bei Quellen siehst du Signalart und Werte, bei Layern die Zahl aktiver Quellen und die Mischung. Die Schalter der eingeklappten Quellen bleiben bedienbar.',
            'Use the arrow to the left of a source or layer to collapse or expand its settings. Playback continues. Each source shows its signal type and values, and each layer shows the active source count and mix. You can still switch a collapsed source on or off.',
          ),
        ],
        [
          t('Mischung aufbauen', 'Build a mix'),
          t(
            'Mit + Quelle hinzufügen erweiterst du den Layer. Klicke auf seinen Namen zum Umbenennen. + Layer hinzufügen beginnt eine neue Gruppe. Nutze Zuordnung und Pfeile zum Verschieben. +, − und × werden innerhalb jedes Layers von oben nach unten ausgewertet, danach zwischen den Layern. Ausgeschaltete Quellen werden übersprungen.',
            'Use + Add source to extend a layer. Click its name to rename it. + Add layer starts a group. Use Assign to and the arrows to move sources. The mixer evaluates +, − and × from top to bottom within each layer, then between layers. Disabled sources are skipped.',
          ),
        ],
        [
          t('Beispiel mit zwei Seitenbändern', 'Two-sideband example'),
          t(
            'Multipliziere in Layer 1 zwei Sinustöne mit 1000 und 100 Hz. Im Eingangsspektrum erscheinen 900 und 1100 Hz. Addiere in Layer 2 einen 1000-Hz-Ton als Träger. 100 % entsprechen 0 dB, 50 % etwa −6,02 dB und 0 % Stille. Beide Pegelfelder ändern dieselbe Amplitude.',
            'Multiply 1000 Hz and 100 Hz sine waves in Layer 1. The input spectrum shows 900 and 1100 Hz. Add a 1000 Hz carrier in Layer 2. A level of 100% is 0 dB, 50% is about −6.02 dB and 0% is silence. Both level fields change the same amplitude.',
          ),
        ],
        [
          t('Eigene Audiodatei öffnen', 'Open your own audio file'),
          t(
            'Klicke in der Schnellwahl oder im Simulator neben dem Signal auf „Datei“ oder ziehe eine Aufnahme auf die Signalzeile. Starte die Wiedergabe und wähle unter „Abhören“ den Ausgang. Vergleiche ihn per Bypass mit dem Original. Die Datei läuft in Schleife. Über „Datei ersetzen“ oder das × neben dem Namen wechselst oder entfernst du sie. Für eine zweite Aufnahme füge eine weitere Quelle hinzu. Die Datei bleibt in diesem Tab, wird nicht hochgeladen und beim Neuladen oder Schließen freigegeben. Projektdateien enthalten keine Aufnahmen.',
            'Click File beside the signal in the quick menu or Simulator, or drop a recording onto the signal row. Start playback and choose Output under Monitor. Use Bypass to compare the sound with the original. The file loops. Choose Replace file or the × beside the name to change or remove it. Add another source for a second recording. Files stay in this tab, are never uploaded and are released when you reload or close the tab. Saved projects exclude recordings.',
          ),
        ],
        [
          t('Zu einer Stelle springen', 'Seek within a recording'),
          t(
            'Sobald eine Datei geladen ist, erscheint oben in der Wiedergabebox ein Positionsregler. Ziehe ihn vor dem Start an die gewünschte Stelle oder springe während der Wiedergabe. Die Zeit rechts zählt bis zum Ende der Aufnahme herunter. Bei mehreren Dateien wählst du links die Quelle aus. Die anderen Spuren laufen weiter. Bei jeder Wiederholung beginnt der Countdown von vorn. Stopp setzt die Wiedergabe auf den Anfang zurück.',
            'After loading a file, use the slider at the top of the workspace to choose a starting point or jump during playback. The time on the right counts down to the end of the recording. If several files are loaded, select a source on the left. The other tracks keep playing. The countdown restarts on each loop. Stop rewinds the recording.',
          ),
        ],
        [
          t('Audioformate', 'Audio formats'),
          t(
            'Je nach Browser und Betriebssystem kannst du unter anderem MP3, WAV, FLAC, AAC, M4A, Ogg Vorbis, Opus und WebM öffnen. Zusätzliche lokale Decoder unterstützen Varianten von WAV, AU/SND, AIFF/AIFC, CAF, FLAC, Ogg Vorbis, Opus, AMR, GSM, WavPack, True Audio, Musepack, QOA und Tracker-Modulen. Prüfe bei RAW/PCM vor dem Import Abtastrate, Kanäle, Zahlenformat, Byte-Reihenfolge und Dauer. Entscheidend ist die Kodierung in der Datei. Wenn eine Aufnahme nicht funktioniert, exportiere sie als PCM-WAV.',
            'Browser and operating system support varies for MP3, WAV, FLAC, AAC, M4A, Ogg Vorbis, Opus and WebM. Additional local decoders handle variants of WAV, AU/SND, AIFF/AIFC, CAF, FLAC, Ogg Vorbis, Opus, AMR, GSM, WavPack, True Audio, Musepack, QOA and tracker modules. For RAW/PCM, check the sample rate, channels, sample format, byte order and duration before importing. Playback depends on the codec inside the file. If a recording fails, try exporting it as PCM WAV.',
          ),
        ],
        [
          t('Radiosender suchen', 'Find radio stations'),
          t(
            'Wähle „Internetradio“ im Simulator oder in der Schnellwahl. Gib einen Sendernamen oder ein Thema ein und drücke Enter oder die Lupe. Die Tasten Downtempo, Ambient und Lounge starten eine Genresuche. Radio Browser erhält den Suchbegriff erst beim Absenden. Suchbegriff und Treffer bleiben nach der Senderwahl sichtbar. Neben MP3 und AAC erscheinen je nach Browser auch Ogg/Vorbis, Opus und FLAC. Beim Auswählen prüft der Browser die Verbindung direkt zum Sender. Schlägt die Prüfung fehl, bleibt die bisherige Quelle ausgewählt.',
            'Choose “Internet radio” in Simulator or in the quick source menu. Enter a station name or topic and press Enter or the search button. Downtempo, Ambient and Lounge start a genre search. Radio Browser receives the query only when you submit it. The query and results stay visible after selection. Depending on your browser, results can include Ogg Vorbis, Opus and FLAC alongside MP3 and AAC. Selecting a result checks playback directly with that station. If the check fails, the current source stays selected.',
          ),
        ],
        [
          t('Datei, Radio und Mikrofon', 'File, radio and microphone'),
          t(
            'Verfügbare ID3-Felder erscheinen bei der Quelle. Wähle für Radio einen Sender oder gib eine direkte Audiostream-URL ein. ICY-Informationen sind vom Sender und der CORS-Freigabe abhängig. Für das Mikrofon nutze HTTPS oder localhost und erlaube den Zugriff beim Start. Verwende Kopfhörer gegen Rückkopplung. Stopp gibt das Mikrofon frei.',
            'Available ID3 fields appear with the source. Pick a station or enter a direct audio stream URL. ICY metadata depends on the station and its CORS permissions. For microphone input use HTTPS or localhost and grant access at start. Use headphones to prevent feedback. Stop releases the microphone.',
          ),
        ],
      ],
    },
    {
      id: 'fft',
      title: t('FFT und Messansichten', 'FFT and analyzer views'),
      entries: [
        [
          t('Ansichten und Kanal', 'Views and channel'),
          t(
            'Wähle links oder rechts und als Abgriff Eingang, Ausgang oder beide. Spektrum zeigt Frequenzlinien, Balken gruppieren die Werte, das Spektrogramm zeigt den zeitlichen Verlauf als Farben. Vergleiche beide Signale zusammen, links/rechts oder oben/unten. Spektrogramm und Wasserfall zeigen beide Signale in getrennten Diagrammen. Aus blendet die Darstellung aus.',
            'Pick left or right and select input, output or both. Spectrum shows frequency lines, Bars group values and Spectrogram shows changes over time in color. Compare both signals overlaid, side by side or stacked. Spectrogram and Waterfall show each signal in a separate plot. Off hides the display.',
          ),
        ],
        [
          t('Spektrogramm und Wasserfall', 'Spectrogram and Waterfall'),
          t(
            'Im Spektrogramm steht die Farbe für den Pegel. Die neueste Messung liegt oben. Im Wasserfall zeigt die Höhe den Pegel, die neueste Kurve liegt vorne. Wähle mit Zeitfenster zwischen 0,5 und 60 Sekunden. Bei langsamer Simulation steht die entsprechende Modellzeit daneben. Beide Ansichten teilen den Verlauf. Ein längeres Fenster füllt sich während der Aufnahme. Messpunkte beziehen sich auf das aktuelle Spektrum oder die gespeicherten Maxima.',
            'In Spectrogram, color represents level and the newest spectrum is at the top. In Waterfall, height represents level and the newest trace is at the front. Set Time span from 0.5 to 60 seconds. Slowed simulations also show the corresponding model time. Both views share their history. Longer windows fill as data arrives. Markers refer to the current spectrum or held peaks.',
          ),
        ],
        [
          t('Farbskala wechseln', 'Choose a color map'),
          t(
            'Wähle die Farbskala neben dem Zeitregler. Im Wasserfall und Spektrogramm steht dieselbe Farbe für denselben Pegel. Die Legende zeigt die Grenzen des gewählten Pegelbereichs. Der Wasserfall bietet zusätzlich „Signal“ für die getrennten Farben von Eingang und Ausgang. Du kannst die Skala auch bei eingefrorener Anzeige wechseln. PNG übernimmt die Auswahl.',
            'Choose a color map next to the time slider. The same color represents the same level in Waterfall and Spectrogram. The legend follows the selected level range. In Waterfall, Signal restores the separate input and output colors. You can change maps on a frozen display. PNG captures use the selected map.',
          ),
        ],
        [
          t('Diagrammhöhe anpassen', 'Resize plots'),
          t(
            'Ziehe den Griff unter dem Wasserfall oder Spektrogramm nach unten. Mit den Pfeiltasten kannst du die Höhe schrittweise ändern. Höhe zurücksetzen oder ein Doppelklick auf den Griff stellt die automatische Größe wieder her.',
            'Drag the grip below the waterfall or spectrogram downwards. Use the arrow keys to adjust the height in steps. Reset height or double-click the grip to restore automatic sizing.',
          ),
        ],
        [
          t('Auflösung einstellen', 'Adjust resolution'),
          t(
            'Öffne Frequenzbereich und FFT-Einstellungen. Bei 48 kHz und 4096 Samples beträgt der Linienabstand ohne Auffüllung 11,72 Hz. Mehr Samples oder FFT Zoom verlängern die Messzeit und trennen nahe Töne besser. Zero Padding verdichtet das Frequenzraster. Überlappung beeinflusst, wie häufig neue Fenster starten.',
            'Expand Frequency range and FFT settings. At 48 kHz and 4096 samples the unpadded bin spacing is 11.72 Hz. More samples or FFT Zoom increase observation time and help separate nearby tones. Zero Padding refines the frequency grid. Overlap changes how frequently new windows begin.',
          ),
        ],
        [
          t('Fenster und Pegel', 'Windows and levels'),
          t(
            'Beginne mit Hann. Flat Top hilft beim Ablesen einzelner Tonpegel. DC entfernen unterdrückt den Mittelwert. Log Hz spreizt tiefe Frequenzen. Die FFT zeigt Spitzenamplituden in FS oder dBFS, die Stereoanzeigen zeigen Effektivwerte. Ein voll ausgesteuerter Sinus hat 0 dBFS Spitze und etwa −3 dBFS RMS. Filter |S₂₁| ist die berechnete Referenz.',
            'Start with Hann. Flat Top helps measure an isolated tone. Remove DC suppresses the mean. Log Hz expands low frequencies. FFT shows peak amplitudes in FS or dBFS while stereo meters show RMS. A full-scale sine has a 0 dBFS peak and about −3 dBFS RMS. Filter |S₂₁| is the calculated reference.',
          ),
        ],
        [
          t('Werte unter dem Spektrum', 'Readings below the spectrum'),
          t(
            'Für Eingang und Ausgang siehst du jeweils die stärkste Frequenzlinie im sichtbaren Bereich und ihren Spitzenpegel. Der Filter kann die stärkste Komponente so weit dämpfen, dass am Ausgang eine andere Frequenz dominiert. Das FFT-Raster erklärt kleine Abweichungen von der eingestellten Tonfrequenz. Bei 48 kHz und 4096 FFT-Punkten liegt die nächste Linie zu 1 kHz bei rund 996 Hz.',
            'Each reading shows the strongest frequency bin in the visible range and its peak level. The filter can attenuate the dominant input tone enough for a different frequency to dominate the output. The FFT grid explains small offsets from the source frequency. At 48 kHz with 4096 FFT points, the closest bin to 1 kHz is about 996 Hz.',
          ),
        ],
        [
          t('Frequenz und Pegel vergrößern', 'Zoom frequency and level'),
          t(
            'Ziehe unter dem Diagramm die beiden Frequenzgriffe oder markiere in der Gesamtansicht einen Ausschnitt. Ziehe den farbigen Abschnitt zum Verschieben. Links begrenzen zwei Griffe den sichtbaren Pegel. Im Spektrogramm ändern sie die Farbskala, bei der Wellenform den Ausschnitt der Amplitude. „Gesamt“ und der Rückstellpfeil setzen die Achsen getrennt zurück. Der Zoom funktioniert auch in der eingefrorenen Anzeige.',
            'Drag the frequency handles below the plot or select an interval on the full track. Drag the colored section to pan. The two handles on the left set the displayed levels. They adjust the color scale in the spectrogram and the amplitude interval in waveform view. Full range and the reset arrow restore the axes independently. You can also zoom a frozen display.',
          ),
        ],
        [
          t('Wellenform und Sweep-Pegel', 'Waveform and sweep levels'),
          t(
            'Wellenform zeigt Samples über der Zeit. Wähle Zeitfenster und Auto Y oder eine feste Amplitude. Auto T folgt einem einzelnen Sweep. Für Sweep-Pegel aktiviere nur einen Sweep. Langsameres Durchlaufen verringert Einschwingfehler. Erhöhe bei Lücken im Tieftonbereich die Samplezahl.',
            'Waveform shows samples over time. Set the time span and Auto Y or a fixed amplitude. Auto T tracks a single sweep. For Sweep levels enable only one sweep. Sweep more slowly to reduce transient errors. Increase sample count for gaps at low frequencies.',
          ),
        ],
      ],
    },
    {
      id: 'sweep',
      title: t('Einen Frequenzgang messen', 'Measure a frequency response'),
      entries: [
        [
          t('Linear oder logarithmisch?', 'Linear or logarithmic?'),
          t(
            'Der lineare Sweep durchläuft pro Sekunde gleich viele Hertz. Auf der linearen Frequenzachse entsteht eine Gerade. Der logarithmische Sweep verbringt gleich viel Zeit pro Oktave. Das erleichtert Messungen im Bass.',
            'A linear sweep covers the same number of hertz each second and traces a straight line on a linear frequency axis. A logarithmic sweep spends equal time in each octave, which gives bass frequencies more time to settle.',
          ),
        ],
        [
          t('Den Pegelunterschied ablesen', 'Read the level difference'),
          t(
            'Wähle genau einen Sweep. Schalte alle anderen Quellen aus. Öffne Sweep-Pegel und wähle Eingang und Ausgang für denselben Kanal. Ziehe bei derselben Frequenz den Eingangspegel in dBFS vom Ausgangspegel ab. Das Ergebnis ist die Verstärkung in dB. Für die positive Einfügedämpfung kehrst du das Vorzeichen um.',
            'Enable exactly one sweep and turn off the other sources. Open Sweep levels and choose input and output on the same channel. At a given frequency, subtract the input level in dBFS from the output level. The result is gain in dB. Reverse the sign for positive insertion loss.',
          ),
        ],
        [
          t('Messfehler erkennen', 'Recognize measurement errors'),
          t(
            'Warte nach Start mindestens eine volle Periode. Blende die Filterkurve zum Vergleich ein. Verlängere bei Abweichungen die Periode und erhöhe bei Lücken im Bass die Anzahl der Samples. Prüfe einzelne Stellen anschließend mit einem festen Sinus. Am Sprung vom Ende zum Anfang des Sweeps können Einschwingvorgänge sichtbar sein.',
            'After Start, wait for a full period. Show the filter curve for comparison. Increase the period if the traces disagree and use more samples if gaps appear at low frequencies. Check individual points with a steady sine. The jump from the end back to the start of a sweep can introduce transients.',
          ),
        ],
      ],
    },
    {
      id: 'measure',
      title: t('Messpunkte und Fenster', 'Markers and windows'),
      entries: [
        [
          t('A/B und weitere Punkte', 'A/B and more points'),
          t(
            'Aktiviere A/B. Ein Klick ins Diagramm verschiebt den nächsten Messpunkt. Nutze die Regler zur Feinpositionierung und + Messpunkt für C, D und weitere Punkte. Wähle zwei Punkte und die gewünschte Verknüpfung. Zoom grenzt den Frequenzbereich auf das Paar ein. Vollband setzt die Grenzen zurück. In der Wellenform misst du auch horizontale Amplituden.',
            'Enable A/B. Click the plot to move the nearest cursor. Fine-tune with the sliders and use + Marker for C, D and more points. Select two points and a marker operation. Zoom restricts the frequency span to this pair. Full band restores the range. Waveform also supports horizontal amplitude markers.',
          ),
        ],
        [
          t('Messpunkte vergleichen', 'Compare markers'),
          t(
            'Bei A → B ist A der Bezugspunkt. Die Differenz ist B − A, der Abstand ist immer positiv oder null. Das Verhältnis B / A verwendet lineare Amplituden, auch bei Anzeige in dBFS. Der Mittelwert ist das arithmetische Mittel in der angezeigten Einheit. Wähle den jeweils anderen Punkt, um die Reihenfolge zu tauschen. Ein Strich kennzeichnet fehlende oder undefinierte Werte.',
            'For A → B, A is the reference. Difference gives B − A and Distance gives its absolute value. Ratio divides B by A using linear amplitudes even in dBFS mode. Mean averages the two values in the displayed unit. Select the opposite point to swap the order. A dash indicates missing or undefined values.',
          ),
        ],
        [
          t('Bandbreite, Güte und Steigung', 'Bandwidth, Q and slope'),
          t(
            'Setze die Punkte auf die gewünschten Bandgrenzen, etwa die beiden −3-dB-Punkte. Die Bandbreite ist der Frequenzabstand, die geometrische Mitte ist √(f₁ · f₂) und die Güte Q ist die Mittenfrequenz geteilt durch die Bandbreite. Die Steigung misst die Pegeländerung des jeweiligen Signals pro Oktave und Dekade. Sie hängt auch von der Quelle ab. Bei der Wellenform zeigt sie die Amplitudenänderung pro Sekunde.',
            'Place the markers at the band edges, for example the two −3 dB points. Bandwidth is the frequency separation, the geometric center is √(f₁ · f₂) and Q is the center frequency divided by bandwidth. Slope measures each signal’s level change per octave and decade, so it also depends on the source. In waveform view it measures amplitude change per second.',
          ),
        ],
        [
          t('Diagramm als PNG speichern', 'Save the plot as PNG'),
          t(
            'PNG speichert die aktuelle Ansicht mit Achsen, Legende, Messpunkten, Filter, Quelle, Messparametern und lokaler Uhrzeit. Bei eingefrorener Anzeige gilt die Uhrzeit des Einfrierens. Die Datei enthält den Projektnamen. Prüfe ihn vor der Weitergabe.',
            'PNG saves the current plot with axes, legend, markers, filter, source, measurement settings and local time. A frozen display uses the time it was frozen. The image includes the project name. Check it before sharing.',
          ),
        ],
        [
          t('Einfrieren und Maxima', 'Freeze and peaks'),
          t(
            'Anzeige einfrieren hält die aktuelle Darstellung bei laufendem Ton fest. Peak Hold sammelt Maxima pro Frequenzlinie. Maxima messen liest diese Spitzen aus. Lösche den Speicher vor einem neuen Versuch. CSV exportiert die Messreihen für Eingang und Ausgang des ausgewählten Kanals.',
            'Freeze display holds the current view while playback continues. Peak Hold collects maxima per frequency bin. Measure peaks reads those values. Clear peaks before a new experiment. CSV exports the selected channel’s input and output traces.',
          ),
        ],
        [
          t('Mehrere Ansichten gleichzeitig', 'Multiple simultaneous views'),
          t(
            'Öffne über Plots abkoppeln ein neues Fenster oder einen neuen Tab. Im Simulator kann jedes Fenster eine eigene Ansicht mit eigenen FFT- und Messoptionen verwenden. Im Composer teilen abgekoppelte Schaltung und Diagramme das Projekt. Wieder andocken bringt dich zurück. Halte den ursprünglichen Studio-Tab geöffnet.',
            'Use Detach plots to open a new window or tab. Each Simulator window can have its own view, FFT and measurements. In Composer the detached circuit and plots share the project. Dock back returns you to the workspace. Keep the original studio tab open.',
          ),
        ],
      ],
    },
    {
      id: 'export',
      title: t('Speichern und Export', 'Saving and export'),
      entries: [
        [
          t('Screenshots im Composer', 'Composer screenshots'),
          t(
            'Das Kamerasymbol speichert das jeweilige Diagramm mit Legende als PNG. Bei Schaltung, WDF-Adaptoren und WDF-Signalflussgraph bestimmt der aktuelle Zoom den Ausschnitt. Bei IIR, FIR und Filterbank enthält das Bild auch die seitlich herausragenden Stufen.',
            'The camera saves each plot and its legend as a PNG. For circuits, WDF adaptors and WDF signal-flow graphs, zoom and pan to frame the picture. IIR, FIR and filter bank images include stages outside the horizontal scroll area.',
          ),
        ],
        [
          t('Weiterbearbeiten', 'Continue editing'),
          t(
            'Exportieren → Projekt speichern lädt eine JSON-Datei mit dem angewendeten Entwurf, der Schaltung, WDF-Einstellungen und der Filterbank herunter. Öffnen lädt die Datei in einen neuen Tab. Mixer, lokale Medien, Messdaten und unbestätigte Entwürfe bleiben außerhalb der Datei.',
            'Export → Save project downloads JSON with the applied design, circuit, WDF settings and filter bank. Open loads the file in a new tab. Mixer settings, local media, measurements and unapplied drafts are excluded.',
          ),
        ],
        [
          t('Berechnungen und Zeichnungen', 'Calculations and drawings'),
          t(
            '„LaTeX exportieren“ und „PDF exportieren“ erstellen einen Bericht mit Schaltbild, Bauteilliste, Matrizen und Diagrammen. Die markierte Stufe in der Kette zeigt, für welches Zweitor die Formeln gelten. In der WDF-Ansicht kommen Adaptorenstruktur, Bauteilwerte, Torwiderstände, unabhängige Koeffizienten und Vergleichskurven hinzu. CSV liefert Messreihen, Touchstone die S-Parameter und „WDF exportieren“ die digitalen Modelldaten.',
            'Export LaTeX and Export PDF create an illustrated report with schematic, component list, matrices and plots. The highlighted stage identifies the two-port described by the equations. WDF view adds the adaptor network, component values, port resistances, independent coefficients and comparison plots. CSV provides numeric traces, Touchstone provides S-parameters and Export WDF provides the digital model data.',
          ),
        ],
        [
          t('Dokument vorbereiten', 'Prepare a document'),
          t(
            'Unter „Schaltung als TikZ / PDF“ wählst du die Schaltzeichen, Quelle und Last und die WDF-Seiten aus. Matrizen lassen sich weglassen, als Formeln setzen oder als Kommentare in der TeX-Datei sichern. Ergänze bei Bedarf Betrag und Phase der S-Parameter sowie die Dämpfung und Phase von S₂₁. Die PDF-Datei wird lokal erzeugt.',
            'Open Circuit as TikZ / PDF to choose circuit symbols, source and load visibility and WDF pages. Omit matrices, typeset them, or keep them as comments in the TeX file. Optionally add S-parameter magnitude and phase, S₂₁ attenuation and S₂₁ phase. The PDF is generated locally.',
          ),
        ],
        [
          t('Lokale Verarbeitung', 'Local processing'),
          t(
            'Entwurf, Messung und Dateiverarbeitung laufen im Browser. Die optionale Sendersuche fragt Radio Browser ab. Beim Auswählen eines Treffers und bei der Wiedergabe verbindet sich der Browser direkt mit dem Sender. Die optionale lokale API ermöglicht zusätzliche Automatisierung. Der Status in der Kopfzeile zeigt die Verbindung an, sofern Platz vorhanden ist.',
            'Designs, measurements and files are processed in the browser. The optional station search queries Radio Browser. Selecting a result or playing a stream connects directly to the station. The optional local API supports automation. The header shows connection status when space permits.',
          ),
        ],
      ],
    },
    {
      id: 'formats',
      title: t('Dateiformate und Austausch', 'File formats and interchange'),
      entries: [
        [
          t('JSON und WDF', 'JSON and WDF'),
          t(
            'Öffnen erwartet eine Projektdatei aus Projekt speichern. WDF exportieren in der WDF-Ansicht liefert dagegen Daten zur Implementierung des Wellendigitalfilters. Bewahre die Projektdatei zusätzlich auf, wenn du später Bauteile ändern möchtest.',
            'Open expects a project file from Save project. Export WDF in the WDF view provides data for implementing the wave digital filter. Keep the project file as well if you plan to edit components later.',
          ),
        ],
        [
          t('CSV und Touchstone', 'CSV and Touchstone'),
          t(
            'Verwende CSV am jeweiligen Diagramm für eine Tabellenkalkulation. Prüfe vor dem Import die Einheiten in der Kopfzeile. Im analogen Composer erzeugt Exportieren → Touchstone exportieren eine .s2p-Datei für Zweitorprogramme. Vergleiche die Bezugsimpedanzen, bevor du Kurven übereinanderlegst.',
            'Use CSV on the relevant plot for a spreadsheet. Check the header for units before importing. In the analog Composer, Export → Export Touchstone writes a two-port .s2p file for network analysis software. Compare reference impedances before overlaying the curves.',
          ),
        ],
        [
          t('PNG, PDF und LaTeX', 'PNG, PDF and LaTeX'),
          t(
            'PNG hält die aktuelle Ansicht fest. Nutze ein Vektor-PDF für den Druck oder bearbeite den LaTeX-Quelltext. Im Digital Playground gibt es einen PDF-Bericht und einzelne Formeln zum Kopieren. Wenn die Filterbank aktiv ist, wechsle für den Bericht eines einzelnen Filters zurück zu dessen Entwurf im Composer.',
            'PNG captures the current view. Use a vector PDF for print or edit the LaTeX source. Digital Playground offers a PDF report and individual formulas to copy. If the filter bank is active, return to the individual design in Composer to export its report.',
          ),
        ],
      ],
    },
    {
      id: 'automation',
      title: t('Optionale lokale API und MCP', 'Optional local API and MCP'),
      entries: [
        [
          t('Lokale Installation', 'Local installation'),
          t(
            'Die Webversion funktioniert eigenständig. Für die zusätzliche REST- und MCP-Steuerung installiere die Abhängigkeiten im Projekt mit npm ci, erstelle die Anwendung mit npm run build und starte sie mit npm start. Öffne den lokalen Editor unter http://127.0.0.1:4310/ und die interaktive Schnittstellenbeschreibung unter /docs.',
            'The web version works independently. For optional REST and MCP control, run npm ci in the project, build with npm run build and launch with npm start. Open the local editor at http://127.0.0.1:4310/ and the interactive API reference at /docs.',
          ),
        ],
        [
          t('Analogfilter erzeugen', 'Create an analog filter'),
          t(
            'POST /api/filters/synthesize mit einem leeren JSON-Objekt {} liefert den Standardentwurf. POST /api/filters oder das MCP-Werkzeug create_filter öffnet ihn im verbundenen Editor. Verwende bei mehreren Fenstern list_filter_windows und wähle die windowId. Frequenzangaben erfolgen in Hz.',
            'POST /api/filters/synthesize with an empty JSON object {} returns the default design. POST /api/filters or the create_filter MCP tool opens it in a connected editor. With multiple windows use list_filter_windows to select a windowId. Frequencies are in Hz.',
          ),
        ],
        [
          t('Änderungen kontrollieren', 'Manage edits'),
          t(
            'Lies mit get_filter_tab den aktuellen Stand. Übergib die gelesene Revision als expectedRevision bei Änderungen. Bei Konflikten lies erneut, bevor du schreibst. Speichere das Ergebnis als JSON. Die lokale API archiviert keine Projekte.',
            'Use get_filter_tab to read the current state. Pass its revision as expectedRevision when editing. If a conflict occurs, read the tab again before writing. Save the result as JSON. The local API does not archive projects.',
          ),
        ],
      ],
    },
    {
      id: 'glossary',
      title: t('Messgrößen und Einheiten', 'Quantities and units'),
      entries: [
        [
          t('Hz, Abtastrate und Nyquist-Grenze', 'Hz, sample rate and Nyquist limit'),
          t(
            'Die Signalfrequenz zählt Schwingungen pro Sekunde. Die Abtastrate zählt Messwerte pro Sekunde. Bei 48 kHz hat ein Sinus mit 1 kHz genau 48 Abtastwerte pro Periode. Die Nyquist-Grenze liegt bei 24 kHz. Wähle digitale Grenzfrequenzen darunter.',
            'Signal frequency counts cycles per second. Sample rate counts samples per second. At 48 kHz, a 1 kHz sine has 48 samples per cycle. The Nyquist limit is 24 kHz. Keep digital cutoff frequencies below it.',
          ),
        ],
        [
          t('Spitze, RMS und dBFS', 'Peak, RMS and dBFS'),
          t(
            'dBFS bezieht sich auf die digitale Vollaussteuerung. Ein Sinus mit Spitzenwert 0,5 hat −6,02 dBFS Spitze. Sein Effektivwert beträgt 0,5/√2 oder −9,03 dBFS. Vergleiche deshalb zwei RMS-Werte oder zwei Spitzenwerte miteinander.',
            'dBFS refers to digital full scale. A sine with peak amplitude 0.5 has a peak level of −6.02 dBFS. Its root mean square is 0.5/√2 or −9.03 dBFS. Compare two RMS readings or two peak readings.',
          ),
        ],
        [
          t('Phase und Laufzeit', 'Phase and delay'),
          t(
            'Eine Verzögerung um eine halbe Periode entspricht bei dieser Frequenz 180°. Zwei gleich starke Signale können sich dann auslöschen. Prüfe bei parallelen Zweigen deshalb neben dem Betrag auch die Phase.',
            'A delay of half a cycle corresponds to 180° at that frequency. Two equally strong signals can then cancel. Check both magnitude and phase when working with parallel branches.',
          ),
        ],
      ],
    },
    {
      id: 'trouble',
      title: t('Fehler beheben', 'Troubleshooting'),
      entries: [
        [
          t('Leere Seite nach dem Download', 'Blank page after download'),
          t(
            'Prüfe den Dateinamen. Öffne die einzelne FilterStudio-HTML im Browser. Die index.html aus dem statischen ZIP benötigt HTTP. Lade bei einer abgebrochenen Übertragung die vollständige Standalone-Datei erneut. Sichere Projekte vor einem Versionswechsel als JSON.',
            'Check the file name. Open the single FilterStudio HTML file in a browser. The index.html from the static ZIP requires HTTP. If a download was interrupted, download the complete standalone file again. Save projects as JSON before switching versions.',
          ),
        ],
        [
          t('Impulsantwort oder Pole wirken unverändert', 'Impulse response or poles look unchanged'),
          t(
            'Prüfe das Simulationsziel. Aktiviere im Composer die Live-Abstimmung des digitalen Filters und ändere die Frequenz deutlich. Achte auf Live in der Ergebnisüberschrift. Die Koeffiziententabelle zeigt die ungerundeten Werte. Beim FIR bleibt das Fenster unverändert. Beim IIR-Tiefpass können die Nullstellen trotz verschobener Pole am selben Ort bleiben.',
            'Check the simulation target. Enable Live tuning on the digital Composer filter and make a large change to the frequency. Look for Live in the results heading. Coefficients shows full precision. The FIR window stays fixed. IIR low-pass zeros can stay in place as the poles move.',
          ),
        ],
        [
          t('Schaltung oder WDF lässt sich nicht berechnen', 'Circuit or WDF cannot be calculated'),
          t(
            'Folge dem Signal von Tor 1 nach Tor 2. Prüfe jede Lücke und entferne unverbundene Bauteile. Eine Kreuzung ist keine Verbindung. Setze bei ungültigen Werten die letzte Änderung mit Rückgängig zurück. Liegt die WDF-Abgleichfrequenz über der halben Abtastrate, wähle eine höhere Abtastrate.',
            'Trace the path from port 1 to port 2. Check gaps and remove disconnected components. A crossing does not join wires. Undo an invalid edit. If the WDF match frequency reaches half the sampling rate, raise the rate.',
          ),
        ],
        [
          t('Kein Ton', 'No sound'),
          t(
            'Prüfe Start, Lautsprecher, Lautstärke und aktive Quellen. Höre zuerst den Eingang ab. Ist nur der Ausgang still, prüfe Grenzfrequenzen und die Vorzeichen der Parallelzweige. Bei einer leeren Anzeige wähle einen Generator und Spektrum. Bei Aussetzern reduziere FFT Zoom, FIR-Länge oder die Anzahl der Ansichten.',
            'Check Start, speaker, volume and enabled sources. Listen to the input first. If only the output is silent, check cutoff frequencies and parallel branch signs. For an empty view choose a generator and Spectrum. For dropouts reduce FFT Zoom, FIR length or the number of views.',
          ),
        ],
        [
          t('Quelle oder Fenster blockiert', 'Source or window blocked'),
          t(
            'Erlaube Mikrofon bzw. Pop-ups für die Studio-Adresse. Teste bei einem Radioproblem einen anderen Sender und prüfe URL, HTTPS, Format und CORS. Fehlende Titelinformationen allein bedeuten keinen Audiofehler. Eine getrennte Ansicht öffnest du aus dem ursprünglichen Projekt neu.',
            'Allow microphone access or popups for the studio site. For radio issues try another station and check the URL, HTTPS, format and CORS. Missing song information alone does not indicate an audio fault. Reopen disconnected views from the original project.',
          ),
        ],
        [
          t('Der Entwurf klingt unverändert', 'The design sounds unchanged'),
          t(
            'Wähle Ausgang und das richtige Simulationsziel. Generiere die Schaltung, schließe offene Verbindungen und prüfe die laufende Abtastrate. Eine Filterbank enthält Kopien. Tausche einen geänderten Entwurf dort aus. Für eine neue Projektrate stoppe und starte erneut.',
            'Choose Output and the intended simulation target. Generate the circuit, reconnect loose wires and check the running sample rate. Filter banks contain snapshots. Replace revised designs in the bank. Stop and restart for a new project clock.',
          ),
        ],
      ],
    },
  ];
}
