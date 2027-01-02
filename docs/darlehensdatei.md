# Die Darlehensdatei

Eine JSON-Datei je Darlehen. Sie gilt für alle Jahre der Laufzeit, das Steuerjahr steht im Befehl. Fertiges Beispiel: [`beispiel/darlehen-2026.json`](../beispiel/darlehen-2026.json).

```sh
pnpm steuern darlehen <datei> --jahr 2026          # Plan, Zinsen, Steuer, Fremdvergleich
pnpm steuern darlehen <datei> --jahr 2026 --json   # zur Weiterverarbeitung
```

Auch ein geplantes Darlehen lässt sich so durchrechnen: `zahlungen` ist dann `null`, und die Auszahlung darf in der Zukunft liegen. Möglich sind die Jahre 2025 bis 2027.

**Ob ein Zins üblich ist, sagt das Programm nie.** Es nennt die Belege, die man dafür sammelt.

## Grundregeln

- **Beträge** stehen in Anführungszeichen, mit zwei Nachkommastellen und ohne Tausenderpunkt: `"1234,56"`.
- **Prozentsätze** stehen in Anführungszeichen: `"4,5"`.
- **Tage** haben die Form `JJJJ-MM-TT`.
- **Alles Unbekannte bricht ab**, auch ein Tippfehler im Feldnamen. Wo `null` erlaubt ist, muss es dastehen.

## Felder

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-darlehen/1"` |
| `fall` | `"familie"`: zwei Privatpersonen. `"an-gesellschaft"`: Gesellschafter oder nahestehende Person leiht der GmbH oder UG Geld. `"von-gesellschaft"`: Die GmbH oder UG leiht Geld |
| `name`, `geber`, `nehmer` | Name des Darlehens, wer leiht und wer bekommt |
| `zinssatz` | Zins im Jahr, `"0"` ohne Zinsen |
| `zinsmethode` | `"30/360"`: jeder Monat hat 30 Tage. `"act/365"`: echte Tage durch 365. `"act/360"`: echte Tage durch 360 |
| `letzterTagZaehlt` | Der Tag der Auszahlung trägt immer Zinsen. `false`: Der Tag der Rückzahlung trägt keine mehr. `true`: Er zählt mit, passend z. B. bei Auszahlung am 1. und Zahlung am Monatsende |
| `auszahlungen` | Liste mit `datum` und `betrag` |
| `rueckzahlung` | wie vereinbart, siehe unten |
| `zahlungen` | alles, was wirklich geflossen ist, seit Beginn: Liste mit `datum`, `zinsen`, `tilgung`. `[]`, wenn noch nichts gezahlt ist. `null`, wenn nur der Plan gerechnet werden soll |
| `schriftlichAm` | Tag der letzten Unterschrift, ohne schriftlichen Vertrag `null` |
| `sicherheit` | kurze Beschreibung, sonst `null` |
| `vergleichszins` | `satz`, `quelle` und `vom`: was ein Fremder verlangt hätte, mit Beleg. Sonst `null` |
| `nehmerZiehtZinsenAb` | `true`, wenn der Geldnehmer die Zinsen als Ausgabe abzieht, z. B. bei einer vermieteten Wohnung |
| `beherrschung` | `"ja"`, `"nein"` oder `"unklar"`. Nötig, wenn in der Familie die Zinsen abgezogen werden oder eine nahestehende Person der Gesellschaft Geld leiht. Siehe unten |
| `familie` | nur bei `familie`: `unabhaengig` (`true`, wenn beide volljährig und wirtschaftlich unabhängig sind) und `fuerAnschaffung` (`true`, wenn das Geld eine Anschaffung oder Herstellung bezahlt, z. B. eine Wohnung, und dafür sonst ein Kredit bei Fremden nötig gewesen wäre) |
| `gesellschaft` | nur mit Gesellschaft, siehe unten |
| `verzicht` | freiwillig, nur wenn ein Gesellschafter ganz oder teilweise auf das Darlehen an seine Gesellschaft verzichtet hat. Trag den Abschnitt `verzicht` unverändert ein, den `pnpm steuern darlehenskrise` nennt, siehe [Krisendatei](darlehenskrisedatei.md). Dazu müssen unter `zahlungen` die echten Zahlungen stehen. Ein Teil geht nur bei `endfaellig`. Zinsen und Rest rechnet das Programm ab diesem Tag neu |
| `ausschluss` | jede Frage mit `true` oder `false`. Ein `true` bricht ab. Die Fragen stehen [unten](#ausschlussfragen) |

## `rueckzahlung`

| Feld | Bedeutung |
| --- | --- |
| `art` | `"endfaellig"`: alles am Ende. `"gleiche-tilgung"`: immer derselbe Teil, dazu Zinsen. `"gleiche-rate"`: Zinsen und Tilgung zusammen immer gleich |
| `rhythmus` | Abstand der Zahlungen: `"monat"`, `"quartal"`, `"halbjahr"`, `"jahr"`. Nur bei `endfaellig` auch `"ende"`: Zinsen erst mit der Rückzahlung |
| `ersteZahlung` | Tag der ersten Zahlung, auch wenn sie nur aus Zinsen besteht. Fällt bei `rhythmus: "ende"` weg |
| `immerMonatsende` | Nur wenn `ersteZahlung` der letzte Tag eines Monats ist und nicht der 31. `true`: immer am letzten Tag. `false`: immer am selben Tag |
| `ende` | Tag der letzten Zahlung, ohne festes Ende `null` |
| `betrag` | Tilgung oder Rate je Zahlung. Fehlt er, rechnet das Programm ihn aus der Laufzeit. Steht beides da, ist der Rest am Ende fällig |

## `gesellschaft`

| Feld | Bedeutung |
| --- | --- |
| `person` | `"gesellschafter"` oder `"nahestehende-person"`, z. B. Ehepartner oder Kind des Gesellschafters. Hält die Person selbst Anteile, ist sie `gesellschafter` |
| `anteil` | Anteil des Gesellschafters in Prozent, den er selbst hält. Bei einer nahestehenden Person der Anteil des Gesellschafters, dem sie nahesteht. Weichen die Stimmrechte davon ab, kläre den Fall vorher |
| `geschaeftsfuehrer` | `true`, wenn der private Partner des Darlehens die Gesellschaft leitet |
| `zahlungsfaehig` | `"ja"`, `"nein"` oder `"unklar"`, darf fehlen. Konnte die Gesellschaft fällige Zinsen an den vereinbarten Tagen zahlen, und waren sie unstrittig? Wichtig nur, wenn ein Gesellschafter mit mehr als 50 % der Gesellschaft Geld leiht und Zinsen nicht pünktlich kamen. Fehlt die Antwort dann oder ist sie `"unklar"`, nennt das Programm keinen Betrag für die Steuererklärung |

## Was `beherrschung` bedeutet

Nahestehend im Sinn der Steuer auf Zinsen ist nicht jeder Verwandte. Gemeint ist, dass einer im Wesentlichen keine eigene Entscheidung mehr hat, wirtschaftlich oder persönlich, oder dass eine dritte Person beide beherrscht. Das Bundesfinanzministerium nennt als Beispiel den Ehepartner ohne eigenes Geld, der den ganzen Kaufpreis einer vermieteten Wohnung geliehen bekommt (BMF-Schreiben vom 14.05.2025, Rz. 136). Im Zweifel `"unklar"`: Dann zeigt das Programm beide Möglichkeiten.

## So wird gerechnet

- **Zinsen** rechnet das Programm taggenau auf den offenen Betrag und rundet je Kalenderjahr einmal, genau wie der Befehl `holding`. Zinseszins gibt es nicht.
- **Zahlungstag:** Am Wochenende oder an einem bundesweiten Feiertag reicht der nächste Werktag. Der Plan rechnet die Zinsen trotzdem bis zum vereinbarten Tag. Wird wirklich später getilgt, laufen die Zinsen bis zur Zahlung weiter. Ein kleiner Rest bleibt dann als offene Zinsen stehen.
- **Zu früh gezahlt:** Bis zu fünf Tage vor dem Termin dürfen es die Zinsen bis zum Termin sein. Das Programm rechnet sie dann bis zum Termin und nennt den Unterschied. Weil `holding` nur bis zum Tag der Zahlung rechnet, gibt es für dieses Jahr keine Werte für die Holdingdatei. Mehr im Voraus gezahlte Zinsen brechen ab.
- **Steuerjahr beim privaten Geldgeber:** Es zählt der Tag der Zahlung. Regelmäßige Zinsen, die vom 22. Dezember bis 10. Januar fällig sind und gezahlt werden, zählen zu dem Jahr, zu dem sie gehören (§ 11 EStG).
- **Gesellschafter mit mehr als 50 %:** Fällige Zinsen zählen schon am Tag der Fälligkeit, auch wenn sie nicht gezahlt sind. Das gilt, wenn die Gesellschaft zahlen konnte und der Anspruch unstrittig ist (BFH, Urteil vom 17.09.2025, VIII R 30/23). Noch nicht fällige Zinsen zählen nicht.
- **Rückstand** heißt: Am Zahlungstag war bis dahin weniger gezahlt als vereinbart.

## Was in den Jahresabschluss gehört

- **Holdingdatei:** Das Programm nennt `darlehen` und `vorgaenge`, wenn der Gesellschafter alle Anteile hält und die echten Zahlungen eingetragen sind. Bei mehreren Gesellschaftern trägst du das Darlehen selbst ein, mit den Feldern aus der [Holdingdatei](holdingdatei.md#gesellschafter-mehrere-gesellschafter). Gibt es mehrere Darlehen, braucht jedes ein eigenes `konto`. `marktueblich` musst du selbst beantworten.
- **Abschlussdatei:** Bei einem Darlehen an die Gesellschaft nennt es den Eintrag für `darlehen` und die Zinsen für die Buchungsdatei.

<!-- fragen:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/ausschlussfragen.ts -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `rangruecktritt` | Es gibt einen Rangrücktritt, und der Befehl „darlehenskrise“ sagt nicht, dass die Schuld in der Steuerbilanz bleibt. Der Wortlaut entscheidet: Muss die Gesellschaft nur aus künftigen Gewinnen oder Einnahmen zurückzahlen, verschwindet die Schuld aus der Steuerbilanz und erhöht den Gewinn (§ 5 Abs. 2a EStG, BMF-Schreiben vom 08.09.2006). |
| `verzicht` | Jemand verzichtet auf Zinsen oder auf ein Darlehen, auch nur teilweise oder vorübergehend. Nicht gemeint ist ein Gesellschafter, der auf das Darlehen an seine GmbH oder UG verzichtet: Das rechnet der Befehl „darlehenskrise“, und der Eintrag daraus steht hier unter „verzicht“. Den Verzicht auf Zinsen an eine GmbH oder UG rechnet „darlehenskrise“ auch, hier geht er nicht. In der Familie kann es eine Schenkung sein. |
| `ausfall` | Das Geld oder die Zinsen sind ganz oder teilweise verloren oder gefährdet, z. B. durch Zahlungsprobleme oder Insolvenz, oder damit war schon bei der Auszahlung zu rechnen. Den Ausfall eines Darlehens an eine GmbH oder UG rechnet der Befehl „darlehenskrise“. |
| `geaendert` | Der Vertrag wurde nach der ersten Auszahlung geändert, z. B. Zins, Rate oder Laufzeit, oder Zahlungen wurden gestundet. |
| `ohneVertrag` | Es gibt gar keine Vereinbarung, das Geld läuft nur über ein Verrechnungskonto. |
| `gewinnabhaengig` | Zins oder Rückzahlung hängen vom Gewinn ab, oder das Darlehen kann in Anteile getauscht werden, z. B. stille Beteiligung, Wandeldarlehen oder SAFE. Was Wandeldarlehen und SAFE für den Geldgeber bedeuten, rechnet der Befehl „wandeldarlehen“. |
| `andereZinsen` | Der Zins ist nicht fest, es gibt Zinseszins, Gebühren, einen Abschlag bei der Auszahlung oder tilgungsfreie Zeiten mit späteren Raten. |
| `fremdwaehrung` | Das Darlehen lautet auf eine fremde Währung. |
| `ausland` | Jemand der Beteiligten wohnt oder sitzt nicht in Deutschland. |
| `andereBeteiligte` | Auf einer Seite stehen mehrere Personen, eine Personengesellschaft wie GbR oder KG, eine Genossenschaft, eine Stiftung, oder zwei Gesellschaften leihen einander Geld. |
| `betriebsvermoegen` | Der private Geldgeber hält das Darlehen in einem eigenen Betrieb, oder es gehört zu einer Betriebsaufspaltung. |
| `minderjaehrig` | Jemand der Beteiligten ist minderjährig oder steht unter Betreuung. |
| `geschenktesGeld` | Das verliehene Geld hat der Geldgeber vorher vom Geldnehmer oder von dessen Familie geschenkt bekommen. Dann zählt das Darlehen in der Familie oft nicht (BMF-Schreiben vom 23.12.2010, Rn. 10 bis 14). |
| `dritter` | Eine Bank oder ein anderer Dritter ist verbunden, z. B. weil der Geldgeber für einen Kredit Geld anlegt oder bürgt (§ 32d Abs. 2 Nr. 1 Buchst. c EStG). |
| `mittelbar` | Der Gesellschafter hält Anteile an der Gesellschaft auch oder nur über eine andere Gesellschaft oder einen Treuhänder. |
| `anteilGewechselt` | Der Anteil an der Gesellschaft lag im Steuerjahr einmal unter und einmal ab 10 %, oder einmal bis und einmal über 50 %. |
| `keinGeld` | Es wurde kein Geld verliehen, sondern z. B. ein Kaufpreis, ein Erbteil oder ein Gehalt gestundet. |
| `lebenszeit` | Das Darlehen endet mit dem Tod einer Person, oder Geldgeber oder Geldnehmer sind seit der Auszahlung verstorben. |

<!-- fragen:ende -->
