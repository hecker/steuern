# Die Datei für den Aktienvergleich

Kleine Aktienpakete, Fonds oder Bitcoin privat halten oder in einer eigenen Holding-GmbH? Das Programm rechnet beide Wege mit deinen Annahmen, Jahr für Jahr. Fertige Beispiele:

- [`aktienvergleich-2027.json`](../beispiel/aktienvergleich-2027.json): deutsche Aktien
- [`aktienvergleich-etf-2027.json`](../beispiel/aktienvergleich-etf-2027.json): Aktien-ETF
- [`aktienvergleich-ausland-2027.json`](../beispiel/aktienvergleich-ausland-2027.json): ausländische Aktien, das Geld liegt schon in der Holding
- [`aktienvergleich-bitcoin-2027.json`](../beispiel/aktienvergleich-bitcoin-2027.json): Bitcoin

```sh
pnpm steuern aktienvergleich <datei>
pnpm steuern aktienvergleich <datei> --json   # zur Weiterverarbeitung
```

**Es ist eine Rechnung mit Annahmen, keine Empfehlung.** Niemand kennt künftige Kurse, Dividenden und Gesetze.

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"200000,00"`, `"4,5"`. Alles Unbekannte bricht ab.

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-aktienvergleich/1"` |
| `name` | Name der Person |
| `startjahr` | erstes Jahr, zurzeit nur `2027` |
| `jahre` | Dauer in Jahren, 1 bis 40. Am Ende wird alles verkauft. |
| `anlage` | freiwillig: worin das Geld steckt, siehe unten. Ohne den Abschnitt geht es um deutsche Aktien. |
| `herkunft` | freiwillig: wo das Geld jetzt liegt, `"privat"` oder `"holding"`, siehe unten. Ohne Angabe `"privat"`. |
| `anlagebetrag` | Geld zu Beginn, höchstens 10 Millionen €. Bei Herkunft `"privat"` eigenes, schon versteuertes Geld |
| `hoechsteBeteiligung` | nur bei Aktien: größter Anteil an einer einzelnen Firma in Prozent. Ab 1 % bricht das Programm ab. |
| `dividende` | Annahme: Dividende je Jahr in Prozent vom Wert am Jahresanfang. Bei Fonds die Ausschüttung, bei einem thesaurierenden Fonds `"0"`. Bei Bitcoin weglassen. |
| `kursentwicklung` | Annahme: Kursänderung je Jahr in Prozent, auch mit Minus |
| `holding.hebesatz` | Hebesatz der Gewerbesteuer am Sitz der Holding, mindestens 280 |
| `holding.laufendeKosten` | Kosten je Jahr, z. B. Buchhaltung, Abschluss, IHK, Konto. Gibt es die Holding ohnehin, nur was durch die Anlage dazukommt. |
| `holding.davonFuerFonds` | nur bei Fonds: Teil der laufenden Kosten, der am Fonds hängt, z. B. das Depot. Er ist nur zum Teil abziehbar ([§ 21 InvStG](https://www.gesetze-im-internet.de/invstg_2018/__21.html)). |
| `holding.gruendungskosten` | einmalige Kosten. Gibt es die Holding schon, `"0,00"`. |
| `freierPauschbetrag` | Teil des Sparer-Pauschbetrags einer Person, den andere Geldanlagen nicht brauchen, höchstens `"1000,00"` |
| `steuersatzVerlust` | nur nötig, wenn aus der Holding weniger zurückkommt als eingezahlt, sonst weglassen: dein persönlicher Steuersatz in Prozent im Jahr nach dem Verkauf, höchstens `"50"`. Zahlst du Solidaritätszuschlag, trag den Satz mit Zuschlag ein, z. B. `"44,31"` statt `"42"`. Bleibt die Holding danach bestehen oder hast du keine anderen Einkünfte, `"0"`. Fehlt er bei einem Verlust, bricht das Programm ab und fragt danach. |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) |

Bei anderen Anlagen fallen `fonds`, `auslaendischeAktien` und `keineAktien` weg. Dafür kommt eine Frage dazu: `besondereGesellschaft` bei ausländischen Aktien, `besondererFonds` bei Fonds, `andereKryptovorgaenge` bei Bitcoin.

### `anlage`

| `art` | Weitere Felder |
| --- | --- |
| `"aktien"` | keine |
| `"auslaendische-aktien"` | `quellensteuer`: so viel Prozent der Dividende behält das andere Land ein. `anrechenbar`: so viel davon ist in Deutschland anrechenbar, höchstens 15. Den Satz je Land nennt die [Übersicht des BZSt](https://www.bzst.de/SharedDocs/Downloads/DE/EU_OECD/anrechenbare_ausl_quellensteuer_2026.pdf?__blob=publicationFile). |
| `"aktienfonds"` | `basiszins`: Annahme für den Basiszins der Vorabpauschale in Prozent, für alle Jahre gleich. Auch ETFs, die mehr als 50 % Aktien halten müssen |
| `"mischfonds"` | `basiszins` wie oben. Fonds, die mindestens 25 % Aktien halten müssen |
| `"bitcoin"` | `steuersatz`: persönlicher Steuersatz in Prozent. Er zählt nur bei einem Verkauf innerhalb eines Jahres. Das Programm rechnet keinen Solidaritätszuschlag dazu. Fällt er bei dir an, trag den Satz mit Zuschlag ein, z. B. `"44,31"` statt `"42"`. |

Ob ein Fonds Aktienfonds oder Mischfonds ist, steht in seinen Unterlagen. Ordne ihn nicht nach Gefühl ein.

### `herkunft`

Mit `"holding"` liegt das Geld als Gewinn in der Holding und darf ausgeschüttet werden. Das Programm vergleicht dann drei Wege:

1. **Privat:** ausschütten, versteuern, privat anlegen
2. **Holding:** in der Holding lassen und dort anlegen
3. **Zurück eingelegt:** ausschütten, versteuern, wieder einlegen und in der Holding anlegen

`gruendungskosten` ist dann `"0,00"`.

## So rechnet das Programm

**Gleiches Geld auf beiden Wegen.** Die Holding bekommt das Geld als Einlage. Reicht ihre Dividende nicht für Kosten und Steuern, legt der Gesellschafter nach. Privat wird dann gleich viel zusätzlich angelegt.

| | Privat | Holding |
| --- | --- | --- |
| Dividende | 25 % und Solidaritätszuschlag nach dem Pauschbetrag | voll steuerpflichtig für Körperschaftsteuer und Gewerbesteuer, weil die Beteiligung unter 10 % liegt ([§ 8b Abs. 4 KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html)) |
| Gewinn aus dem Verkauf | 25 % und Solidaritätszuschlag nach dem Pauschbetrag | nur 5 % sind steuerpflichtig (§ 8b Abs. 2 und 3 KStG) |
| Verlust aus dem Verkauf | mindert nur Gewinne aus Aktien | mindert die Steuer der Holding nicht |
| Laufende Kosten | keine | abziehbar. Ein Verlust geht ins nächste Jahr. |

Die Körperschaftsteuer sinkt nach geltendem Recht von 15 % (2027) auf 14, 13, 12, 11 und ab 2032 auf 10 % ([§ 23 KStG](https://www.gesetze-im-internet.de/kstg_1977/__23.html)). Stand ist der 01.01.2027.

**Andere Anlagen:**

| | Privat | Holding |
| --- | --- | --- |
| Ausländische Dividende | Anrechenbare ausländische Steuer mindert die 25 % ([§ 32d Abs. 5 EStG](https://www.gesetze-im-internet.de/estg/__32d.html)). | Sie mindert nur die Körperschaftsteuer, nicht die Gewerbesteuer ([§ 26 KStG](https://www.gesetze-im-internet.de/kstg_1977/__26.html)). Angerechnet wird höchstens der Teil der Körperschaftsteuer, der auf die Dividende nach Abzug der laufenden Kosten entfällt ([§ 34c Abs. 1 Satz 4 EStG](https://www.gesetze-im-internet.de/estg/__34c.html)). Der Rest verfällt. |
| Aktienfonds | 30 % aller Erträge und Gewinne sind steuerfrei ([§ 20 InvStG](https://www.gesetze-im-internet.de/invstg_2018/__20.html)). | 80 % sind steuerfrei, bei der Gewerbesteuer 40 %. |
| Mischfonds | 15 % sind steuerfrei. | 40 % sind steuerfrei, bei der Gewerbesteuer 20 %. |
| Bitcoin | Nach mehr als einem Jahr ist der Gewinn steuerfrei. Vorher gilt der persönliche Steuersatz, wenn der Gewinn 1.000 € erreicht ([§ 23 EStG](https://www.gesetze-im-internet.de/estg/__23.html)). | Der Gewinn ist immer voll steuerpflichtig. |

**Vorabpauschale bei Fonds:** Schüttet ein Fonds wenig aus und steigt sein Kurs, ist trotzdem jedes Jahr etwas zu versteuern: Wert am Jahresanfang × 70 % × Basiszins, höchstens der Zuwachs des Jahres, minus Ausschüttungen. Versteuert wird sie Anfang des nächsten Jahres. Beim Verkauf wird sie vom Gewinn abgezogen ([§§ 18](https://www.gesetze-im-internet.de/invstg_2018/__18.html) und [19 InvStG](https://www.gesetze-im-internet.de/invstg_2018/__19.html)).

**Bitcoin, geplantes Gesetz:** Nach einem [Entwurf des BMF vom 30.09.2026](https://www.bundesfinanzministerium.de/Content/DE/Gesetzestexte/Gesetze_Gesetzesvorhaben/Abteilungen/Abteilung_IV/21_Legislaturperiode/2026-09-30-Reform-Besteuerung-Kryptowerte-PV/0-Gesetz.html) sollen private Gewinne mit Bitcoin, die nach dem 31.12.2026 gekauft wurden, immer 25 % und Solidaritätszuschlag kosten. Das ist nicht beschlossen. Das Ergebnis rechnet nach geltendem Recht, der Entwurf steht nur in einer eigenen Zeile.

**Zwei Ergebnisse für die Holding:**

- **Bleibt in der Holding:** Das Geld liegt nach dem Verkauf in der Firma und kann dort neu angelegt werden.
- **Am Ende privat:** Die Holding zahlt alles aus. Der Gewinn wird mit 25 % und Solidaritätszuschlag versteuert. Die Einlagen kommen steuerfrei zurück, wenn sie im Einlagekonto festgestellt sind ([§ 27 KStG](https://www.gesetze-im-internet.de/kstg_1977/__27.html)).

**Verlust mit der Holding:** Bekommst du weniger zurück, als du eingezahlt hast, zählen 60 % davon mit `steuersatzVerlust` ([§ 17 Abs. 4](https://www.gesetze-im-internet.de/estg/__17.html) und [§ 3c Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__3c.html)). Die Ersparnis steckt in „Am Ende privat“. Das gilt, wenn du die Holding gegründet hast und danach auflöst. Ein großer Verlust kann deinen Steuersatz senken. Nimm dann den Durchschnitt über den Teil deines Einkommens, den der Verlust wegnimmt. Bei `"herkunft": "holding"` besteht sie weiter, dann ist keine Ersparnis gerechnet.

Vergleich privat immer mit „Am Ende privat“. „Bleibt in der Holding“ ist noch nicht dein eigenes Geld.

**Ab wann kippt es?** Das Programm rechnet alle Wege noch einmal: mit jeder Dauer von 1 bis 40 Jahren und mit anderem Betrag am Anfang, mindestens bis 1 Million €, auf 1.000 € genau. Die Kosten der Holding bleiben dabei gleich. Gemessen wird an „Am Ende privat“. Fehlt `steuersatzVerlust` und hängt der erste Platz daran, steht dort „nicht verglichen“.

**Alte Verluste der Holding** mindern Gewinne bis 1 Million € im Jahr ganz, darüber nur zum Teil: bei der Körperschaftsteuer 2027 zu 70 %, ab 2028 zu 60 %, bei der Gewerbesteuer immer zu 60 %.

**Rundung:** Werte und Dividenden kaufmännisch auf Cent. Körperschaftsteuer und Messbetrag werden auf volle Euro abgerundet, der Gewerbeertrag auf volle 100 €.

## Nicht gerechnet

Liegt das Geld noch in einer eigenen GmbH unter der Holding, kommt es bei einer Ausschüttung an eine Holding mit mindestens 15 % Anteil fast ohne Steuer an, privat erst nach Steuer. Den Weg von dieser GmbH in die Holding rechnet das Programm nicht und bricht ab. Ist das Geld schon in der Holding, geht `"herkunft": "holding"`.

Offen ist, ob Buchhaltung und Abschluss einer Holding, die nur Fonds hält, zu den Kosten des Fonds gehören. Den Teil nennst du in `davonFuerFonds`. Im Zweifel rechne beides.

Ebenso fehlen Immobilienfonds, andere Kryptowerte, Staking, Wechselkurse und alles, was `pnpm steuern umfang` nennt.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `finanzunternehmen` | Eine Holding, die Banken oder Finanzdienstleistern gehört oder selbst eine Bank oder ein Finanzdienstleister ist (§ 8b Abs. 7 KStG) |
| `andereEinkuenfteHolding` | Andere Einnahmen, Verluste oder Kosten der Holding als in dieser Datei |
| `geldAusEigenerGmbh` | Geld, das noch in einer eigenen GmbH liegt und erst ausgeschüttet werden müsste. Geld, das schon in der Holding liegt, geht mit "herkunft": "holding" |
| `kredit` | Aktienkauf auf Kredit |
| `kirchensteuer` | Kirchensteuer |
| `andereVerluste` | Verluste aus früheren Jahren oder aus anderen Geldanlagen |
| `wegzug` | Wohnsitz oder Holding außerhalb Deutschlands, oder ein geplanter Wegzug |

Dazu bei `aktien`, also bei deutschen Aktien:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `fonds` | Fonds und ETF. Für sie gilt das Investmentsteuergesetz mit eigenen Sätzen |
| `auslaendischeAktien` | Aktien ausländischer Firmen, bei denen ein anderer Staat Steuern auf die Dividende einbehält |
| `keineAktien` | Anleihen, Zertifikate, Optionen, Edelmetalle oder Krypto statt Aktien |

Dazu bei `auslaendische-aktien`:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `besondereGesellschaft` | REITs, Fonds, Aktien aus mehreren Ländern mit verschiedenen Sätzen oder eine niedrig besteuerte Gesellschaft, für die das Außensteuergesetz gilt |

Dazu bei `aktienfonds` und `mischfonds`:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `besondererFonds` | Immobilienfonds, andere Fonds ohne feste Aktienquote, Spezialfonds, geschlossene Fonds oder ein Fonds, dessen Art nicht belegt ist |

Dazu bei `bitcoin`:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `andereKryptovorgaenge` | Staking, Lending, Mining, Tausch in andere Kryptowerte, Bitcoin-Zertifikate oder andere private Verkäufe im selben Jahr (§ 23 EStG) |

<!-- fragen:ende -->
