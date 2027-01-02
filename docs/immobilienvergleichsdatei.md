# Die Datei für den Immobilienvergleich

Eine vermietete Wohnung privat kaufen, in der eigenen Holding oder in einer eigenen GmbH darunter? Das Programm rechnet alle drei Wege mit deinen Annahmen, Jahr für Jahr bis zum Verkauf. Fertiges Beispiel: [`beispiel/immobilienvergleich-2027.json`](../beispiel/immobilienvergleich-2027.json).

```sh
pnpm steuern immobilienvergleich <datei>
pnpm steuern immobilienvergleich <datei> --json   # zur Weiterverarbeitung
```

**Es ist eine Rechnung mit Annahmen, keine Empfehlung und keine Prognose.** Niemand kennt künftige Mieten, Preise, Zinsen und Gesetze.

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"300000,00"`, `"4,5"`. Alles Unbekannte bricht ab.

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-immobilienvergleich/1"` |
| `name` | Name der Rechnung |
| `startjahr` | erstes Jahr, zurzeit nur `2027`. Die Immobilie geht am 1. Januar über. |
| `jahre` | Dauer in ganzen Jahren, 1 bis 40. Am Ende wird verkauft. |
| `kauf.kaufpreis` | Kaufpreis, höchstens 10 Millionen € |
| `kauf.vertrag` | Tag des Kaufvertrags beim Notar, höchstens ein Jahr vor dem Übergang. Er zählt für die zehn Jahre. |
| `kauf.nebenkosten` | Notar, Grundbuch und Makler für den Kauf, ohne Grunderwerbsteuer |
| `kauf.grunderwerbsteuersatz` | Satz deines Bundeslands in Prozent. Er kommt aus deiner Datei. Den Satz je Land mit Quelle zeigt [`immobilienkauf`](immobilienkaufdatei.md). |
| `kauf.gebaeudeanteil` | Anteil des Gebäudes am Kaufpreis in Prozent. Der Boden wird nicht abgeschrieben. |
| `kauf.fertigstellungsjahr` | Jahr, in dem das Gebäude fertig war. Danach richtet sich die Abschreibung. |
| `kredit.betrag` | Kredit der Bank, ohne Kredit `"0,00"` |
| `kredit.tilgung` | Tilgung im ersten Jahr in Prozent. Die Rate bleibt gleich. |
| `kredit.zinssatzPrivat`, `kredit.zinssatzFirma` | Zinssatz in Prozent. Firmen zahlen oft einen anderen. |
| `miete.imErstenJahr`, `miete.entwicklung` | Kaltmiete im ersten Jahr und Annahme zur Änderung je Jahr in Prozent, auch mit Minus |
| `kosten.imErstenJahr` | Kosten, die du nicht auf die Mieter umlegst, mit Reparaturen und der ganzen Grundsteuer. Zahlen die Mieter die Grundsteuer, zähl sie auch zur Miete. |
| `kosten.davonGrundsteuer` | Grundsteuer in diesen Kosten |
| `kosten.entwicklung` | Annahme zur Änderung je Jahr in Prozent. Gilt auch für die Kosten der Firmen. |
| `verkauf.vertrag` | Tag des Verkaufsvertrags, im letzten Jahr der Rechnung |
| `verkauf.wertentwicklung` | Annahme: Wertänderung je Jahr in Prozent, auch mit Minus |
| `verkauf.kosten` | Kosten des Verkaufs in Prozent vom Preis |
| `verkauf.uebergangZumJahresende` | `true`, wenn die Immobilie erst mit dem Ende des 31. Dezember übergeht. Wichtig für die Gewerbesteuer. |
| `privat.steuersatz` | dein Steuersatz auf zusätzliches Einkommen (Grenzsteuersatz), ohne Solidaritätszuschlag, höchstens 45 |
| `privat.steuersatzVerkauf` | dein Satz für den Gewinn aus dem Verkauf, in dessen Jahr. Ein hoher Gewinn kann ihn erhöhen. Die Miete desselben Jahres rechnet das Programm mit `steuersatz`. |
| `privat.steuersatzAusschuettung` | dein Satz im Jahr nach dem Verkauf, wenn die Firma alles auszahlt. Für die Rechnung mit Antrag und für einen Verlust mit der Firma, siehe unten. Eine große Ausschüttung kann ihn erhöhen. |
| `privat.solidaritaetszuschlag` | `true`, wenn du auf die Einkommensteuer Solidaritätszuschlag zahlst |
| `privat.verlusteVerrechenbar` | `true`, wenn du genug andere Einkünfte hast, um Verluste im selben Jahr abzuziehen: aus der Vermietung und am Ende mit der Firma |
| `privat.freierPauschbetrag` | freier Teil des Sparer-Pauschbetrags im Jahr der Ausschüttung, höchstens `"1000,00"` |
| `holdingAmEnde` | `"aufgeloest"`: Du gründest die Holding neu für diese Immobilie und löst sie nach dem Verkauf auf. `"bleibt"`: Sie bleibt danach bestehen, z. B. weil es sie schon gibt. Gilt für beide Wege mit Firma und zählt nur, wenn am Ende weniger zurückkommt als eingezahlt. Fehlt es dann, bricht das Programm ab und fragt danach. |
| `holding.hebesatz`, `eigeneGmbh.hebesatz` | Hebesatz der Gewerbesteuer am Sitz der Firma, mindestens 280 |
| `holding.laufendeKosten`, `holding.gruendungskosten` | zusätzliche Kosten je Jahr und einmalig. Gibt es die Holding schon, trag nur ein, was wegen der Immobilie dazukommt. |
| `eigeneGmbh.laufendeKosten`, `eigeneGmbh.gruendungskosten` | dasselbe für die GmbH |
| `eigeneGmbh.holding` | `laufendeKosten` und `gruendungskosten` der Holding, die es auf diesem Weg zusätzlich gibt |
| `kuerzung` | in `holding` und `eigeneGmbh`: vier Fragen zur Gewerbesteuer. Ein `true` heißt: keine erweiterte Kürzung. Die Fragen stehen [unten](#ausschlussfragen) |
| `grundbesitzwert` | amtlicher Wert der Immobilie, oder `null`. Das Programm schätzt ihn nicht. |
| `eigennutzung` | `null`, oder `angemesseneMiete` und `gezahlteMiete` im Jahr, wenn du in der Wohnung der Firma wohnst |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) |

## So rechnet das Programm

| | Privat | Holding oder GmbH |
| --- | --- | --- |
| Miete minus Kosten, Zinsen und Abschreibung | dein Steuersatz. Ein Verlust spart sofort Steuern. | Körperschaftsteuer und Solidaritätszuschlag. Ein Verlust geht ins nächste Jahr. |
| Gewerbesteuer | keine | keine mit erweiterter Kürzung, sonst voll ([§ 9 Nr. 1 GewStG](https://www.gesetze-im-internet.de/gewstg/__9.html)) |
| Gewinn aus dem Verkauf | steuerpflichtig, wenn zwischen den Verträgen nicht mehr als zehn Jahre liegen ([§ 23 EStG](https://www.gesetze-im-internet.de/estg/__23.html)) | immer steuerpflichtig |
| Geld auf deinem Konto | sofort | erst nach einer Ausschüttung und noch einer Steuer, auf zwei Arten gerechnet |

**Abschreibung und Verkauf.** Was du abgeschrieben hast, erhöht später den Gewinn aus dem Verkauf, auch privat innerhalb der zehn Jahre. Unter 1.000 € Gewinn im Jahr bleibt privat alles frei.

**Zehn Jahre.** Es zählen die Tage der beiden Verträge, nicht die Übergabe. Fällt das Ende auf ein Wochenende oder einen Feiertag und liegt der Verkauf genau in dieser Lücke, bricht das Programm ab.

**Erweiterte Kürzung.** Das Programm rechnet immer alle drei Fälle: jedes Jahr, nicht im Verkaufsjahr, nie. Verkauft die Firma ihre letzte Immobilie mitten im Jahr, ist die Kürzung für das ganze Jahr weg. Dann fällt auch auf den Verkaufsgewinn Gewerbesteuer an ([H 9.2 GewStH](https://gewsth.bundesfinanzministerium.de/gewsth/2024/A-Gewerbesteuergesetz/II-Bemessung-der-Gewerbesteuer/Paragraf-9/inhalt.html)). Ohne Kürzung zählt ein Viertel der Zinsen über 200.000 € im Jahr mit.

**Eigene GmbH unter der Holding.** Nach dem Verkauf schüttet die GmbH ihren Gewinn an die Holding aus. Dort sind 5 % davon steuerpflichtig. Danach zahlt die Holding an dich aus.

**Verlust mit der Firma.** Bekommst du am Ende weniger zurück, als du eingezahlt hast, kommt es auf `holdingAmEnde` an:

- **`"aufgeloest"`:** 60 % des Verlusts zählen mit `steuersatzAusschuettung` ([§ 17 Abs. 4](https://www.gesetze-im-internet.de/estg/__17.html) und [§ 3c Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__3c.html)). Die Ersparnis steckt in „Am Ende privat“, wenn du genug andere Einkünfte hast (`verlusteVerrechenbar`). Ein großer Verlust kann deinen Steuersatz senken. Nimm dann den Durchschnitt über den Teil deines Einkommens, den der Verlust wegnimmt.
- **`"bleibt"`:** Der Verlust zählt noch nicht, es gibt keine Ersparnis. Das gilt auch, wenn du nur die GmbH unter der Holding auflöst. Deren Verlust mindert die Steuer der Holding nicht ([§ 8b Abs. 3 KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html)).

**Steuer auf die Ausschüttung an dich.** Das Programm zeigt beide Arten, weil sich dadurch die Reihenfolge der Wege ändern kann:

- **Ohne Antrag:** 25 % und Solidaritätszuschlag, nach dem freien Pauschbetrag.
- **Auf Antrag (Teileinkünfteverfahren):** 40 % bleiben frei, 60 % zählen mit deinem Steuersatz ([§ 3 Nr. 40 EStG](https://www.gesetze-im-internet.de/estg/__3.html)). Der Pauschbetrag gilt dann nicht. Du brauchst mindestens 25 % Anteil, direkt oder über eine Holding. Den Antrag stellst du spätestens mit der Steuererklärung für dieses Jahr. Er gilt auch für die vier Jahre danach, wenn du ihn nicht widerrufst. Nach einem Widerruf ist für diese Beteiligung kein neuer Antrag möglich ([§ 32d Abs. 2 Nr. 3 EStG](https://www.gesetze-im-internet.de/estg/__32d.html)).

**Eingezahltes Geld.** Reicht die Miete nicht, legst du Geld nach. Was übrig bleibt, liegt ohne Zinsen auf dem Konto. Deshalb ist auf jedem Weg verschieden viel eigenes Geld gebunden. „Plus“ ist das Geld am Ende minus alles, was du eingezahlt hast. Wann du es eingezahlt hast, bewertet das Programm nicht.

**Ab wann kippt es?** Das Programm rechnet alle Wege noch einmal: mit jeder Dauer von 1 bis 40 Jahren und mit anderem Kaufpreis, bis zum Vierfachen, höchstens 10 Millionen €, auf 1.000 € genau. Beim Kaufpreis wachsen Nebenkosten, Miete, Kosten der Immobilie und Kredit im selben Verhältnis mit, die Kosten der Firmen bleiben gleich. Gemessen wird am Plus, bei den Firmen mit der niedrigeren Steuer auf die Ausschüttung. Der Antrag dafür muss möglich sein. Fehlt `holdingAmEnde` und hängt der erste Platz daran, steht dort „nicht verglichen“.

**Alte Verluste der Firma** mindern Gewinne bis 1 Million € im Jahr ganz, darüber nur zum Teil: bei der Körperschaftsteuer 2027 zu 70 %, ab 2028 zu 60 %, bei der Gewerbesteuer immer zu 60 % ([§ 10d Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__10d.html), [Art. 6 Wachstumschancengesetz](https://www.recht.bund.de/bgbl/1/2024/108/regelungstext.pdf?__blob=publicationFile&v=2), [§ 10a GewStG](https://www.gesetze-im-internet.de/gewstg/__10a.html)).

**Grunderwerbsteuer.** Beim Kauf ist sie überall gleich. Wechselt die Immobilie später zwischen dir und deiner Firma, fällt sie meist noch einmal an. Bei Anteilen an einer GmbH mit Immobilie fällt sie in zwei Fällen an ([§ 1 Abs. 2b, 3 und 3a GrEStG](https://www.gesetze-im-internet.de/grestg_1983/__1.html)): Mindestens 90 % gehen innerhalb von zehn Jahren auf neue Gesellschafter über. Oder jemand kommt auf mindestens 90 %, auch in Schritten und egal über wie viele Jahre. Beispiel: Wer 50 % kauft und zwölf Jahre später weitere 40 %, löst sie mit dem zweiten Kauf aus. Gerechnet wird dann auf den amtlichen Wert.

**Selbst wohnen.** Vermietet dir die Firma die Wohnung zu billig, gilt der Unterschied als verdeckte Gewinnausschüttung. Der Maßstab ist nicht nur die ortsübliche Miete: Sie muss die Kosten decken und einen Gewinn bringen ([H 8.5 KStH](https://ksth.bundesfinanzministerium.de/ksth/2026/A-Koerperschaftsteuergesetz/II-Einkommen/1-Allgemeine-Vorschriften/Paragraf-8/inhalt.html)). Die angemessene Miete gibst du an.

**Rundung:** Alles kaufmännisch auf Cent. Körperschaftsteuer, Messbetrag und Grunderwerbsteuer werden auf volle Euro abgerundet, der Gewerbeertrag auf volle 100 €.

**Stand** ist der 01.01.2027. Geplante Gesetze nennt die Ausgabe getrennt. Sie sind nicht eingerechnet.

## Nicht gerechnet

Liegt dein Geld noch in einer eigenen Firma, müsstest du es für den privaten Kauf erst ausschütten. Das verschiebt das Ergebnis stark. Das Programm rechnet diesen Fall nicht und bricht ab. Ebenso fehlen Kirchensteuer, mehrere Eigentümer, der Verkauf der GmbH-Anteile statt der Immobilie und alles, was `pnpm steuern umfang` nennt.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `geldAusEigenerFirma` | Das eigene Geld liegt noch in einer Firma und müsste für den privaten Kauf erst ausgeschüttet werden |
| `keineWohnung` | Büro, Laden, gemischt genutztes Haus, unbebautes Grundstück oder Erbbaurecht statt einer Wohnung oder eines Wohnhauses |
| `gewerblicheVermietung` | Ferienwohnung, tageweise Vermietung oder Vermietung mit Zusatzleistungen wie in einem Hotel |
| `verbilligt` | Miete unter 66 % der ortsüblichen Miete, oder Vermietung an dich selbst oder an Angehörige |
| `andereAbschreibung` | Degressive Abschreibung, Sonderabschreibung (§ 7b EStG), Denkmal, Sanierungsgebiet oder kürzere Nutzungsdauer mit Gutachten |
| `grosseArbeiten` | Umbauten, Ausbauten oder in den ersten drei Jahren Arbeiten, die netto mehr als 15 % des Gebäudes kosten |
| `kaufVonNahestehenden` | Kauf von dir selbst, von deiner Firma oder von Angehörigen |
| `kreditVonNahestehenden` | Kredit von dir, von Angehörigen oder von einer eigenen Firma statt von einer Bank |
| `grundstueckshandel` | Mehrere Käufe und Verkäufe von Immobilien in wenigen Jahren. Das kann ein gewerblicher Grundstückshandel sein |
| `mehrerePersonen` | Mehrere Eigentümer oder mehrere Gesellschafter, auch Ehepaare |
| `vorhandeneVerluste` | Alte Verluste der Holding oder der GmbH, oder eine Organschaft |
| `kirchensteuer` | Kirchensteuer |
| `ausland` | Immobilie, Wohnsitz oder Firma außerhalb Deutschlands, oder ein geplanter Wegzug |

Unter `kuerzung` in `holding` und `eigeneGmbh`. Ein `true` bricht hier nicht ab, es heißt: keine erweiterte Kürzung:

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `andereTaetigkeit` | Die Firma tut noch etwas anderes, als eigene Immobilien und eigenes Kapital zu verwalten, z. B. Beratung, Handel oder bezahlte Arbeit für Tochterfirmen. Auch wenig davon schadet |
| `gewerblicheBeteiligung` | Die Firma ist an einer gewerblichen oder gewerblich geprägten Personengesellschaft beteiligt, z. B. einer GmbH & Co. KG, oder es gibt eine Betriebsaufspaltung |
| `fuerGesellschafterbetrieb` | Ein Teil der Immobilie dient dem Betrieb eines Gesellschafters, auch ein kleiner |
| `andereEinnahmen` | Die Firma vermietet Maschinen oder andere Betriebsvorrichtungen mit, oder hat zu hohe Einnahmen aus Strom (über 20 % der Miete) oder aus anderen Leistungen an Mieter (über 5 % der Miete) |

<!-- fragen:ende -->
