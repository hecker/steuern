# Wissen: Holding-GmbH und Holding-UG, 2025 und 2026

Alles geprüft am **31.12.2026**, wenn nichts anderes dabeisteht. Gemeint ist eine Gesellschaft im Inland, deren Geschäftsjahr das Kalenderjahr ist. Die Zahlen stehen mit Fundstelle auch als JSON in [`packages/rechenkern/wissen`](../../packages/rechenkern/wissen/README.md). `"status": "offen"` heißt: nicht geklärt, damit darf nichts gerechnet werden.

Für beide Jahre gelten dieselben Steuersätze. Unterschiedlich sind nur die Fristen und das Datenformat der E-Bilanz.

## 1. Buchführung und Jahresabschluss

- **Buchführung:** Jede GmbH und UG muss doppelt buchen und eine Bilanz mit Gewinn- und Verlustrechnung (GuV) aufstellen, auch ohne Umsatz ([§ 13 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__13.html), [§ 238](https://www.gesetze-im-internet.de/hgb/__238.html) und [§ 242 HGB](https://www.gesetze-im-internet.de/hgb/__242.html)). Die Befreiung für Kleine gilt nur für Einzelkaufleute ([§ 241a HGB](https://www.gesetze-im-internet.de/hgb/__241a.html)). Eine Einnahmenüberschussrechnung reicht nicht.
- **Klein** ist, wer zwei der drei Grenzen einhält: 7,5 Mio. € Bilanzsumme, 15 Mio. € Umsatz, 50 Arbeitnehmer ([§ 267 HGB](https://www.gesetze-im-internet.de/hgb/__267.html)).
- **Kleinst** wäre: 450.000 €, 900.000 €, 10 Arbeitnehmer. **Achtung: Eine reine Beteiligungsholding ist nie Kleinstgesellschaft**, egal wie klein sie ist ([§ 267a Abs. 3 Nr. 3 HGB](https://www.gesetze-im-internet.de/hgb/__267a.html)). Rein heißt: Sie kauft, hält und verkauft nur Beteiligungen und greift nicht in deren Verwaltung ein. Stimmrechte als Gesellschafter auszuüben zählt nicht als Eingriff. Wer daneben berät oder managt, muss den Einzelfall prüfen.
- **Folge für die reine Holding:** Sie braucht einen Anhang, darf die Bilanz nicht nur hinterlegen und nicht die Kurz-GuV für Kleinstgesellschaften nutzen. Bleiben die Erleichterungen für Kleine: kein Lagebericht, verkürzte Bilanz ([§ 264](https://www.gesetze-im-internet.de/hgb/__264.html), [§ 266 HGB](https://www.gesetze-im-internet.de/hgb/__266.html)), kürzerer Anhang ([§ 288 HGB](https://www.gesetze-im-internet.de/hgb/__288.html)).
- **Beteiligungen** stehen mit dem Kaufpreis samt Nebenkosten in der Bilanz ([§ 255 HGB](https://www.gesetze-im-internet.de/hgb/__255.html)). Ist der Wert voraussichtlich dauerhaft gesunken, muss abgeschrieben werden. Bei vorübergehender Minderung darf man. Steigt der Wert wieder, wird bis höchstens zum Kaufpreis zugeschrieben ([§ 253 Abs. 3 und 5 HGB](https://www.gesetze-im-internet.de/hgb/__253.html)).
- **Mehrheit der Stimmrechte:** Dann ist die Beteiligung ein „verbundenes Unternehmen“ und steht in der Bilanz in einem eigenen Posten ([§ 266 Abs. 2](https://www.gesetze-im-internet.de/hgb/__266.html), [§ 271 Abs. 2](https://www.gesetze-im-internet.de/hgb/__271.html), [§ 290 Abs. 2 Nr. 1 HGB](https://www.gesetze-im-internet.de/hgb/__290.html)). Genau 50 % reichen dafür nicht.
- **Einlage noch nicht ganz gezahlt:** Schuldet die Holding einer Beteiligung noch Geld auf die Stammeinlage, hängt es davon ab, ob die Gesellschaft es schon eingefordert hat ([§ 46 Nr. 2 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__46.html)). *Im Werkzeug:* Eingefordertes steht als Schuld und im Buchwert ([§ 246](https://www.gesetze-im-internet.de/hgb/__246.html), [§ 266 Abs. 3 C. 6 und 7 HGB](https://www.gesetze-im-internet.de/hgb/__266.html)). Nicht Eingefordertes steht nicht in der Bilanz. Es gehört als sonstige finanzielle Verpflichtung in den Anhang, wenn es für die Finanzlage wichtig ist ([§ 285 Nr. 3a HGB](https://www.gesetze-im-internet.de/hgb/__285.html)). Auch kleine Gesellschaften sind davon nicht befreit ([§ 288 Abs. 1 HGB](https://www.gesetze-im-internet.de/hgb/__288.html)).
- **Darlehen vom und an den Gesellschafter** werden gesondert gezeigt ([§ 42 Abs. 3 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__42.html)). Kredite an die Geschäftsführung gehören in den Anhang ([§ 285 Nr. 9 Buchst. c HGB](https://www.gesetze-im-internet.de/hgb/__285.html)) und dürfen nicht aus dem Vermögen kommen, das das Stammkapital deckt ([§ 43a GmbHG](https://www.gesetze-im-internet.de/gmbhg/__43a.html)).
- **Nur UG unter 25.000 € Stammkapital:** Ein Viertel des Jahresüberschusses, vorher gemindert um den Verlustvortrag, muss in eine gesetzliche Rücklage ([§ 5a Abs. 3 und 5 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__5a.html)).
- **Feststellung:** Der Gesellschafter beschließt über den Abschluss und den Gewinn ([§ 42a](https://www.gesetze-im-internet.de/gmbhg/__42a.html), [§ 46 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__46.html)). Wer allein ist, schreibt den Beschluss unverzüglich auf und unterschreibt ihn ([§ 48 Abs. 3 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__48.html)).
- **Offenlegung** beim [Unternehmensregister](https://www.unternehmensregister.de/), nicht mehr beim Bundesanzeiger. Eine kleine Gesellschaft reicht Bilanz und Anhang ein, keine GuV ([§ 325](https://www.gesetze-im-internet.de/hgb/__325.html), [§ 326 HGB](https://www.gesetze-im-internet.de/hgb/__326.html)), mit dem Datum der Feststellung ([§ 328 Abs. 1a HGB](https://www.gesetze-im-internet.de/hgb/__328.html)). Gebühr: 25 € ([JVKostG, Nr. 1421](https://www.gesetze-im-internet.de/jvkostg/anlage.html)).
- **Zu spät offengelegt:** Das Bundesamt für Justiz droht ein Ordnungsgeld von 2.500 bis 25.000 € an und setzt sechs Wochen Nachfrist. Wer danach, aber vor der Entscheidung nachholt, zahlt als kleine Gesellschaft 1.000 €, bei geringer Überschreitung weniger ([§ 335 HGB](https://www.gesetze-im-internet.de/hgb/__335.html)).
- **Aufbewahren:** Bücher und Abschlüsse 10 Jahre, Belege 8, Briefe 6 ([§ 257 HGB](https://www.gesetze-im-internet.de/hgb/__257.html)).

## 2. E-Bilanz

- Bilanz und GuV gehen als Datensatz an das Finanzamt ([§ 5b EStG](https://www.gesetze-im-internet.de/estg/__5b.html)). Seit dem Geschäftsjahr 2025 gehören alle Konten mit ihren Salden dazu ([§ 52 Abs. 11 EStG](https://www.gesetze-im-internet.de/estg/__52.html)).
- Datenformat („Taxonomie“): 2025 Version 6.8, erlaubt ist auch 6.9. 2026 Version 6.9 ([Übersicht](https://www.esteuer.de/download/taxonomie/Uebersicht_Taxonomie-Versionen_2026.pdf)).
- **„Mein ELSTER“ kann keine E-Bilanz annehmen**, auch nicht als Upload. Man braucht ein Programm mit der ELSTER-Schnittstelle ERiC ([FAQ der Finanzverwaltung, Januar 2026, S. 22 f.](https://www.esteuer.de/download/taxonomie/FAQ_Version_2026-01.pdf)). Die Erklärungen zu Körperschaft- und Gewerbesteuer gehen dagegen [in „Mein ELSTER“](https://www.elster.de/eportal/formulare-leistungen/alleformulare).

## 3. Körperschaftsteuer und Soli

- **15 %** auf das Einkommen, 2028 bis 2032 sinkt der Satz schrittweise auf 10 % ([§ 23 KStG](https://www.gesetze-im-internet.de/kstg_1977/__23.html)). Dazu **5,5 % Soli** auf die Steuer, ohne Freigrenze ([§ 3](https://www.gesetze-im-internet.de/solzg_1995/__3.html), [§ 4 SolzG](https://www.gesetze-im-internet.de/solzg_1995/__4.html)).
- Körperschaftsteuer, Soli und Gewerbesteuer mindern den Gewinn in der Bilanz, aber nicht das steuerliche Einkommen ([§ 10 Nr. 2 KStG](https://www.gesetze-im-internet.de/kstg_1977/__10.html), [§ 4 Abs. 5b EStG](https://www.gesetze-im-internet.de/estg/__4.html)).

### Was § 8b KStG aus Beteiligungen macht

| Vorgang | Körperschaftsteuer | Gewerbesteuer |
|---|---|---|
| Dividende, unter 10 % am 1. Januar | voll steuerpflichtig | voll steuerpflichtig |
| Dividende, 10 % bis unter 15 % | 5 % steuerpflichtig | **voll**: der freie Teil kommt wieder hinzu |
| Dividende, ab 15 % am 1. Januar | 5 % steuerpflichtig | 5 % steuerpflichtig |
| Verkauf mit Gewinn, jede Beteiligungshöhe | 5 % des Gewinns nach Verkaufskosten | ebenso |
| Verkauf mit Verlust, Abschreibung | nicht abziehbar | ebenso |

Quellen: [§ 8b KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html), [§ 8 Nr. 5](https://www.gesetze-im-internet.de/gewstg/__8.html) und [§ 9 Nr. 2a GewStG](https://www.gesetze-im-internet.de/gewstg/__9.html), [Körperschaftsteuer-Handbuch, H 8b](https://ksth.bundesfinanzministerium.de/ksth/2022/A-Koerperschaftsteuergesetz/II-Einkommen/1-Allgemeine-Vorschriften/Paragraf-8b/inhalt.html).

- **Stichtag:** Für die 10 % zählt der Jahresbeginn. Wer im Jahr mindestens 10 % auf einmal kauft, wird so behandelt, als hätte er sie schon am 1. Januar gehabt (§ 8b Abs. 4 Satz 6). Bei den 15 % der Gewerbesteuer gibt es das nicht.
- **Darlehen:** Zinsen sind voll steuerpflichtig. Fällt ein Darlehen aus, ist der Verlust nicht abziehbar, wenn die Holding zu mehr als 25 % beteiligt ist oder war. Ausnahme: Ein Fremder hätte das Darlehen genauso gegeben (§ 8b Abs. 3 Satz 4 bis 7).
- **Änderungen 2026:** § 8b wurde 2026 zweimal geändert. Beide Änderungen betreffen Absatz 6 (Sparkassen), nicht unseren Fall ([Änderungsverlauf](https://www.buzer.de/8b_KStG.htm)).
- **Einbehaltene Steuer:** Von Dividenden gehen 25 % Kapitalertragsteuer und Soli ab, auch wenn die Dividende fast steuerfrei ist. Die Holding rechnet beides an, braucht dafür aber die Steuerbescheinigung ([§ 36 Abs. 2 Nr. 2 EStG](https://www.gesetze-im-internet.de/estg/__36.html)).
- **Rückzahlung von Einlagen:** Steht in der Bescheinigung ein Betrag aus dem „steuerlichen Einlagekonto“, ist er keine normale Dividende. Dann nachfragen.

## 4. Gewerbesteuer

- Eine GmbH oder UG ist immer gewerbesteuerpflichtig ([§ 2 Abs. 2 GewStG](https://www.gesetze-im-internet.de/gewstg/__2.html)) und hat keinen Freibetrag. Die Erklärung ist auch bei Verlust nötig ([§ 25 GewStDV](https://www.gesetze-im-internet.de/gewstdv_1955/__25.html)).
- Rechnung: Gewinn nach § 8b, plus Hinzurechnungen, minus Kürzungen, minus Verlustvortrag, abrunden auf 100 €, mal 3,5 %, abrunden auf volle Euro, mal Hebesatz ([§ 11 GewStG](https://www.gesetze-im-internet.de/gewstg/__11.html), [R 14.1 GewStR](https://gewsth.bundesfinanzministerium.de/gewsth/2024/A-Gewerbesteuergesetz/IV-Steuermessbetrag/Paragraf-14/inhalt.html)).
- Zinsen, die die Holding zahlt, werden erst über 200.000 € im Jahr zu einem Viertel hinzugerechnet ([§ 8 Nr. 1 GewStG](https://www.gesetze-im-internet.de/gewstg/__8.html)).
- Der Hebesatz kommt von der Gemeinde. Mindestens 200 %, ab 2027 280 % ([§ 16](https://www.gesetze-im-internet.de/gewstg/__16.html), [§ 36 Abs. 5b GewStG](https://www.gesetze-im-internet.de/gewstg/__36.html)).

## 5. Verluste

- **Körperschaftsteuer:** Rücktrag bis 1 Mio. € in die zwei Vorjahre, darauf kann man verzichten. Vortrag: bis 1 Mio. € Gewinn voll, darüber 70 % ([§ 10d EStG](https://www.gesetze-im-internet.de/estg/__10d.html)).
- **Gewerbesteuer:** kein Rücktrag. Vortrag: bis 1 Mio. € voll, darüber 60 % ([§ 10a GewStG](https://www.gesetze-im-internet.de/gewstg/__10a.html)).
- Maßgeblich ist der Feststellungsbescheid, nicht der Verlustvortrag der Bilanz. Beide weichen oft ab, weil § 8b Verluste streicht.
- Gehen in fünf Jahren mehr als 50 % der Anteile an der Holding an einen Erwerber, ist der Vortrag grundsätzlich weg ([§ 8c KStG](https://www.gesetze-im-internet.de/kstg_1977/__8c.html)).

## 6. Geschäfte mit Gesellschaftern

- **Verdeckte Gewinnausschüttung (vGA):** Ein Vorteil, den ein fremder Dritter nicht bekommen hätte. Er mindert das Einkommen nicht ([§ 8 Abs. 3 KStG](https://www.gesetze-im-internet.de/kstg_1977/__8.html)) und gilt beim Gesellschafter als Ausschüttung ([§ 20 Abs. 1 Nr. 1 EStG](https://www.gesetze-im-internet.de/estg/__20.html)). Typisch: Darlehen an den Gesellschafter ohne oder mit zu wenig Zins, zu hoher Zins für sein Darlehen.
- Wer die Gesellschaft beherrscht, braucht **vorher** eine klare Vereinbarung und muss sich daran halten. Rückwirkend geht nichts ([R 8.5 und H 8.5](https://ksth.bundesfinanzministerium.de/ksth/2022/A-Koerperschaftsteuergesetz/II-Einkommen/1-Allgemeine-Vorschriften/Paragraf-8/inhalt.html)).
- **Ausschüttung an den Gesellschafter:** Die Gesellschaft behält 25 % Kapitalertragsteuer und 5,5 % Soli darauf ein, dazu gegebenenfalls Kirchensteuer ([§ 43a EStG](https://www.gesetze-im-internet.de/estg/__43a.html)). Vorher muss sie in der Regel beim Bundeszentralamt für Steuern die Kirchensteuer abfragen ([§ 51a Abs. 2c EStG](https://www.gesetze-im-internet.de/estg/__51a.html)). Anmelden und zahlen muss sie **am Tag der Auszahlung**, nicht erst im Folgemonat ([§ 44 Abs. 1 Satz 5 EStG](https://www.gesetze-im-internet.de/estg/__44.html)). Nennt der Beschluss keinen Tag, gilt der Tag nach dem Beschluss (§ 44 Abs. 2).
- **Einlagekonto:** Zuzahlungen in die Kapitalrücklage werden jedes Jahr gesondert erklärt. Eine Ausschüttung nimmt zuerst den Gewinn, erst danach die Einlagen ([§ 27 KStG](https://www.gesetze-im-internet.de/kstg_1977/__27.html)).
- **Zinsen an den Gesellschafter** ab 10 % Beteiligung versteuert er mit seinem persönlichen Satz ([§ 32d Abs. 2 EStG](https://www.gesetze-im-internet.de/estg/__32d.html)). Für ein normales Darlehen behält die Gesellschaft keine Kapitalertragsteuer ein ([§ 43 EStG](https://www.gesetze-im-internet.de/estg/__43.html)).

**Mehrere Gesellschafter.** Bilanz, GuV und Steuern der Holding rechnen sich gleich. Dazu kommen diese Regeln:

- **Verteilung:** Der Gewinn geht nach den Anteilen an alle, außer der Gesellschaftsvertrag sagt etwas anderes ([§ 29 Abs. 3 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__29.html)). *Im Werkzeug:* Eine andere Verteilung bricht ab.
- **Beschluss:** Die Gesellschafter stellen den Abschluss fest und entscheiden über den Gewinn ([§ 46 Nr. 1](https://www.gesetze-im-internet.de/gmbhg/__46.html)). Es zählt die Mehrheit der Stimmen, jeder Euro Anteil ist eine Stimme ([§ 47 Abs. 1 und 2](https://www.gesetze-im-internet.de/gmbhg/__47.html)). Ohne Versammlung geht es nur, wenn alle in Textform zustimmen oder mit der Abgabe in Textform einverstanden sind ([§ 48 Abs. 2](https://www.gesetze-im-internet.de/gmbhg/__48.html)).
- **Gründung:** Jeder zahlt im Verhältnis seiner Einlage ([§ 19 Abs. 1](https://www.gesetze-im-internet.de/gmbhg/__19.html)). Vor der Anmeldung muss auf jeden Anteil ein Viertel gezahlt sein ([§ 7 Abs. 2](https://www.gesetze-im-internet.de/gmbhg/__7.html)), bei der UG alles ([§ 5a Abs. 2](https://www.gesetze-im-internet.de/gmbhg/__5a.html)).
- **Zuzahlung von einem allein:** Steigt dadurch der Wert der Anteile der anderen, gilt das als Schenkung an sie ([§ 7 Abs. 8 ErbStG](https://www.gesetze-im-internet.de/erbstg_1974/__7.html)). *Im Werkzeug:* Zuzahlungen, die nicht den Anteilen folgen, brechen ab.
- *Offen:* ob das auch für ein zinsloses Darlehen von nur einem Gesellschafter gilt. *Im Werkzeug:* rechnen und darauf hinweisen.
- **Kirchensteuer und Runden:** Die Steuer wird je Person gerechnet und gerundet. *Im Werkzeug:* Das macht der Befehl `ausschuettung`, die Holdingdatei übernimmt die Summen.

## 7. Umsatzsteuer

- **Nur halten:** Die Holding ist kein Unternehmer. Keine Umsatzsteuer, aber auch kein Vorsteuerabzug: Kosten werden brutto gebucht ([§ 2 UStG und Abschnitt 2.3 UStAE](https://usth.bundesfinanzministerium.de/usth/2023/A-Umsatzsteuergesetz/I-Steuergegenstand-und-Geltungsbereich/Paragraf-2/inhalt.html)).
- **Entgeltliche Leistungen an Beteiligungen** (Management, Beratung): insoweit Unternehmer. Gemischte Holdings müssen die Vorsteuer aufteilen.
- Zinsen und Anteilsverkäufe sind in der Regel steuerfrei und schließen den Vorsteuerabzug aus ([§ 4 Nr. 8](https://www.gesetze-im-internet.de/ustg_1980/__4.html), [§ 15 Abs. 2 UStG](https://www.gesetze-im-internet.de/ustg_1980/__15.html)).

### Rechnungen aus dem Ausland (§ 13b UStG)

Quellen sind das Gesetz und der [Umsatzsteuer-Anwendungserlass (UStAE), Stand 13.11.2026](https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Umsatzsteuer/Umsatzsteuer-Anwendungserlass/Umsatzsteuer-Anwendungserlass-aktuell.pdf?__blob=publicationFile).

- **Auch eine reine Holding kann Steuer schulden.** § 13b gilt für Unternehmer **und juristische Personen**, auch für Kleinunternehmer und für den nichtunternehmerischen Bereich ([§ 13b Abs. 5](https://www.gesetze-im-internet.de/ustg_1980/__13b.html), Abschnitt 13b.1 Abs. 1 UStAE).
- **Es kommt auf den Ort der Leistung an.** § 13b greift nur, wenn die Leistung in Deutschland steuerpflichtig ist:

| Holding | Dienstleistung aus dem Ausland, Normalfall |
|---|---|
| Unternehmer, auch Kleinunternehmer | Ort ist Deutschland, die Holding schuldet die Steuer ([§ 3a Abs. 2](https://www.gesetze-im-internet.de/ustg_1980/__3a.html)) |
| kein Unternehmer, **mit** USt-IdNr. | ebenso. Der Erlass nennt die Holding, die nur Vermögen verwaltet, ausdrücklich (Abschnitt 3a.2 Abs. 7 UStAE) |
| kein Unternehmer, **ohne** USt-IdNr. | Ort ist das Land des Anbieters. Keine deutsche Steuer, ausländische Steuer gehört zu den Kosten (§ 3a Abs. 1) |
| wie zuvor, aber **digitale** Leistung | Ort ist Deutschland (§ 3a Abs. 5). Wer schuldet, ist unter „Strittig“ beschrieben |

- **Vorsteuer** aus § 13b bekommt nur, wer Unternehmer ist und die Leistung für steuerpflichtige Umsätze nutzt ([§ 15 Abs. 1 Nr. 4 und Abs. 2](https://www.gesetze-im-internet.de/ustg_1980/__15.html)). Sonst ist die Steuer ein Teil der Kosten.
- **Bankgebühren:** Kontoführung, Überweisungen und Zahlungsverkehr sind steuerfrei ([§ 4 Nr. 8 Buchst. d](https://www.gesetze-im-internet.de/ustg_1980/__4.html), Abschnitt 4.8.7 UStAE). § 13b erfasst nur steuerpflichtige Leistungen, also fällt nichts an. Steuerpflichtig ist dagegen die Verwahrung von Wertpapieren (Abschnitt 4.8.9 UStAE). Pakete mit Software oder Karten sind im Einzelfall zu klären.
- **Ausländische Umsatzsteuer auf der Rechnung,** obwohl der Ort Deutschland ist: Sie ist nie deutsche Vorsteuer (Abschnitt 15.2 Abs. 1 UStAE). Die Steuer nach § 13b fällt trotzdem an, gerechnet vom Betrag ohne die ausländische Steuer (Abschnitt 13b.13 Abs. 1 UStAE). Das Geld holt man sich beim Anbieter mit einer berichtigten Rechnung zurück. Das EU-Erstattungsverfahren hilft nicht: Es gilt nicht für fälschlich berechnete Steuer ([Art. 4 Buchst. a Richtlinie 2008/9/EG](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:32008L0009)).
- **Deutsche Umsatzsteuer auf der Rechnung** eines ausländischen Anbieters im Fall des § 13b: Der Anbieter schuldet sie, weil er sie falsch ausgewiesen hat ([§ 14c](https://www.gesetze-im-internet.de/ustg_1980/__14c.html), Abschnitt 13b.14 Abs. 1 UStAE). Vorsteuer gibt es daraus nicht. Hat eine deutsche Niederlassung geleistet, ist es eine normale deutsche Rechnung (§ 13b Abs. 7).
- **Wann:** Bei Anbietern aus der EU zählt der Zeitraum der Leistung, bei anderen der Rechnungstag, spätestens der Monat nach der Leistung. Eine Vorauszahlung zieht beides vor (§ 13b Abs. 1, 2 und 4).
- **Meldung:** Voranmeldung für jeden Zeitraum mit solcher Steuer und eine Jahreserklärung, auch ohne Unternehmer zu sein ([§ 18 Abs. 4a](https://www.gesetze-im-internet.de/ustg_1980/__18.html), für Kleinunternehmer [§ 19 Abs. 1](https://www.gesetze-im-internet.de/ustg_1980/__19.html)). Zuständig ist das Finanzamt am Sitz (Abschnitt 13b.1 Abs. 1 UStAE).
- **Abziehbar:** Diese Umsatzsteuer mindert das Einkommen, anders als Körperschaft- und Gewerbesteuer. Ausnahme: Sie gehört zu nicht abziehbaren Kosten ([§ 10 Nr. 2 KStG](https://www.gesetze-im-internet.de/kstg_1977/__10.html)).

## 8. Fristen

Ohne Steuerberatung und ohne Verlängerung.

| Was | Für 2025 | Für 2026 | Quelle |
|---|---|---|---|
| Abschluss aufstellen (klein) | 30.06.2026 | 30.06.2027 | [§ 264 Abs. 1 HGB](https://www.gesetze-im-internet.de/hgb/__264.html) |
| Körperschaft- und Gewerbesteuererklärung, E-Bilanz | 31.07.2026 | 02.08.2027 (31.07. ist Samstag) | [§ 149 Abs. 2](https://www.gesetze-im-internet.de/ao_1977/__149.html), [§ 108 Abs. 3 AO](https://www.gesetze-im-internet.de/ao_1977/__108.html) |
| Feststellung (klein) | 30.11.2026 | 30.11.2027 | [§ 42a Abs. 2 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__42a.html) |
| Offenlegung | 31.12.2026 | 31.12.2027 | [§ 325 Abs. 1a HGB](https://www.gesetze-im-internet.de/hgb/__325.html) |

- **Vorauszahlungen**, wenn festgesetzt: Körperschaftsteuer am 10.03., 10.06., 10.09. und 10.12. ([§ 37 EStG](https://www.gesetze-im-internet.de/estg/__37.html)), Gewerbesteuer am 15.02., 15.05., 15.08. und 15.11. ([§ 19 GewStG](https://www.gesetze-im-internet.de/gewstg/__19.html)).
- **Zu spät abgegeben:** 0,25 % der Nachzahlung je Monat, mindestens 25 € ([§ 152 AO](https://www.gesetze-im-internet.de/ao_1977/__152.html)). **Zu spät gezahlt:** 1 % je Monat ([§ 240 AO](https://www.gesetze-im-internet.de/ao_1977/__240.html)).
- **Zinsen** auf Nachzahlungen und Erstattungen laufen ab dem 16. Monat nach Jahresende ([§ 233a AO](https://www.gesetze-im-internet.de/ao_1977/__233a.html)): 0,15 % je Monat, **ab 01.01.2027 0,3 %** ([§ 238 Abs. 1a AO](https://www.gesetze-im-internet.de/ao_1977/__238.html)).
- **Krise:** Ist das halbe Stammkapital verloren, muss die Geschäftsführung sofort die Gesellschafter einberufen ([§ 49 Abs. 3 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__49.html)). Bei einer UG unter 25.000 € Stammkapital gilt das stattdessen bei drohender Zahlungsunfähigkeit ([§ 5a Abs. 4 GmbHG](https://www.gesetze-im-internet.de/gmbhg/__5a.html)). Der Insolvenzantrag ist ohne Zögern zu stellen: spätestens drei Wochen nach Zahlungsunfähigkeit, sechs nach Überschuldung. Wer das versäumt, macht sich strafbar ([§ 15a InsO](https://www.gesetze-im-internet.de/inso/__15a.html)).

## 9. Strittig oder ungeklärt

**SAFE beim Investor.** Geld heute, Anteile später, meist ohne Zins und Laufzeit. Eine amtliche Aussage zur Behandlung beim Investor haben wir nicht gefunden.
- *Eher Forderung:* Bis zur Kapitalerhöhung ist es kein Eigenkapital des Start-ups, zumal oft eine Rückzahlung bei Auflösung vereinbart ist ([Seitz](https://www.seitzpartner.de/blog/finanzierungsmittel-fuer-start-ups-simple-agreement-for-future-equity-safe-besonderheiten-nach-deutschem-recht/), [M56](https://m56-law.com/wissen/safe-agreement-deutschland/)). Dafür spricht auch, dass der Bundesfinanzhof bloße Bezugsrechte nicht als Anteile im Sinne von § 8b ansieht ([I R 101/06](https://lexetius.com/2008,811)). Folge: Gewinn vor der Wandlung voll steuerpflichtig, Verlust eher abziehbar.
- *Eher wie ein Anteil:* Ohne Zins und feste Rückzahlung trägt der Investor das Risiko eines Gesellschafters. Folge: § 8b könnte greifen, ein Verlust wäre dann nicht abziehbar.
- *Im Werkzeug:* mit dem gezahlten Betrag ausweisen. `wandeldarlehen` zeigt bei Verkauf und Ausfall beide Ansichten. Der Jahresabschluss bricht ab, außer beim Ausfall mit mehr als 25 % Anteil ohne Nachweis nach § 8b Abs. 3 Satz 7 KStG: Dann ist der Verlust nach beiden Ansichten nicht abziehbar.

**Wandlung eines Wandeldarlehens.** Ob dabei ein Gewinn entsteht, ist amtlich offen. Die Ausnahme in § 20 Abs. 4a Satz 3 EStG gilt für eine Holding nicht ([§ 20 Abs. 8 Satz 2 EStG](https://www.gesetze-im-internet.de/estg/__20.html)).
- *Ohne Gewinn:* Darlehen und gewandelte Zinsen werden zu Anschaffungskosten der Anteile. Das entspricht dem Handelsrecht: Anschaffungskosten sind die Aufwendungen für den Erwerb ([§ 255 Abs. 1 HGB](https://www.gesetze-im-internet.de/hgb/__255.html)). Für Wandelanleihen sieht der Bundesfinanzhof den Erwerb und die spätere Aktienlieferung als einheitlichen Vorgang ([I R 37/18](https://www.bundesfinanzhof.de/de/entscheidung/entscheidungen-online/detail/STRE202210031/)) und die Ausübung des Wandlungsrechts nicht als eigenen Gewinnvorgang (so [VIII R 9/22](https://www.bundesfinanzhof.de/de/entscheidung/entscheidungen-online/detail/STRE202520264/) über das Urteil I R 106/71). Ein Fachbeitrag von [GKK Partners](https://www.gkkpartners.de/news-archiv/entwarnung-bei-der-besteuerung-von-wandeldarlehen-1788.html) berichtet dasselbe aus einer Kurzinformation des Finanzministeriums Schleswig-Holstein von 2018.
- *Tausch:* Die Forderung wird gegen Anteile getauscht. Dann zählt ihr gemeiner Wert an diesem Tag ([§ 6 Abs. 6 Satz 1 EStG](https://www.gesetze-im-internet.de/estg/__6.html)). Liegt er über dem Buchwert, ist der Unterschied sofort Gewinn und voll zu versteuern, weil [§ 8b Abs. 2 KStG](https://www.gesetze-im-internet.de/kstg_1977/__8b.html) nur Gewinne aus Anteilen freistellt. Die Anteile kosten steuerlich entsprechend mehr.
- *Offen:* In I R 37/18 lässt der Bundesfinanzhof ausdrücklich dahinstehen, wie die Ausübung des Wandlungsrechts zu besteuern ist. Für einen Vertrag ohne Wertpapier mit einer GmbH haben wir keine amtliche Aussage gefunden. Mit Zuzahlung sah der Bundesfinanzhof bei § 23 EStG keinen einheitlichen Vorgang ([IX R 55/13](https://www.bundesfinanzhof.de/de/entscheidung/entscheidungen-online/detail/STRE201510016/)). Ob auch die Handelsbilanz bei einem Tausch einen Gewinn zeigen darf, haben wir nicht belegt.
- *Im Werkzeug:* Der Jahresabschluss rechnet ohne Gewinn, sagt, dass das offen ist, und nennt den Gewinn nach der anderen Ansicht, wenn `wertDerForderung` in der Datei steht.

**Digitale Leistung an eine Holding ohne Unternehmen und ohne USt-IdNr.** Die Leistung ist in Deutschland zu versteuern ([§ 3a Abs. 5 UStG](https://www.gesetze-im-internet.de/ustg_1980/__3a.html)).
- *Nach dem Wortlaut:* Die Holding schuldet die Steuer, weil § 13b Abs. 5 juristische Personen nennt. Das läuft dann über § 13b Abs. 2 Nr. 1, auch bei Anbietern aus der EU (Kennzahlen 84 und 85).
- *Offen:* Anbieter behandeln solche Kunden oft wie Privatleute und führen die deutsche Steuer selbst ab. Eine ausdrückliche Aussage der Verwaltung zu diesem Fall haben wir nicht gefunden.
- *Im Werkzeug:* Ohne Steuer auf der Rechnung wird nach dem Wortlaut gerechnet. Steht Steuer darauf, bleibt der Fall offen.

**Nicht eingeforderte Einlage.** Eine amtliche Aussage, dass sie beim Gesellschafter nicht als Schuld zu buchen ist, haben wir nicht gefunden. *Im Werkzeug:* nicht buchen, aber bei den Anhangspunkten nennen.

**Reine Holding oder nicht?** Ab wann Mitarbeit im Start-up ein „Eingriff in die Verwaltung“ ist, hängt vom Einzelfall ab. Das gilt auch, wenn der Gesellschaftsvertrag mehr erlaubt, als die Gesellschaft wirklich tut, oder wenn sich der Zweck im Jahr geändert hat. *Im Werkzeug:* beides getrennt abfragen und bei Widerspruch „nicht eindeutig“ melden, mit den Folgen beider Wege. Offenlegen als „klein“ ist strenger, aber nie falsch.

**Kleine Abgrenzung: 800 € mit oder ohne Umsatzsteuer?** Kosten für das nächste Jahr verteilt die Handelsbilanz immer ([§ 250 Abs. 1 HGB](https://www.gesetze-im-internet.de/hgb/__250.html)). Steuerlich darf das bei Ausgaben bis 800 € unterbleiben, aber nur einheitlich für alle ([§ 5 Abs. 5 Satz 2 EStG](https://www.gesetze-im-internet.de/estg/__5.html), Betrag aus [§ 6 Abs. 2 Satz 1](https://www.gesetze-im-internet.de/estg/__6.html)). Der Unterschied gehört in eine Überleitung oder Steuerbilanz ([§ 60 Abs. 2 EStDV](https://www.gesetze-im-internet.de/estdv_1955/__60.html)) und kehrt sich im nächsten Jahr um. Latente Steuern nach § 274 HGB muss eine kleine Gesellschaft nicht ansetzen ([§ 274a Nr. 4 HGB](https://www.gesetze-im-internet.de/hgb/__274a.html)).
- *Offen:* ob die Grenze mit nicht abziehbarer Umsatzsteuer zählt.
- *Im Werkzeug:* Es zählt die ganze Ausgabe. Liegt sie nur ohne Umsatzsteuer unter 800 €, wird auch steuerlich verteilt, mit Hinweis.

**Kryptowerte: Wann ist ein Kursverlust von Dauer?** Das [BMF-Schreiben vom 06.03.2025](https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Einkommensteuer/2025-03-06-einzelfragen-kryptowerte-bmf-schreiben.pdf) sagt dazu nichts. Die 5-%-Regel des [BMF-Schreibens vom 02.09.2016](https://ao.bundesfinanzministerium.de/esth/2016/C-Anhaenge/Anhang-09/VI/inhalt.html) gilt für börsennotierte Aktien und Aktienfonds im Anlagevermögen. *Im Werkzeug:* In der Handelsbilanz wird abgeschrieben, in der Steuerbilanz nicht. Das ist erlaubt, weil die steuerliche Abschreibung ein Wahlrecht ist ([§ 6 Abs. 1 Nr. 2 Satz 2 EStG](https://www.gesetze-im-internet.de/estg/__6.html)).

**Kurs am 31.12. mit oder ohne Kaufgebühren?** Für die Handelsbilanz steht das nicht ausdrücklich im Gesetz ([§ 253 Abs. 4 HGB](https://www.gesetze-im-internet.de/hgb/__253.html)). *Im Werkzeug:* reiner Kurs, also der niedrigere Wert. Auf die Steuer wirkt das nicht.

**Börsengehandelte Fonds im Umlaufvermögen: Darf die Steuerbilanz abschreiben?** Das [BMF-Schreiben vom 02.09.2016](https://ao.bundesfinanzministerium.de/esth/2016/C-Anhaenge/Anhang-09/VI/inhalt.html) nennt in Rn. 17 börsengehandelte Wertpapiere des Umlaufvermögens, regelt Fonds in Rn. 24 aber nur im Anlagevermögen. *Im Werkzeug:* In der Handelsbilanz wird abgeschrieben, in der Steuerbilanz nicht. Das ist erlaubt, weil die steuerliche Abschreibung ein Wahlrecht ist.

**Kryptowerte in der GuV.** In der Bilanz zählen sie im Anlagevermögen zu den Finanzanlagen, im Umlaufvermögen zu den sonstigen Vermögensgegenständen ([BMF-Schreiben vom 06.03.2025](https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Einkommensteuer/2025-03-06-einzelfragen-kryptowerte-bmf-schreiben.pdf), Rn. 41). Zur GuV sagt das Schreiben nichts. *Im Werkzeug:* Gewinne und Verluste in den sonstigen betrieblichen Erträgen und Aufwendungen. Auf die Steuer wirkt das nicht.

## Noch nicht geprüft

- Zeilen der Vordrucke für Fonds und für ausländische Steuern in der Körperschaftsteuererklärung.

- Ob für die spätere Steuer aus der kleinen Abgrenzung eine Rückstellung nach § 249 HGB nötig ist.
- Zeilen der Vordrucke (KSt 1 mit Anlagen, GewSt 1 A, Kapitalertragsteuer-Anmeldung). Belegt sind für 2025 nur zwei Angaben aus der Hilfe von „Mein ELSTER“: Der Abschnitt zu § 8b steht in der Anlage GK in den [Zeilen 150 bis 195](https://www.elster.de/eportal/helpGlobal?themaGlobal=help_kst_2025), der Gewinn in GewSt 1 A in [Zeile 39](https://www.elster.de/eportal/helpGlobal?themaGlobal=help_gewst_ufa_20_2025). Für 2026 gab es am 31.12.2026 noch keine Hilfe.
- Wie die Kirchensteuer bei Ausschüttungen im Einzelnen gerundet wird.
