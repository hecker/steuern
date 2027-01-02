---
titel: "Gewerbesteuer berechnen: Einzelunternehmen und GmbH im Vergleich"
suchtitel: "Gewerbesteuer berechnen: Formel, Freibetrag, Beispiel"
beschreibung: "Gewerbesteuer selbst ausrechnen: Formel, Freibetrag von 24.500 Euro, Hebesatz und Anrechnung, mit Beispiel für Einzelunternehmen und GmbH. Stand 2027."
kurz: "Gewerbesteuer ist Gewinn minus Freibetrag, mal 3,5 %, mal Hebesatz deiner Gemeinde. Einzelunternehmen und GbR haben 24.500 Euro Freibetrag im Jahr, GmbH und UG keinen. Bei Einzelunternehmen sinkt dafür die Einkommensteuer, oft um fast denselben Betrag."
reihe: 28
lage: [selbststaendig, gmbh-holding]
stichworte: [gewerbesteuer, vorauszahlungen]
veroeffentlicht: "2027-01-01"
geaendert: "2027-01-01"
geprueft: "2027-01-01"
quellen:
  - text: "§ 7 GewStG: Ausgangspunkt ist der Gewinn"
    url: https://www.gesetze-im-internet.de/gewstg/__7.html
  - text: "§ 8 GewStG: Zinsen und Mieten"
    url: https://www.gesetze-im-internet.de/gewstg/__8.html
  - text: "§ 11 GewStG: Freibetrag und 3,5 %"
    url: https://www.gesetze-im-internet.de/gewstg/__11.html
  - text: "§ 16 GewStG: Hebesatz"
    url: https://www.gesetze-im-internet.de/gewstg/__16.html
  - text: "§ 35 EStG: Anrechnung auf die Einkommensteuer"
    url: https://www.gesetze-im-internet.de/estg/__35.html
  - text: "§ 4 Abs. 5b EStG: Keine Betriebsausgabe"
    url: https://www.gesetze-im-internet.de/estg/__4.html
  - text: "§ 32a EStG: Steuertarif"
    url: https://www.gesetze-im-internet.de/estg/__32a.html
  - text: "§ 25 GewStDV: Wer eine Erklärung abgibt"
    url: https://www.gesetze-im-internet.de/gewstdv_1955/__25.html
  - text: "Gewerbesteuer-Handbuch 2024, R 2.4: Mehrere Betriebe"
    url: https://gewsth.bundesfinanzministerium.de/gewsth/2024/A-Gewerbesteuergesetz/I-Allgemeines/Paragraf-2/inhalt.html
  - text: "§ 149 AO: Abgabefrist"
    url: https://www.gesetze-im-internet.de/ao_1977/__149.html
---

## Beispiel mit 60.000 Euro Gewinn

Erfundene Zahlen für 2027, der Hebesatz ist 410&nbsp;%:

| | Einzel&shy;unternehmen | GmbH |
| --- | --- | --- |
| Gewinn | 60.000&nbsp;€ | 60.000&nbsp;€ |
| Freibetrag | −24.500&nbsp;€ | keiner |
| bleibt | 35.500&nbsp;€ | 60.000&nbsp;€ |
| × 3,5&nbsp;% = Mess&shy;betrag | 1.242&nbsp;€ | 2.100&nbsp;€ |
| **× 410&nbsp;% = Gewerbe&shy;steuer** | **5.092,20&nbsp;€** | **8.610,00&nbsp;€** |

Der Gewinn wird vorher auf volle 100 Euro abgerundet, der Messbetrag auf volle Euro. Der Gewinn zählt, der Umsatz spielt für den Freibetrag keine Rolle.

## Was du als Einzelunternehmen zurückbekommst

Deine Einkommensteuer sinkt um das Vierfache des Messbetrags, höchstens um die gezahlte Gewerbesteuer. Im Beispiel sind das 4.968 Euro:

| Hebesatz | Gewerbe&shy;steuer | davon angerechnet |
| --- | --- | --- |
| 410&nbsp;% | 5.092,20&nbsp;€ | 4.968&nbsp;€ |
| 490&nbsp;% | 6.085,80&nbsp;€ | 4.968&nbsp;€ |

Bis zu einem Hebesatz von 400&nbsp;% kann sich beides ganz ausgleichen. Darüber bleibt ein Rest.

**Achtung bei wenig Einkommen:** Angerechnet wird nur gegen die Einkommensteuer, die auf dein Gewerbe entfällt. Ist sie niedriger, verfällt der Rest. Auf später verschieben kannst du ihn nicht.

Bei der GmbH gibt es keine Anrechnung. Sie zahlt im Beispiel zusätzlich 9.000 Euro Körperschaftsteuer und 495 Euro Soli. Daraus folgt noch nicht, welche Form günstiger ist, denn bei der GmbH kommen [Gehalt](/ratgeber/geschaeftsfuehrergehalt-eigene-gmbh) und [Ausschüttung](/ratgeber/gewinn-aus-gmbh-ausschuetten) dazu. Das rechnet der [Vergleich für neue Projekte](/ratgeber/neues-projekt-selbststaendig-gmbh-oder-holding).

## Wer zahlt und wer erklärt?

| | zahlt | Erklärung |
| --- | --- | --- |
| Freier Beruf | nein | nein |
| Einzel&shy;unternehmen, [GbR](/ratgeber/gbr-steuererklaerung-gewinn-aufteilen) | über dem Freibetrag | ab mehr als 24.500&nbsp;€, mit altem Gewerbe&shy;verlust oder nach Aufforderung |
| GmbH, UG | ab dem ersten Gewinn | immer |

Ein alter Gewerbeverlust zählt, wenn ihn das Finanzamt zum Ende des Vorjahres festgestellt hat. Dann ist die Erklärung auch bei kleinem Gewinn Pflicht.

Die Erklärung geht an das Finanzamt, für 2026 bis zum 2. August 2027 ohne Steuerberatung. Das Finanzamt setzt den Messbetrag fest, die Gemeinde schickt danach die Rechnung.

Hast du mehrere Betriebe, die wirklich getrennt sind, wird jeder für sich besteuert. Gleichartige Tätigkeiten am selben Ort gelten meistens als ein Betrieb mit einem Freibetrag.

## Mieten und Zinsen

Ein Teil von Zinsen, Mieten, Leasing und Lizenzen wird dem Gewinn wieder zugerechnet. Das beginnt erst, wenn die Summe der angesetzten Anteile über 200.000 Euro im Jahr liegt. Kleine Betriebe betrifft das fast nie.

## Mit deinen Zahlen rechnen

`pnpm steuern gewerbesteuer beispiel/maklerin-2025.json --angaben beispiel/gewerbesteuer-2025.json` rechnet ein Beispiel aus einer EÜR mit 75.712 Euro Gewinn. Heraus kommen 7.347,20 Euro und die Werte für das Formular. So ist die [Datei aufgebaut](https://github.com/hecker/steuer/blob/main/docs/gewerbesteuerdatei.md).

Die Tabellen oben stammen aus dem Befehl `pnpm steuern vorauszahlungen`. Er rechnet für [Einzelunternehmen und GmbH](https://github.com/hecker/steuer/blob/main/docs/vorauszahlungsdatei.md) voraus und zeigt auch die Anrechnung. Den Hebesatz nennt dir deine Gemeinde, er ist mindestens 280&nbsp;%.

## Häufige Fehler

- **Gewerbesteuer als Ausgabe abziehen.** Sie senkt den Gewinn nicht.
- **Kleinunternehmer mit steuerfrei verwechseln.** Das gilt nur für die Umsatzsteuer.
- **Die Anrechnung nicht eintragen.** Messbetrag und gezahlte Gewerbesteuer gehören in die [Anlage G](/ratgeber/steuererklaerung-selbststaendige).
- **Zwei Zahlungstermine durcheinanderbringen.** Die [Raten der Gewerbesteuer](/ratgeber/steuervorauszahlungen-senken-ruecklage) liegen in anderen Monaten als die der Einkommensteuer.

## Wann du Hilfe holen solltest

Wenn du nicht weißt, ob du ein Gewerbe oder einen freien Beruf hast, Betriebe in mehreren Gemeinden führst, Grundstücke im Betrieb hast oder alte Verluste nutzen willst.
