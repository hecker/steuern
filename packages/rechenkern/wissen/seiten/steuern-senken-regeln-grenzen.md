---
titel: Weniger oder später Steuern zahlen: Regeln, Bedingungen und Grenzen {{jahr}}
beschreibung: Welche Regeln Steuern senken oder aufschieben, für Selbstständige, Firmen, Familien, Immobilien und Geldanlage, mit Bedingungen, Fallen, Rechtslage und Quelle, Stand {{jahr}}.
thema: wege
---
Diese Übersicht nennt Regeln, sie empfiehlt keine. Viele verschieben die Steuer nur, manche kosten am Ende mehr. Ob eine Regel für dich gilt, hängt von Dingen ab, die hier nicht stehen können.

## Zuerst die Grenze

- **Steuern sparen ist erlaubt.** Allein deshalb ist eine Gestaltung nicht unangemessen, sagt die Finanzverwaltung.
- **Missbrauch zählt nicht.** Wählst du einen unangemessenen Weg, der einen vom Gesetz nicht vorgesehenen Vorteil bringt, und fehlen gewichtige andere Gründe, rechnet das Finanzamt so, als hättest du den normalen Weg gewählt.
- **Nur auf dem Papier zählt auch nicht.** Ein Scheingeschäft hat für die Steuer keine Wirkung. Verträge mit Familie oder eigener Firma müssen vorher klar vereinbart, wie unter Fremden gestaltet und wirklich so gelebt werden.
- **Verschweigen ist strafbar.** Wer falsche oder unvollständige Angaben macht und so Steuern verkürzt, riskiert bis zu {{hinterziehungJahre}} Jahre Haft oder eine Geldstrafe, in besonders schweren Fällen bis zu {{hinterziehungSchwer}} Jahre. Schon der Versuch ist strafbar. Bei Leichtfertigkeit droht ein Bußgeld bis {{leichtfertigHoechstens}}.
- **Fehler musst du berichtigen,** sobald du sie erkennst. Das gilt auch, wenn die Bedingungen für eine Vergünstigung später wegfallen.

{{beleg:aeao42, ao42 (Abs. 1 und 2), ao41 (Abs. 2), esth48 (Fremdvergleich), ao370 (Abs. 1 bis 3), ao378, ao153 (Abs. 1 und 2)}}

### Was du von dir aus melden musst

- **Schenkung und Erbschaft:** in der Regel innerhalb von {{schenkung@2027.anzeigeMonate}} Monaten, auch wenn keine Steuer anfällt. Bei einer Schenkung trifft das beide Seiten, außer ein Gericht oder Notar hat sie beurkundet.
- **Firmen im Ausland:** Betriebe und Anteile an Personengesellschaften, dazu Anteile an Kapitalgesellschaften ab {{auslandAnteil}} oder bei Kosten über {{auslandKosten}}. Für kleine Anteile an börsennotierten Firmen gibt es Ausnahmen.
- **Modelle über die Grenze:** Bestimmte grenzüberschreitende Steuergestaltungen gehen an das Bundeszentralamt für Steuern. Für Modelle nur innerhalb Deutschlands steht in diesen Paragrafen keine solche Pflicht.

{{beleg:erbstg30 (Abs. 1 bis 3), ao138 (Abs. 2), ao138d}}

### Wann du vorher fragen solltest

Eine **verbindliche Auskunft** des Finanzamts gibt es nur für einen Plan, der noch nicht umgesetzt ist. Sie kostet ab einem Gegenstandswert von {{auskunft@2027.gebuehrAbWert}} eine Gebühr, und das Finanzamt soll in {{auskunft@2027.entscheidungMonate}} Monaten entscheiden. Den Antrag bereitet `pnpm steuern auskunft beispiel/auskunft-2027.json` vor, mehr steht [im Ratgeber](/ratgeber/verbindliche-auskunft-kosten).

**Fachliche Beratung** ist vor allem sinnvoll, bevor du zum Notar gehst, eine Firma oder Immobilie überträgst, eine Frist über mehrere Jahre auslöst oder das Ausland beteiligt ist. Und immer, wenn eine alte Erklärung falsch sein könnte: Eine Selbstanzeige schützt nur vor Strafe, wenn sie vollständig ist und rechtzeitig kommt. Ob dein Fall hier geht oder Beratung braucht, zeigt der Fragebogen `pnpm steuern eignung`.

{{beleg:ao89 (Abs. 2 bis 7), ao371 (Abs. 1 und 2)}}

## Was gerade geändert werden soll

Nichts davon war am 2. Januar 2027 beschlossen, soweit wir es finden konnten. Die Gesetze zeigten noch die alten Werte. Prüf den Stand, bevor du dich darauf verlässt.

- **Einkommensteuer, geplant ab 2027:** neuer Tarif mit {{geplantSatz}} ab {{geplantSatzAb}} Einkommen, Pauschsteuer für Minijobs {{geplantMinijob}} statt {{lohn@2027.minijobPauschsteuer}}, Abzug für Handwerker {{geplantHandwerker}} statt {{einkommensteuer@2026.haushaltAnteil}}. Der Entwurf liegt im Bundestag.
- **Krypto, geplant für Käufe ab 2027:** Gewinne sollen auch nach einem Jahr steuerpflichtig sein. Es gibt nur einen Entwurf des Ministeriums.
- **Grunderwerbsteuer, geplant ab 1. Juli 2027:** neue Regeln, wenn Anteile an Firmen mit Immobilien den Besitzer wechseln. Auch das ist nur ein Entwurf des Ministeriums.
- **Firmen schenken und erben:** Das Bundesverfassungsgericht prüft die Befreiung. Ein Urteil haben wir nicht gefunden.

Steht unten bei „Rechtslage“ nichts Geplantes, kennen wir keinen Entwurf dazu. Wir haben nicht jedes Vorhaben geprüft.

{{beleg:estreform (Art. 1, 2 und 7), kryptoentwurf, grestentwurf, bverfg}}

## Selbstständige und kleine Betriebe

### Investitionsabzug und Sonderabschreibung

- **Regel:** Bis {{iabAnteil}} der Kosten einer geplanten Anschaffung lassen sich bis zu {{iabJahre}} Jahre vorher abziehen. Nach dem Kauf sind zusätzlich bis {{sonderAnteil}} möglich, verteilt auf {{sonderJahre}} Jahre.
- **Für wen:** Betriebe bis {{iabGewinn}} Gewinn, für bewegliche Dinge, die fast nur betrieblich genutzt oder vermietet werden. Offen sein dürfen je Betrieb höchstens {{iabHoechstens}}.
- **Kosten und Fallen:** Der Abzug ist nur vorgezogen, später fehlt er. Bis zum Ende des Jahres nach dem Kauf muss das Gerät fast nur betrieblich genutzt oder vermietet sein, sonst wird alles rückgängig gemacht. Auch ohne Kauf ändert das Finanzamt den alten Bescheid. Dann kommen Steuer und oft Zinsen nach.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** Nicht im Programm. Beispiel [im Ratgeber](/ratgeber/investitionsabzugsbetrag-7g).
- **Quelle:** {{beleg:estg7g (Abs. 1 bis 6)}}

### Schneller abschreiben

- **Regel:** Kleine Geräte bis {{umsatzsteuer@2027.gwgGrenzeNetto}} netto, die allein nutzbar sind, zählen im Jahr des Kaufs ganz. Für andere bewegliche Dinge gehen fallende Beträge bis {{fallendHoechstens}} im Jahr, für Elektrofahrzeuge {{elektroErstesJahr}} im ersten Jahr.
- **Für wen:** Betriebe. Fallende Beträge und die Regel für Elektrofahrzeuge gelten nur für Käufe vom 1. Juli 2025 bis 31. Dezember 2027.
- **Kosten und Fallen:** Insgesamt wird nicht mehr abgezogen, nur früher. In Jahren mit wenig Gewinn verpufft der Abzug. Private Nutzung zählt extra.
- **Rechtslage:** Steht so im Gesetz und läuft Ende 2027 aus.
- **Rechnen:** `pnpm steuern euer beispiel/atelier-2025.json` rechnet kleine Geräte und gleiche Beträge, fallende nicht.
- **Quelle:** {{beleg:estg6 (Abs. 2), estg7 (Abs. 2 und 2a)}}

### Forschungszulage

- **Regel:** {{zulageAnteil}} der förderfähigen Kosten, für kleine und mittlere Unternehmen auf Antrag {{zulageKlein}} Prozentpunkte mehr. Ist die Zulage höher als die Steuer, wird der Rest ausgezahlt.
- **Für wen:** Betriebe, die etwas technisch Neues mit unsicherem Ausgang entwickeln. Eine Stelle bescheinigt das vorher oder nachher, danach folgt der Antrag beim Finanzamt.
- **Kosten und Fallen:** Stunden und Kosten brauchen laufende Nachweise. Kosten, die schon anders gefördert werden, zählen nicht doppelt. Der Anspruch verjährt.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** Nicht im Programm. Ablauf und Fristen [im Ratgeber](/ratgeber/forschungszulage-selbststaendige-kleine-firmen).
- **Quelle:** {{beleg:fzulg3, fzulg4 (Abs. 1), fzulg10, fzulg12}}

### Umsatzsteuer erst nach Zahlung

- **Regel:** Auf Antrag wird die Umsatzsteuer fällig, wenn der Kunde zahlt, und nicht schon mit der Leistung (Ist-Versteuerung).
- **Für wen:** Umsatz im Vorjahr höchstens {{umsatzsteuer@2027.grenzeIstVersteuerung}}, freie Berufe für ihre freiberuflichen Umsätze auch darüber.
- **Kosten und Fallen:** Die Steuer wird nicht kleiner, sie kommt nur später. Ohne Genehmigung des Finanzamts gilt die andere Art.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern ustva beispiel/atelier-2026.json --zeitraum 2026-Q1`
- **Quelle:** {{beleg:ustg20}}

### Vorauszahlungen anpassen

- **Regel:** Das Finanzamt kann Vorauszahlungen an die Steuer anpassen, die für das Jahr zu erwarten ist, auch noch bis {{vorauszahlungen@2027.anpassungMonate}} Monate nach Jahresende.
- **Für wen:** Alle, die weniger Gewinn erwarten und das zeigen können.
- **Kosten und Fallen:** Die Jahressteuer bleibt gleich. War die Schätzung zu niedrig, kommt eine Nachzahlung auf einmal. Die Angaben müssen stimmen.
- **Rechtslage:** Steht so im Gesetz. Der geplante Tarif ist in der Rechnung nicht enthalten.
- **Rechnen:** `pnpm steuern vorauszahlungen beispiel/vorauszahlungen-2027.json`, mehr [im Ratgeber](/ratgeber/steuervorauszahlungen-senken-ruecklage).
- **Quelle:** {{beleg:estg37 (Abs. 3)}}

### Verluste in andere Jahre übertragen

- **Regel:** Ein Verlust mindert zuerst das Einkommen der zwei Jahre davor, bis {{ruecktragHoechstens}}, bei gemeinsamer Erklärung bis {{ruecktragZusammen}}. Der Rest geht in spätere Jahre. Einkünfte bis {{vortragSockel}} senkt er dort ganz, den Teil darüber um höchstens {{vortragAnteil}}. Bei Paaren verdoppelt sich die Grenze.
- **Für wen:** Alle mit einem Jahr, das insgesamt mit Verlust endet. Für manche Verluste gelten engere Regeln, z. B. aus Aktien oder Krypto.
- **Kosten und Fallen:** Der Rücktrag lässt sich nur ganz abwählen, nicht zum Teil. Er kann Freibeträge verbrauchen, die sonst ohnehin gegriffen hätten.
- **Rechtslage:** Steht so im Gesetz. Die engere Grenze für Aktienverluste ist verfassungswidrig, gilt aber noch, längstens bis 31. Dezember 2027.
- **Rechnen:** Nicht im Programm.
- **Quelle:** {{beleg:estg10d (Abs. 1 und 2), anlage-kap@2026.bverfg}}

### Angehörige im Betrieb anstellen

- **Regel:** Lohn für echte Arbeit ist eine Betriebsausgabe, auch in der Familie. Bei einem Minijob kann der Betrieb die Lohnsteuer pauschal mit {{lohn@2027.minijobPauschsteuer}} zahlen.
- **Für wen:** Betriebe, in denen Angehörige wirklich mitarbeiten. Vertrag, Aufgaben und Lohn müssen vorher feststehen und wie unter Fremden sein.
- **Kosten und Fallen:** Abgaben, Mindestlohn und Meldungen kommen dazu. Fließt der Lohn nicht oder fehlt die Arbeit, streicht das Finanzamt den Abzug.
- **Rechtslage:** Der Vergleich mit Fremden ist gefestigt, im Einzelfall oft strittig. Geplant, nicht beschlossen: {{geplantMinijob}} Pauschsteuer.
- **Rechnen:** Abgaben und Meldungen für eine Anstellung zeigt `pnpm steuern lohn beispiel/lohn-minijob-2027.json`.
- **Quelle:** {{beleg:esth48 (Fremdvergleich), estg40a (Abs. 2), estreform (Art. 1 Nr. 7)}}

### Betrieb aufgeben oder verkaufen ab {{aufgabe@2026.freibetragAlter}}

- **Regel:** Vom Gewinn aus Verkauf oder Aufgabe bleiben bis {{aufgabe@2026.freibetrag}} frei. Auf Antrag gilt für den Rest ein Satz von {{ermaessigterSatz}} des Durchschnittssatzes, mindestens {{ermaessigtMindestens}}.
- **Für wen:** Ab {{aufgabe@2026.freibetragAlter}} Jahren oder bei dauernder Berufsunfähigkeit, wenn der ganze Betrieb endet oder übergeht.
- **Kosten und Fallen:** Beides gibt es nur einmal im Leben. Über {{aufgabe@2026.freibetragGrenze}} Gewinn schrumpft der Freibetrag. Zieht sich das Ende lange hin, kann die Vergünstigung wegfallen.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern aufgabe beispiel/fotostudio-2026.json --angaben beispiel/aufgabe-2026.json` rechnet den Gewinn und den Freibetrag, den niedrigeren Satz nicht.
- **Quelle:** {{beleg:estg16 (Abs. 3 und 4), estg34 (Abs. 3)}}

## GmbH, UG und Holding

### Anteile in eine Holding einbringen

- **Regel:** Du tauschst deine GmbH-Anteile gegen neue Anteile an deiner Holding, auf Antrag ohne Steuer auf den Wertzuwachs. Verkauft die Holding später, bleiben im Ergebnis 95 % des Gewinns frei.
- **Für wen:** Die Holding hat danach mehr als {{anteilstausch@2027.mehrheit}} der Stimmen. Der Antrag muss rechtzeitig beim Finanzamt sein. Geld neben den neuen Anteilen ist nur begrenzt möglich.
- **Kosten und Fallen:** Verkauft die Holding in den ersten {{anteilstausch@2027.sperrfrist}} Jahren, versteuerst du den alten Wertzuwachs nach: im ersten Jahr ganz, danach je volles Jahr ein Siebtel weniger. Jedes Jahr ist bis 31. Mai ein Nachweis fällig, sonst gelten die Anteile als verkauft. Das Geld liegt danach in der Holding, nicht bei dir.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern anteilstausch beispiel/anteilstausch-2026.json`, mehr [im Ratgeber](/ratgeber/gmbh-anteile-in-holding-einbringen).
- **Quelle:** {{beleg:umwstg21 (Abs. 1 und 2), umwstg22 (Abs. 2 und 3), kstg8b (Abs. 2 und 3)}}

### Gewinn in der Firma lassen

- **Regel:** Die Firma zahlt Körperschaftsteuer, Soli und Gewerbesteuer. Die persönliche Steuer kommt erst, wenn Geld an dich fließt. Die Körperschaftsteuer sinkt von {{aktienvergleich@2027.koerperschaftsteuer2027}} in 2027 jedes Jahr ab 2028 um einen Punkt auf {{aktienvergleich@2027.koerperschaftsteuer2032}} ab 2032.
- **Für wen:** GmbH und UG. Das Geld gehört dann der Firma, nicht dir.
- **Kosten und Fallen:** Bei der Ausschüttung kommen noch einmal Steuern dazu. Private Ausgaben über die Firma gelten als verdeckte Ausschüttung.
- **Rechtslage:** Die Senkung steht schon im Gesetz.
- **Rechnen:** `pnpm steuern auszahlungsvergleich beispiel/auszahlungsvergleich-2027.json` zeigt Gehalt, Ausschüttung und andere Wege nebeneinander.
- **Quelle:** {{beleg:kstg23 (Abs. 1), auszahlungsvergleich@2027.ksth8 (H 8.5)}}

### Ausschüttung nach dem Teileinkünfteverfahren

- **Regel:** Statt {{ausschuettung@2027.kapitalertragsteuer}} auf alles gilt auf Antrag dein persönlicher Satz, aber nur auf 60 % der Ausschüttung. {{ausschuettung@2027.teileinkuenfteSteuerfrei}} bleiben frei, Kosten zählen zu 60 %.
- **Für wen:** Ab {{ausschuettung@2027.teileinkuenfteBeteiligung}} Beteiligung, oder ab {{ausschuettung@2027.teileinkuenfteMitTaetigkeit}}, wenn du durch deine Arbeit für die Firma maßgeblichen Einfluss hast.
- **Kosten und Fallen:** Der Antrag muss spätestens mit der Steuererklärung kommen und gilt auch für die {{ausschuettung@2027.teileinkuenfteFolgejahre}} Jahre danach. Nach einem Widerruf geht er für diese Firma nicht noch einmal. Bei hohem Satz kann mehr Steuer herauskommen.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern ausschuettung beispiel/ausschuettung-2026.json`, mehr [im Ratgeber](/ratgeber/gewinn-aus-gmbh-ausschuetten).
- **Quelle:** {{beleg:estg32d (Abs. 2 Nr. 3), estg3 (Nr. 40)}}

### Eigene Einlagen zurückholen

- **Regel:** Geld, das du über das Stammkapital hinaus eingelegt hast, kann als Rückzahlung ohne Steuer auf Kapitalerträge zurückfließen.
- **Für wen:** Gesellschafter, deren Einlagen das Finanzamt im steuerlichen Einlagekonto festgestellt hat.
- **Kosten und Fallen:** Hat die Firma noch Gewinne, die sie ausschütten könnte, gelten zuerst diese als ausgezahlt. Fehlt die richtige Bescheinigung, ist die Zahlung steuerpflichtig. Die Rückzahlung senkt deine Anschaffungskosten, und was darüber liegt, kann ein Gewinn sein.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern auszahlungsvergleich beispiel/auszahlungsvergleich-2027.json`
- **Quelle:** {{beleg:kstg27 (Abs. 1, 3 und 5), estg20 (Abs. 1 Nr. 1 Satz 3), estg17 (Abs. 4)}}

### Der eigenen Firma Geld leihen

- **Regel:** Die Firma zieht übliche Zinsen als Kosten ab, du versteuerst sie. Die Rückzahlung des Darlehens ist kein Einkommen.
- **Für wen:** Gesellschafter mit klarem Vertrag vor der Zahlung und einem Zins wie unter Fremden.
- **Kosten und Fallen:** Ab {{ausschuettung@2027.zinsenPersoenlicherSatz}} Beteiligung gilt für die Zinsen dein persönlicher Satz statt {{ausschuettung@2027.kapitalertragsteuer}}. Ist der Zins zu hoch, wird daraus eine verdeckte Ausschüttung. In einer Krise kann ein Verzicht Steuern auslösen.
- **Rechtslage:** Die Grundregel steht im Gesetz, der richtige Zins ist oft strittig.
- **Rechnen:** `pnpm steuern darlehen beispiel/darlehen-2026.json --jahr 2026`, mehr [im Ratgeber](/ratgeber/darlehen-an-eigene-gmbh).
- **Quelle:** {{beleg:estg20 (Abs. 1 Nr. 7), estg32d (Abs. 2 Nr. 1), auszahlungsvergleich@2027.ksth8 (H 8.5)}}

### Einzelunternehmen in eine GmbH einbringen

- **Regel:** Geht der ganze Betrieb gegen neue Anteile in eine GmbH, kann sie auf Antrag die alten Buchwerte fortführen. Dann fällt zunächst keine Steuer auf den Wertzuwachs an.
- **Für wen:** Alles Wichtige im Betrieb muss mitgehen. Sind die Schulden höher als das Vermögen, geht es nicht ganz ohne Steuer. Der Antrag muss da sein, bevor die GmbH ihre erste steuerliche Schlussbilanz dafür abgibt.
- **Kosten und Fallen:** Verkaufst du die Anteile in den ersten {{aufgabe@2026.einbringungSperrfristJahre}} Jahren, kommt die Steuer nach: im ersten Jahr ganz, danach je volles Jahr ein Siebtel weniger. Auch hier gelten die Anteile ohne den jährlichen Nachweis als verkauft. Wird ein wichtiger Teil zurückbehalten, gilt die Regel gar nicht.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern einbringung beispiel/einbringung-2027.json`, mehr [auf der Seite dazu](https://github.com/hecker/steuer/blob/main/docs/steuerwissen/einzelunternehmen-in-gmbh-umwandeln-2026.md).
- **Quelle:** {{beleg:umwstg20 (Abs. 1 bis 3), umwstg22 (Abs. 1 und 3), aufgabe@2026.umwste (Rn. 20.06)}}

### Alte Verluste nach einem Einstieg behalten

- **Regel:** Gehen in {{beteiligungswechsel@2027.zeitraum}} Jahren mehr als {{beteiligungswechsel@2027.grenze}} der Anteile an einen Erwerber, sind alte Verluste der GmbH meist weg. Auf Antrag bleiben sie, solange die Firma denselben Geschäftsbetrieb weiterführt.
- **Für wen:** Firmen, die seit ihrer Gründung oder seit mindestens drei Jahren nur diesen Geschäftsbetrieb haben.
- **Kosten und Fallen:** Wird der Betrieb eingestellt, ruht er oder ändert er seinen Zweck, ist der Rest meist verloren. Dasselbe gilt, wenn ein weiterer Geschäftsbetrieb dazukommt oder die Firma Mitunternehmerin wird, z. B. in einer KG. Der Antrag gehört in die Steuererklärung des Jahres.
- **Rechtslage:** Unsicher. Das Bundesverfassungsgericht prüft, ob alle Verluste wegfallen dürfen (2 BvL 19/17, Fassung von 2008). Was noch derselbe Geschäftsbetrieb ist, hängt vom Einzelfall ab.
- **Rechnen:** `pnpm steuern beteiligungswechsel beispiel/beteiligungswechsel-2027.json`, mehr [im Ratgeber](/ratgeber/verlustvortrag-gmbh-gesellschafterwechsel).
- **Quelle:** {{beleg:kstg8c (Abs. 1), kstg8d (Abs. 1 und 2), bverfgVerluste}}

## Familie, Schenken und Erben

### Als Paar gemeinsam erklären

- **Regel:** Ehe- und Lebenspartner können eine gemeinsame Erklärung wählen. Der Tarif behandelt das Einkommen dann so, als hätte jeder die Hälfte.
- **Für wen:** Verheiratete und eingetragene Partner, die in dem Jahr an mindestens einem Tag nicht dauernd getrennt leben und beide in Deutschland steuerpflichtig sind.
- **Kosten und Fallen:** Beide haften für die gemeinsame Steuer. Mit Lohnersatz wie Elterngeld können zwei einzelne Erklärungen günstiger sein. Wählt einer die einzelne, gilt das für beide.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern est beispiel/familie-einkommensteuer-2025.json --anlage beispiel/familie-anlage-n-2025.json --anlage beispiel/atelier-2025.json --anlage beispiel/vermietung-2025.json` rechnet die gemeinsame Erklärung, den Vergleich mit zwei einzelnen nicht.
- **Quelle:** {{beleg:estg2 (Abs. 8), estg26 (Abs. 1 und 2), estg32a (Abs. 5), estg32b (Abs. 1 Nr. 1), ao44 (Abs. 1)}}

### Betreuung und Schulgeld für Kinder

- **Regel:** {{einkommensteuer@2026.betreuungAnteil}} der Betreuungskosten zählen, höchstens {{einkommensteuer@2026.betreuungHoechstens}} je Kind und Jahr. Vom Schulgeld zählen {{einkommensteuer@2026.schulgeldAnteil}}, höchstens {{einkommensteuer@2026.schulgeldHoechstens}}.
- **Für wen:** Betreuung für Kinder unter {{einkommensteuer@2026.betreuungAlter}} im eigenen Haushalt. Schulgeld nur für Schulen mit anerkanntem Abschluss.
- **Kosten und Fallen:** Für die Betreuung braucht es eine Rechnung und eine Zahlung auf das Konto, bar zählt nicht. Essen, Unterricht und Freizeit zählen dort nicht, beim Schulgeld fallen Unterkunft und Essen weg.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern est …`, Felder in der Einkommensteuerdatei.
- **Quelle:** {{beleg:estg10 (Abs. 1 Nr. 5 und 9)}}

### Hilfe im Haushalt und Handwerker

- **Regel:** {{einkommensteuer@2026.haushaltAnteil}} der Arbeitskosten gehen direkt von der Steuer ab: bis {{einkommensteuer@2026.minijobHoechstens}} für einen Minijob, bis {{einkommensteuer@2026.diensteHoechstens}} für Dienste und Pflege, bis {{einkommensteuer@2026.handwerkerHoechstens}} für Handwerker.
- **Für wen:** Alle mit Haushalt in der EU oder im EWR, auch zur Miete.
- **Kosten und Fallen:** Dienste und Handwerker zählen nur mit Rechnung und Überweisung. Material zählt nicht. Ohne Steuer im selben Jahr verfällt der Abzug. Gefördertes wie eine bezuschusste Sanierung zählt nicht.
- **Rechtslage:** Geplant, nicht beschlossen: für Handwerker {{geplantHandwerker}}, höchstens {{geplantHandwerkerHoechstens}}, schon für 2027.
- **Rechnen:** `pnpm steuern est …`, Felder in der Einkommensteuerdatei.
- **Quelle:** {{beleg:estg35a (Abs. 1 bis 5), estreform (Art. 1 Nr. 5)}}

### Schenken mit Freibetrag

- **Regel:** Jeder kann jedem einen Betrag ohne Steuer schenken: {{schenkung@2027.freibetragEhepartner}} unter Ehepartnern, {{schenkung@2027.freibetragKind}} je Elternteil und Kind, {{schenkung@2027.freibetragEnkel}} von Großeltern an Enkel. Nach {{schenkung@2027.zusammenrechnungJahre}} Jahren zählt er neu.
- **Für wen:** Alle. Für weiter entfernte Personen ist der Betrag viel kleiner.
- **Kosten und Fallen:** Das Geld ist wirklich weg. Geschenke und Erbe derselben Person innerhalb der zehn Jahre zählen zusammen. Reicht jemand das Geschenk nach Plan weiter, zählt oft die erste Person als Schenker.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern schenkung beispiel/schenkung-2026.json`, mehr [im Ratgeber](/ratgeber/freibetrag-schenkung-erbschaft).
- **Quelle:** {{beleg:erbstg14 (Abs. 1), erbstg16 (Abs. 1), erbstg30}}

### Immobilie schenken und weiter nutzen

- **Regel:** Behältst du Nießbrauch oder Wohnrecht, mindert dessen Wert die Schenkung. Je jünger du bist, desto höher ist er. Zwischen Eltern und Kindern fällt keine Grunderwerbsteuer an.
- **Für wen:** Eigentümer, die das Haus sicher abgeben und trotzdem bewohnen oder vermieten wollen. Es braucht einen Notar.
- **Kosten und Fallen:** Stirbst du früh, wird der Wert neu gerechnet, und Steuer kommt nach. Das Haus gehört dir dann nicht mehr. Mit Kredit kann ein Teil als Verkauf gelten.
- **Rechtslage:** Steht im Gesetz und im Handbuch der Finanzverwaltung.
- **Rechnen:** `pnpm steuern schenkung beispiel/schenkung-immobilie-2027.json`, mehr [im Ratgeber](/ratgeber/haus-ueberschreiben-niessbrauch).
- **Quelle:** {{beleg:schenkung-immobilie@2027.bewg14 (Abs. 1 und 2), schenkung-immobilie@2027.handbuch7 (R E 7.4), schenkung-immobilie@2027.teilentgelt, grestg3 (Nr. 6)}}

### Familienheim

- **Regel:** Ein Ehepartner kann dem anderen das selbst bewohnte Haus ohne Schenkungsteuer übertragen. Nach einem Todesfall bleibt es für Ehepartner frei, für Kinder bis 200 Quadratmeter.
- **Für wen:** Nur für das Haus oder die Wohnung, in der die Familie lebt. Im Todesfall muss der Verstorbene bis zuletzt dort gewohnt haben, außer zwingende Gründe hinderten ihn. Erben müssen dort selbst wohnen oder unverzüglich einziehen.
- **Kosten und Fallen:** Ziehen Erben in den ersten {{schenkung-immobilie@2027.familienheimJahre}} Jahren ohne zwingenden Grund aus oder verkaufen, fällt die Befreiung rückwirkend ganz weg.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern schenkung …`, Bedingungen [im Ratgeber](/ratgeber/elternhaus-erben-steuerfrei).
- **Quelle:** {{beleg:erbstg13 (Abs. 1 Nr. 4a bis 4c)}}

### Firma verschenken oder vererben

- **Regel:** {{schenkung@2027.abschlagRegel}} des begünstigten Werts bleiben frei, auf Antrag und unter strengeren Bedingungen {{schenkung@2027.abschlagOption}}.
- **Für wen:** Betriebe und GmbH-Anteile über {{schenkung@2027.mindestbeteiligung}}, bis {{schenkung@2027.beguenstigtHoechstens}} begünstigtes Vermögen. Geld und Wertpapiere, die der Betrieb nicht braucht, zählen nur eingeschränkt. Macht solches Vermögen {{schenkung@2027.verwaltungsvermoegenZuViel}} oder mehr aus, entfällt die Befreiung ganz.
- **Kosten und Fallen:** Der neue Inhaber muss die Firma {{schenkung@2027.behaltensfristRegel}} oder {{schenkung@2027.behaltensfristOption}} Jahre behalten und bei mehr als fünf Beschäftigten die Löhne halten. Sonst kommt Steuer nach.
- **Rechtslage:** Unsicher. Das Bundesverfassungsgericht prüft die Regeln.
- **Rechnen:** `pnpm steuern schenkung beispiel/schenkung-firmenanteil-2026.json`, mehr [im Ratgeber](/ratgeber/gmbh-anteile-verschenken-vererben).
- **Quelle:** {{beleg:erbstg13a (Abs. 1, 3, 6 und 10), erbstg13b (Abs. 1 und 2), bverfg}}

### Darlehen in der Familie

- **Regel:** Geld lässt sich leihen statt schenken. Nur ein zu niedriger Zins gilt als Schenkung, nicht das Darlehen selbst.
- **Für wen:** Familien mit schriftlichem Vertrag, festem Plan für die Rückzahlung und Zahlungen, die wirklich fließen.
- **Kosten und Fallen:** Zinsen versteuert, wer sie bekommt. Wird nie zurückgezahlt, kann das Darlehen als Schenkung gelten.
- **Rechtslage:** Gefestigt für den Vergleich mit Fremden. Der Wert des Zinsvorteils ist im Einzelfall strittig.
- **Rechnen:** `pnpm steuern darlehen beispiel/darlehen-familie-2027.json --jahr 2027`, für die Holding eines Kindes `pnpm steuern finanzierungsvergleich beispiel/finanzierungsvergleich-2027.json`.
- **Quelle:** {{beleg:darlehen@2027.bmfAngehoerige, darlehen@2027.erbstg7, darlehen@2027.bewg15}}

## Immobilien

### Privat nach zehn Jahren oder nach eigener Nutzung verkaufen

- **Regel:** Der Gewinn ist frei, wenn zwischen Kauf- und Verkaufsvertrag mehr als {{immobilienverkauf@2027.frist}} Jahre liegen. Vorher auch, wenn du die Immobilie durchgehend selbst bewohnt hast, oder im Jahr des Verkaufs und den zwei Jahren davor.
- **Für wen:** Privatpersonen. Firmen haben diese Frist nicht.
- **Kosten und Fallen:** Ein Tag zu früh macht den ganzen Gewinn steuerpflichtig, auch die frühere Abschreibung. Wer in kurzer Zeit mehrere Objekte verkauft, kann als Händler gelten.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern immobilienverkauf beispiel/immobilienverkauf-2025.json`
- **Quelle:** {{beleg:estg23 (Abs. 1 Satz 1 Nr. 1)}}

### Vermietete Wohnung schneller abschreiben

- **Regel:** Neue Wohnungen dürfen statt mit {{vermietung@2026.afaAb2023}} vom Preis mit {{vermietung@2026.afaDegressiv}} vom Restwert abgeschrieben werden. Dazu gibt es für bestimmte Neubauten bis {{mietwohnungSatz}} im Jahr extra, {{mietwohnungJahre}} Jahre lang.
- **Für wen:** Baubeginn oder Kauf vom 1. Oktober 2023 bis 30. September 2029. Wer kauft, muss die Wohnung bis zum Ende des Jahres übernehmen, in dem sie fertig wird. Die Sonderabschreibung verlangt einen Bauantrag von 2023 bis 30. September 2029, einen hohen Energiestandard mit Siegel und Baukosten bis {{mietwohnungKosten}} je Quadratmeter, von denen höchstens {{mietwohnungHoechstens}} zählen.
- **Kosten und Fallen:** Die Abschreibung fehlt später. Die Sonderabschreibung fällt rückwirkend weg, wenn die Wohnung nicht {{mietwohnungVermietung}} Jahre vermietet ist oder in dieser Zeit steuerfrei verkauft wird.
- **Rechtslage:** Steht so im Gesetz, befristet bis Ende September 2029.
- **Rechnen:** `pnpm steuern anlage-v beispiel/vermietung-2025.json`, ohne Sonderabschreibung.
- **Quelle:** {{beleg:estg7 (Abs. 4 und 5a), estg7b (Abs. 1 bis 4), estdv9a}}

### Vermieten über eine GmbH

- **Regel:** Verwaltet eine GmbH nur eigene Immobilien und eigenes Kapital, fällt auf die Mieten auf Antrag keine Gewerbesteuer an. Es bleibt die Körperschaftsteuer mit Soli.
- **Für wen:** Firmen ohne anderes Geschäft, das ganze Jahr über.
- **Kosten und Fallen:** Schon kleine andere Tätigkeiten können alles kosten. Nutzt ein Gesellschafter die Immobilie auch nur zum Teil für seinen Gewerbebetrieb, gilt die Regel nicht. Der Verkauf ist immer steuerpflichtig, die Auszahlung an dich auch. Der Wechsel von privat in die Firma kann Grunderwerbsteuer und Einkommensteuer auslösen.
- **Rechtslage:** Steht im Gesetz, im Einzelfall oft strittig. Geplant, nicht beschlossen: neue Regeln zur Grunderwerbsteuer.
- **Rechnen:** `pnpm steuern immobilienvergleich beispiel/immobilienvergleich-2027.json`
- **Quelle:** {{beleg:gewstg9 (Nr. 1 Satz 2 bis 5), immobilienvergleich@2027.gewsth9 (R 9.2), grestentwurf}}

## Geldanlage

### Pauschbetrag und niedriger persönlicher Satz

- **Regel:** {{ausschuettung@2027.pauschbetrag}} Kapitalerträge im Jahr bleiben frei, für Paare {{ausschuettung@2027.pauschbetragZusammen}}. Liegt dein persönlicher Satz unter {{ausschuettung@2027.kapitalertragsteuer}}, gilt er auf Antrag auch für Kapitalerträge.
- **Für wen:** Alle mit Zinsen, Dividenden oder Kursgewinnen. Der zweite Teil hilft vor allem bei wenig Einkommen.
- **Kosten und Fallen:** Ohne Auftrag an die Bank behält sie Steuer ein, zurück gibt es sie über die Anlage KAP. Nicht genutzte Beträge verfallen am Jahresende. Der Antrag gilt für alle Kapitalerträge des Jahres.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern anlage-kap beispiel/anlage-kap-2026.json`, den Vergleich mit dem persönlichen Satz macht `est`.
- **Quelle:** {{beleg:estg20 (Abs. 9), estg32d (Abs. 6)}}

### Krypto länger als ein Jahr halten

- **Regel:** Private Gewinne sind frei, wenn zwischen Kauf und Verkauf mehr als {{krypto@2026.haltefrist}} Jahr liegt. Vorher bleiben Gewinne unter {{aktienvergleich@2027.freigrenzeKrypto}} im Jahr frei.
- **Für wen:** Privatpersonen. Für Firmen gilt das nicht.
- **Kosten und Fallen:** Auch ein Tausch in andere Coins ist ein Verkauf. Liegt der Gewinn bei der Grenze oder darüber, zählt er ganz. Ohne Aufzeichnungen lässt sich die Frist nicht zeigen.
- **Rechtslage:** Unsicher für Käufe ab 2027. Geplant, nicht beschlossen: Die Frist soll für sie wegfallen.
- **Rechnen:** `pnpm steuern krypto beispiel/krypto-2026.json --jahr 2026`, mehr [im Ratgeber](/ratgeber/bitcoin-verkaufen-steuer).
- **Quelle:** {{beleg:estg23 (Abs. 1 Satz 1 Nr. 2, Abs. 3), krypto@2026.bmf, kryptoentwurf}}

### Aktien über eine Holding

- **Regel:** Verkauft eine GmbH Aktien mit Gewinn, zählen im Ergebnis nur {{aktienvergleich@2027.nichtAbziehbarVerkauf}} davon für die Steuer.
- **Für wen:** GmbH und UG. Für Banken und ihre Töchter gelten andere Regeln.
- **Kosten und Fallen:** Dividenden unter {{aktienvergleich@2027.streubesitzGrenze}} Beteiligung sind voll steuerpflichtig, Verluste aus Aktien zählen nicht. Die Firma kostet jedes Jahr Geld, und die Ausschüttung an dich wird noch einmal besteuert.
- **Rechtslage:** Steht so im Gesetz.
- **Rechnen:** `pnpm steuern aktienvergleich beispiel/aktienvergleich-2027.json`, mehr [im Ratgeber](/ratgeber/aktien-privat-oder-holding).
- **Quelle:** {{beleg:kstg8b (Abs. 2 bis 5 und 7)}}

### Altersvorsorgedepot

- **Regel:** Zulagen gibt es auf bis zu {{altersvorsorgedepot@2027.foerderhoechstbetrag}} eigene Einzahlung im Jahr. Ist der Abzug bei der Einkommensteuer günstiger, kommt die Differenz dazu. Während der Laufzeit fällt keine Steuer an.
- **Für wen:** Ab 2027 auch viele Selbstständige, ab {{altersvorsorgedepot@2027.mindesteigenbeitrag}} eigener Einzahlung im Jahr.
- **Kosten und Fallen:** Die Auszahlung beginnt frühestens mit {{altersvorsorgedepot@2027.auszahlungFruehestens}} und ist dann voll zu versteuern, soweit sie gefördert war. Wer früher an das Geld geht, zahlt Zulagen und Steuervorteil zurück.
- **Rechtslage:** Steht so im Gesetz, ist aber neu. Es gibt noch kaum Erfahrung.
- **Rechnen:** `pnpm steuern altersvorsorgedepot beispiel/altersvorsorgedepot-2027.json`, mehr [im Ratgeber](/ratgeber/altersvorsorgedepot-2027).
- **Quelle:** {{beleg:altersvorsorgedepot@2027.estg10a, altersvorsorgedepot@2027.estg22, altersvorsorgedepot@2027.estg93}}

## Was hier fehlt

Die Liste ist nicht vollständig. Es fehlen z. B. der Zugewinnausgleich zu Lebzeiten, Stiftungen, Spenden, Denkmäler, energetische Sanierung, der [INVEST-Zuschuss](/ratgeber/invest-zuschuss-wagniskapital) und Regeln für Land- und Forstwirte. Modelle, für die wir keine amtliche Quelle gelesen haben, stehen nicht hier.
