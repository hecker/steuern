---
titel: "Anlage V ausfüllen: vermietete Wohnung mit Zinsen und Abschreibung"
suchtitel: "Anlage V ausfüllen: Beispiel mit Zinsen und AfA"
beschreibung: "Vermietete Wohnung in der Steuererklärung: welche Zahl in welche Zeile der Anlage V gehört, mit Beispiel, Abschreibung, Zinsen und der 15-Prozent-Grenze."
kurz: "In der Anlage V stehen oben Miete und Nebenkosten, darunter die Kosten: Abschreibung, Zinsen, Reparaturen und Hausgeld. Was übrig bleibt, wird mit deinem übrigen Einkommen versteuert, ein Verlust senkt es. Beim Kredit zählen nur die Zinsen, die Tilgung nicht. Abgeschrieben wird nur das Gebäude, meist mit 2 oder 3 % im Jahr, der Boden nicht."
reihe: 35
veroeffentlicht: "2027-01-01"
geaendert: "2027-01-01"
geprueft: "2027-01-01"
lage: [immobilien]
stichworte: [immobilie, vermietung, einkommensteuer, elster]
quellen:
  - text: "Finanzverwaltung NRW: Vordruck Anlage V 2025"
    url: https://www.finanzamt.nrw.de/dokumente/anlage-v-einkuenfte-aus-vermietungverpachtung-bebauter-grundstuecke-2025
  - text: "§ 21 EStG: Vermietung und verbilligte Miete"
    url: https://www.gesetze-im-internet.de/estg/__21.html
  - text: "BMF-Schreiben vom 08.10.2004, Rn. 11 bis 15: verbilligte Miete, mit den heutigen Grenzen in den Fußnoten"
    url: https://esth.bundesfinanzministerium.de/esth/2024/C-Anhaenge/Anhang-30/II/inhalt.html
  - text: "§ 9 EStG: Werbungskosten"
    url: https://www.gesetze-im-internet.de/estg/__9.html
  - text: "§ 7 EStG: Abschreibung von Gebäuden"
    url: https://www.gesetze-im-internet.de/estg/__7.html
  - text: "§ 6 Abs. 1 Nr. 1a EStG: 15-Prozent-Grenze"
    url: https://www.gesetze-im-internet.de/estg/__6.html
  - text: "§ 11 EStG: Es zählt der Tag der Zahlung"
    url: https://www.gesetze-im-internet.de/estg/__11.html
  - text: "§ 82b EStDV: Reparaturen verteilen"
    url: https://www.gesetze-im-internet.de/estdv_1955/__82b.html
  - text: "§ 11d EStDV: Abschreibung nach Erbe oder Schenkung"
    url: https://www.gesetze-im-internet.de/estdv_1955/__11d.html
  - text: "§ 5 BRKG: 30 Cent je Kilometer"
    url: https://www.gesetze-im-internet.de/brkg_2005/__5.html
  - text: "Einkommensteuer-Handbuch zu § 21 EStG: ortsübliche Miete, Rücklage im Hausgeld"
    url: https://esth.bundesfinanzministerium.de/esth/2025/A-Einkommensteuergesetz/II-Einkommen-2-24b/8-Die-einzelnen-Einkunftsarten-13-24b/f-Vermietung-und-Verpachtung-21/Paragraf-21/inhalt.html
  - text: "§ 2 EStG: Summe der Einkünfte"
    url: https://www.gesetze-im-internet.de/estg/__2.html
---

## Beispiel mit erfundenen Zahlen

Jemand vermietet 2025 eine Wohnung von 1995 mit 65 Quadratmetern. Sie kostete mit Nebenkosten des Kaufs 260.000 Euro, davon entfallen 200.000 Euro auf das Gebäude. Die Mieterin zahlt 800 Euro Miete und 200 Euro Nebenkosten im Monat.

| Zeile 2025 | Was | Betrag |
| --- | --- | --- |
| 15 | Miete ohne Nebenkosten | 9.600&nbsp;€ |
| 20 | Nebenkosten der Mieterin | 2.400&nbsp;€ |
| 32 | **Einnahmen** | **12.000&nbsp;€** |
| 35 | Abschreibung: 2 % von 200.000&nbsp;€ | 4.000&nbsp;€ |
| 48 | Zinsen, 450&nbsp;€ im Monat | 5.400&nbsp;€ |
| 55 | Neue Armaturen | 595&nbsp;€ |
| 75 | Umgelegt: Teil des Hausgelds, Grund&shy;steuer | 2.460&nbsp;€ |
| 78 | Nicht umgelegt: Verwaltung | 360&nbsp;€ |
| 82 | Fahrt zur Eigentümer&shy;versammlung, 80&nbsp;km | 24&nbsp;€ |
| 83 | **Kosten** | **12.839&nbsp;€** |
| 85 | **Ergebnis** | **−839&nbsp;€** |

Auf dem Konto sieht es anders aus: Die Tilgung fehlt in der Tabelle, und die 4.000 Euro Abschreibung sind nie abgeflossen.

Die Zeilen gelten für 2025. Für 2026 haben wir den Vordruck noch nicht geprüft, such dort nach der Bezeichnung. Für jedes Objekt füllst du eine eigene Anlage V aus.

**Mit deinen Zahlen rechnen:** `pnpm steuern anlage-v beispiel/vermietung-2025.json` zeigt jede Zeile mit Rechenweg, `beispiel/vermietungen-2025.json` mehrere Objekte. Deine eigenen Zahlen kommen in eine Datei nach demselben Muster. So ist die [Datei aufgebaut](https://github.com/hecker/steuer/blob/main/docs/vermietungsdatei.md). Was das Programm nicht kann, steht in [Was geht nicht](https://github.com/hecker/steuer/blob/main/docs/was-geht-nicht.md).

## Abschreibung: welcher Satz gilt?

| Fertig gestellt | Im Jahr |
| --- | --- |
| vor 1925 | 2,5 % |
| 1925 bis 2022 | 2 % |
| ab 2023 | 3 % |

Für neue Wohnungen gibt es wahlweise 5 % vom jeweiligen Restwert. Dafür muss der Bau nach dem 30. September 2023 und vor dem 1. Oktober 2029 begonnen haben, oder der Kaufvertrag stammt aus dieser Zeit und du kaufst bis zum Ende des Baujahres.

Grundlage ist der Kaufpreis mit [Notar, Grundbuch, Makler und Grunderwerbsteuer](/ratgeber/kaufnebenkosten-grunderwerbsteuer-bundesland), aber ohne den Boden. Im Jahr des Kaufs zählen nur die Monate ab dem Übergang. Hast du [geerbt](/ratgeber/elternhaus-erben-steuerfrei) oder [geschenkt bekommen](/ratgeber/haus-ueberschreiben-niessbrauch), führst du die Abschreibung des Vorgängers fort.

## Reparaturen: sofort, verteilt oder gar nicht?

- **Sofort:** Das ist der Normalfall. Es zählt das Jahr, in dem du zahlst.
- **Verteilt:** Größere Reparaturen darfst du auf zwei bis fünf Jahre aufteilen.
- **Über die Abschreibung:** Kosten Reparaturen und Modernisierung in den ersten drei Jahren nach dem Kauf netto mehr als 15 % des Gebäudes, zählen sie zum Gebäude. Arbeiten, die jedes Jahr anfallen, bleiben außen vor. Bei 200.000 Euro liegt die Grenze bei 30.000 Euro.

## Günstig vermieten, auch an Angehörige

Ab **66 %** der ortsüblichen Miete ziehst du alle Kosten ab. Unter **50 %** zählt nur der bezahlte Anteil. Dazwischen ziehst du alle Kosten ab, wenn du auf Dauer einen Überschuss erwarten kannst. Sonst zählt auch hier nur der bezahlte Anteil. Verglichen wird die Miete samt Nebenkosten. Das gilt bei jedem Mieter.

## Häufige Fehler

- **Die ganze Kreditrate eintragen.** Die Bank schickt eine Bescheinigung über die Zinsen.
- **Die Rücklage im Hausgeld abziehen.** Sie zählt erst, wenn die Verwaltung das Geld ausgibt. Den Betrag findest du in der Jahresabrechnung.
- **Die Nebenkosten der Mieter weglassen.** Sie sind Einnahmen, die Ausgaben dafür stehen unter den Kosten.
- **Den Boden mit abschreiben.** Der Kaufpreis muss aufgeteilt werden.
- **Die Kaution als Einnahme eintragen.** Solange du sie zurückgeben musst, ist sie keine.

## Wann du Hilfe holen solltest

Bei [Ferienwohnungen](/ratgeber/ferienwohnung-privat-oder-gmbh), Leerstand über längere Zeit, großen Umbauten, teilweise selbst genutzten Häusern und einer Aufteilung des Kaufpreises, die das Finanzamt anzweifelt. Gehört die Wohnung mehreren Menschen, die nicht zusammen veranlagt werden, braucht ihr zusätzlich eine gemeinsame [Feststellungserklärung](/ratgeber/gbr-steuererklaerung-gewinn-aufteilen).
