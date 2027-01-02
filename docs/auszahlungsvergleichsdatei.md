# Die Datei für den Auszahlungsvergleich

Wie kommt Geld aus der eigenen GmbH oder UG bei dir privat an? Das Programm nimmt denselben Teil vom Gewinn und rechnet ihn auf jedem Weg durch. Fertiges Beispiel: [`beispiel/auszahlungsvergleich-2027.json`](../beispiel/auszahlungsvergleich-2027.json).

```sh
pnpm steuern auszahlungsvergleich <datei>
pnpm steuern auszahlungsvergleich <datei> --json   # mit Rechenweg je Zeile
```

**Es ist eine Rechnung mit deinen Annahmen, keine Empfehlung.** Die Reihenfolge der Wege ist immer gleich und keine Wertung.

## Felder

Beträge und Prozentsätze stehen in Anführungszeichen: `"60000,00"`, `"2,9"`. Alles Unbekannte bricht ab.

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-auszahlungsvergleich/1"` |
| `name` | Name der Person |
| `jahr` | zurzeit nur `2027` |
| `betrag` | Teil vom Gewinn der Firma vor Steuern, der für dich gedacht ist |
| `firma.rechtsform` | `"gmbh"` oder `"ug"` |
| `firma.stammkapital` | Stammkapital laut Vertrag |
| `firma.hebesatz` | Hebesatz der Gewerbesteuer am Sitz, mindestens 280 |
| `firma.gewinn` | erwarteter Gewinn des ganzen Jahres vor Steuern. Gehälter an andere sind abgezogen, was hier verglichen wird, noch nicht. |
| `firma.anteil` | dein Anteil in Prozent, mindestens 1, auch wenn ihn deine Holding hält |
| `firma.inhaber` | `"ich"` oder `"meine-holding"` |
| `firma.kapitalruecklage` | Kapitalrücklage der ganzen Firma, sonst `"0,00"` |
| `firma.einlagekonto` | steuerliches Einlagekonto der ganzen Firma am Ende des Vorjahres, aus dem Bescheid |
| `firma.ausschuettbarerGewinn` | ausschüttbarer Gewinn im Sinn von § 27 Abs. 1 Satz 5 KStG am Ende des Vorjahres, aus der Steuererklärung der Firma. Unter null: `"0,00"` |
| `person.zusammenveranlagung` | gemeinsame Steuererklärung mit dem Ehepartner |
| `person.zuVersteuerndesEinkommen` | zu versteuerndes Einkommen ohne alles, was hier verglichen wird, bei Paaren zusammen. Freibeträge für Kinder noch nicht abziehen, auch wenn der Steuerbescheid sie abzieht. |
| `person.freierPauschbetrag` | Teil des Sparer-Pauschbetrags, den nichts anderes verbraucht |
| `person.kinder` | je Kind mit Kindergeld für das ganze Jahr ein Eintrag `{ "freibetraege": "voll" }` oder `"halb"`, das älteste zuerst, sonst `[]`. `"voll"`: Kind von euch beiden bei gemeinsamer Steuererklärung, oder der andere Elternteil ist gestorben. Sonst `"halb"`. |
| `person.andererLohn` | Wer bekommt schon anderen Lohn? `"nein"`, `"ich"`, bei gemeinsamer Steuererklärung auch `"ehepartner"` oder `"beide"`. Der Arbeitnehmer-Pauschbetrag gilt je Person: Nur dein eigener anderer Lohn verbraucht deinen. |
| `person.taetigMitEinfluss` | Du arbeitest für die Firma und hast dort maßgeblichen Einfluss. |
| `person.anschaffungskosten` | was deine Anteile gekostet haben, mit allen Einlagen |
| `person.darlehenAnFirma` | was die Firma dir aus einem Darlehen noch schuldet |
| `gehalt.weitereGehaelter` | Gehälter je Monat an andere Gesellschafter in der Geschäftsführung, zusammen |
| `gehalt.sperrminoritaet` | Kannst du laut Gesellschaftsvertrag Beschlüsse verhindern? `"keine"`, `"teilweise"` oder `"umfassend"` |
| `gehalt.status` | `"nach-anteil"`, oder nach dem Bescheid der Deutschen Rentenversicherung Bund `"festgestellt-pflichtig"` oder `"festgestellt-frei"` |
| `gehalt.befreiung181` | nur bei 100 % in eigener Hand: Steht die Befreiung von § 181 BGB in Satzung und Handelsregister? |
| `gehalt.versicherung` | `null` ohne Versicherungspflicht, sonst die Felder unten |
| `zinssatz` | Annahme: Zins im Jahr für ein Darlehen der Firma an dich |
| `holding` | `null`, oder `rechtsform`, `stammkapital`, `hebesatz`, `laufendeKosten` je Jahr und `gibtEsSchon`. Sie gehört dir allein. |
| `mischungen` | Liste mit `monatsgehalt`. Der Rest wird ausgeschüttet. Ohne Mischung `[]` |
| `ausschluss` | Fragen mit `true` oder `false`. Bei `true` bricht das Programm ab. Die Fragen stehen [unten](#ausschlussfragen) |

Bei Versicherungspflicht braucht `gehalt.versicherung`: `zusatzbeitrag` deiner Krankenkasse in Prozent, `kinderlosZuschlag` (keine Kinder und mindestens 23 Jahre alt), `kinderUnter25` (Zahl deiner Kinder unter 25, auch ohne Kindergeld), `sachsen` (Arbeitsort), `gesetzlichKrankenversichert` und `weitereAnstellung`.

## So rechnet das Programm

In jeder Zeile ergeben Steuern, Sozialabgaben, Kosten der Holding, was in Firma oder Holding bleibt und was privat ankommt zusammen den `betrag`.

| Weg | Rechnung |
| --- | --- |
| Gehalt | höchstes festes Monatsgehalt, das mit dem Anteil der Firma an den Sozialabgaben in den Betrag passt. Die Firma zahlt darauf keine Gewinnsteuern. |
| Ausschüttung | erst die Steuern der Firma, bei der UG die gesetzliche Rücklage, dann 25 % und Soli, der persönliche Steuersatz oder das Teileinkünfteverfahren |
| Rückzahlung von eingelegtem Geld | nach den Steuern der Firma, höchstens dein Teil der Kapitalrücklage. Ausschüttbarer Gewinn vom Vorjahresende zählt zuerst und kostet 25 % und Soli. |
| Rückzahlung deines Darlehens | nach den Steuern der Firma, höchstens was sie dir schuldet, ohne Steuer |
| Darlehen der Firma an dich | nach den Steuern der Firma. Das ganze Geld bleibt Schuld. |
| Holding | Ausschüttung an die Holding, ihre Steuern und Kosten, danach die zweite Ausschüttung an dich |
| Mischung | erst das Gehalt, der Rest als Ausschüttung an dich oder, wenn sie die Anteile hält, an die Holding |

**Ab wann kippt es?** Das Programm rechnet Gehalt, Ausschüttung und deine Mischungen mit anderem Betrag neu, bis zum ganzen Gewinn der Firma, auf 100 € genau. Ein Stück unter 1.000 €, auf dem ein anderer Weg etwas mehr lässt, steht nicht als eigene Grenze da. Gemessen wird nur am Geld auf deinem Konto. Was das Gehalt für Rente und Versicherung bringt, zählt nicht mit. Wege, die so nicht gehen, fallen weg. Bei einer UG sucht es keine Grenze, weil ein Viertel als Rücklage in der Firma bleibt.

**Deine Steuer** ist der Unterschied zwischen deiner Einkommensteuer mit und ohne diesen Weg. Lohnsteuer und Kapitalertragsteuer, die die Firma einbehält, sind Vorauszahlungen darauf.

**Kinder:** Auf jedem Weg prüft das Programm neu, ob Kindergeld oder Freibetrag mehr bringt, für jedes Kind einzeln ([§ 31 EStG](https://www.gesetze-im-internet.de/estg/__31.html)). Für den Soli zählen die Freibeträge immer. Ab dem zweiten Kind unter 25 sinkt dein Beitrag zur Pflegeversicherung.

**Kosten der Holding:** Gibt es die Holding schon, hast du ihre laufenden Kosten auf jedem Weg. Dann sind sie überall abgezogen. Kommt bei ihr nichts an, zahlst du sie aus eigenem Geld. Ist sie nur geplant, stehen die Kosten allein bei den Wegen über sie, und die Gründung fehlt.

**Steuern der Firma** sind der Unterschied für den letzten Teil ihres Gewinns. Körperschaftsteuer und Messbetrag werden auf volle Euro abgerundet, der Gewerbeertrag auf volle 100 €.

**Sozialabgaben** rechnet das Programm je Monat mit den Sätzen und Grenzen für 2027: Kranken- und Pflegeversicherung bis 6.375 €, Renten- und Arbeitslosenversicherung bis 8.850 €. Jeder Anteil wird für sich gerundet ([§ 2 BVV](https://www.gesetze-im-internet.de/beitrvv/__2.html)). Das ist eine Vorschau und keine Lohnabrechnung.

**Ein Stern** heißt: Der Weg geht so nicht oder ist nicht gerechnet. Der Grund steht dabei. Manche Zeilen zeigen trotzdem Zahlen, z. B. der Weg über die Holding, solange dir die Anteile noch selbst gehören.

## Nicht gerechnet

Eigene Kosten für Kranken- und Altersvorsorge ohne Versicherungspflicht, der Wert späterer Renten, Umlagen und Berufsgenossenschaft, Kirchensteuer, Geld, das schon versteuert in Firma oder Holding liegt, und alles, was `pnpm steuern umfang` nennt. Ob Gehalt oder Zins angemessen sind, entscheidet das Finanzamt.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `kirchensteuer` | Du oder dein Ehepartner zahlen Kirchensteuer. |
| `kindSonderfall` | Für ein Kind gibt es nicht das ganze Jahr Kindergeld, es lebt im Ausland, oder Freibeträge für Kinder wurden zwischen den Eltern übertragen. |
| `andereKapitalertraege` | Es gibt noch andere Zinsen, Dividenden oder Gewinne aus Geldanlagen, die über dem Sparer-Pauschbetrag liegen. Ein Antrag auf den persönlichen Steuersatz gilt für alle zusammen. |
| `lohnersatz` | Es gibt Elterngeld, Arbeitslosengeld, Krankengeld oder ähnliches, eine Abfindung oder andere Einkünfte mit besonderem Steuersatz. |
| `verluste` | Du, die Firma oder die Holding haben Verluste aus früheren Jahren. |
| `ausland` | Du, die Firma oder die Holding wohnen oder sitzen nicht in Deutschland, oder ein Umzug ist geplant. |
| `zahlungsprobleme` | Nach der Auszahlung kann die Gesellschaft in den nächsten 24 Monaten vielleicht nicht alles bezahlen, oder sie ist vielleicht überschuldet. Dann darf sie nicht einfach ausschütten, und die Geschäftsführung haftet. |
| `stammkapitalFehlt` | Das Vermögen der Firma deckt nach Abzug der Schulden das Stammkapital nicht, oder es ist nicht voll eingezahlt. Dann ist fast jede Zahlung an Gesellschafter verboten (§ 30 Abs. 1 GmbHG). |
| `nichtNachAnteilen` | Die Gesellschafter bekommen nicht genau so viel, wie ihrem Anteil am Stammkapital entspricht, oder die Gesellschaft hält eigene Anteile. |
| `besondereStimmrechte` | Die Stimmen richten sich nicht nach den Anteilen, oder es gibt Treuhand, Vollmachten, Absprachen über Stimmen oder ein Vetorecht außerhalb des Gesellschaftsvertrags. |
| `mehrAlsFestesGehalt` | Es gibt mehr als einen festen, jeden Monat gleichen Betrag: z. B. Weihnachtsgeld, Provision, Tantieme, Pension, Firmenwagen, Zuschläge oder bezahlte Überstunden. Nur den Wert eines Firmenwagens rechnet der Befehl „firmenwagen“. |
| `studiumOderRente` | Die Person studiert oder bekommt eine Rente oder Pension. Dann gelten über der Minijob-Grenze andere Beiträge. |
| `betrieb` | Die Anteile gehören zu einem eigenen Betrieb, oder die Firma nutzt etwas Wichtiges, das dir gehört, z. B. Räume (Betriebsaufspaltung). |
| `andererGewinn` | Das Geschäftsjahr ist nicht das Kalenderjahr, es gibt einen Gewinnabführungsvertrag, oder Körperschaftsteuer und Gewerbesteuer gehen von verschiedenen Gewinnen aus, z. B. wegen hoher Zinsen, Mieten oder eigener Beteiligungen der Firma. |
| `holdingMitAnderem` | Die Holding hat andere Einnahmen, gehört nicht allein dir, oder ist eine Bank oder ein Finanzdienstleister. |

<!-- fragen:ende -->
