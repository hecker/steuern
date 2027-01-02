# Die Datei für den Projektvergleich

Du startest ein neues Projekt, vielleicht neben dem Job. Was bleibt übrig, wenn du es selbstständig machst, in einer eigenen UG oder GmbH, in einer Firma unter deiner Holding oder in einer GmbH, die es schon gibt? Das Programm rechnet dasselbe Projekt auf jedem Weg und sucht die Grenze, ab der ein anderer Weg mehr übrig lässt.

Fertige Beispiele: [`beispiel/projektvergleich-2027.json`](../beispiel/projektvergleich-2027.json) mit Job und Verlust am Anfang, [`beispiel/projektvergleich-verlust-2027.json`](../beispiel/projektvergleich-verlust-2027.json) mit altem Verlust in einer vorhandenen GmbH.

```sh
pnpm steuern projektvergleich <datei>
pnpm steuern projektvergleich <datei> --json   # jedes Jahr einzeln, mit Quellen
```

**Es ist eine Rechnung mit deinen Annahmen, keine Empfehlung.** Sie sagt, wo mit diesen Angaben mehr übrig bleibt und warum. Was du tun sollst, sagt sie nicht.

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"20000,00"`, `"30"`. Alles Unbekannte bricht ab. Die Spalte „Vorschlag“ ist nur ein Startwert für den ersten Lauf und kein amtlicher Wert. Frag nach, was bei dir stimmt.

| Feld | Bedeutung | Vorschlag |
| --- | --- | --- |
| `format` | `"steuern-projektvergleich/1"` | |
| `name` | Name für die Ausgabe | |
| `startjahr` | zurzeit nur `2027` | |
| `projekt.art` | `"gewerbe"` oder `"freier-beruf"`, z. B. für viele beratende, lehrende, künstlerische und heilende Berufe (§ 18 EStG). Im Zweifel beide rechnen. | |
| `projekt.hebesatz` | Hebesatz der Gewerbesteuer an deinem Ort, mindestens 280. Bei einem freien Beruf `null` | |
| `projekt.gewinne` | je Jahr ein Betrag, 1 bis 10 Jahre: Einnahmen minus Kosten des Projekts, ohne Umsatzsteuer. Gehalt an dich, Kosten der Firma und Steuern noch nicht abziehen. Verlust mit Minus | 5 Jahre |
| `projekt.verkauf` | `null`, oder `preis` nach Verkaufskosten und `ab55OderBerufsunfaehig`. Verkauft wird am Ende des letzten Jahres. Geld in der Firma kommt dazu | `null` |
| `person.zusammenveranlagung` | gemeinsame Steuererklärung mit dem Ehepartner | |
| `person.einkuenfte` | Gesamtbetrag der Einkünfte ohne das Projekt, aus dem letzten Steuerbescheid, bei Paaren zusammen. Beim Lohn sind die Werbungskosten schon abgezogen | |
| `person.abzuege` | Gesamtbetrag der Einkünfte minus zu versteuerndes Einkommen, aus demselben Bescheid. Freibeträge für Kinder nicht mitzählen | |
| `person.eigenerLohn` | Du bekommst selbst schon Lohn aus einem anderen Job. Dann ist dein Arbeitnehmer-Pauschbetrag verbraucht. | |
| `person.kinder` | je Kind mit Kindergeld für das ganze Jahr `{ "freibetraege": "voll" }` oder `"halb"`, das älteste zuerst, sonst `[]` | |
| `person.freierPauschbetrag` | Teil des Sparer-Pauschbetrags, den nichts anderes verbraucht | `"0,00"` |
| `person.teileinkuenfte` | Ausschüttungen auf Antrag zu 60 % mit deinem Steuersatz statt mit 25 % | `false` |
| `person.krankenversicherung` | `"pflichtversichert"`, `"freiwillig"`, `"familienversichert"` oder `"privat"`. Beiträge schätzt das Programm nur bei `"freiwillig"` und mit dem Abschnitt `krankenkasse` | |
| `krankenkasse` | `null`, oder die Felder [unten](#krankenkasse). Nur bei `"freiwillig"` | |
| `vorhandenerBetrieb` | `null`, oder dein eigener Betrieb, den es neben dem Projekt schon gibt, siehe [unten](#betrieb-den-es-schon-gibt) | |
| `einzelunternehmen.laufendeKosten` | Buchhaltung und Ähnliches je Jahr, wenn du selbstständig bist | `"500,00"` |
| `privatAnteil` | So viel Prozent ihres Gewinns nach Steuern schütten die Firmen jedes Jahr aus, `"0"` bis `"100"` | `"0"` |
| `gehalt.jeJahr` | dein Gehalt aus der Firma, je Jahr ein Betrag, auf allen Wegen mit Firma gleich | `"0,00"` |
| `gehalt.ohneSozialversicherung` | Es steht fest, dass auf dieses Gehalt keine Sozialversicherung anfällt. Ohne Gehalt egal | |
| `eigeneFirma` | `null`, oder `rechtsform` (`"ug"`, `"gmbh"`), `stammkapital`, `hebesatz`, `gruendungskosten` (einmal) und `laufendeKosten` (je Jahr) | Gründung `"800,00"`, laufend `"3000,00"` |
| `tochter` | dieselben Felder für die neue Firma unter der Holding, oder `null` | wie `eigeneFirma` |
| `holding` | `null`, oder `rechtsform`, `stammkapital`, `hebesatz`, `gibtEsSchon`, `gruendungskosten` und `mehrkosten` je Jahr. Gibt es sie schon, zählt nur, was durch das Projekt dazukommt | neu: `"800,00"` und `"1800,00"` |
| `vorhandeneGmbh` | `null`, oder die Felder unten | |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) | |

### Krankenkasse

Für freiwillig gesetzlich Versicherte. Alle Zahlen kommen von dir, am besten aus dem letzten Bescheid deiner Kasse. Ohne diesen Abschnitt steht direkt beim Ergebnis, dass die Beiträge fehlen und die Reihenfolge drehen können.

| Feld | Bedeutung |
| --- | --- |
| `beitragssatzKranken` | Beitragssatz der Krankenversicherung mit Zusatzbeitrag, in Prozent, z. B. `"16,90"` |
| `mitKrankengeld` | Dein Beitrag enthält einen Anspruch auf Krankengeld. Dann sind nur 96 % des Krankenbeitrags abziehbar ([§ 10 Abs. 1 Nr. 3 EStG](https://www.gesetze-im-internet.de/estg/__10.html)) |
| `beitragssatzPflege` | Beitragssatz der Pflegeversicherung, mit Zuschlag ohne Kinder oder Abschlag für mehrere Kinder |
| `grenzeImJahr` | Bis zu diesem Einkommen im Jahr kostet es Beitrag. 2027 sind es 76.500 € ([§ 223 Abs. 4 SGB V](https://www.gesetze-im-internet.de/sgb_5/__223.html)) |
| `ausschuettungenZaehlen` | Zählen Ausschüttungen für deinen Beitrag? Nach dem [Katalog des GKV-Spitzenverbands](https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/grundprinzipien/finanzierung/beitragsbemessung/2026-05-26-katalog-einnahmen-beitragsrechtliche-bewertung-240-sgb-v-bf.pdf) ja, Stichwort Dividenden. Frag deine Kasse |
| `einnahmenOhneProjekt` | was heute schon für den Beitrag zählt, je Jahr: z. B. Bruttolohn, Gewinn aus einem anderen Betrieb, Miete. Sonst `"0,00"` |
| `ehepartnerPrivatVersichert` | nur bei `zusammenveranlagung` `true`: Dein Ehepartner ist nicht gesetzlich versichert. Dann kann sein Einkommen mitzählen, und das Programm bricht ab |

Gerechnet wird der Mehrbeitrag durch das Projekt ([§ 240 SGB V](https://www.gesetze-im-internet.de/sgb_5/__240.html)): auf Gewinn, Gehalt aus der Firma, Gewinn aus einem Verkauf und, wenn du es angibst, Ausschüttungen minus 51 € im Jahr. Unter 16.520 € Einkommen im Jahr verlangt die Kasse 2027 den Mindestbeitrag, auch ohne Projekt. Er ist deshalb nicht dabei. Der Mehrbeitrag senkt dein zu versteuerndes Einkommen.

### Betrieb, den es schon gibt

Genau ein eigener Betrieb oder freier Beruf neben dem Projekt. Sein Gewinn steckt schon in `person.einkuenfte`.

| Feld | Bedeutung |
| --- | --- |
| `art`, `hebesatz` | wie beim Projekt |
| `gewinn` | je Jahr, auf allen Wegen gleich. Kein Verlust |
| `mitProjektEinBetrieb` | Wären Projekt und Betrieb für die Gewerbesteuer ein einziger Betrieb, wenn du das Projekt selbstständig machst? |

Den Freibetrag von 24.500 € gibt es je Betrieb (R 11.1 GewStR), bei einem einzigen Betrieb also nur einmal. Ähnliche Tätigkeiten, dieselben Kunden, Räume, Konten oder Buchführung sprechen für einen einzigen Betrieb, sehr verschiedene Tätigkeiten für zwei ([R 2.4 GewStR](https://gewsth.bundesfinanzministerium.de/gewsth/2024/A-Gewerbesteuergesetz/I-Allgemeines/Paragraf-2/inhalt.html)). Bist du unsicher, rechne beides und frag das Finanzamt.

### Vorhandene GmbH oder UG

| Feld | Bedeutung |
| --- | --- |
| `rechtsform`, `stammkapital`, `hebesatz` | wie oben |
| `anteil` | dein Anteil in Prozent, mindestens 1, auch wenn ihn deine Holding hält |
| `inhaber` | `"ich"` oder `"meine-holding"` |
| `gewinneOhneProjekt` | je Jahr der Gewinn vor Steuern, den sie ohne das Projekt macht. Verlust mit Minus |
| `verlustvortragKoerperschaftsteuer`, `verlustvortragGewerbesteuer` | alte Verluste aus den letzten beiden Bescheiden über den verbleibenden Verlust |
| `verlustInBilanz` | Verlustvortrag in der Bilanz nach Abzug freier Rücklagen, sonst `"0,00"`. So lange darf sie nichts ausschütten |
| `eigenesDarlehen` | `null`, oder `betrag` und `rangruecktritt`: Geld, das du selbst der GmbH geliehen hast und noch bekommst. `rangruecktritt` ist `true`, wenn im Vertrag steht, dass du erst nach allen anderen dran bist |
| `fortfuehrungGeprueft` | nur nötig, wenn `verlustInBilanz` höher ist als `stammkapital` und ein Darlehen mit Rangrücktritt die Lücke nicht deckt. `true`: Es ist geprüft und überwiegend wahrscheinlich, dass die GmbH die nächsten zwölf Monate weitermacht ([§ 19 Abs. 2 InsO](https://www.gesetze-im-internet.de/inso/__19.html)). Sonst bricht das Programm ab |
| `mehrkosten` | was das Projekt dort je Jahr zusätzlich kostet, z. B. Buchhaltung |
| `ausschluss` | eigene Fragen, siehe unten |

## So rechnet das Programm

Gezeigt ist nur, was durch das Projekt dazukommt. In jeder Spalte ergeben Kosten, Steuern, der Teil anderer Gesellschafter, was privat ankommt und was in den Firmen bleibt zusammen das Ergebnis des Projekts.

| Weg | Rechnung |
| --- | --- |
| Selbstständig | Ein Verlust mindert im selben Jahr zuerst deine anderen Einkünfte, z. B. das Gehalt ([§ 2 Abs. 3 EStG](https://www.gesetze-im-internet.de/estg/__2.html)). Der Rest geht in spätere Jahre ([§ 10d EStG](https://www.gesetze-im-internet.de/estg/__10d.html)). Gewerbesteuer gibt es erst ab 24.500 € Gewinn, und sie wird zum großen Teil auf die Einkommensteuer angerechnet ([§ 35 EStG](https://www.gesetze-im-internet.de/estg/__35.html)). |
| Eigene Firma | Körperschaftsteuer, Soli und Gewerbesteuer ohne Freibetrag. Ein Verlust bleibt in der Firma. Erst die Ausschüttung versteuerst du selbst. |
| Firma unter der Holding | Dieselbe Firma. Von der Ausschüttung an die Holding zählen 5 % ([§ 8b KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html)), danach kommt deine Steuer. |
| Vorhandene GmbH | Unterschied zwischen der GmbH mit und ohne Projekt, davon dein Anteil. Alte Verluste senken die Steuer auf das Projekt. |

**Mehr Verlust als Stammkapital.** Dann fehlt der GmbH Geld für ihre Schulden. Ein Gewinn füllt zuerst dieses Loch: erst für andere Gläubiger, dann für dein eigenes Darlehen. Erst was darüber liegt, zählt mit deinem Anteil. Ein Verlust geht umgekehrt: erst das Kapital der GmbH, nach Anteilen, dann ganz dein Darlehen. Was beides nicht deckt, zählt mit deinem Anteil, als ob alle Gesellschafter nachzahlen. Nachzahlen müssen sie nur, wenn es im Gesellschaftsvertrag steht ([§ 26 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__26.html)) oder z. B. eine Bürgschaft gilt. Zahlt niemand nach, ist dein Verlust kleiner. Kann das den ersten Platz drehen, steht es oben beim Ergebnis. Ohne Rangrücktritt darfst du dein Darlehen auch vorher zurückverlangen. Die Ausgabe nennt, wie viel mehr davon dann gedeckt wäre. In der Insolvenz kommt es trotzdem meist zuletzt ([§ 39 InsO](https://www.gesetze-im-internet.de/inso/__39.html)).

Auch eine neue Firma kann mehr verlieren als ihr Stammkapital. Dann ist ebenso gerechnet, dass du oder deine Holding nachzahlt, und die Ausgabe sagt es bei den Hinweisen.

**Zwei Ergebnisse.** A zählt zusammen, was privat angekommen ist und was noch in Firma und Holding liegt. Auf diesen zweiten Teil kommt später noch Steuer. B rechnet, dass am Ende alles bei dir ankommt. Wer Geld in der Firma lässt, schaut eher auf A. Wer alles privat braucht, auf B. Ist am Ende eingezahltes Geld verloren, zählen in B 60 % davon mit deinem Steuersatz als Verlust ([§ 17 Abs. 4](https://www.gesetze-im-internet.de/estg/__17.html) und [§ 3c Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__3c.html)). Bei einem Verkauf mit Verlust gilt das auch in A.

**Ab wann kippt es?** Das Programm rechnet alle Wege mit anderem Gewinn neu, von 0 bis 500.000 € im Jahr, auf 100 € genau. Die Gewinnjahre ändern sich dabei im gleichen Verhältnis, Verlustjahre bleiben. Dasselbe macht es mit dem Teil, den die Firma ausschüttet, von 0 bis 100 %. Liegt ein Weg nur auf einem Stück unter 1.000 € zwischen zwei gleichen vorn, zählt das nicht.

**Alte Verluste** mindern Gewinne bis 1 Million € im Jahr ganz, darüber nur zum Teil: bei Einkommensteuer und Körperschaftsteuer 2027 zu 70 %, ab 2028 wieder zu 60 %, bei der Gewerbesteuer immer zu 60 %. Die Ausgabe zeigt auch, was übrig bleibt, wenn der Verlust wegfällt, z. B. weil zu viele Anteile den Besitzer wechseln. Ob das so ist, prüft `pnpm steuern beteiligungswechsel`.

**Steuersätze späterer Jahre:** Die Körperschaftsteuer sinkt nach dem Gesetz ab 2028 jedes Jahr um einen Punkt, bis auf 10 % im Jahr 2032 ([§ 23 KStG](https://www.gesetze-im-internet.de/kstg_1977/__23.html)). Alles andere ist mit dem Recht von 2027 gerechnet.

## Nicht gerechnet

Rentenversicherung, Krankenversicherung ohne den Abschnitt `krankenkasse`, Umsatzsteuer, Verlustrücktrag (gerechnet ist, dass du und die Firma darauf verzichten, den Rücktrag rechnet `pnpm steuern verluste`), der spätere Wechsel in eine GmbH (dafür gibt es `pnpm steuern einbringung`) und alles, was `pnpm steuern umfang --thema projektvergleich` nennt. Haftung, Aufwand, Mitgesellschafter und Arbeitgeber stehen als kurze Hinweise neben den Zahlen.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `kirchensteuer` | Du oder dein Ehepartner zahlen Kirchensteuer. |
| `kindSonderfall` | Für ein Kind gibt es nicht das ganze Jahr Kindergeld, es lebt im Ausland, oder Freibeträge für Kinder wurden zwischen den Eltern übertragen. |
| `andererBetrieb` | Dein Ehepartner hat einen Betrieb oder freien Beruf, du hast davon schon mehr als einen, oder jemand von euch hat einen Anteil an einer GbR oder KG. Genau ein eigener Betrieb geht, er steht unter „vorhandenerBetrieb“. |
| `negativeEinkuenfte` | Ohne das Projekt gibt es bei dir oder deinem Ehepartner eine Einkunftsart mit Verlust, z. B. aus Vermietung, oder einen Verlust aus früheren Jahren. |
| `andereKapitalertraege` | Es gibt andere Zinsen, Dividenden oder Gewinne aus Geldanlagen über dem Sparer-Pauschbetrag, oder dafür gilt schon ein Antrag auf den persönlichen Steuersatz. |
| `lohnersatz` | Es gibt Elterngeld, Arbeitslosengeld, Krankengeld, eine Abfindung oder andere Einkünfte mit besonderem Steuersatz. |
| `ausland` | Du, dein Ehepartner oder eine der Firmen wohnen oder sitzen nicht in Deutschland, ein Umzug ist geplant, oder das Projekt hat Mitarbeiter oder Räume im Ausland. |
| `keinGewinnGeplant` | Das Projekt soll oder kann auf Dauer keinen Gewinn bringen, oder es ist eher ein Hobby. Dann zählen seine Verluste nicht. |
| `besondererVerlust` | Der Verlust unterliegt einer Sonderregel, z. B. Termingeschäfte, gewerbliche Tierzucht oder ein Steuersparmodell (§ 15 Abs. 4 und § 15b EStG). |
| `mitgruender` | An dem Projekt oder der neuen Firma sollen auch andere beteiligt sein, oder die Holding gehört nicht allein dir. |
| `grosseFinanzierung` | Eine der Firmen zahlt Zinsen, Mieten, Leasing und Lizenzen, die für die Gewerbesteuer zusammen über 200.000 € im Jahr zählen, oder hat eigene Immobilien oder Beteiligungen mit Erträgen. Anteile der Holding an diesen Firmen zählen nicht. |
| `andererGewinn` | Ein Geschäftsjahr ist nicht das Kalenderjahr, es gibt einen Gewinnabführungsvertrag, oder Gewinne für Körperschaftsteuer und Gewerbesteuer weichen sonst voneinander ab. |
| `vorhandenesVermoegen` | In das Projekt kommt etwas Wertvolles, das es schon gibt, z. B. ein laufender Betrieb, Software, Marken, Maschinen oder Räume von dir. |

Dazu unter `vorhandeneGmbh`:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `gesellschafterwechsel` | Seit dem Jahr, in dem der älteste Verlust entstand, sind innerhalb von fünf Jahren mehr als 50 % der Anteile oder Stimmen auf neue Gesellschafter übergegangen, auch über eine Kapitalerhöhung oder eine Firma darüber, oder das ist geplant. |
| `fortfuehrungsverlust` | Für den alten Verlust wurde ein Antrag nach § 8d KStG gestellt. Ein zusätzlicher Geschäftsbetrieb lässt ihn dann untergehen. |
| `nichtNachAnteilen` | Die Gesellschafter bekommen den Gewinn nicht genau nach ihren Anteilen, oder die GmbH hält eigene Anteile. |
| `zahlungsprobleme` | Die GmbH kann vielleicht nicht alles bezahlen, ist vielleicht überschuldet, oder ihr Vermögen deckt das Stammkapital nicht und sie soll trotzdem ausschütten. |
| `darlehenDerHolding` | Die GmbH hat mehr Verlust als Stammkapital, und deine Holding hat ihr Geld geliehen. |
| `verzichtMitBesserung` | Ein Darlehen an die GmbH wird nur aus künftigen Gewinnen zurückgezahlt, oder jemand hat darauf verzichtet, bis es ihr besser geht (§ 5 Abs. 2a EStG). Die Rückzahlung oder das Wiederaufleben kann dann Steuern auslösen. |

<!-- fragen:ende -->
