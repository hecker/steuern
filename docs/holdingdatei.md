# Die Holdingdatei

Eine JSON-Datei je Gesellschaft und Kalenderjahr, für GmbH und UG ohne Angestellte und ohne eigene Umsätze, deren Gesellschafter Privatpersonen sind. Fertige Beispiele: [`holding-2026.json`](../beispiel/holding-2026.json) mit einem Gesellschafter, [`holding-gesellschafter-2026.json`](../beispiel/holding-gesellschafter-2026.json) mit drei und [`holding-depot-2026.json`](../beispiel/holding-depot-2026.json) mit Aktien, Fonds und Bitcoin.

Du beschreibst, **was passiert ist**. Die doppelte Buchführung macht das Programm daraus.

```sh
pnpm steuern holding <datei>                 # zum Lesen
pnpm steuern holding <datei> --json          # zur Weiterverarbeitung
pnpm steuern holding <datei> --saldenliste --ohne-auszug "<Grund>"   # Konten für ein E-Bilanz-Programm
pnpm steuern holding <datei> --ebilanz --ohne-auszug "<Grund>"       # E-Bilanz als XBRL-Datei (Entwurf)
```

## Grundregeln

- **Beträge** stehen in Anführungszeichen, mit zwei Nachkommastellen und ohne Tausenderpunkt: `"1234,56"`.
- **Prozentsätze** stehen in Anführungszeichen: `"6"`, `"9,99"`. Höchstens sechs Nachkommastellen. Nie aufrunden: Bei 10 % und 15 % liegen Steuergrenzen.
- **Tage** haben die Form `JJJJ-MM-TT`.
- **Alles Unbekannte bricht ab**, auch ein Tippfehler im Feldnamen.
- Kosten brutto eintragen, also mit Umsatzsteuer. Eine reine Holding darf keine Vorsteuer abziehen.

## Kopf

| Abschnitt | Felder |
| --- | --- |
| `format`, `jahr` | `"steuern-holding/1"`, 2025 bis 2027 |
| `gesellschaft` | `name`, `rechtsform` (`gmbh`, `ug`), `sitz`, `hebesatz` (Zahl, von der Gemeinde), `gesellschafter` (ein Name, bei mehreren eine Liste, siehe unten), `kirchensteuer` (`true`, wenn ein Gesellschafter kirchensteuerpflichtig ist) |
| `zweck` | siehe unten |
| `umsatzsteuer` | siehe unten |
| `ausschluss` | jede Frage mit `true` oder `false`. Ein `true` bricht ab und nennt den Grund, außer bei `mehrereGesellschafter`: Das muss zu `gesellschafter` passen. Die Fragen stehen [unten](#ausschlussfragen). |
| `annahmen` | nur bei SAFE oder Wandlung, siehe unten |
| `wahlrechte` | nur bei kleinen Rechnungen über den Jahreswechsel, siehe unten |

### `gesellschafter`: mehrere Gesellschafter

```json
"gesellschafter": [
  {"name": "Ada Beispiel", "anteil": "15000,00", "art": "privat"},
  {"name": "Ben Muster", "anteil": "10000,00", "art": "privat"}
]
```

`anteil` ist der Teil am Stammkapital in vollen Euro ([§ 5 Abs. 2 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__5.html)). Alle zusammen ergeben Konto 2000. Dazu kommt `"mehrereGesellschafter": true` unter `ausschluss`. Dann brauchen diese Einträge mehr Felder:

| Eintrag | Zusätzlich |
| --- | --- |
| Darlehen an oder vom Gesellschafter | `gesellschafter`: der Name. Bei Zinsen an Gesellschafter auch `ueber25Prozent`: `true`, wenn die Person mehr als 25 % hält oder einer solchen Person nahesteht. Das braucht nur die E-Bilanz |
| `einlage`, `einzahlungen` bei der Gründung | `gesellschafter`: der Name. Jeder zahlt im Jahr genau nach seinem Anteil. Ist das Stammkapital erst zum Teil eingezahlt, gilt das für den gezahlten Teil |
| `ausschuettung` | `nachAnteilen`, `kapitalertragsteuer`, `solidaritaetszuschlag`, `kirchensteuer` |

Die Steuer auf die Ausschüttung rechnet [`ausschuettung`](ausschuettungsdatei.md). Übernimm die Beträge aus `fuerAbschluss`. Das gilt auch für einen einzigen Gesellschafter mit Kirchensteuer. `steuerGezahlt` daraus wird ein eigener Vorgang `steuerzahlung`.

**Abbruch:** eine Gesellschaft als Gesellschafter, eine Verteilung oder Zuzahlung, die nicht den Anteilen folgt, und eigene Anteile. Die Regeln mit Quellen stehen im [Holding-Wissen, Abschnitt 6](../holding/wissen/README.md#6-geschäfte-mit-gesellschaftern).

### `zweck`: offenlegen oder nur hinterlegen?

| Feld | Bedeutung |
| --- | --- |
| `lautVertrag` | was im Gesellschaftsvertrag und im Handelsregister steht |
| `tatsaechlich` | was die Gesellschaft wirklich tut |
| `imJahrGeaendert` | `true`, wenn sich eines davon im Jahr geändert hat |

Werte für beide Felder:

- `nur-beteiligungen`: Beteiligungen kaufen, halten, verwalten und verkaufen, sonst nichts. Stimmrechte ausüben gehört dazu.
- `mit-eingriff`: Die Holding greift in die Verwaltung ihrer Beteiligungen ein.
- `auch-anderes`: auch Beratung, Vermietung oder anderes.
- `unklar`

Widersprechen sich die Angaben, meldet das Programm „nicht eindeutig“ und zeigt die Folgen beider Wege.

### `umsatzsteuer`: Unternehmer oder nicht?

| Feld | Bedeutung |
| --- | --- |
| `status` | `nicht-unternehmer`: hält nur Beteiligungen und leistet nichts gegen Entgelt. `kleinunternehmer`. `vorsteuerabzug`: Unternehmer mit Recht auf Vorsteuer. `unklar`. |
| `ustIdNr` | `true`, wenn die Holding eine Umsatzsteuer-Identifikationsnummer hat |
| `voranmeldung` | `quartal` ist der Normalfall. `monat` bei mehr als 9.000 € Umsatzsteuer im Vorjahr. |
| `auslandsrechnungen` | `true`, wenn ein Anbieter aus dem Ausland abrechnet, z. B. Bank oder Software. Dann braucht jeder Vorgang `kosten` das Feld `anbieter`. |
| `voranmeldungen` | freiwillig, nur für [`buecher`](buecher.md): je Zeitraum die gemeldete Kennzahl 83, z. B. `{"2026-Q1": "-19,00", "2026-Q2": "0,00"}`. Weder gemeldet noch festgesetzt: `null`. Genauer mit `kennzahlen`: `{"2026-Q1": {"betrag": "-19,00", "kennzahlen": {"66": "19,00"}}}`. |
| `festgesetzt` | freiwillig, nur für [`buecher`](buecher.md): Umsatzsteuer für das ganze Jahr laut Bescheid. Ohne Bescheid zählt der Betrag aus der abgegebenen Erklärung, denn sie gilt selbst als Festsetzung unter Vorbehalt der Nachprüfung, bei einer Erstattung erst nach Zustimmung des Finanzamts (§ 168 AO). |

Warum das zählt, steht im [Holding-Wissen, Abschnitt 7](../holding/wissen/README.md#7-umsatzsteuer).

### `annahmen`: Ungeklärtes bewusst wählen

| Feld | Nötig bei | Werte |
| --- | --- | --- |
| `safe` | SAFE in der Liste `darlehen` | `wie-forderung` oder `wie-anteil` |
| `wandlung` | Vorgang `wandlung` | `ohne-gewinn`. Anders kann das Programm nicht rechnen |

Die Hintergründe stehen unter [„Strittig oder ungeklärt“](../holding/wissen/README.md#9-strittig-oder-ungeklärt). Die Wahl steht im Ergebnis ganz oben.

### `wahlrechte`: Kleine Rechnungen über den Jahreswechsel

Eine Rechnung reicht in das nächste Jahr (`zeitraum`) und die Kosten liegen nicht über 800 €. Dann darfst du steuerlich wählen ([§ 5 Abs. 5 Satz 2 EStG](https://www.gesetze-im-internet.de/estg/__5.html)). Fehlt die Wahl, bricht das Programm ab.

| `kleineAbgrenzung` | Bedeutung |
| --- | --- |
| `verteilen` | steuerlich wie in der Handelsbilanz auf beide Jahre |
| `sofort-abziehen` | steuerlich ganz in diesem Jahr |

- Die Wahl gilt **einheitlich** für alle solchen Rechnungen, aus dem Ausland und aus Deutschland.
- Die Handelsbilanz verteilt immer ([§ 250 HGB](https://www.gesetze-im-internet.de/hgb/__250.html)). Bei `sofort-abziehen` zeigt das Ergebnis beide Werte und den Unterschied.
- Rechnungen über 800 € werden immer verteilt. Es zählt die ganze Ausgabe mit Umsatzsteuer, soweit sie nicht abziehbar ist. Liegt sie nur ohne Umsatzsteuer unter der Grenze, verteilt das Programm und weist darauf hin.

## `gruendung`

Nur im Jahr der Gründung, **statt** `vorjahr`. Das Programm macht daraus die Eröffnungsbilanz und rechnet vom Notartermin bis zum 31.12. Fertiges Beispiel: [`holding-gruendung-2026.json`](../beispiel/holding-gruendung-2026.json).

```json
"gruendung": {
  "vertrag": "2026-08-03", "eintragung": "2026-09-07", "geschaeftsbeginn": "2026-10-01",
  "stammkapital": "1000,00", "aufgeld": "49000,00", "sofortFaellig": "50000,00", "nurGeld": true,
  "einzahlungen": [{"datum": "2026-08-10", "betrag": "50000,00", "beleg": "auszug-08.pdf"}],
  "kostenLautVertrag": "600,00"
}
```

Die Felder stehen in der [Abschlussdatei](abschlussdatei.md#gruendung). `geschaeftsbeginn` ist bei einer Holding meist der Kauf der ersten Beteiligung.

Kosten der Gründung, z. B. Notar und Handelsregister, bekommen beim Vorgang `kosten` das Feld `"gruendungskosten": true`. `anteilJahresbeginn` ist bei jeder Beteiligung `"0"`.

- **Gewerbesteuer** beginnt mit der Eintragung oder einer früheren Tätigkeit nach außen (R 2.5 Abs. 2 GewStR). Kosten davor zieht das Programm dort nicht ab. Gründung und Vorbereitung zählen für die Gewerbesteuer noch nicht (BFH, Urteil vom 24.01.2017, I R 81/15). Der Hinweis im Ergebnis nennt den Betrag.
- **Zeitraum:** Gilt eine Rechnung für Monate vor und nach diesem Tag, gib `zeitraum` an, auch wenn er vor dem 31.12. endet. Sonst zählt der Tag der Leistung für den ganzen Betrag.
- **Erst ein Teil eingezahlt?** Bei einer GmbH geht das mit `eingefordert`, siehe [Abschlussdatei](abschlussdatei.md#gruendung). In den Jahren danach gehört der Abschnitt [`einlagen`](abschlussdatei.md#einlagen) dazu. War am 1. Januar ein Teil nicht eingefordert, geht eine Ausschüttung nur, wenn Rücklagen und Gewinnvortrag danach noch mindestens so hoch sind.
- **Abbruch:** Sacheinlage, offene Einlagen zusammen mit Aufgeld, mehr eingezahlt als eingefordert, Kosten aus der Zeit vor dem Notartermin, mehr Gründungskosten als im Vertrag.
- **E-Bilanz:** Es gibt zwei Dateien, [die Eröffnungsbilanz und den Jahresabschluss](#ebilanz).
- **Unternehmensregister:** `offenlegung` zeigt für das erste Jahr nur eine Spalte, ohne Vorjahr. Die Eröffnungsbilanz gehört nicht dazu.
- **Auch das bricht ab:** Dividenden aus einer Beteiligung ab 10 %, und Kauf, Verkauf oder verliehenes Geld vor dem Beginn der Gewerbesteuer.
- **Umsatzsteuer:** Wer 2027 als Unternehmer anfängt, meldet jeden Monat (§ 18 Abs. 2 Satz 4 UStG).

## `vorjahr`

| Feld | Bedeutung |
| --- | --- |
| `salden` | Schlusssaldo je Konto, positiv auf der üblichen Seite. Verluste auf 2020 und 2030 sind negativ, auch nicht eingefordertes Stammkapital auf 2005. |
| `stammkapitalLautVertrag` | das ganze Stammkapital am 1. Januar, abgelesen aus Gesellschaftsvertrag oder Handelsregister. Weicht Konto 2000 ab, bricht das Programm ab |
| `verlustvortragKoerperschaftsteuer`, `verlustvortragGewerbesteuer`, `einlagekonto` | aus den **Bescheiden**, nicht aus der Bilanz |
| `verlustbescheid` | freiwillig, aber empfohlen: `koerperschaftsteuer` und `gewerbesteuer`, je `betrag` und `vom` (Datum) des Bescheids über den Verlust zum 31.12. des Vorjahres, oder `null`. Weicht der Verlustvortrag oben davon ab oder fehlt er, bricht das Programm ab |
| `feststellung` | Tag des Beschlusses über den Vorjahresabschluss, oder `null` |
| `umsatz`, `arbeitnehmer` | für die Größenklasse |
| `abgrenzungNurHandelsbilanz` | Pflicht, wenn Konto 1600 einen Saldo hat: der Teil davon, der steuerlich schon früher abgezogen wurde. Sonst `"0,00"`. |

Hat dieses Programm den Vorjahresabschluss gerechnet, steht der ganze Abschnitt fertig in der JSON-Ausgabe unter `folgejahr`. Kommt er aus anderer Software oder einer Kanzlei, hilft die [Vorjahrdatei](vorjahrdatei.md).

### Konten für `salden`

| Konto | Inhalt |
| --- | --- |
| 1010 bis 1099 | je Beteiligung ein Konto |
| 1110 bis 1199 | je Wandeldarlehen, SAFE und Darlehen ein Konto |
| 1200 | offene Zinsen daraus |
| 1300 bis 1309, 1310 | Darlehen an den Gesellschafter, offene Zinsen daraus |
| 1400, 1410, 1420 | Forderungen: Körperschaftsteuer, Soli, Gewerbesteuer |
| 1500, 1600 | Bank, im Voraus bezahlte Kosten |
| 2000, 2010, 2015 | Stammkapital, Kapitalrücklage, gesetzliche Rücklage der UG, auch wenn aus ihr inzwischen eine GmbH wurde. Auf 2000 gehört das ganze Stammkapital laut Gesellschaftsvertrag, nicht nur der eingezahlte Teil |
| 1350, 2005 | Stammkapital, das noch fehlt: eingefordert auf 1350, nicht eingefordert mit Minus auf 2005, z. B. `"-12500,00"`. Dann ist auch [`einlagen`](abschlussdatei.md#einlagen) nötig |
| 2020, 2030 | Vortrag, Ergebnis des Vorjahres |
| 1440, 1700 bis 1740 | nur mit [`depot`](#depot), dort erklärt |
| 1430, 2410 | Umsatzsteuer: Forderung, Schuld |
| 2100, 2120, 2130 | Rückstellungen: Gewerbesteuer, Körperschaftsteuer, Soli |
| 2110 | Rückstellung für Abschluss und Offenlegung |
| 2200 | offene Rechnungen |
| 2300 bis 2309, 2310 | Darlehen vom Gesellschafter, offene Zinsen daraus |
| 2400 | einbehaltene, noch nicht abgeführte Kapitalertragsteuer mit Soli und Kirchensteuer |
| 2510 bis 2599 | eingeforderte, noch nicht gezahlte Einlage je Beteiligung: 2510 gehört zu 1010 |

Das ist ein eigener kleiner Kontenplan, kein DATEV-Kontenrahmen.

## `beteiligungen` und `darlehen`

Alles, was am 1. Januar da war oder im Jahr dazukam.

- **Beteiligung:** `konto`, `name`, `anteilJahresbeginn` (am 1. Januar, `"0"` bei neuen). Mehr als 50 % am 31.12. stehen in der Bilanz unter „Anteile an verbundenen Unternehmen“. Das setzt voraus, dass die Stimmrechte den Anteilen entsprechen.
  - `ausstehendeEinlage`: was die Holding dieser Gesellschaft am 31.12. von ihrer Stammeinlage noch schuldet, sonst `"0,00"`. Ist etwas offen, dazu `davonEingefordert`: der Teil, den die Gesellschaft schon angefordert hat. Er wird als Schuld gebucht, der Rest erscheint bei den Anhangspunkten. Der Buchwert im Vorjahr darf nur Gezahltes und Eingefordertes enthalten. Eine Zahlung ist ein `anteilskauf` mit `anteil` `"0"`.
  - `anzeichenWertminderung`: `true`, wenn etwas für einen gesunkenen Wert spricht, z. B. hohe Verluste, Geldnot oder eine Finanzierungsrunde zu niedrigerem Preis. Das gibt nur einen Hinweis. Abgeschrieben wird nur über `wertminderungen`.
- **Darlehen:** `konto`, `name`, `art`, `zinssatz`, `zinsmethode`, `zinsenJahresbeginn` (offene Zinsen aus Vorjahren).
  - `art`: `wandeldarlehen`, `safe`, `darlehen`, `an-gesellschafter`, `vom-gesellschafter`
  - `zinsmethode`: `30/360` (jeder Monat 30 Tage), `act/365`, `act/360`. Steht im Vertrag. Bei einem SAFE weglassen.
  - `letzterTagZaehlt`: `false`, wenn der Tag der Rückzahlung keine Zinsen mehr trägt.
  - Nur mit dem Gesellschafter: `vorherSchriftlich` und `marktueblich`. Beides muss `true` sein. Bei einem zinslosen Darlehen vom Gesellschafter dürfen sie fehlen oder `false` sein.

Zinsen laufen ab dem Tag der Auszahlung. Zinseszins gibt es nicht.

## `vorgaenge`

Jeder Vorgang hat `art`, `datum` und `text`. `beleg` und `notiz` sind freie Zusätze. In `beleg` gehört der Dateiname, dann führen die [Bücher](buecher.md) bis dorthin.

| `art` | Weitere Felder |
| --- | --- |
| `dividende` | `beteiligung`, `betrag` (vor Steuerabzug), `kapitalertragsteuer`, `solidaritaetszuschlag`, `ausEinlagekonto`, `steuerbescheinigung` |
| `anteilskauf` | `beteiligung`, `anteil` (dazugekaufte Prozent), `betrag` mit Nebenkosten. `anteil` `"0"` für eine Zuzahlung ohne neue Anteile. |
| `anteilsverkauf` | `beteiligung`, `verkaufteAnteile` und `anteileVorher` (Stückzahlen), `preis`, `vollstaendigBezahlt`, `eingebracht` (vom Gesellschafter in den letzten sieben Jahren unter Wert eingebracht), `frueherSteuerwirksamAbgeschrieben` |
| `verkaufskosten` | `beteiligung`, `betrag` |
| `kosten` | `kategorie`, `betrag`, `zahlungsdatum` (`null`, wenn offen) oder `zahlungen`, siehe unten, bei Bedarf `zeitraum` mit `von` und `bis`. `datum` ist der Rechnungstag. Bei Anbietern im Ausland siehe unten. Mit Vorsteuerabzug bei deutschen Rechnungen: `vorsteuer` (abziehbarer Betrag) und `leistungsdatum`. Zinsen und Zuschläge des Finanzamts brauchen `nebenleistung`, siehe unten. |
| `kostenerstattung` | `kategorie`, `betrag`: Geld, das ein Anbieter zurückzahlt |
| `abgrenzung-aufloesung` | `kategorie`, `betrag`: im Vorjahr bezahlte Kosten, die in dieses Jahr gehören. `steuerlichSchonAbgezogen`: `true`, wenn sie steuerlich schon im Vorjahr abgezogen wurden. |
| `abschlusskosten-vorjahr` | `betrag`, `erledigt` (`true`: alles bezahlt, der Rest der Rückstellung wird aufgelöst) |
| `offene-rechnung-bezahlt` | `betrag`: Rechnung, die am 31.12. des Vorjahres offen war |
| `darlehen-auszahlung`, `darlehen-rueckzahlung`, `zinszahlung` | `darlehen`, `betrag` |
| `darlehen-verlust` | Verzicht oder endgültiger Ausfall. Beim Wandeldarlehen nur der Ausfall, beim SAFE nur der Ausfall über 25 % mit `gegenbeweis`: `false`. `darlehen`, `betrag`, `anlass` (`verzicht` oder `ausfall`), `werthaltig`, `beteiligung`, `hoechsterAnteil` (der höchste Anteil in Prozent, den die Holding je hatte, direkt und über andere Firmen zusammen). Über 25 % `gegenbeweis`, sonst `nahestehend`: `false`. `beteiligung` fehlt beim Wandeldarlehen, wenn `hoechsterAnteil` `"0"` ist. Den Eintrag liefert `pnpm steuern darlehenskrise`, siehe [Krisendatei](darlehenskrisedatei.md), oder `pnpm steuern wandeldarlehen`, siehe [Wandeldarlehensdatei](wandeldarlehensdatei.md) |
| `zinsverzicht` | Verzicht auf schon entstandene Zinsen: `darlehen`, `beteiligung`, `betrag`, `werthaltig`, `hoechsterAnteil`, `nahestehend`. Der werthaltige Teil erhöht den Buchwert der Beteiligung. Ein Rest mit über 25 % oder `nahestehend` `true` bricht ab. Den Eintrag liefert `pnpm steuern darlehenskrise` |
| `zinspause` | Verzicht auf Zinsen, die noch nicht entstanden sind: `darlehen`, `von`, `bis` (`null`: bis auf Weiteres). In dieser Zeit entstehen keine Zinsen. Gilt die Pause im nächsten Jahr weiter, trag sie dort mit dem 1. Januar wieder ein. Den Eintrag liefert `pnpm steuern darlehenskrise` |
| `darlehen-verkauf` | Verkauf eines ganzen Darlehens oder Wandeldarlehens: `darlehen`, `preis`, `kosten`, `hoechsterAnteil`, `nahestehend`. Ein Verlust über 25 % oder mit `nahestehend` `true` bricht ab, ein SAFE immer. Den Eintrag liefert `pnpm steuern wandeldarlehen` |
| `wandlung` | `darlehen`, `beteiligung`, `anteil`, `zinsen` (`gewandelt` oder `bar`), `mitAbschlag`. Freiwillig `wertDerForderung`: was Darlehen, gewandelte Zinsen und das Recht auf Anteile an diesem Tag zusammen wert waren, also der Wert der neuen Anteile ohne Zuzahlung. Damit nennt der Abschluss, wie viel Gewinn nach der anderen Ansicht entstünde |
| `bankzinsen` | `betrag`, `kapitalertragsteuer`, `solidaritaetszuschlag`, bei Steuerabzug `steuerbescheinigung` |
| `einlage` | `betrag`: Zuzahlung in die Kapitalrücklage, bei mehreren Gesellschaftern je Person ein Vorgang mit `gesellschafter` |
| `ausschuettung` | `betrag` vor Steuerabzug. Nur aus dem Gewinnvortrag. Bei mehreren Gesellschaftern oder Kirchensteuer auch die einbehaltene Steuer, siehe [oben](#gesellschafter-mehrere-gesellschafter) |
| `steuerzahlung` | `steuer` (`koerperschaftsteuer`, `solidaritaetszuschlag`, `gewerbesteuer`, `kapitalertragsteuer`, `umsatzsteuer`), `fuerJahr`, `betrag` (Erstattung negativ), `erledigt` (`true`, wenn der Bescheid für das Vorjahr abgeschlossen ist) |

`kategorie`: `rechtsberatung`, `software`, `kontofuehrung`, `beitraege`, `jahresabschluss`, `sonstige`, `nicht-abziehbar`.

**Zinsen und Zuschläge des Finanzamts** mindern die Steuer nicht, wenn sie zu Körperschaftsteuer, Soli oder Gewerbesteuer gehören (§ 10 Nr. 2 KStG). Trag deshalb die Steuer ein. `steuer` und `art` haben dieselben Werte wie in der [Abschlussdatei](abschlussdatei.md#nebenleistungen), zusammen mit `zeitraum` geht es nicht:

```json
{"art": "kosten", "datum": "2026-05-04", "text": "Verspätungszuschlag", "kategorie": "sonstige", "betrag": "25,00",
 "zahlungsdatum": "2026-05-20", "nebenleistung": {"steuer": "koerperschaftsteuer", "art": "zuschlag"}}
```

Die Steuer selbst gehört zu `steuerzahlung`. Bußgelder bekommen die Kategorie `nicht-abziehbar`.

Fehlt die Angabe und klingt der `text` nach Finanzamt, fragt das Programm nach. **Der Text allein zeigt nie alles:** „Überweisung Mai“ erkennt es nicht, und die Steuer wird dann zu niedrig. Geh alle Kosten an Finanzamt, Gemeinde und Behörden selbst durch.

Körperschaftsteuer, Soli und Gewerbesteuer für Vorjahre mindern den Gewinn, aber nicht das Einkommen. Das Programm rechnet sie selbst wieder hinzu und zeigt sie eigens.

### Eine Rechnung in mehreren Zahlungen

Eine Rechnung ist **ein** Vorgang, auch wenn du sie in Teilen bezahlst. Statt `zahlungsdatum` nimmst du die Liste `zahlungen`:

```json
{"art": "kosten", "datum": "2026-03-02", "text": "Datenraum", "kategorie": "software", "betrag": "120,00",
 "zahlungen": [{"datum": "2026-03-10", "betrag": "50,00"}, {"datum": "2026-04-10", "betrag": "70,00"}]}
```

Die Teile müssen zusammen den Rechnungsbetrag ergeben. Ein offener Rest ist ein eigener Teil mit `"datum": null`. Zahlst du ihn im nächsten Jahr, ist das dort `offene-rechnung-bezahlt`.

### Rechnung von einem Anbieter im Ausland

Steht `auslandsrechnungen` auf `true`, bekommt jeder Vorgang `kosten` das Feld `anbieter`: `inland`, `eu` oder `drittland`. Es zählt die Firma auf der Rechnung. Hat ihre deutsche Niederlassung geleistet, ist es `inland`. Bei `eu` und `drittland` kommt der Abschnitt `ausland` dazu:

```json
{"art": "kosten", "datum": "2026-03-02", "text": "Datenraum", "kategorie": "software", "betrag": "100,00", "zahlungsdatum": "2026-03-02",
 "anbieter": "eu", "ausland": {"leistung": "digital", "leistungsdatum": "2026-03-31", "steuersatz": 19, "rechnungssteuer": "keine"}}
```

| Feld | Bedeutung |
| --- | --- |
| `leistung` | `steuerfreie-finanzleistung`: Kontoführung, Überweisungen. `digital`: Software, Hosting, Online-Dienste. `vor-ort-im-ausland`: Hotel, Restaurant, Veranstaltung. `andere`: z. B. Beratung. `unklar` |
| `leistungsdatum` | Tag der Leistung, bei Abos der letzte Tag des Zeitraums |
| `steuersatz` | deutscher Satz für diese Leistung, meist 19, sonst 7 |
| `rechnungssteuer` | Umsatzsteuer auf der Rechnung: `keine`, `auslaendisch` oder `deutsch`. Steht welche darauf, dazu `steuerbetrag`. |
| `entgelt` | nur bei Fremdwährung: Betrag ohne Umsatzsteuer in Euro, umgerechnet mit dem [Kurs des Bundesfinanzministeriums](https://www.bundesfinanzministerium.de/Web/DE/Themen/Steuern/Steuerarten/Umsatzsteuer/Umsatzsteuer_Umrechnungskurse/umsatzsteuer_umrechnungskurse.html). `betrag` bleibt, was abgebucht wurde. |
| `vorsteuerabzug` | nur bei `status` `vorsteuerabzug`: Gehört die Leistung zu steuerpflichtigen Umsätzen? |

**Offen heißt nicht fertig:** Steht bei einer Rechnung das Ergebnis „offen“, z. B. wegen `unklar`, fehlt ihre Umsatzsteuer noch. `abgabe` sagt dann Nein, und E-Bilanz und Saldenliste gibt es erst nach der Klärung.

Das Programm bucht die geschuldete Steuer, zeigt jede Rechnung mit Begründung und nennt die nötigen Voranmeldungen mit Kennzahlen und Frist. Unklare Fälle bucht es ohne Steuer, zeigt sie als „offen“ und nennt, wie viel höchstens dazukommt. Das Ergebnis ist dann vorläufig.

## `jahresende`

- `bank`: Kontostand am 31.12. laut Auszug. Ergeben die Vorgänge etwas anderes, bricht das Programm ab.
- `rueckstellungAbschluss`: erwartete Kosten für diesen Abschluss
- `wertminderungen`: `beteiligung`, `wert` (neuer Wert), `dauerhaft` (muss `true` sein), `nachweis`, freiwillig `beleg`

Für einen [Zwischenstand](buecher.md#zwischenstand) im laufenden Jahr darf der Abschnitt noch fehlen.

## `kontostaende`

Freiwillig: Kontostände im Jahr laut Auszug, z. B. an jedem Monatsende. Der Befehl [`buecher`](buecher.md) vergleicht sie mit den Vorgängen.

```json
"kontostaende": [{ "datum": "2026-06-30", "betrag": "1234,56", "beleg": "auszug-juni.pdf" }]
```

Zinsen, Abgrenzungen, Steuern und die Rücklage der UG bucht das Programm selbst.

## `depot`

Nur wenn die Gesellschaft Aktien, Fonds, ETFs, Anleihen oder Kryptowerte hat oder im Jahr hatte. Anteile an einer GmbH oder UG gehören zu `beteiligungen`. Das Geld auf dem Verrechnungskonto zählt zu `bank`, im Vorjahr zu Konto 1500. Jede Abrechnung wird eine Bewegung. Hast du eine CSV der Bank, macht [`depotimport`](depotimport.md) daraus die Bewegungen zum Einfügen.

| Feld | Inhalt |
| --- | --- |
| `angaben` | jede Frage mit `true` oder `false`. Ein `true` bricht ab und nennt den Grund. Die Fragen stehen [unten](#ausschlussfragen). |
| `wertpapiere` | alles, was am 1. Januar da war oder im Jahr dazukam |
| `bewegungen` | Käufe, Verkäufe und Erträge des Jahres |

**Die wichtigste Frage ist `finanzunternehmen`.** Ist die Gesellschaft eine Bank, ein Wertpapierinstitut oder gehört sie solchen Instituten zu mehr als 50 %, sind Gewinne mit Aktien vielleicht voll steuerpflichtig ([§ 8b Abs. 7 KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html)). Ist das unklar, `true` eintragen. Das Programm bricht dann ab.

### `wertpapiere`

| Feld | Bedeutung |
| --- | --- |
| `name`, `art` | `aktie`, `fonds` (auch ETF), `anleihe`, `krypto`. Jeder Name nur einmal. |
| `zuordnung` | `anlage`: soll dauerhaft bleiben. `umlauf`: alles andere. Das entscheidet die Gesellschaft beim Kauf ([§ 247 Abs. 2 HGB](https://www.gesetze-im-internet.de/hgb/__247.html)). Ein Wechsel wird nicht unterstützt. |
| `land` | nur Aktien: Sitz der Gesellschaft, z. B. `"DE"`, `"US"` |
| `fondsart`, `nachweisFondsart` | nur Fonds: `aktienfonds`, `mischfonds`, `immobilienfonds`, `auslands-immobilienfonds`, `sonstiger-fonds`, dazu der Dateiname des Nachweises, z. B. der Anlagebedingungen |
| `kaeufeZuordenbar` | nur Kryptowerte: Lässt sich sagen, welcher Kauf verkauft wurde? Bei `true` wird jeder Kauf ein eigenes Wertpapier mit eigenem Namen. Bei `false` zählt der Durchschnitt. |
| `anfang` | Bestand am 1. Januar, `null` bei neuen |
| `vorjahr` | nur Fonds mit `anfang`, für die Vorabpauschale |
| `ende` | Bestand am 31.12., `null`, wenn alles verkauft ist |

**`anfang`:** `menge`, `anschaffungskosten` (mit Gebühren, ohne Abschreibungen), `nebenkosten` (die Gebühren darin), `handelswert` und `steuerwert` (Werte in Handelsbilanz und Steuerbilanz). Bei Fonds dazu `vorabpauschalen`: schon versteuerte Vorabpauschalen, die noch kein Verkauf verrechnet hat. Bei Anleihen dazu `stueckzinsen`: Zinsen bis zum 31.12. des Vorjahres, die erst später gezahlt werden.

**`vorjahr`:** `preisAnfang`, `preisEnde` und `ausschuettungJeAnteil` in Euro je Anteil, alle aus dem Vorjahr. `zukaeufe` sind im Vorjahr gekaufte Anteile, die am 31.12. noch da waren, mit `monat` und `menge`. `kapitalertragsteuer`, `solidaritaetszuschlag` und `steuerbescheinigung` nennen, was die Bank für die Vorabpauschale im Januar einbehalten hat. `beleg` ist die Abrechnung dazu, freiwillig.

**`ende`:** `menge` und `kurswert` (Menge mal Kurs am 31.12. in Euro). Bei Anleihen dazu `stueckzinsen`. Die übrigen Felder verlangt das Programm nur, wenn der Kurs gefallen ist oder früher abgeschrieben wurde:

| Feld | Bedeutung |
| --- | --- |
| `dauerhaft` | Anlagevermögen: Bleibt der Wert voraussichtlich niedriger? Liegt der Kurs nur wegen der Kaufgebühren unter dem Buchwert, ist nichts anzugeben. Bei `true` muss die Handelsbilanz abschreiben. |
| `steuerlicheAbschreibung` | Soll auch die Steuerbilanz abschreiben? Das ist ein Wahlrecht und geht nur bei Aktien und bei Aktienfonds im Anlagevermögen, wenn der Wert um mehr als 5 % gefallen ist. |
| `nebenkosten` | was ein Kauf des Bestands am 31.12. an Gebühren kosten würde |
| `mehrAlsHaelfteAktien` | nur Fonds: Steckt am 31.12. mehr als die Hälfte des Werts in börsennotierten Aktien? |

### `bewegungen`

Jede hat `art`, `datum`, `wertpapier` und `beleg` (Dateiname der Abrechnung). Der Beleg ist Pflicht. Bei Kauf und Verkauf zählt der Handelstag. Fließt das Geld erst im nächsten Jahr, geht die Bank nicht auf, und das Programm bricht ab. Bei Dividenden und Ausschüttungen zählt der Tag, an dem der Anspruch entsteht, bei deutschen Aktien der Beschluss der Hauptversammlung. Liegen Anspruch und Geld im selben Jahr, genügt der Tag der Zahlung. Entsteht der Anspruch im Dezember und kommt das Geld erst im Januar, gehört der Ertrag in das alte Jahr ([§ 252 Abs. 1 Nr. 5 HGB](https://www.gesetze-im-internet.de/hgb/__252.html)). Das unterstützt das Programm nicht. Trag ihn dann nicht einfach im Januar ein. Alle Beträge sind in Euro, so wie die Bank sie abgerechnet hat.

| `art` | Weitere Felder |
| --- | --- |
| `kauf`, `verkauf` | `menge`, `kurswert` (ohne Gebühren), `gebuehren`, bei Anleihen `stueckzinsen` |
| `dividende` | `betrag` vor allen Steuern, `kapitalertragsteuer`, `solidaritaetszuschlag`, bei Steuerabzug `steuerbescheinigung`. Steht bei einer deutschen Dividende 0 Kapitalertragsteuer, ist `"ohneSteuerabzug": true` nötig: `betrag` ist wirklich die Dividende vor Steuern, sie kommt nicht aus dem Einlagekonto, und es wurde nichts einbehalten. Deutsche Dividenden über 20.000 € im Jahr brauchen `seitEinemJahr`: Waren alle Aktien an dem Tag seit einem Jahr ununterbrochen da ([§ 36a EStG](https://www.gesetze-im-internet.de/estg/__36a.html))? |
| `dividende`, Ausland | dazu `quellensteuer` (einbehalten), `anrechenbar` (nach dem Steuerabkommen, siehe [Übersicht des BZSt](https://www.bzst.de/SharedDocs/Downloads/DE/EU_OECD/anrechenbare_ausl_quellensteuer_2026.pdf?__blob=publicationFile)), `erstattungsanspruch` (was das Land auf Antrag zurückzahlt) |
| `ausschuettung`, `zinsen` | Fonds und Anleihen: `betrag` vor Steuern, `kapitalertragsteuer`, `solidaritaetszuschlag`, bei Steuerabzug `steuerbescheinigung` |
| `gebuehr` | `betrag`: laufende Kosten. Gilt eine Depotgebühr für mehrere Wertpapiere, teil sie auf und schreib auf, wie. |
| `quellensteuer-erstattung` | `betrag`: Geld, das ein anderes Land erstattet hat |

### So rechnet das Programm

- **Mehrere Käufe:** Durchschnitt der Anschaffungskosten je Wertpapier ([§ 256 Satz 2 mit § 240 Abs. 4 HGB](https://www.gesetze-im-internet.de/hgb/__256.html)).
- **Handelsbilanz:** Umlaufvermögen höchstens zum Kurs am 31.12. Anlagevermögen nur bei dauernder Wertminderung niedriger. Steigt der Kurs wieder, wird zugeschrieben, höchstens bis zu den Anschaffungskosten ([§ 253 HGB](https://www.gesetze-im-internet.de/hgb/__253.html)).
- **Aktien:** Gewinne sind zu 95 % steuerfrei, Verluste und Abschreibungen zählen nicht. Dividenden sind voll steuerpflichtig, weil der Anteil unter 10 % liegt. Ab 10 % bricht das Programm ab.
- **Fonds:** Ein Teil aller Gewinne, Verluste und Kosten bleibt außen vor, bei Aktienfonds 80 %, bei der Gewerbesteuer die Hälfte davon ([§ 20 InvStG](https://www.gesetze-im-internet.de/invstg_2018/__20.html)). Die Vorabpauschale für das Vorjahr zählt am ersten Werktag des Jahres. Beim Verkauf mindert sie den Gewinn ([§§ 18, 19 InvStG](https://www.gesetze-im-internet.de/invstg_2018/__18.html)).
- **Kryptowerte:** Gewinne sind voll steuerpflichtig, eine Haltefrist gibt es nicht.
- **Einbehaltene deutsche Steuer** wird mit Steuerbescheinigung angerechnet. **Ausländische Steuer** je Land höchstens bis zur deutschen Körperschaftsteuer auf diese Einkünfte, zusammen höchstens bis zur ganzen Körperschaftsteuer ([§ 26 KStG](https://www.gesetze-im-internet.de/kstg_1977/__26.html)). Was übrig bleibt, verfällt.

Werte und Quellen stehen in [`wertpapiere.json`](../packages/rechenkern/wissen/2027/wertpapiere.json), die offenen Fragen im [Holding-Wissen](../holding/wissen/README.md#9-strittig-oder-ungeklärt).

**Woher eine Zahl kommt:** Die App (`pnpm app <ordner>`) zeigt unter „Depot“ je Wertpapier Stücke, Anschaffungskosten, Buchwert und Gewinn oder Verlust. Ein Klick führt von jeder Summe zu den einzelnen Buchungen, ihrem Beleg und den Konten. Dieselben Zahlen stehen in `--json` unter `depot`: `wertpapiere` mit allen `schritte`, `summe` und `endbestand`, in Cent. `wirkung` nennt je Schritt, was er an jeder Summe ändert. Für das Depot müssen die Werte zum 31.12. in der Datei stehen. Vorher zeigt die App nur den Zwischenstand der Bücher.

**Nächstes Jahr:** `--json` gibt unter `folgejahr.depot` den Anfang der neuen Datei aus. Felder mit `null` trägst du ein. Die `angaben` beantwortest du jedes Jahr neu.

### Konten des Depots

| Konto | Inhalt |
| --- | --- |
| 1440 | Erstattungsanspruch ausländische Quellensteuer |
| 1700, 1710 | Anlagevermögen: Wertpapiere, Kryptowerte |
| 1720, 1730 | Umlaufvermögen: Wertpapiere, Kryptowerte |
| 1740 | Zinsen aus Anleihen, noch nicht gezahlt |

Die Salden im `vorjahr` müssen zu `anfang` passen, sonst bricht das Programm ab. Gewinne, Verluste, Zuschreibungen und Abschreibungen haben eigene Konten, je für Anlage- und Umlaufvermögen. Wie sie in die E-Bilanz kommen, steht [unten](#e-bilanz-mit-depot).

## `ebilanz`

Nur für `--ebilanz` nötig.

```json
"ebilanz": {
  "steuernummer": "9999012345678",
  "strasse": "Beispielweg",
  "hausnummer": "1",
  "plz": "12345",
  "ort": "Musterstadt",
  "geschaeftstaetigkeit": "Halten von Beteiligungen",
  "vorjahrBeginn": "2025-01-01",
  "fruehereAbschreibungen": []
}
```

- `steuernummer`: 13 Ziffern, so wie „Mein ELSTER“ sie zeigt. Die fünfte ist immer 0.
- `vorjahrBeginn`: meist der 1. Januar. Begann die Gesellschaft erst im Vorjahr, der Tag des Beginns.
- `fruehereAbschreibungen`: Abschreibungen aus Vorjahren auf Beteiligungen, die am 1. Januar noch da waren, je Beteiligung eine Summe: `{"beteiligung": "…", "betrag": "3000,00"}`. Gab es keine, `[]` schreiben.

```sh
pnpm -s steuern holding <datei> --ebilanz --ohne-auszug "Konto von Hand verglichen" > ebilanz.xml
```

**Im Jahr der Gründung** gehen zwei Dateien an das Finanzamt (§ 5b Abs. 1 Satz 4 EStG), jede einzeln:

```sh
pnpm -s steuern holding <datei> --ebilanz --eroeffnung > eroeffnungsbilanz.xml
pnpm -s steuern holding <datei> --ebilanz --ohne-auszug "Konto von Hand verglichen" > ebilanz.xml
```

Als Stichtag der Eröffnungsbilanz nimmt das Programm den Tag beim Notar. Das ist eine Annahme. Mehr dazu, und was im Jahr der Gründung sonst anders ist, steht in der [Abschlussdatei](abschlussdatei.md#ebilanz).

Die Datei enthält Stammdaten, Bilanz, Gewinn- und Verlustrechnung, jedes Konto mit Saldo, Anlagenspiegel und Betriebsvermögensvergleich, mit Depot auch die Überleitung zur Steuerbilanz, bei einer UG mit Rücklage auch die Ergebnisverwendung. Format ist die amtliche Taxonomie: 6.9 für 2025 und 2026, 6.10 für 2027. Vor dem Ende des Jahres bricht `--ebilanz` ab.

Saldenliste und E-Bilanz entstehen erst, wenn [nichts mehr offen ist](abgabe.md). Den Kontoauszug kann das Programm bei einer Holding nicht abgleichen, deshalb nennst du einen Grund.

**Sie ist ein Entwurf.** Schema und Rechenregeln der Taxonomie sind geprüft, das Prüfprogramm ERiC der Finanzverwaltung noch nicht. Das Programm versendet nichts. Weicht die Steuer bei der Abgrenzung von der Handelsbilanz ab, bricht `--ebilanz` ab: Die Überleitungsrechnung gibt es nur für das Depot.

### E-Bilanz mit Depot

- **Positionen:** Wertpapiere und Kryptowerte stehen getrennt nach Anlage- und Umlaufvermögen, ebenso Gewinne, Verluste, Abschreibungen und Zuschreibungen.
- **Kryptowerte** haben keine eigene Position. Im Anlagevermögen zählen sie zu den Finanzanlagen, im Umlaufvermögen zu den sonstigen Vermögensgegenständen ([BMF-Schreiben vom 06.03.2025](https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Einkommensteuer/2025-03-06-einzelfragen-kryptowerte-bmf-schreiben.pdf), Rn. 41).
- **Überleitung:** Hat die Steuerbilanz andere Werte, enthält die Datei die Handelsbilanz und dazu jede Abweichung, getrennt nach diesem Jahr und den Vorjahren ([§ 60 Abs. 2 EStDV](https://www.gesetze-im-internet.de/estdv_1955/__60.html)). Dazu gehören nur handelsrechtliche Abschreibungen und Zuschreibungen und die Vorabpauschalen der Fonds.
- **Anlagenspiegel und Betriebsvermögensvergleich** zeigen die Werte der Steuerbilanz.
- **Nicht in der Datei:** die Steuerbefreiung für Aktien (§ 8b KStG) und die Teilfreistellung der Fonds. Sie ändern die Bilanz nicht und gehören in die Steuererklärungen. Die Beträge zeigt `holding`.

Die Fundstelle jeder Position steht unter `belege` in [`2026/ebilanz.json`](../packages/rechenkern/wissen/2026/ebilanz.json) und [`2027/ebilanz.json`](../packages/rechenkern/wissen/2027/ebilanz.json). Offen ist nur die Position für die Abschreibung auf Kryptowerte im Umlaufvermögen. Auf die Steuer wirkt sie nicht, das Programm weist darauf hin.

## Saldenliste für die E-Bilanz

„Mein ELSTER“ nimmt keine E-Bilanz an. `--saldenliste` gibt je Konto `Nummer;Saldo;Name` aus, Soll positiv, Haben negativ, ohne Kopfzeile. Der Aufbau folgt dem [Handbuch von myebilanz](https://www.myebilanz.de/myebilanz.pdf) (Abschnitt 15.5.1). Die Zuordnung der Konten zu den amtlichen Posten machst du dort einmal selbst. Einen echten Import haben wir noch nicht ausprobiert.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `zahlungsprobleme` | Die Gesellschaft kann Rechnungen nicht bezahlen, ist vielleicht überschuldet oder das ist in den nächsten 24 Monaten absehbar. Bitte sofort rechtlich beraten lassen: Für einen Insolvenzantrag laufen kurze Fristen. |
| `organschaft` | Organschaft oder Gewinnabführungsvertrag. |
| `umwandlung` | Umwandlung, Verschmelzung, Spaltung oder Anteilstausch. |
| `liquidation` | Die Gesellschaft ist aufgelöst oder wird abgewickelt. |
| `gesellschafterwechsel` | In den letzten fünf Jahren sind mehr als 50 % der Anteile an der Holding übergegangen oder neu ausgegeben worden. Die Ausgabe bei der Gründung zählt nicht mit. Verlustvorträge können dann verloren sein. |
| `ausland` | Ausländische Beteiligung außerhalb des Depots, ausländischer Gesellschafter oder Geschäftsleitung im Ausland. |
| `auslandSonstiges` | Waren aus dem Ausland, oder eine ausländische Rechnung für den Kauf oder Verkauf einer Beteiligung oder für den Jahresabschluss. Dafür kann Umsatzsteuer anfallen. |
| `personengesellschaft` | Beteiligung an einer Personengesellschaft, z. B. GmbH & Co. KG oder GbR. |
| `konzernabschluss` | Die Holding muss einen Konzernabschluss aufstellen. |
| `arbeitnehmer` | Die Holding hat Arbeitnehmer oder zahlt ein Geschäftsführergehalt. |
| `eigeneUmsaetze` | Die Holding verkauft Leistungen oder vermietet etwas. |
| `mehrereBetriebsstaetten` | Betriebsstätten in mehreren Gemeinden. Die Gewerbesteuer wird dann aufgeteilt. |
| `abweichendesWirtschaftsjahr` | Das Geschäftsjahr endet nicht am 31.12., oder es ist aus einem anderen Grund als der Gründung kürzer als ein Jahr. |
| `anderesVermoegen` | Immobilien, Edelmetalle oder andere Anlagen. Nicht gemeint sind Beteiligungen, Darlehen und der Abschnitt „depot“ mit börsennotierten Aktien, Fonds, Anleihen und Kryptowerten. |
| `wertaufholung` | Eine früher abgeschriebene Beteiligung ist wieder mehr wert. |
| `ausleihungGefaehrdet` | Ein Darlehen, Wandeldarlehen oder SAFE ist ausgefallen oder gefährdet. Nicht gemeint ist, was als Vorgang „darlehen-verlust“ oder „zinsverzicht“ in der Datei steht, wenn der Rest sicher ist. |
| `andereSteuerwerte` | Die Steuerbilanz weicht von der Handelsbilanz ab, z. B. bei Beteiligungen mit anderem steuerlichen Wert. Nicht gemeint ist die Abgrenzung kleiner Beträge, dafür gibt es „wahlrechte“, und das Depot, das seine Steuerwerte selbst nennt. |
| `verdeckteAusschuettung` | Geschäfte mit dem Gesellschafter, die ein Fremder so nicht gemacht hätte (verdeckte Gewinnausschüttung). |

Unter `angaben` im `depot`:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `finanzunternehmen` | Depot: Die Gesellschaft ist Bank, Wertpapierinstitut oder gehört solchen Instituten zu mehr als 50 %, oder das ist unklar. Gewinne mit Aktien sind dann vielleicht voll steuerpflichtig (§ 8b Abs. 7 KStG). |
| `zehnProzent` | Depot: Der Gesellschaft gehören 10 % oder mehr an einer Aktiengesellschaft aus dem Depot. |
| `kredit` | Depot: Kredit auf das Depot, auch ein überzogenes Verrechnungskonto. |
| `derivate` | Depot: Optionen, Futures, CFDs, Zertifikate, Leerverkäufe oder verliehene Wertpapiere. |
| `fremdwaehrung` | Depot: Guthaben in fremder Währung am Jahresende oder Gewinne und Verluste aus dem Umtausch. |
| `kapitalmassnahmen` | Depot: Aktiensplit, Bezugsrechte, Abspaltung, Fusion, Dividende in Aktien, Verschmelzung von Fonds, Rückzahlung von Kapital oder Dividende aus dem Einlagekonto. |
| `reit` | Depot: Anteile an REITs. Für sie gilt die Steuerbefreiung für Aktien nicht (§ 19 Abs. 3 REITG). |
| `sonderfonds` | Depot: Spezialfonds, geschlossene Fonds, Fonds als Personengesellschaft, vor 2018 gekaufte Fondsanteile oder ein Fonds, dessen Art sich geändert hat (§ 22 InvStG). |
| `niedrigBesteuert` | Depot: Beteiligung an einer niedrig besteuerten ausländischen Gesellschaft, für die das Außensteuergesetz gilt. |
| `besondereAnleihen` | Depot: Anleihen ohne laufende Zinsen, Wandelanleihen, Anleihen mit Index oder in fremder Währung, oder der Schuldner kann vielleicht nicht zahlen. |
| `besondereKryptovorgaenge` | Depot: Staking, Lending, Mining, Airdrops, Tausch von Kryptowerten gegeneinander, NFTs oder Gebühren, die in Kryptowerten gezahlt wurden. |
| `nahestehende` | Depot: Kauf oder Verkauf mit dem Gesellschafter oder anderen nahestehenden Personen. |
| `umwidmung` | Depot: Wertpapiere, die zwischen Anlagevermögen und Umlaufvermögen gewechselt haben. |
| `besondereHerkunft` | Depot: Wertpapiere aus einer Einlage, Einbringung oder Umwandlung, eine übertragene Rücklage nach § 6b EStG oder eine frühere Abschreibung auf Aktien, die die Steuer gemindert hat. |

<!-- fragen:ende -->
