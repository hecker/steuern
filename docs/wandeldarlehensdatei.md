# Die Wandeldarlehensdatei

Du hast einer jungen GmbH oder UG Geld gegeben, das später zu Anteilen werden soll: als Wandeldarlehen (ein Kredit, der in Anteile umgewandelt wird) oder als SAFE (Geld heute, Anteile später, meist ohne Zinsen und Laufzeit). Das Programm rechnet, was Umwandlung, Verkauf oder Ausfall für dich als Geldgeber bedeuten, privat oder über deine Holding.

**Nicht alles ist amtlich geklärt.** Ist offen, ob bei der Umwandlung schon ein Gewinn entsteht oder was ein SAFE steuerlich ist, zeigt das Programm beide Ansichten und entscheidet nicht.

Eine JSON-Datei je Vertrag. Beispiele: [Umwandlung](../beispiel/wandeldarlehen-2026.json), [Verkauf](../beispiel/wandeldarlehen-verkauf-2026.json), [Ausfall bei der Holding](../beispiel/wandeldarlehen-holding-2026.json).

```sh
pnpm steuern wandeldarlehen <datei>          # Folgen für den Geldgeber
pnpm steuern wandeldarlehen <datei> --json   # zur Weiterverarbeitung
```

Möglich sind Ereignisse von 2025 bis 2027. Umwandlung und Verkauf dürfen geplant sein.

Beträge stehen in Anführungszeichen, mit zwei Nachkommastellen und ohne Tausenderpunkt: `"1234,56"`. Tage haben die Form `JJJJ-MM-TT`, Anteile sind Prozent, z. B. `"2,5"`. Unbekannte Felder brechen ab.

## Felder

| Feld | Bedeutung |
| --- | --- |
| `format` | `"steuern-wandeldarlehen/1"` |
| `gesellschaft`, `darlehen` | Namen, bei einer Holding genauso wie in der Holdingdatei |
| `art` | `wandeldarlehen` oder `safe` |
| `gezahltAm`, `gezahlt` | Tag und Höhe der Zahlung, ab 2009. Bei mehreren Zahlungen je Zahlung eine Datei |
| `zinslos` | `true`, wenn der Vertrag gar keine Zinsen vorsieht. Bei einem SAFE weglassen |
| `zinsenOffen` | Zinsen, die bis zu diesem Tag entstanden und nicht gezahlt sind, sonst `"0,00"`. Bei einem SAFE weglassen |
| `ereignis` | `wandlung`, `verkauf` oder `ausfall` |
| `datum` | Tag des Ereignisses. Bei der Umwandlung der Tag, an dem die Kapitalerhöhung im Handelsregister steht. Beim Ausfall der Tag, an dem feststand, dass nichts mehr kommt |
| `geldgeber` | siehe unten |
| `wandlung`, `verkauf`, `ausfall` | der Abschnitt zum Ereignis, siehe unten |
| `ausschluss` | Fragen mit `true` oder `false`, siehe [unten](#ausschlussfragen) |

### `geldgeber`

Immer `name` und `art`:

| `art` | Weitere Felder |
| --- | --- |
| `privat` | `hoechsterAnteil`: höchster direkter Anteil an der Firma in den letzten fünf Jahren vor diesem Tag, `"0"` ohne Anteile. Was erst durch diese Umwandlung dazukommt, zählt hier nicht. `mittelbar`: Hat oder hatte die Person in dieser Zeit auch Anteile über eine andere Firma? |
| `holding` | `hoechsterAnteil`: der höchste Anteil, den sie je hatte, direkt und über andere Firmen zusammen. Bei Verkauf und Ausfall dazu bis 25 % `nahestehend`: Steht sie jemandem nahe, der mehr als 25 % hält oder hielt? |

`gegenbeweis` braucht eine Holding bei Verkauf und Ausfall, wenn sie über 25 % liegt oder `nahestehend` `true` ist. `ja`, `nein` oder `unklar`: Kannst du nachweisen, dass auch ein Fremder das Geld so gegeben oder noch nicht zurückverlangt hätte (§ 8b Abs. 3 Satz 7 KStG)?

### `wandlung`

| Feld | Bedeutung |
| --- | --- |
| `neuerAnteil` | Prozent, die du durch die Umwandlung bekommst |
| `zuzahlung` | was du für die neuen Anteile zusätzlich in Geld gezahlt hast, z. B. den Nennbetrag, sonst `"0,00"` |
| `zinsen` | `gewandelt`: Die offenen Zinsen wurden auch zu Anteilen. `bar`: Sie wurden ausgezahlt. Nur mit offenen Zinsen |
| `zinsenVollWert` | nur mit offenen Zinsen: `true`, wenn die Firma sie an diesem Tag voll hätte zahlen können. `false` bricht ab |
| `wertDerAnteile` | was die neuen Anteile an diesem Tag wert waren, z. B. Zahl der Anteile mal Preis je Anteil in derselben Finanzierungsrunde. `null`, wenn du es nicht weißt. Dann hat die zweite Ansicht keinen Betrag |
| `nachweis` | woher der Wert kommt, sonst `null` |
| `mitAbschlag` | `true`, wenn du wegen Abschlag oder Höchstbewertung mehr Anteile bekommen hast als neue Geldgeber für dasselbe Geld |

### `verkauf`

`preis`: was der Käufer gezahlt hat, mit allem, was er für offene Zinsen zahlt. `kosten`: was der Verkauf gekostet hat, z. B. Notar.

### `ausfall`

`grund` hat dieselben Werte wie in der [Krisendatei](darlehenskrisedatei.md#ausfall). Hat eine Privatperson ab 1 % Anteil und `mittelbar` `false`, gehört auch [`krise`](darlehenskrisedatei.md#krise) hierher.

## So wird gerechnet

- **Umwandlung, Ansicht „Ohne Gewinn“:** Die Anteile kosten das gezahlte Geld, gewandelte Zinsen und die Zuzahlung. Gewinn zählt erst beim Verkauf der Anteile.
- **Umwandlung, Ansicht „Tausch“:** Du gibst eine Forderung und bekommst Anteile. Der Unterschied zwischen ihrem Wert und dem, was du gegeben hast, zählt sofort. Sind beide gleich, gibt es nur ein Ergebnis. Bei einer Privatperson ab 1 % Anteil ist auch offen, ob § 20 oder § 17 EStG gilt.
- **Woher die Ansichten kommen:** Für Wandelanleihen bleibt die Umwandlung bei Privatpersonen ohne Gewinn (§ 20 Abs. 4a Satz 3 EStG). Für eine Holding gilt diese Vorschrift nicht (§ 20 Abs. 8 EStG). Dort spricht für „Ohne Gewinn“, dass der Bundesfinanzhof Wandelanleihe und Aktien als einen Vorgang sieht (I R 37/18). Für „Tausch“ spricht § 6 Abs. 6 EStG: Es zählt der Wert der Forderung. Zum einfachen Vertrag mit einer GmbH haben wir für beide keine amtliche Aussage gefunden.
- **Zinsen:** Werden sie gewandelt, sind sie privat trotzdem Kapitalertrag in diesem Jahr (§ 11 EStG, H 11 „Novation“ EStH).
- **Verkauf, privat unter 1 %:** Preis minus Kosten minus gezahltes Geld ist Gewinn oder Verlust nach § 20 EStG. Ab 1 % oder mit Anteilen über eine andere Firma nennt das Programm keinen Betrag.
- **Ausfall:** dieselben Regeln wie bei jedem Darlehen, siehe [Krisendatei](darlehenskrisedatei.md).
- **Holding:** Ein Gewinn aus der Forderung ist voll zu versteuern. Ein Verlust mindert die Steuer, außer bei mehr als 25 % Anteil ohne Nachweis (§ 8b Abs. 3 KStG). Ob das auch für offene Zinsen gilt, bleibt offen.
- **Zinslos und privat mit Verlust:** kein Betrag nach § 20 EStG. Ob die Aussicht auf Anteile reicht, damit der Verlust zählt, ist nicht amtlich belegt.

## Jahresabschluss der Holding

Am Ende nennt das Programm die Einträge für `vorgaenge` in der [Holdingdatei](holdingdatei.md). Geht das nicht, steht der Grund da. Bei der Umwandlung rechnet der Abschluss nur ohne Gewinn und nennt dazu den Gewinn nach der Ansicht „Tausch“.

Den Abschluss der Firma, die das Geld bekommen hat, macht das Programm mit einer Umwandlung nicht.

<!-- fragen:anfang -->

## Ausschlussfragen

| Feld | `true`, wenn das zutrifft |
| --- | --- |
| `gewinnabhaengig` | Zins oder Rückzahlung hängen vom Gewinn oder Umsatz ab, oder es ist eine stille Beteiligung, ein Genussrecht oder ein partiarisches Darlehen. |
| `wertpapier` | Es geht um eine AG, SE oder Genossenschaft, oder das Recht steckt in einem Wertpapier oder Token, z. B. Wandelanleihe. Dafür gelten andere Regeln (§ 20 Abs. 4a Satz 3 EStG). |
| `teilweise` | Nur ein Teil wurde umgewandelt, verkauft oder ist ausgefallen, oder ein Teil kam schon zurück. |
| `geaendert` | Es gab vorher einen Verzicht, einen Rangrücktritt oder eine Abschreibung, oder der Vertrag wurde wesentlich geändert. |
| `nichtAusgezahlt` | Der Geldgeber hat den Betrag nicht selbst in Geld ausgezahlt, z. B. weil Gehalt oder Rechnung stehen blieb oder er die Forderung gekauft, geerbt oder geschenkt bekommen hat. |
| `andereAnteile` | Die neuen Anteile gehören zu einer anderen Firma als der, die das Geld bekommen hat, oder es gab etwas anderes als neue Anteile, z. B. alte Anteile, Optionen oder Geld. |
| `verkaufBesonders` | Nur beim Verkauf: Der Käufer steht dem Geldgeber nahe, der Preis ist noch nicht ganz bezahlt, hängt von der Zukunft ab oder besteht nicht aus Geld. |
| `betriebsvermoegen` | Der private Geldgeber hält das Geld oder Anteile an der Firma in einem Betrieb. |
| `sicherheit` | Es gibt eine Sicherheit, eine Bürgschaft oder jemanden, der für die Schuld einsteht. |
| `ausland` | Firma oder Geldgeber sitzen oder wohnen nicht in Deutschland. |
| `fremdwaehrung` | Der Betrag lautet auf eine fremde Währung. |
| `andereBeteiligte` | Geldgeber ist eine GbR, KG, Stiftung oder ein Verein, mehrere zusammen oder ein Treuhänder. |
| `anteileUebertragen` | Der Geldgeber hat Anteile an der Firma schon verkauft oder verschenkt, oder er hat sie selbst geschenkt bekommen. |
| `finanzunternehmen` | Die Holding handelt beruflich mit Anteilen oder gehört zu einer Bank (§ 8b Abs. 7 KStG). |

<!-- fragen:ende -->
