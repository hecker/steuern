---
titel: "Vermietete Immobilie privat, in der Holding oder in einer GmbH?"
suchtitel: "Immobilie privat oder in der GmbH? Mit Rechnung"
beschreibung: "Miete, Verkauf und Auszahlung einer vermieteten Wohnung über zwölf Jahre: privat, in der Holding und in einer eigenen GmbH, mit allen Annahmen."
kurz: "Privat ist der Verkauf einer vermieteten Immobilie nach mehr als zehn Jahren steuerfrei, in einer GmbH oder Holding nie. Dafür kann die Firma auf die Miete weniger Steuern zahlen. In unserem Beispiel über zwölf Jahre bleibt privat mehr übrig, mit anderen Annahmen kann sich die Reihenfolge umdrehen."
reihe: 40
veroeffentlicht: "2027-01-02"
geaendert: "2027-01-02"
geprueft: "2027-01-02"
lage: [immobilien, gmbh-holding]
stichworte: [immobilie, vermietung, holding, gewerbesteuer]
quellen:
  - text: "§ 23 EStG: privater Verkauf nach zehn Jahren"
    url: https://www.gesetze-im-internet.de/estg/__23.html
  - text: "§ 23 KStG: Steuersatz bis 2032"
    url: https://www.gesetze-im-internet.de/kstg_1977/__23.html
  - text: "§ 9 GewStG: erweiterte Kürzung für Immobilien"
    url: https://www.gesetze-im-internet.de/gewstg/__9.html
  - text: "Gewerbesteuer-Handbuch 2024, R 9.2: Bedingungen der Kürzung"
    url: https://gewsth.bundesfinanzministerium.de/gewsth/2024/A-Gewerbesteuergesetz/II-Bemessung-der-Gewerbesteuer/Paragraf-9/inhalt.html
  - text: "§ 1 GrEStG: Steuer auch bei GmbH-Anteilen"
    url: https://www.gesetze-im-internet.de/grestg_1983/__1.html
  - text: "§ 32d EStG: Steuer auf die Ausschüttung"
    url: https://www.gesetze-im-internet.de/estg/__32d.html
  - text: "§ 27 KStG: Rückzahlung von Einlagen"
    url: https://www.gesetze-im-internet.de/kstg_1977/__27.html
  - text: "Körperschaftsteuer-Handbuch 2026, H 8.5: Wohnen in der Immobilie der Firma"
    url: https://ksth.bundesfinanzministerium.de/ksth/2026/A-Koerperschaftsteuergesetz/II-Einkommen/1-Allgemeine-Vorschriften/Paragraf-8/inhalt.html
---

## Beispiel mit erfundenen Zahlen

Eine Wohnung kostet 300.000 Euro. 200.000 Euro kommen von der Bank, 121.000 Euro sind eigenes Geld zu Beginn. Sie ist von 2027 bis 2038 vermietet und wird dann für angenommene 380.472,54 Euro verkauft. Der persönliche Steuersatz ist 42&nbsp;%. Die Holding hat noch eine andere Tätigkeit, die eigene GmbH verwaltet nur diese Wohnung und gehört der Holding.

| In Euro | Privat | Holding | Eigene GmbH |
| --- | --- | --- | --- |
| Selbst eingezahlt | 121.000,00 | 130.699,05 | 144.312,88 |
| Kosten der Firmen | 0,00 | 13.412,03 | 28.824,26 |
| Steuern vor dem Verkaufs&shy;jahr | 4.819,09 | 0,00 | 0,00 |
| Steuern im Verkaufs&shy;jahr | 1.655,77 | 24.477,92 | 9.287,16 |
| Bleibt in der Firma | 0,00 | 207.668,70 | 220.111,70 |
| **Am Ende privat** | **239.631,86** | **187.367,96** | **200.119,76** |
| **Plus gegenüber der Einzahlung** | **118.631,86** | **56.668,91** | **55.806,88** |

„Am Ende privat“ rechnet mit 25&nbsp;% plus Soli auf die Ausschüttung. Mit dem Teileinkünfteverfahren auf Antrag ist das Plus 57.573,30 Euro über die Holding und 56.697,52 Euro über die eigene GmbH.

Für wechselnde Gäste statt fester Mieter gibt es den Vergleich zur [Ferienwohnung](/ratgeber/ferienwohnung-privat-oder-gmbh).

Das gilt nur für diese Annahmen. Gerechnet ist mit dem Recht vom 1. Januar 2027, auch für spätere Jahre. Miete und Wert steigen gleichmäßig, Leerstand fehlt, und am Ende wird alles ausgezahlt. Bleibt das Geld in der Firma, zählt die Zeile „Bleibt in der Firma“. Sie ist aber noch nicht privat versteuert.

**Mit deinen Zahlen rechnen:** Das Beispiel kommt aus `pnpm steuern immobilienvergleich beispiel/immobilienvergleich-2027.json`. Preis, Kredit, Miete, Dauer, Steuersatz und Kosten änderst du in der Datei. So ist die [Datei aufgebaut](https://github.com/hecker/steuer/blob/main/docs/immobilienvergleichsdatei.md). Was das Programm nicht kann, steht in [Was geht nicht](https://github.com/hecker/steuer/blob/main/docs/was-geht-nicht.md). Mit einer KI im Terminal hilft die [Anleitung zum Immobilienvergleich](https://github.com/hecker/steuer/blob/main/.agents/skills/immobilienvergleich/SKILL.md).

## Welche Steuer wo anfällt

| | Privat | GmbH oder Holding |
| --- | --- | --- |
| Miete nach Kosten | dein Steuersatz | 15&nbsp;% Körperschaft&shy;steuer plus Soli, ab 2028 sinkend auf 10&nbsp;% ab 2032 |
| Gewerbe&shy;steuer | keine | ja, außer die erweiterte Kürzung gilt |
| Verkauf | nach mehr als [zehn Jahren](/ratgeber/haus-verkaufen-steuer-zehn-jahre) frei | immer zu versteuern |
| Geld privat nutzen | gehört dir schon | noch einmal Steuer auf die [Aus&shy;schüttung](/ratgeber/gewinn-aus-gmbh-ausschuetten) |

Beim Kauf ist die [Grunderwerbsteuer](/ratgeber/kaufnebenkosten-grunderwerbsteuer-bundesland) auf allen Wegen gleich.

## Wann die Firma keine Gewerbesteuer zahlt

Die erweiterte Kürzung nimmt die Miete und den Verkauf aus der [Gewerbesteuer](/ratgeber/gewerbesteuer-berechnen). Dafür muss alles stimmen:

- Die Firma verwaltet das ganze Jahr nur eigene Immobilien und eigenes Kapital. Schon wenig andere Arbeit schadet, zum Beispiel bezahlte Leistungen für Tochterfirmen.
- Die Immobilie dient nicht dem Betrieb eines Gesellschafters.
- Andere Leistungen an Mieter bringen höchstens 5&nbsp;% der Miete, Strom höchstens 20&nbsp;%.
- Die letzte Immobilie geht erst mit dem Ende des 31. Dezember über. Sonst fehlt die Kürzung für das ganze Verkaufsjahr.
- Die Firma beantragt sie jedes Jahr in der Gewerbesteuererklärung.

Im Beispiel erfüllt die eigene GmbH das, die Holding nicht. Ohne die Kürzung blieben über die eigene GmbH 191.502,13 statt 200.119,76 Euro.

## Was sich später schwer ändern lässt

- **Umzug in die Firma oder zurück:** Meist fällt noch einmal Grunderwerbsteuer an. Liegt der private Kauf weniger als zehn Jahre zurück, kann auch der Wertzuwachs steuerpflichtig werden.
- **Anteile statt Immobilie übertragen:** Gehen innerhalb von zehn Jahren mindestens 90&nbsp;% der Anteile auf neue Gesellschafter über, fällt Grunderwerbsteuer an. Dasselbe gilt, wenn jemand auf mindestens 90&nbsp;% kommt, egal in welcher Zeit.
- **Selbst einziehen:** Gehört die Wohnung der Firma, zahlst du ihr Miete. Die Miete muss ihre Kosten und einen Gewinn decken, auch wenn das mehr ist als ortsüblich. Was fehlt, ist eine verdeckte Gewinnausschüttung.

## Was geplant ist

Beides war am 1. Januar 2027 nicht beschlossen und ist nicht eingerechnet:

- **Einkommensteuer:** Der Entwurf der Bundesregierung sieht 45&nbsp;% ab 250.000 Euro und 47&nbsp;% ab 280.000 Euro Einkommen vor, bei kleinen und mittleren Einkommen sinkt die Steuer meist etwas (Bundestags-Drucksache 21/8235).
- **Grunderwerbsteuer:** Ein Entwurf des Finanzministeriums vom 23. November 2026 will ab Juli 2027 mehr Fälle mit Anteilen besteuern.

## Häufige Fehler

- **Nur die Steuersätze vergleichen.** Kosten der Firma, Verkauf und Ausschüttung fehlen dann.
- **Die Kürzung als sicher annehmen.** Sie hängt jedes Jahr neu an den Bedingungen.
- **Mit Einlagen rechnen, die niemand festgestellt hat.** Eingezahltes Geld kommt nur steuerfrei zurück, wenn das Finanzamt es im Einlagekonto festgestellt hat.

## Wann du Hilfe holen solltest

Vor dem Kauf über eine Firma, vor jeder Übertragung zwischen dir und der Firma, bei mehreren Gesellschaftern, möblierter oder kurzer Vermietung und wenn die Kürzung den Ausschlag gibt. Für einen geplanten Schritt kann eine [verbindliche Auskunft](/ratgeber/verbindliche-auskunft-kosten) passen.
