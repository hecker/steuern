# Die Abschlussdatei

Für den Jahresabschluss einer GmbH oder UG mit laufendem Geschäft, 2025 bis 2027. Hält die Gesellschaft nur Beteiligungen, nimm die [Holdingdatei](holdingdatei.md).

Gebraucht werden zwei Dateien:

1. die normale [Buchungsdatei](buchungsdatei.md), dieselbe wie für die Voranmeldung
2. die Abschlussdatei mit allem, was dort nicht steht: Bilanz des Vorjahres, Kontostände, Inventur, Rückstellungen, Darlehen, Steuerzahlungen

Fertiges Beispiel: [`gmbh-2026.json`](../beispiel/gmbh-2026.json) und [`gmbh-abschluss-2026.json`](../beispiel/gmbh-abschluss-2026.json). Der Rechenweg steht in [`beispiel/README.md`](../beispiel/README.md).

```sh
pnpm steuern gmbh <buchungsdatei> --angaben <abschlussdatei>                # zum Lesen
pnpm steuern gmbh <buchungsdatei> --angaben <abschlussdatei> --json         # zur Weiterverarbeitung
pnpm steuern gmbh <buchungsdatei> --angaben <abschlussdatei> --saldenliste  # Konten für ein E-Bilanz-Programm
pnpm -s steuern gmbh <buchungsdatei> --angaben <abschlussdatei> --ebilanz > ebilanz.xml  # Entwurf der E-Bilanz, im Gründungsjahr mit --eroeffnung die Eröffnungsbilanz
```

## Was in der Buchungsdatei anders ist

In der Bilanz zählt, wann geleistet wurde, nicht wann gezahlt wurde (§ 252 Abs. 1 Nr. 4 und 5 HGB).

- **Alle Rechnungen des Jahres** gehören hinein, auch am 31.12. unbezahlte, mit `"zahlungsdatum": null`.
- **Offene Rechnungen vom 1. Januar** auch, mit Leistung im Vorjahr und dem Tag der Zahlung.
- **Alle Anlagen** mit Restwert, auch aus früheren Jahren. Für die E-Bilanz auch voll abgeschriebene, die noch da sind: Sonst fehlen sie im Anlagenspiegel.
- **Löhne** als Kategorie `personal`, siehe [Löhne buchen](buchungsdatei.md#löhne-buchen). Was am 31.12. offen ist, z. B. die Lohnsteuer für Dezember, als eigene Buchung ohne Zahlungsdatum.
- **Firmenwagen** stehen schon in der Buchungsdatei. Den Wert der privaten Nutzung bucht das Programm selbst, siehe [Firmenwagen in UG und GmbH](buchungsdatei.md#firmenwagen-in-ug-und-gmbh).
- **Nicht hinein** gehören Körperschaftsteuer, Soli, Gewerbesteuer, Auszahlung und Tilgung von Darlehen und Kautionen. Sie stehen in der Abschlussdatei. Zinsen für Darlehen sind normale Ausgaben.
- **Zinsen und Zuschläge des Finanzamts** sind Ausgaben, brauchen aber einen Eintrag unter [`nebenleistungen`](#nebenleistungen). Bußgelder, Ordnungsgelder und Geldstrafen bekommen die Kategorie `nichtAbziehbar`.
- `privatentnahme`, `privateinlage`, `homeoffice` und `kilometer` gibt es bei einer Gesellschaft nicht.
- `digital-1-jahr` geht für neue Geräte nicht. Nimm `linear` mit der tatsächlichen Nutzungsdauer oder bei kleinen Beträgen `gwg`.

## Felder

Beträge stehen in Anführungszeichen, z. B. `"1234,56"`, Tage als `JJJJ-MM-TT`. Alles Unbekannte bricht ab. Gibt es in einer Liste nichts, schreib `[]`.

| Feld | Bedeutung |
| --- | --- |
| `format`, `jahr` | `"steuern-abschluss/1"`, dasselbe Jahr wie die Buchungsdatei |
| `sitz`, `hebesatz` | Ort und Hebesatz der Gemeinde als Zahl |
| `arbeitnehmer` | Durchschnitt im Jahr |
| `ausschluss` | Fragen mit `true` oder `false`. Ein `true` bricht ab und nennt den Grund. Die Fragen stehen [unten](#ausschlussfragen) |
| `vorjahr` | siehe [unten](#vorjahr) |
| `gruendung` | nur im Jahr der Gründung, statt `vorjahr`, siehe [unten](#gruendung) |
| `geldkonten` | `name` und `jahresende` je Bankkonto, Kasse und Zahlungsdienst. Für die E-Bilanz auch `art`: `bank`, `kasse` oder `andere`, z. B. ein Zahlungsdienst ohne Banklizenz |
| `vorraete` | Waren und Material am 31.12. laut Inventur, zu Einkaufspreisen ohne abziehbare Vorsteuer |
| `sozialabgaben` | Anteil des Arbeitgebers, schon in den Buchungen `personal` enthalten |
| `abgrenzungen` | Rechnungen für einen Zeitraum über den 31.12. hinaus: `buchung` (die `id`), `von`, `bis`. Sie müssen im Jahr bezahlt sein (§ 250 HGB). Im Jahr der Gründung auch für kürzere Zeiträume, siehe [`gruendung`](#gruendung) |
| `rueckstellungen` | `name`, `art` (`personal`, `uebrige`), `vorjahr`, `verbraucht`, `aufgeloest`, `jahresende` |
| `darlehen` | `name`, `art` (`bank`, `gesellschafter`, `kaution`), `vorjahr`, `jahresende`. Bei `gesellschafter` für die E-Bilanz auch `zinsen`: Zinsen dieses Jahres, schon in den Buchungen enthalten, `"0,00"` bei keinen. Dazu `ueber25Prozent`: `true`, wenn die Person mehr als 25 % der Anteile hält oder einer solchen Person nahesteht. Verzichtet die Person in diesem Jahr, auch [`verzicht`](#verzicht) oder [`zinsverzicht`](#zinsverzicht) |
| `nebenleistungen` | freiwillig, Zinsen und Zuschläge zu Steuern, siehe [unten](#nebenleistungen) |
| `steuern` | Zahlungen dieses Jahres: `steuer` (`koerperschaftsteuer`, `solidaritaetszuschlag`, `gewerbesteuer`), `fuerJahr`, `betrag` (Erstattung negativ), `datum` |
| `ausschuettungen` | freiwillig, Ausschüttungen dieses Jahres, siehe [unten](#ausschuettungen) |
| `ebilanz` | freiwillig, siehe [unten](#ebilanz) |

### Belege und Tage im Jahr

Diese Felder sind freiwillig. Sie machen die [Bücher](buecher.md) vollständig und ändern den Abschluss nicht.

| Feld | Bedeutung |
| --- | --- |
| `beleg` | Dateiname bei `rueckstellungen`, `darlehen`, `bewegungen`, `steuern`, `ausschuettungen`, `staende`, `einlagen` und `vorjahr.abgegrenzt` |
| `vorraeteBeleg`, `sozialabgabenBeleg` | Dateiname der Inventur und des Lohnjournals |
| `darlehen[].bewegungen` | jede Auszahlung und Tilgung mit `datum` und `betrag`, Tilgung negativ. Zusammen mit `vorjahr` muss `jahresende` herauskommen |
| `geldkonten[].staende` | Kontostand an einem Tag laut Auszug: `datum`, `betrag` |

**Im laufenden Jahr** darf für einen Zwischenstand alles fehlen, was erst am 31.12. feststeht: `jahresende`, `vorraete`, `sozialabgaben`, `verbraucht` und `aufgeloest`. Lass das Feld weg, trag nicht 0 ein. Fehlt `jahresende` bei einem Darlehen, ist `bewegungen` Pflicht, ohne Zahlung `[]`. Der Jahresabschluss selbst verlangt weiter alles.

### `verzicht`

Steht beim Darlehen, nur bei `gesellschafter`. Den Abschnitt liefert `pnpm steuern darlehenskrise`, siehe [Krisendatei](darlehenskrisedatei.md).

| Feld | Bedeutung |
| --- | --- |
| `datum`, `betrag` | Tag und Höhe des Verzichts, ohne Zinsen |
| `werthaltig` | Was der Betrag an diesem Tag noch wert war. Geht in die Kapitalrücklage (Konto 2010) und erhöht das Einlagekonto. Der Rest ist Ertrag auf Konto 4130 |
| `kapitalruecklage` | Muss `true` sein, wenn `werthaltig` über 0 liegt |
| `besserungsschein` | `true`, wenn die Schuld wieder aufleben kann. Steht dann im Anhang |
| `beleg` | freiwillig |

`bewegungen` ist dann Pflicht, ohne Zahlung `[]`. `jahresende` ist der Rest nach dem Verzicht.

### `zinsverzicht`

Verzichtet ein Gesellschafter auf Zinsen, die schon entstanden sind. Steht beim Darlehen, auch diesen Abschnitt liefert `pnpm steuern darlehenskrise`. Die Felder sind `datum`, `betrag`, `werthaltig`, `kapitalruecklage` und `beleg`, wie beim `verzicht`.

Die erlassenen Zinsen müssen in den Buchungen als offene Ausgabe stehen: `schuldzinsenUebrige` oder `schuldzinsenAnlage` mit `zahlungsdatum` `null`. Das Programm bucht sie von den Verbindlichkeiten (Konto 2200) um: den werthaltigen Teil in die Kapitalrücklage (Konto 2010), den Rest als Ertrag (Konto 4130). Nimm diese Buchung im nächsten Jahr nicht mehr als offen auf.

Auf Zinsen, die noch nicht entstanden sind, gibt es nichts zu buchen.

**Verteilt wird** nach Monaten, wenn der Zeitraum aus ganzen Monaten besteht, sonst nach Tagen.

**Rückstellungen:** `verbraucht` ist der Teil, für den die Rechnung jetzt da ist. `aufgeloest` ist der Teil, der nicht gebraucht wurde. Beispiel: 1.500 € für den Abschluss zurückgestellt, die Rechnung lautet auf 1.400 €. Dann sind 1.400 € verbraucht und 100 € aufgelöst.

### `nebenleistungen`

Ob Zinsen und Zuschläge des Finanzamts die Steuer mindern, hängt von der Steuer ab, zu der sie gehören.

```json
"nebenleistungen": [
  { "buchung": "a17", "steuer": "koerperschaftsteuer", "art": "nachzahlungszinsen" },
  { "buchung": "a18", "steuer": "umsatzsteuer", "art": "zuschlag" }
]
```

| `steuer` | Mindert den Gewinn für die Steuer? |
| --- | --- |
| `koerperschaftsteuer`, `solidaritaetszuschlag`, `gewerbesteuer` | nein (§ 10 Nr. 2 KStG, § 4 Abs. 5b EStG) |
| `umsatzsteuer`, `lohnsteuer` | ja, außer `hinterziehungszinsen` und `schaetzungszuschlag` (§ 4 Abs. 5 Satz 1 Nr. 8a und 12 EStG) |
| `keine` | Die Ausgabe hat nichts mit dem Finanzamt zu tun. Dann ohne `art`, es zählt die Kategorie |

| `art` | Inhalt |
| --- | --- |
| `nachzahlungszinsen` | Zinsen auf eine Steuernachzahlung (§ 233a AO) |
| `andere-zinsen` | Zinsen bei Stundung oder Aussetzung (§§ 234, 237 AO) |
| `hinterziehungszinsen` | § 235 AO |
| `schaetzungszuschlag` | Zuschlag bei fehlenden Aufzeichnungen zu Verrechnungspreisen (§ 162 Abs. 4 AO) |
| `zuschlag` | Verspätungszuschlag, Säumniszuschlag, Zwangsgeld, Verzögerungsgeld und Kosten |

- Betrifft ein Bescheid mehrere Steuern, mach je Steuer eine Buchung.
- Klingt der Text einer Ausgabe nach Finanzamt und ist die Steuer unklar, bricht das Programm ab und fragt. Dasselbe gilt für Zahlungen an das Finanzamt ohne klaren Zweck.
- **Der Text allein zeigt nie alles.** „Überweisung Mai“ erkennt das Programm nicht, und die Steuer wird dann zu niedrig. Schreib den Text so, wie er im Bescheid steht, und geh alle Ausgaben an Finanzamt, Gemeinde und Behörden selbst durch.
- Zahlt das Finanzamt solche Zinsen zurück, buch eine negative Ausgabe mit demselben Eintrag. Zinsen auf eine Erstattung sind dagegen eine steuerpflichtige Einnahme, auch bei Körperschaft- und Gewerbesteuer.

### `gruendung`

Im Jahr der Gründung gibt es kein Vorjahr. Dann steht dieser Abschnitt an seiner Stelle. Das Programm macht daraus die Eröffnungsbilanz und rechnet vom Notartermin bis zum 31.12. Fertiges Beispiel: [`gmbh-gruendung-2026.json`](../beispiel/gmbh-gruendung-2026.json) und [`gmbh-gruendung-abschluss-2026.json`](../beispiel/gmbh-gruendung-abschluss-2026.json).

```json
"gruendung": {
  "vertrag": "2026-04-10", "eintragung": "2026-05-18", "geschaeftsbeginn": "2026-06-01",
  "stammkapital": "25000,00", "aufgeld": "0,00", "sofortFaellig": "12500,00", "nurGeld": true,
  "einzahlungen": [{ "datum": "2026-04-20", "betrag": "12500,00", "beleg": "belege/auszug-04.pdf" }, { "datum": "2026-09-01", "betrag": "12500,00" }],
  "kostenLautVertrag": "2500,00",
  "kosten": ["a01", "a02"]
}
```

| Feld | Bedeutung |
| --- | --- |
| `vertrag` | Tag beim Notar. Hier beginnen Geschäftsjahr und Körperschaftsteuer |
| `eintragung` | Tag der Eintragung in das Handelsregister, auch wenn er im nächsten Jahr liegt |
| `geschaeftsbeginn` | erster Tag mit Tätigkeit nach außen, z. B. Werbung, Eröffnung oder erster Auftrag. `null`, wenn es noch keine gab |
| `stammkapital`, `aufgeld` | laut Gesellschaftsvertrag. Aufgeld ist, was die Gründer darüber hinaus in die Rücklage zahlen, sonst `"0,00"` |
| `sofortFaellig` | Teil davon, der laut Vertrag sofort zu zahlen ist. Nur er steht als Anspruch in der Eröffnungsbilanz. Mit Aufgeld geht nur der ganze Betrag |
| `eingefordert` | nur nötig, wenn am 31.12. noch Stammkapital fehlt: So viel war bis dahin zu zahlen, laut Vertrag oder nach einem Beschluss der Gesellschafter (§ 46 Nr. 2 GmbHG). `sofortFaellig` zählt mit |
| `nurGeld` | `true`, wenn alle Einlagen Geld sind |
| `einzahlungen` | `datum` und `betrag` jeder Einzahlung der Gründer, dazu freiwillig `beleg`, z. B. der Kontoauszug. Nur Zahlungen aus diesem Jahr. Vor der Eintragung braucht eine GmbH mindestens 12.500 € und ein Viertel auf jeden Geschäftsanteil (§ 7 Abs. 2 GmbHG), eine UG unter 25.000 € alles. Das Programm prüft nur die Summe, nicht jeden Anteil |
| `kostenLautVertrag` | so viel Gründungskosten trägt die Gesellschaft laut Gesellschaftsvertrag höchstens, `"0,00"`, wenn dort nichts steht |
| `kosten` | die `id` jeder Ausgabe für die Gründung, z. B. Notar und Handelsregister. Haben die Gründer alles selbst bezahlt, `[]` |

- **Gewerbesteuer** beginnt mit der Eintragung oder einer früheren Tätigkeit nach außen (R 2.5 Abs. 2 GewStR). Kosten davor zieht das Programm dort nicht ab. Gründung und Vorbereitung zählen für die Gewerbesteuer noch nicht (BFH, Urteil vom 24.01.2017, I R 81/15). Der Hinweis im Ergebnis nennt den Betrag.
- **Zeitraum:** Gilt eine Rechnung für Monate vor und nach diesem Tag, trag sie unter `abgrenzungen` ein, im Jahr der Gründung auch dann, wenn der Zeitraum vor dem 31.12. endet. Sonst zählt der Tag der Leistung für den ganzen Betrag.
- **Erst ein Teil eingezahlt?** Bei einer GmbH geht das, z. B. 12.500 von 25.000 €. Der offene Betrag ändert Gewinn und Steuern nicht, nur die Bilanz: Was nicht eingefordert ist, wird vom gezeichneten Kapital abgezogen. Was eingefordert und nicht gezahlt ist, steht als Forderung da (§ 272 Abs. 1 HGB). Kommt eingefordertes Geld zu spät, schulden die Gesellschafter Zinsen (§ 20 GmbHG). Sie erhöhen Gewinn und Steuern, das Programm rechnet sie nicht. Nennt schon der Vertrag feste Tage für spätere Zahlungen, zählt ein Teil ab seinem Tag als eingefordert. Das ist unsere Lesart, amtlich geklärt ist es nicht.
- **Abbruch:** Sacheinlage, offene Einlagen zusammen mit Aufgeld, mehr eingezahlt als eingefordert, Kosten aus der Zeit vor dem Notartermin, mehr Gründungskosten als im Vertrag.
- **E-Bilanz:** Es gibt zwei Dateien, [die Eröffnungsbilanz und den Jahresabschluss](#ebilanz).
- **Unternehmensregister:** `offenlegung` zeigt für das erste Jahr nur eine Spalte, ohne Vorjahr. Die Eröffnungsbilanz gehört nicht dazu.
- **Buchungsdatei:** `firma.gruendung` ist der Tag, an dem die Gesellschaft mit ihrer Tätigkeit anfing, Vorbereitungen zählen mit. Er liegt nie vor dem Notartermin. Die Einzahlungen der Gründer gehören nicht in die Buchungsdatei.
- **Nächstes Jahr:** `folgejahr` aus `--json` gibt das `vorjahr` für die nächste Datei aus.

### `ausschuettungen`

Gewinn aus früheren Jahren, der in diesem Jahr beschlossen und ausgezahlt wurde. Der Befehl [`ausschuettung`](ausschuettungsdatei.md) rechnet die Werte und gibt sie mit `--json` unter `fuerAbschluss` aus. Trag ein, was wirklich gezahlt wurde.

```json
"ausschuettungen": [
  {
    "beschlossenAm": "2026-05-04", "ausgezahltAm": "2026-05-05", "betrag": "4000,00",
    "kapitalertragsteuer": "1000,00", "solidaritaetszuschlag": "55,00", "kirchensteuer": "0,00",
    "steuerGezahlt": "1055,00", "steuerGezahltAm": "2026-05-05"
  }
]
```

- `betrag` ist die ganze Ausschüttung vor Steuern. Sie darf nicht höher sein als der Gewinnvortrag samt Ergebnis des Vorjahres.
- `steuerGezahlt` darf um höchstens 20 Cent vom gerechneten Betrag abweichen, denn das Formular kann anders runden. Der Unterschied ist Ertrag oder Aufwand.
- Alle drei Tage müssen im Jahr des Abschlusses liegen.
- War am 1. Januar ein Teil des Stammkapitals nicht eingefordert, müssen Rücklagen und Gewinnvortrag nach der Ausschüttung noch mindestens so hoch sein, am 31.12. auch mit dem Ergebnis des Jahres. Dann ist das ganze Stammkapital sicher gedeckt (§ 30 Abs. 1 GmbHG). Sonst bricht das Programm ab.
- `ausschluss.ausschuettung` bleibt `false`. `true` heißt: Es gab eine Ausschüttung, die hier nicht passt.

### `vorjahr`

Hat dieses Programm schon das Vorjahr gerechnet, übernimm `folgejahr` aus `--json`. Ergänze nur `steuernErledigt` und vergleiche die Verlustvorträge mit den Bescheiden. Kommt er aus anderer Software oder einer Kanzlei, hilft die [Vorjahrdatei](vorjahrdatei.md).

| Feld | Bedeutung |
| --- | --- |
| `salden` | Schlusssalden je Konto, siehe unten. Negativ sind nur Verluste auf 2020 und 2030 und nicht eingefordertes Stammkapital auf 2005 |
| `stammkapitalLautVertrag` | das ganze Stammkapital am 1. Januar, abgelesen aus Gesellschaftsvertrag oder Handelsregister, nicht von Konto 2000. Weicht Konto 2000 ab, bricht das Programm ab: Dann steht dort z. B. nur der eingezahlte Teil |
| `verlustvortragKoerperschaftsteuer`, `verlustvortragGewerbesteuer`, `einlagekonto` | laut Bescheid |
| `verlustbescheid` | freiwillig, aber empfohlen: `koerperschaftsteuer` und `gewerbesteuer`, je `betrag` und `vom` (Datum) des Bescheids über den Verlust zum 31.12. des Vorjahres, oder `null`. Weicht der Verlustvortrag oben davon ab oder fehlt er, bricht das Programm ab |
| `umsatz`, `arbeitnehmer` | für die Größenklasse |
| `abgegrenzt` | was schon bezahlt war und in dieses Jahr gehört: `text`, `art` (`umsatz` oder eine Kategorie), `betrag`, `von`, `bis`. `von` ist der erste Tag des ganzen Zeitraums laut Rechnung, auch wenn er vor diesem Jahr liegt. Verteilt wird ab dann, frühestens ab dem 1. Januar. Endet der Zeitraum in diesem Jahr, kann `von` fehlen, sonst bricht das Programm ohne ab |
| `steuernErledigt` | `true`, wenn alle Bescheide für frühere Jahre da und bezahlt sind. Der Unterschied zur Rückstellung ist dann Aufwand oder Ertrag dieses Jahres |

### `einlagen`

Nur nötig, wenn im `vorjahr` Konto 1350 oder 2005 steht, am 1. Januar also noch Stammkapital offen war. Der Abschnitt steht neben `vorjahr`, auch in der Holdingdatei.

```json
"einlagen": { "eingefordert": "12500,00", "einzahlungen": [{ "datum": "2027-03-15", "betrag": "12500,00" }] }
```

- `eingefordert`: So viel haben die Gesellschafter in diesem Jahr neu eingefordert.
- `einzahlungen`: jede Zahlung aus diesem Jahr. Sie gehören nicht in die Buchungsdatei.
- `beleg`: freiwillig, der Beschluss der Gesellschafter. Bei jeder Einzahlung geht auch ein eigener `beleg`.
- War nichts, trag `"0,00"` und `[]` ein. Der offene Teil bleibt dann stehen.
- Eine UG unter 25.000 € und eine GmbH mit weniger als 12.500 € oder einem Viertel des Stammkapitals eingezahlt brechen ab (§ 5a Abs. 2, § 7 Abs. 2 GmbHG). Ob auf jeden Geschäftsanteil ein Viertel gezahlt ist, prüft das Programm nicht.
- Zinsen für zu späte Zahlung (§ 20 GmbHG) rechnet das Programm nicht. Sie erhöhen Gewinn und Steuern.

### Konten für `salden`

Auf 2000 gehört das ganze Stammkapital laut Gesellschaftsvertrag, nicht nur der eingezahlte Teil. Was die Gesellschafter noch nicht einfordern, steht mit Minus auf 2005, z. B. `"-12500,00"`. Was eingefordert und noch nicht gezahlt ist, steht auf 1350.

| Vermögen | | Kapital und Schulden | |
| --- | --- | --- | --- |
| 1010 | Software und andere immaterielle Anlagen | 2000 | Stammkapital |
| 1015 | Anzahlungen auf Software | 2010 | Kapitalrücklage |
| 1020 | Geräte, Möbel, andere Anlagen | 2015 | Gesetzliche Rücklage der UG |
| 1030 | Anzahlungen auf Geräte, Möbel, andere Anlagen | 2020 | Gewinnvortrag, Verlust negativ |
| 1100 | Waren und Material | 2030 | Jahresergebnis, Verlust negativ |
| 1110 | Anzahlungen auf Waren | 2100 | Rückstellung Gewerbesteuer |
| 1200 | Offene Rechnungen an Kunden | 2110 | Sonstige Rückstellungen |
| 1300 | Hinterlegte Kautionen | 2120 | Rückstellung Körperschaftsteuer |
| 1310 | Andere geleistete Anzahlungen | 2130 | Rückstellung Soli |
| 1320 | Guthaben bei Lieferanten | 2200 | Offene Rechnungen von Lieferanten |
| 1330 | Forderungen aus dem Verkauf von Anlagen | 2210 | Anzahlungen von Kunden, netto |
| 1350 | Eingeforderte, noch nicht eingezahlte Einlagen | 2005 | Nicht eingefordertes Stammkapital, negativ |
| 1400 | Forderung Körperschaftsteuer | 2300 | Darlehen von Gesellschaftern |
| 1410 | Forderung Soli | 2350 | Bankdarlehen |
| 1420 | Forderung Gewerbesteuer | 2410 | Geschuldete Umsatzsteuer |
| 1430 | Forderung Umsatzsteuer | 2420 | Guthaben von Kunden |
| 1500 | Kasse und Bank | 2430 | Offene Löhne, Lohnsteuer, Sozialabgaben |
| 1600 | Im Voraus bezahlte Kosten | 2600 | Im Voraus erhaltene Erlöse |

## `ebilanz`

Nur für `--ebilanz` nötig.

```json
"ebilanz": {
  "steuernummer": "9999012345678",
  "strasse": "Beispielweg",
  "hausnummer": "1",
  "plz": "12345",
  "ort": "Musterstadt",
  "geschaeftstaetigkeit": "Handel mit Lampen",
  "vorjahrBeginn": "2025-01-01"
}
```

- `steuernummer`: 13 Ziffern, so wie „Mein ELSTER“ sie zeigt. Die fünfte ist immer 0.
- `vorjahrBeginn`: meist der 1. Januar. Begann die Gesellschaft erst im Vorjahr, der Tag des Beginns.

**Im Jahr der Gründung** gehen zwei Dateien an das Finanzamt (§ 5b Abs. 1 Satz 4 EStG), jede einzeln:

```sh
pnpm -s steuern gmbh <buchungsdatei> --angaben <abschlussdatei> --ebilanz --eroeffnung > eroeffnungsbilanz.xml
pnpm -s steuern gmbh <buchungsdatei> --angaben <abschlussdatei> --ebilanz > ebilanz.xml
```

- Lass `vorjahrBeginn` weg, es gibt kein Vorjahr. Im Jahr danach ist es der Tag beim Notar.
- **Eröffnungsbilanz:** Als Stichtag nimmt das Programm den Tag beim Notar. Das ist eine Annahme, im Gesetz steht nur „zu Beginn seines Handelsgewerbes“ (§ 242 Abs. 1 HGB). Sie zeigt nur den Anspruch auf die sofort fälligen Einlagen und das Kapital.
- **Wann die Datei geht:** nach der Eintragung, denn `eintragung` ist Pflicht. Sie geht schon während des Jahres, auch wenn noch Einlagen fehlen, ohne die Werte zum 31.12. und ohne Kontoauszug. Eine Schätzung in `gruendung` oder eine offene Frage hält sie auf. Eine eigene Frist für sie nennt § 5b EStG nicht.
- **Jahresabschluss:** Er beginnt mit dem Tag beim Notar. Was erst nach der Eröffnungsbilanz eingefordert wurde, steht im Betriebsvermögensvergleich als Einlage (§ 6 Abs. 1 EStDV).
- Beide brauchen die Steuernummer der Gesellschaft mit 13 Stellen.

Die Datei enthält Stammdaten, Bilanz, Gewinn- und Verlustrechnung, jedes Konto mit Saldo, Anlagenspiegel und Betriebsvermögensvergleich, bei einer UG mit Rücklage auch die Ergebnisverwendung. Format ist die amtliche Taxonomie: 6.9 für 2025 und 2026, 6.10 für 2027. Vor dem Ende des Jahres bricht `--ebilanz` ab.

Saldenliste und E-Bilanz entstehen erst, wenn [nichts mehr offen ist](abgabe.md). Gib dazu auch den Kontoauszug an.

**Sie ist ein Entwurf.** Schema und Rechenregeln der Taxonomie sind geprüft, das Prüfprogramm ERiC der Finanzverwaltung noch nicht. Das Programm versendet nichts.

- Erlöse und Fremdleistungen sind nach Umsatzsteuerfall getrennt. Der Einkauf von Waren steht unter „nicht zuordenbar“.
- Diese Felder füllt das Programm nicht, weil die Buchungsdatei sie nicht trennt: Gehalt an Gesellschafter in der Geschäftsführung, Miete an Gesellschafter, offene Rechnungen mit Gesellschaftern, Zinsen auf Steuererstattungen. Offene Löhne, Lohnsteuer und Sozialabgaben stehen zusammen bei den übrigen Schulden. Prüf sie selbst.

## Was das Programm prüft

- **Geld:** Anfangsbestand und alle Zahlungen müssen genau die Kontostände am 31.12. ergeben. Sonst bricht es ab und nennt den Unterschied. Beim Suchen hilft [`buecher`](buecher.md) mit `--stand 2026-12`.
- **Vorjahr:** Offene Rechnungen, Anlagen, Darlehen, Rückstellungen und Abgrenzungen müssen einzeln die Salden des Vorjahres ergeben.
- **Kapital:** Bei Überschuldung gibt es kein Ergebnis. Dasselbe gilt ab 25.000 € Stammkapital, wenn die Hälfte davon verloren ist (§ 49 Abs. 3 GmbHG). Ist sie es nur ohne das nicht eingeforderte Stammkapital, kommt der Abschluss mit einem Hinweis. Ab einem Verlust von einem Viertel des Stammkapitals rät er, die Gesellschafter zur Sicherheit sofort einzuberufen (§ 84 GmbHG). Das Viertel haben wir gewählt. Eine UG mit weniger Stammkapital bekommt dann den Abschluss mit einem Hinweis: Für sie zählt die drohende Zahlungsunfähigkeit (§ 5a Abs. 4 GmbHG).
- **Rücklage der UG:** Ein Viertel des Gewinns, nur solange das Stammkapital unter 25.000 € liegt (§ 5a Abs. 3 und 5 GmbHG).
- **Lizenzen** stehen in der Buchungsdatei bei den Fremdleistungen. Könnten sie die Gewerbesteuer erhöhen, steht das in den Hinweisen.
- **Gewerbesteuer:** Liegen Zinsen und alle Kosten, in denen Mieten, Leasing oder Lizenzen stecken können, zusammen über 200.000 €, bricht es ab.

Nicht geprüft wird, ob die offene Umsatzsteuer zu den Voranmeldungen passt. Die Ausgabe nennt den Betrag zum Vergleichen.

## Quellen

- Ansatz und Bewertung: §§ [246](https://www.gesetze-im-internet.de/hgb/__246.html), [249](https://www.gesetze-im-internet.de/hgb/__249.html), [250](https://www.gesetze-im-internet.de/hgb/__250.html), [252](https://www.gesetze-im-internet.de/hgb/__252.html), [253](https://www.gesetze-im-internet.de/hgb/__253.html), [255](https://www.gesetze-im-internet.de/hgb/__255.html) HGB
- Gliederung: §§ [266](https://www.gesetze-im-internet.de/hgb/__266.html), [268](https://www.gesetze-im-internet.de/hgb/__268.html), [275](https://www.gesetze-im-internet.de/hgb/__275.html) HGB
- Nicht abziehbar: [§ 4 Abs. 5 und 5b EStG](https://www.gesetze-im-internet.de/estg/__4.html), [§ 10 KStG](https://www.gesetze-im-internet.de/kstg_1977/__10.html), Nebenleistungen in [§ 3 Abs. 4 AO](https://www.gesetze-im-internet.de/ao_1977/__3.html)
- UG und Stammkapital: §§ [5](https://www.gesetze-im-internet.de/gmbhg/__5.html), [5a](https://www.gesetze-im-internet.de/gmbhg/__5a.html), [49](https://www.gesetze-im-internet.de/gmbhg/__49.html) GmbHG
- Hinzurechnung: [§ 8 Nr. 1 GewStG](https://www.gesetze-im-internet.de/gewstg/__8.html)
- Sätze und Grenzen: [`packages/rechenkern/wissen`](../packages/rechenkern/wissen/README.md)

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `zahlungsprobleme` | Die Gesellschaft kann Rechnungen nicht bezahlen, ist vielleicht überschuldet oder das ist in den nächsten 24 Monaten absehbar. Bitte sofort rechtlich beraten lassen: Für einen Insolvenzantrag laufen kurze Fristen. |
| `organschaft` | Organschaft oder Gewinnabführungsvertrag. |
| `umwandlung` | Umwandlung, Verschmelzung, Spaltung oder Einbringung, auch wenn die Firma vorher ein Einzelunternehmen war und in diesem Jahr eingebracht wurde. |
| `liquidation` | Die Gesellschaft ist aufgelöst oder wird abgewickelt. |
| `abweichendesWirtschaftsjahr` | Das Geschäftsjahr endet nicht am 31.12., oder es ist aus einem anderen Grund als der Gründung kürzer als ein Jahr. |
| `gesellschafterwechsel` | In den letzten fünf Jahren sind mehr als 50 % der Anteile übergegangen oder neu ausgegeben worden. Die Ausgabe bei der Gründung zählt nicht mit. Verlustvorträge können dann verloren sein. |
| `ausschuettung` | In diesem Jahr gab es eine Ausschüttung, die nicht in „ausschuettungen“ passt: am 31.12. beschlossen, aber noch nicht ausgezahlt, in einem früheren Jahr beschlossen, Gewinn des laufenden Jahres (Vorabausschüttung), Geld aus Rücklagen, Sachwerte oder nicht nach Anteilen verteilt. |
| `kapital` | In diesem Jahr kam eine Kapitalerhöhung oder freiwillige Einlage dazu, oder Stammkapital aus einer Erhöhung ist noch offen. Nicht gemeint ist das Stammkapital aus der Gründung: Was davon gezahlt wurde oder offen ist, steht unter „gruendung“ oder „einlagen“. Auch nicht gemeint ist ein Verzicht, der beim Darlehen unter „verzicht“ steht. |
| `beteiligungen` | Die Gesellschaft hält Anteile an anderen Firmen, Wertpapiere, Kryptowerte oder vergebene Darlehen. |
| `immobilien` | Die Gesellschaft besitzt ein Grundstück oder Gebäude. |
| `fahrzeuge` | Die Gesellschaft hat ein Fahrzeug gekauft oder geleast, das nicht als Firmenwagen in der Buchungsdatei steht, auch ein Fahrrad. Oder sie darf oder muss ein geleastes Auto laut Vertrag zu einem festen Preis kaufen oder weiter leasen, auch beim Mietkauf. |
| `kapitalertraege` | Die Gesellschaft hat Zinsen oder andere Kapitalerträge bekommen, von denen Steuer einbehalten wurde. |
| `ausland` | Geschäftsleitung oder Betriebsstätte im Ausland, ausländischer Gesellschafter oder Steuern, die im Ausland gezahlt wurden. |
| `mehrereBetriebsstaetten` | Betriebsstätten in mehreren Gemeinden. Die Gewerbesteuer wird dann aufgeteilt. |
| `konzernabschluss` | Die Gesellschaft gehört zu einer Gruppe, die einen Konzernabschluss aufstellen muss. |
| `unfertigeLeistungen` | Am 31.12. gab es angefangene, noch nicht fertige Aufträge, selbst hergestellte Waren oder selbst entwickelte Software, die als Vermögen gelten soll. |
| `forderungsausfall` | Bei offenen Rechnungen ist unsicher, ob der Kunde zahlt, oder ein Kunde hat endgültig nicht gezahlt. |
| `fremdwaehrung` | Am 31.12. gab es Guthaben, offene Rechnungen oder Darlehen in fremder Währung. |
| `pensionen` | Zusagen für Betriebsrenten, Abfindungen oder Beteiligungsprogramme für Mitarbeitende. |
| `foerderung` | Zuschüsse, Zulagen, Spenden, Sonderabschreibungen oder Investitionsabzugsbetrag. |
| `besondereRueckstellungen` | Rückstellungen für drohende Verluste aus Aufträgen, für Schadenersatz oder mit mehr als zwölf Monaten Laufzeit. Steuerlich gelten dafür eigene Regeln. |
| `weitereAbgrenzungen` | Eine Rechnung oder Zahlung betrifft einen Zeitraum über den 31.12. hinaus und steht nicht in „abgrenzungen“. |
| `andereSteuerwerte` | Die Steuerbilanz weicht aus einem anderen Grund von der Handelsbilanz ab, z. B. nach einem Rangrücktritt, bei dem nur aus künftigen Gewinnen oder Überschüssen zu zahlen ist. |
| `verdeckteAusschuettung` | Geschäfte mit Gesellschaftern, die ein Fremder so nicht gemacht hätte, z. B. Gehalt ohne Vertrag im Voraus, zu hohes Gehalt, private Nutzung von Firmeneigentum ohne Vereinbarung (verdeckte Gewinnausschüttung). |

<!-- fragen:ende -->
