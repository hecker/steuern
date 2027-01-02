# Die Datei für das Haus der Eltern

Ein Haus oder eine Wohnung soll von den Eltern zum Kind. Senkt es die Schenkungsteuer, wenn das Haus statt an das Kind in seine GmbH oder UG geht? Das Programm rechnet fünf Wege mit deinen Annahmen nebeneinander:

1. Schenkung an das Kind
2. Schenkung an das Kind, die Eltern behalten den Nießbrauch (sie bekommen weiter die Miete oder wohnen dort)
3. Verkauf an das Kind
4. Übertragung an die Firma des Kindes, ohne Kaufpreis
5. Übertragung an die Firma des Kindes, mit Kaufpreis

Fertiges Beispiel: [`beispiel/hausuebertragung-2027.json`](../beispiel/hausuebertragung-2027.json).

```sh
pnpm steuern hausuebertragung <datei>
pnpm steuern hausuebertragung <datei> --json   # mit jedem Rechenschritt und allen Quellen
```

**Es ist eine Rechnung mit Annahmen, keine Empfehlung.** Ist das Haus schon übertragen, nimm [`schenkung`](schenkungsdatei.md).

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"900000,00"`, `"42"`. Alles Unbekannte bricht ab.

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-hausuebertragung/1"` |
| `name` | Name für den Vergleich |
| `uebertragungAm` | Tag des Vertrags beim Notar, zurzeit nur im Jahr 2027. Der Übergang ist am selben Tag. |
| `bundesland` | Kürzel des Landes, in dem das Haus steht, z. B. `NW`. Davon hängt die Grunderwerbsteuer ab. |
| `haus.was` | kurze Bezeichnung |
| `haus.marktwert` | Annahme: was ein Fremder zahlen würde, höchstens 10 Millionen € |
| `haus.grundbesitzwert` | Wert des ganzen Hauses für Schenkung- und Grunderwerbsteuer. Den stellt das Finanzamt fest. |
| `haus.grundbesitzwertLaut` | woher der Wert kommt: `bescheid`, `gutachten`, `kaufpreis` oder `erwartet` |
| `haus.gebaeudeanteil` | Annahme: Anteil des Gebäudes am Wert in Prozent, ohne Grund und Boden |
| `haus.fertig` | Jahr, in dem das Gebäude fertig wurde |
| `kauf.vertragAm` | Tag des Kaufvertrags der Eltern. Haben sie geerbt oder geschenkt bekommen: der Kaufvertrag ihres Vorgängers |
| `kauf.kosten` | Kaufpreis mit Nebenkosten, damals |
| `kauf.abgeschrieben` | Abschreibung bis zur Übertragung, zusammen. Nie vermietet: `"0,00"` |
| `nutzung` | jede Nutzung mit erstem Tag (`ab`) und `art`, wie in der [Datei für den Immobilienverkauf](immobilienverkaufsdatei.md), ohne Arbeitszimmer |
| `eltern` | ein oder zwei Einträge: wer im Grundbuch steht |
| `eltern[].geburtstag`, `geschlecht` | `mann` oder `frau`. Davon hängt der Wert des Nießbrauchs ab. |
| `eltern[].anteil` | Teil des Hauses, z. B. `"1/2"`, allein `"1/1"` |
| `eltern[].steuersatz` | Annahme: Steuersatz in Prozent, mit Soli, in einem Jahr, in dem der Gewinn aus dem Haus dazukommt. Er ist meist höher als sonst, gerade bei Rentnern |
| `eltern[].fruehere` | frühere Schenkungen dieses Elternteils an das Kind, wie in der [Schenkungsdatei](schenkungsdatei.md). Ohne: `[]` |
| `kind` | `name` und `steuersatz`, wie bei den Eltern |
| `firma.name`, `firma.hebesatz` | die GmbH oder UG, die dem Kind allein gehört, und der Hebesatz am Sitz |
| `firma.erweiterteKuerzung` | `true`, wenn die Firma nur eigenes Vermögen verwaltet und die Miete deshalb ohne Gewerbesteuer bleibt ([§ 9 Nr. 1 Satz 2 GewStG](https://www.gesetze-im-internet.de/gewstg/__9.html)) |
| `firma.laufendeKosten` | Annahme: was die Firma im Jahr zusätzlich kostet, z. B. Jahresabschluss |
| `kaufpreis` | Preis für die Wege 3 und 5, höchstens der Marktwert |
| `danach.nutzung` | `vermietet` oder `kind-wohnt`. Dass die Eltern weiter dort wohnen, kennt das Programm nicht: Die Steuern durch die Übertragung stimmen dann, die Tabelle zur Miete nicht |
| `danach.miete` | Miete im Jahr. Wohnt das Kind dort: was eine fremde Person zahlen würde |
| `danach.kosten` | Kosten im Jahr, ohne Abschreibung |
| `rueckkauf` | `nachJahren` (1 bis 30) und `marktwert`: Wann und zu welchem Wert das Kind das Haus aus der Firma zurückkauft. Ohne: `null` |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) |

## So rechnet das Programm

**Der erste Satz** sagt, ob der Weg über die Firma die Schenkungsteuer in diesem Fall senkt: ja, nein oder nicht sicher. Verglichen wird Weg 4 mit Weg 1 und Weg 5 mit Weg 3. Der zweite Satz nennt, was an anderer Stelle anfällt.

| | An das Kind | An die Firma des Kindes |
| --- | --- | --- |
| Schenkungsteuer | Wert für das Finanzamt minus Preis und Nießbrauch, vermietet mit 10 % Abschlag ([§ 13d ErbStG](https://www.gesetze-im-internet.de/erbstg_1974/__13d.html)) | Das Kind ist beschenkt, soweit seine Anteile mehr wert werden ([§ 7 Abs. 8 Satz 1 ErbStG](https://www.gesetze-im-internet.de/erbstg_1974/__7.html)). Der Freibetrag des Kindes gilt, der Abschlag nicht. |
| Grunderwerbsteuer | keine ([§ 3 Nr. 6 GrEStG](https://www.gesetze-im-internet.de/grestg_1983/__3.html)) | vom Preis, ohne Preis vom Wert für das Finanzamt ([§ 8 GrEStG](https://www.gesetze-im-internet.de/grestg_1983/__8.html)) |
| Einkommensteuer | Eltern: nur auf den verkauften Teil, in der Zehnjahresfrist und ohne eigene Nutzung ([§ 23 EStG](https://www.gesetze-im-internet.de/estg/__23.html)) | in derselben Frist auf den ganzen Marktwert, auch ohne Preis. Offen ist, ob Eltern oder Kind den geschenkten Teil versteuern ([§ 23 Abs. 1 Satz 5 Nr. 2 EStG](https://www.gesetze-im-internet.de/estg/__23.html)) |
| Miete | Steuersatz des Kindes, beim Nießbrauch der Eltern | Körperschaftsteuer, Soli und vielleicht Gewerbesteuer. Schüttet die Firma aus, kommt die Steuer des Kindes dazu. |

**Warum eine Spanne?** Wie viel mehr die Anteile wert werden, steht erst fest, wenn das Finanzamt die Firma bewertet. Bewertet es sie nach ihrem Vermögen, zählt mindestens der Wert des Hauses für das Finanzamt minus Preis und Grunderwerbsteuer, höchstens der Marktwert minus Preis ([R E 7.5 Abs. 12 ErbStR](https://erbsth.bundesfinanzministerium.de/erbsth/2020/A-ErbStG-ErbStDV-BewG/ErbStG/I-Steuerpflicht/Paragraf-7/inhalt.html)). Das Programm zeigt beide Steuern. „Zusammen, höchstens“ nimmt bei Schenkungsteuer und Einkommensteuer den höheren Betrag. Der Fall, dass die Firma selbst beschenkt ist, steckt nicht darin.

**Schenkungsteuer, Nießbrauch, Zehnjahresfrist und die Steuern der Firma** rechnet es wie die Befehle `schenkung`, `immobilienverkauf` und `immobilienvergleich`. Endet die Zehnjahresfrist am Wochenende oder Feiertag und kommt es darauf an, bricht es ab.

**Rückkauf:** Soll das Haus später wieder dem Kind gehören, muss es die Firma kaufen oder als Gewinn ausschütten. Gerechnet ist der Kauf zum Marktwert: Steuer der Firma auf ihren Gewinn und noch einmal Grunderwerbsteuer.

## Offen

Dazu haben wir keine klare amtliche Aussage gefunden. Das Programm nennt diese Punkte bei jedem Weg, den sie betreffen:

- Ist statt des Kindes die Firma selbst beschenkt? Dann gilt Steuerklasse III mit 20.000 € Freibetrag. Zählt das Geschenk auch nicht als Einlage, zahlt die Firma zusätzlich Körperschaftsteuer und vielleicht Gewerbesteuer ([BFH, I R 50/16](https://openjur.de/u/2298760.html)). Diese Steuern stehen unter „Offen“, entschieden wird das im Einzelfall (R E 7.5 Abs. 10 Satz 5 ErbStR).
- Entfällt die Grunderwerbsteuer ohne Preis, weil das Haus geschenkt ist, wenn die Eltern keine Anteile haben? Gerechnet ist mit Steuer.
- Wer zahlt die Einkommensteuer auf den geschenkten Teil, Eltern oder Kind? Das Programm zeigt beide Beträge.
- Von welchem Wert schreibt die Firma den geschenkten Teil ab? Gerechnet ist der niedrigere.

Mehr Sicherheit vor dem Vertrag gibt eine [verbindliche Auskunft](auskunftsdatei.md) des Finanzamts.

## Nicht gerechnet

- Wohnrecht der Eltern. Für eine Schenkung an das Kind kann es der Befehl [`schenkung`](schenkungsdatei.md) rechnen.
- Notar, Grundbuch, Gutachten, Beratung und die Gründung der Firma
- Kredit für den Kaufpreis und Zinsen
- Erbschaftsteuer, wenn die Eltern das Haus behalten. Dass ein Kind das Haus der Eltern unter Bedingungen steuerfrei erbt, steht als Text dabei.
- Kirchensteuer

Alle Fälle zeigt `pnpm steuern umfang --thema hausuebertragung`.

Alle Fundstellen mit Prüfdatum stehen in [`wissen/2027/hausuebertragung.json`](../packages/rechenkern/wissen/2027/hausuebertragung.json).

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `andereGesellschafter` | Die Firma gehört nicht dem Kind allein, z. B. weil ein Elternteil, ein Geschwister oder eine Holding Anteile hat |
| `minderjaehrig` | Das Kind ist minderjährig |
| `kredit` | Auf dem Haus liegt ein Kredit, den Kind oder Firma übernehmen sollen, oder der Kaufpreis wird gestundet, in Raten, als Rente oder Darlehen gezahlt |
| `gegenleistung` | Außer dem Kaufpreis oder dem Nießbrauch ist etwas vereinbart, z. B. Pflege, ein Wohnrecht oder Geld an Geschwister |
| `weitergabe` | Das Kind muss das Haus oder einen Teil davon weitergeben, oder es soll es gleich nach der Schenkung in die Firma legen |
| `gemischt` | Das Haus wird zugleich verschieden genutzt, z. B. eine Wohnung selbst und eine vermietet, oder es dient auch einem Betrieb, einer Praxis oder kurzer Vermietung an Gäste |
| `besonderesGrundstueck` | Es geht um ein unbebautes Grundstück, ein Erbbaurecht, einen Bauernhof oder eine Immobilie im Ausland |
| `betriebsvermoegen` | Das Haus gehört zu einem Betrieb der Eltern oder wurde früher aus einem Betrieb entnommen |
| `verschiedenGekauft` | Die Eltern haben ihre Teile zu verschiedenen Zeiten oder teils gekauft und teils geschenkt bekommen oder geerbt |
| `besondereAbschreibung` | Für das Haus gab es andere Abschreibung als die gleichbleibende, z. B. degressiv, Denkmal oder Sonderabschreibung |
| `andereVerkaeufe` | Ein Elternteil verkauft im selben Jahr noch etwas privat innerhalb der Haltefrist, z. B. Krypto oder eine andere Immobilie, oder hat daraus alte Verluste |
| `grundstueckshandel` | Ein Elternteil hat mit diesem Haus mehr als drei Immobilien in fünf Jahren verkauft oder in Firmen gelegt |
| `ausland` | Jemand von euch wohnt im Ausland, oder die Firma hat dort Sitz oder Leitung |
| `firmaVerluste` | Die Firma hat Verluste, mehr Schulden als Vermögen, ein Geschäftsjahr, das nicht das Kalenderjahr ist, oder gehört zu einer Organschaft |
| `steuerUebernommen` | Die Eltern wollen die Schenkungsteuer oder die Grunderwerbsteuer zahlen |

<!-- fragen:ende -->
