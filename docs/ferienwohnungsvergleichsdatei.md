# Die Datei für den Vergleich der Ferienwohnung

Soll eine Ferienwohnung privat bleiben, in eine GbR oder über eine UG oder GmbH laufen? Das Programm rechnet alle vier Wege mit deinen Annahmen, Jahr für Jahr bis zum Verkauf. Es kennt zwei Ausgangslagen: Ihr kauft erst, oder die Wohnung gehört euch schon. Fertige Beispiele: [`beispiel/ferienwohnungsvergleich-2027.json`](../beispiel/ferienwohnungsvergleich-2027.json) (Kauf) und [`beispiel/ferienwohnungsvergleich-bestand-2027.json`](../beispiel/ferienwohnungsvergleich-bestand-2027.json) (gehört schon).

```sh
pnpm steuern ferienwohnungsvergleich <datei>
pnpm steuern ferienwohnungsvergleich <datei> --json   # alle Werte, Einzelheiten und Quellen mit Links
```

**Es ist eine Rechnung mit Annahmen, keine Empfehlung und keine Prognose.** Die Ausgabe sagt, was mit diesen Zahlen mehr übrig lässt und warum. Für Wohnungen mit festem Mieter gibt es den [Immobilienvergleich](immobilienvergleichsdatei.md).

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"300000,00"`, `"4,5"`. Alles Unbekannte bricht ab.

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-ferienwohnungsvergleich/1"` |
| `name` | Name der Rechnung |
| `startjahr` | erstes Jahr, zurzeit nur `2027`. Gerechnet wird ab dem 1. Januar. |
| `jahre` | Dauer in ganzen Jahren, 1 bis 40. Am Ende wird verkauft. |
| `ausgangslage` | `"kauf"` oder `"bestand"` (gehört euch schon). Nur der passende Abschnitt gehört in die Datei. |
| `gebaeude.fertigstellungsjahr` | Jahr, in dem das Gebäude fertig war. Danach richtet sich die Abschreibung privat. |
| `gebaeude.bauantragNachMaerz1985` | `true`, wenn der Bauantrag nach dem 31.03.1985 gestellt wurde. Dann schreibt eine Firma 3 % ab. |
| `moebel` | `netto`, `umsatzsteuer` und `jahre` der Abschreibung. Gehört die Wohnung euch schon: Restwert und Restjahre, `umsatzsteuer` ist `"0,00"`. |
| `kredit` | `betrag`, `tilgung` im ersten Jahr in Prozent, `zinssatzPrivat` und `zinssatzFirma`. Gehört die Wohnung euch schon: die Restschuld. |
| `einnahmen.gaeste` | was Gäste im ersten Jahr zahlen, mit Umsatzsteuer und vor der Gebühr des Portals |
| `einnahmen.davon19` | davon Extras mit 19 %, z. B. Frühstück oder Parkplatz. Der Rest zählt mit 7 %. |
| `einnahmen.entwicklung` | Annahme zur Änderung je Jahr in Prozent, auch mit Minus |
| `kosten.gaeste` | `netto` und `umsatzsteuer` für alles, was nur wegen der Gäste anfällt: Portal, Reinigung, Wäsche. Wächst bei der Suche nach der Grenze mit den Einnahmen. |
| `kosten.wohnung` | `netto` und `umsatzsteuer` für die Wohnung selbst: Hausgeld, Versicherung, Reparaturen, Grundsteuer. Ohne Zinsen und Abschreibung. |
| `kosten.davonGrundsteuer` | Grundsteuer in den Kosten der Wohnung |
| `kosten.entwicklung` | Annahme zur Änderung je Jahr in Prozent. Gilt auch für die Kosten der GbR und der Firmen und für die eigene Miete. |
| `nutzung` | wie in der [Vermietungsdatei](vermietungsdatei.md): `selbstnutzung`, `vermietet`, `selbst`, `leer`, bei `"beschraenkt"` auch `vorbehalten`. Zusammen die Tage des ersten Jahres. |
| `gewinnabsicht` | nur bei eigener Nutzung: Ergebnis der Prognose über 30 Jahre, `"positiv"` oder `"offen"` |
| `eigeneMiete` | `null`, oder `angemessen` und `gezahlt`: Miete an die Firma für eure Aufenthalte im ersten Jahr |
| `einordnung.art` | `"vermietung"` oder `"gewerbe"` |
| `einordnung.merkmale` | nur bei `"vermietung"`, je `"ja"`, `"nein"` oder `"unklar"`: `verpflegung`, `service`, `rezeption`, `wohnanlage`, `betrieb`. Nur mit `"nein"` überall rechnet das Programm als Vermietung. |
| `einordnung.hebesatz` | nur bei `"gewerbe"`: Hebesatz der Gemeinde, in der die Wohnung liegt |
| `umsatzsteuer` | `privat`, `gbr`, `firma`, je `"kleinunternehmer"` oder `"regelbesteuert"`, und `andererUmsatz`: deine anderen Umsätze als Selbstständiger im Jahr |
| `verkauf.vertrag` | Tag des Verkaufsvertrags, im letzten Jahr der Rechnung |
| `verkauf.wertentwicklung`, `verkauf.kosten` | Annahme zur Wertänderung je Jahr und Kosten des Verkaufs, beides in Prozent |
| `verkauf.uebergangZumJahresende` | `true`, wenn die Wohnung erst mit dem Ende des 31. Dezember übergeht. Zählt nur für die erweiterte Kürzung. |
| `verlusteVerrechenbar` | `true`, wenn genug andere Einkünfte da sind, um Verluste im selben Jahr abzuziehen |
| `personen` | je Person `name`, `anteile` in Prozent (`privat`, `gbr`, `firma`), `steuersatz`, `steuersatzVerkauf` im Jahr des Verkaufs, `steuersatzAusschuettung` bei der Auszahlung am Ende, `steuersatzWechsel` nur wenn die Wohnung schon euch gehört, `solidaritaetszuschlag` und `freierPauschbetrag` |
| `gbr` | `null`, wenn du allein bist. Sonst `laufendeKosten`, `gruendungskosten` und `anteilGeschenkt` |
| `ug`, `gmbh` | je `hebesatz` am Sitz der Firma, `laufendeKosten` im Jahr und `gruendungskosten` |
| `auszahlung` | `"jaehrlich"` oder `"am-ende"`: Wann zahlt die Firma ihren Gewinn aus? |
| `kuerzung` | vier Fragen zur Gewerbesteuer. Die Fragen stehen [unten](#ausschlussfragen) |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) |

**Ihr kauft erst:** Abschnitt `kauf`

| Feld | Bedeutung |
| --- | --- |
| `kaufpreis` | Kaufpreis ohne Möbel, höchstens 10 Millionen € |
| `vertrag` | Tag des Kaufvertrags, höchstens ein Jahr vor dem Beginn der Rechnung |
| `nebenkosten` | Notar, Grundbuch und Makler, ohne Grunderwerbsteuer |
| `grunderwerbsteuersatz` | Satz des Bundeslands in Prozent. Den Satz je Land mit Quelle zeigt [`immobilienkauf`](immobilienkaufdatei.md). |
| `gebaeudeanteil` | Anteil des Gebäudes am Kaufpreis in Prozent. Der Boden wird nicht abgeschrieben. |

**Die Wohnung gehört euch schon:** Abschnitt `bestand`

| Feld | Bedeutung |
| --- | --- |
| `erwerb` | `"kauf"`, `"schenkung"` oder `"erbschaft"`. Bei Schenkung und Erbschaft gehören die Werte von dem in die Datei, der zuletzt gekauft hat, siehe unten. |
| `vertrag` | Tag des Kaufvertrags von damals. Er zählt für die zehn Jahre. |
| `anschaffungskosten` | Kaufpreis mit Nebenkosten und Grunderwerbsteuer von damals |
| `gebaeudekosten` | Teil davon für das Gebäude |
| `bisherAbgeschrieben` | Abschreibung des Gebäudes bis zum Beginn der Rechnung, auch für Zeiten mit eigener Nutzung |
| `davonAbgezogen` | Teil davon, der in deinen Steuererklärungen wirklich abgezogen wurde |
| `marktwert`, `gebaeudeanteil` | heutiger Wert ohne Möbel und der Anteil des Gebäudes daran |
| `grundbesitzwert` | amtlicher Wert, oder `null`. Nur für die Einbringung nötig. Das Programm schätzt ihn nicht. |
| `uebertragung.art` | Wie kommt die Wohnung in die Firma? `"verkauf"` zum Marktwert, oder `"einbringung"` gegen neue Anteile (nur GmbH, nur ohne Kredit) |
| `uebertragung.vertrag` | Tag dieses Vertrags, höchstens ein Jahr vor dem Beginn der Rechnung |
| `uebertragung.grunderwerbsteuersatz`, `uebertragung.nebenkosten` | Satz des Bundeslands, Notar und Grundbuch für den Wechsel |
| `uebertragung.kreditkosten` | was die Bank für das vorzeitige Ende des privaten Kredits verlangt |

**Ganz geschenkt oder geerbt:** Trag bei `vertrag`, `anschaffungskosten` und `gebaeudekosten` ein, was für den letzten Kauf davor galt, z. B. für den Kauf deiner Eltern. Der Wert am Tag der Schenkung oder Erbschaft zählt nicht ([§ 23 Abs. 1 Satz 3 EStG](https://www.gesetze-im-internet.de/estg/__23.html), [§ 11d EStDV](https://www.gesetze-im-internet.de/estdv_1955/__11d.html)). `bisherAbgeschrieben` und `davonAbgezogen` sind die Beträge des Vorgängers und deine zusammen. Wurde die Wohnung nur zum Teil geschenkt oder gab es dafür eine Gegenleistung, bricht das Programm ab. Hing beim Erbe noch ein Kredit an der Wohnung, ist das keine Gegenleistung, die Restschuld kommt in `kredit` ([BMF vom 14.03.2006, Tz. 1, 23 und 24](https://esth.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-13/I/inhalt.html)). Übernimmt jemand bei einer Schenkung den Kredit, bricht das Programm ab.

**`steuersatzWechsel`** ist der Satz im Jahr, in dem die Wohnung in die Firma wechselt. `steuersatzVerkauf` gilt erst für den Gewinn aus dem Verkauf am Ende. Die Miete desselben Jahres rechnet das Programm mit `steuersatz`. Geht jemand bis dahin in Rente, sind beide oft verschieden.

## So rechnet das Programm

| | Privat | GbR | UG oder GmbH |
| --- | --- | --- | --- |
| Laufender Gewinn | Steuersatz jeder Person, nach Anteil | ebenso ([§ 39 AO](https://www.gesetze-im-internet.de/ao_1977/__39.html)) | Körperschaftsteuer und Soli |
| Verlust | spart sofort Steuern, wenn andere Einkünfte da sind | ebenso | geht ins nächste Jahr |
| Gewerbesteuer | nur als Gewerbe, mit 24.500 € Freibetrag und Anrechnung ([§ 11 GewStG](https://www.gesetze-im-internet.de/gewstg/__11.html), [§ 35 EStG](https://www.gesetze-im-internet.de/estg/__35.html)) | ebenso, der Freibetrag gilt einmal | immer, ohne Freibetrag |
| Abschreibung des Gebäudes | nach Baujahr, als Gewerbe 3 % | ebenso | 3 % bei Bauantrag nach dem 31.03.1985 |
| Gewinn aus dem Verkauf | nach zehn Jahren steuerfrei ([§ 23 EStG](https://www.gesetze-im-internet.de/estg/__23.html)), als Gewerbe nie | ebenso | immer steuerpflichtig |
| Geld auf deinem Konto | sofort | sofort | erst nach einer Auszahlung und noch einer Steuer |

**Die Wohnung gehört schon euch.** In die GbR geht sie ohne Steuer, wenn jeder dort so viel Anteil hat wie vorher an der Wohnung ([§ 5 GrEStG](https://www.gesetze-im-internet.de/grestg_1983/__5.html), [H 23 EStH](https://esth.bundesfinanzministerium.de/esth/2025/A-Einkommensteuergesetz/II-Einkommen-2-24b/8-Die-einzelnen-Einkunftsarten-13-24b/g-Sonstige-Einkuenfte-22-23/Paragraf-23/inhalt.html)). In die Firma kostet sie Grunderwerbsteuer, und in den ersten zehn Jahren nach dem Kauf auch Einkommensteuer auf den Wertzuwachs. Das gilt auch für die Einbringung gegen neue Anteile. Die Firma schreibt danach neu vom Marktwert ab.

**Erweiterte Kürzung.** Sie kann einer Firma die Gewerbesteuer auf Mieten ersparen. Ob sie bei Ferienwohnungen gilt, ist offen: Wir haben keine amtliche Aussage dazu gefunden. Das Programm rechnet deshalb ohne sie und zeigt daneben, was sie ändern würde.

**Umsatzsteuer.** Kleinunternehmer zahlen keine, bekommen aber auch keine zurück. Die Grenzen sind 25.000 € im Vorjahr und 100.000 € im laufenden Jahr ([§ 19 UStG](https://www.gesetze-im-internet.de/ustg_1980/__19.html)). Im ersten Jahr nimmt das Programm immer die untere Grenze. Wächst ein Weg über die Grenze, rechnet es ihn nicht und sagt das.

**Eigene Nutzung.** Privat zählen die Kosten der Wohnung nur für die Zeit der Vermietung. In der Firma zählen sie ganz, dafür müsst ihr Miete zahlen. Ist sie zu niedrig, gilt der Unterschied als verdeckte Gewinnausschüttung: Die Firma versteuert ihn, und ihr auch. Angemessen ist eine Miete erst, wenn sie auch die Kosten der Firma deckt ([H 8.5 KStH](https://ksth.bundesfinanzministerium.de/ksth/2026/A-Koerperschaftsteuergesetz/II-Einkommen/1-Allgemeine-Vorschriften/Paragraf-8/inhalt.html)).

**Auszahlung.** Je Person nimmt das Programm den Weg mit weniger Steuer: 25 % und Soli, oder auf Antrag 60 % mit dem eigenen Satz ab 25 % Anteil. Die UG muss jedes Jahr ein Viertel des Gewinns behalten ([§ 5a GmbHG](https://www.gesetze-im-internet.de/gmbhg/__5a.html)).

**„Plus“** ist das Geld am Ende minus alles, was ihr gezahlt habt. Darunter steht, woher der Unterschied kommt: Vom gemeinsamen Ertrag gehen je Weg Zinsen, Kosten und Steuern ab.

**Verlust am Ende.** Bekommt ihr aus der Firma weniger zurück, als ihr eingezahlt habt, ist das ein Verlust eurer Anteile. 60 % davon zählen mit dem Satz bei der Auszahlung ([§ 17 Abs. 4](https://www.gesetze-im-internet.de/estg/__17.html) und [§ 3c Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__3c.html)). Das Programm rechnet diese Ersparnis ein, wenn `verlusteVerrechenbar` `true` ist, und nur für Personen mit mindestens 1 % der Anteile. Sonst steht im Ergebnis und bei der Kippgrenze, dass sie fehlt.

## Die Kippgrenze

Ab wann lässt ein anderer Weg mehr übrig als privat? Das Programm sucht zweimal und lässt alles andere gleich:

- **Nach Einnahmen:** von 0 € bis zum Vierfachen deiner Einnahmen. Kosten für Gäste wachsen mit. Dazu steht der private Überschuss im ersten Jahr an der Grenze.
- **Nach Jahren:** jede Dauer von 1 bis 40 Jahren, mit dem Verkauf am selben Tag im Jahr.

Es kann keine, eine oder mehrere Grenzen geben, und die Ausgabe sagt das. Ein Beispiel für zwei Grenzen: Bis zehn Jahre ist der private Verkauf steuerpflichtig, danach frei. Wege mit denselben Grenzen stehen zusammen. Beginnt die Suche später oder endet sie früher, z. B. an der Umsatzgrenze für Kleinunternehmer, steht der Grund dabei. Die Grenzen gelten nur für deine Zahlen. Andere Zinsen oder Steuersätze verschieben sie.

**Rundung:** Alles kaufmännisch auf Cent. Körperschaftsteuer, Messbetrag und Grunderwerbsteuer werden auf volle Euro abgerundet, der Gewerbeertrag auf volle 100 €.

**Stand** ist der 02.01.2027. Geplante Gesetze nennt die Ausgabe getrennt. Sie sind nicht eingerechnet.

## Nicht gerechnet

Ob die Vermietung ein Gewerbe ist, entscheidet das Finanzamt, nicht das Programm. Gehört die Wohnung schon zu einem Gewerbe, rechnet es keinen Wechsel. Schenkungsteuer rechnet [`schenkung`](schenkungsdatei.md). Alles Weitere nennt `pnpm steuern umfang --thema ferienwohnungsvergleich`.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `keineGanzeWohnung` | Einzelne Zimmer, Untervermietung, Hotel, Pension, unbebautes Grundstück oder Erbbaurecht statt einer ganzen Ferienwohnung oder eines Ferienhauses |
| `auchLangfristig` | Dieselbe Wohnung wird im selben Jahr auch auf Dauer an einen festen Mieter vermietet |
| `verbilligt` | Angehörige, Freunde oder andere Gäste zahlen weniger als Fremde. Kostenlose Aufenthalte sind nicht gemeint, sie zählen als eigene Nutzung |
| `vorsteuerGebaeude` | Aus Kauf, Bau oder Umbau des Hauses wurde Vorsteuer abgezogen, oder das ist geplant |
| `geldAusEigenerFirma` | Das eigene Geld liegt noch in einer Firma und müsste für den privaten Kauf erst ausgeschüttet werden |
| `bestehendeFirma` | Die GmbH oder UG gibt es schon, oder sie tut noch etwas anderes, als diese eine Wohnung zu vermieten |
| `firmaAlsGesellschafter` | Eine Firma oder Holding ist an der GbR, UG oder GmbH beteiligt |
| `andereAbschreibung` | Degressive Abschreibung, Sonderabschreibung (§ 7b EStG), Denkmal, Sanierungsgebiet oder kürzere Nutzungsdauer mit Gutachten |
| `grosseArbeiten` | Umbauten, Ausbauten oder in den ersten drei Jahren Arbeiten, die netto mehr als 15 % des Gebäudes kosten |
| `kaufVonNahestehenden` | Kauf von dir selbst, von deiner Firma oder von Angehörigen |
| `teilweiseGeschenktOderGeerbt` | Die Wohnung, die schon dir gehört, wurde nur zum Teil geschenkt oder geerbt, oder es gab dafür eine Gegenleistung: eine Zahlung, auch an Geschwister, einen Nießbrauch, ein Wohnrecht oder bei einer Schenkung einen übernommenen Kredit. Ein Kredit, der zum Erbe gehört, ist nicht gemeint, außer du hast mehr Schulden als deinen Anteil übernommen, damit das Erbe früher geteilt wird |
| `ausBetrieb` | Die Wohnung, die schon dir gehört, kam bei dir oder beim Vorgänger aus einem Betrieb |
| `selbstGebaut` | Die Wohnung, die schon dir gehört, hast du oder der Vorgänger selbst gebaut, ausgebaut oder nach dem Kauf erweitert |
| `kreditVonNahestehenden` | Kredit von dir, von Angehörigen oder von einer eigenen Firma statt von einer Bank |
| `grundstueckshandel` | Mehrere Käufe und Verkäufe von Immobilien in wenigen Jahren. Das kann ein gewerblicher Grundstückshandel sein |
| `kirchensteuer` | Kirchensteuer |
| `ausland` | Immobilie, Wohnsitz oder Firma außerhalb Deutschlands, oder ein geplanter Wegzug |

Unter `kuerzung`. Ein `true` bricht hier nicht ab, es heißt: keine erweiterte Kürzung:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `andereTaetigkeit` | Die Firma tut noch etwas anderes, als eigene Immobilien und eigenes Kapital zu verwalten, z. B. Beratung, Handel oder bezahlte Arbeit für Tochterfirmen. Auch wenig davon schadet |
| `gewerblicheBeteiligung` | Die Firma ist an einer gewerblichen oder gewerblich geprägten Personengesellschaft beteiligt, z. B. einer GmbH & Co. KG, oder es gibt eine Betriebsaufspaltung |
| `fuerGesellschafterbetrieb` | Ein Teil der Immobilie dient dem Betrieb eines Gesellschafters, auch ein kleiner |
| `andereEinnahmen` | Die Firma vermietet Maschinen oder andere Betriebsvorrichtungen mit, oder hat zu hohe Einnahmen aus Strom (über 20 % der Miete) oder aus anderen Leistungen an Mieter (über 5 % der Miete) |

<!-- fragen:ende -->
