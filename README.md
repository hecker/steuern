# steuern: Umsatzsteuer-Voranmeldung und EÜR mit KI-Agent selber machen

**steuern** ist ein Werkzeug für Selbstständige und kleine Firmen in Deutschland. Dein KI-Agent liest deine Belege, fragt nach und führt dich durch „Mein ELSTER“. Gerechnet wird in festem, getestetem Code. Was heute geht, steht in der [Tabelle](#was-geht-heute). Abgeben musst du immer selbst.

Keine Steuerberatung. Website: <https://steuer.so>

[Installation](#installation) · [Beispiel](#schnellstart-mit-der-beispielfirma) · [Was geht nicht?](#was-geht-nicht) · [Fehler melden](https://github.com/hecker/steuer/issues/new/choose)

![Übersicht der App mit einem erfundenen Fotostudio: Die Umsatzsteuer für das 3. Quartal 2026 ist bis 12.10.2026 fällig, 476,92 € sind zu zahlen.](docs/bilder/app-beispiel.png)

**In English:** *steuern* helps freelancers and small businesses in Germany prepare their own tax filings: the advance and the annual VAT return, the cash-based profit statement (EÜR), the income tax return of single people, couples and families, including wages, rental and capital income, and the annual accounts of small companies (GmbH and UG), with or without day-to-day business. Agent skills in the open [Agent Skills](https://agentskills.io) format read the receipts. A tested TypeScript engine does the maths, the AI agent never does. Nothing is submitted to the tax office. The project is in German because the law, the forms and ELSTER are. Issues in English are welcome.

## Was geht heute?

<!-- umfang:anfang, erzeugt mit "pnpm wissen" aus packages/rechenkern/src/umfang.ts -->

|  | Für wen | Jahre |
| --- | --- | --- |
| **Umsatzsteuer-Voranmeldung** | Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer | 2025, 2026, 2027 |
| **Abgabefristen der Voranmeldung, je Monat oder je Quartal** | Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer | 2025, 2026, 2027 |
| **Sondervorauszahlung für die Dauerfristverlängerung** | Firmen, die je Monat melden | 2027 |
| **Zusammenfassende Meldung für Umsätze in andere EU-Länder** | Einzelunternehmen, Freiberufler, GbR, UG, GmbH | 2025, 2026, 2027 |
| **Umsatzsteuer-Jahreserklärung mit Abgleich der Voranmeldungen** | Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer | 2026, 2027 |
| **EÜR (Gewinn für das Finanzamt)** | Einzelunternehmen, Freiberufler und GbR | 2025, 2026 |
| **Einkommensteuer mit Soli, für Alleinstehende, Paare und Familien** | Angestellte, Selbstständige, Vermieter und Menschen mit Rente oder Pension, einzeln oder als Paar mit gemeinsamer Erklärung, mit Kindern, auch mit Kapitalerträgen, Krypto, dem privaten Verkauf einer Immobilie und Miete aus einigen anderen Staaten | 2025, 2026 |
| **Gewerbesteuererklärung für Einzelunternehmen und GbR, mit Freibetrag, Messbetrag und Gewerbesteuer** | Einzelunternehmen und GbR mit Gewerbe und EÜR, mit Räumen in nur einer Gemeinde | 2025, 2026 |
| **Vorauszahlungen: Steuern des Jahres schätzen, zu hohe Raten erkennen und Geld zurücklegen, mit Annahmen** | Freiberufler, Einzelunternehmen, kleine GmbH und UG | 2026, 2027 |
| **GbR und gemeinsame Vermietung: Gewinn aufteilen und Feststellungserklärung vorbereiten** | GbR mit EÜR, mit Gewerbe oder freiem Beruf, und Menschen, denen eine vermietete Wohnung gemeinsam gehört. Alle Beteiligten sind volljährige Privatpersonen in Deutschland | 2025, 2026 |
| **Jahresabschluss kleine Holding mit Körperschaft- und Gewerbesteuer, auch mit Aktien, Fonds, Anleihen und Kryptowerten** | GmbH und UG mit Beteiligungen oder Depot, mit Privatpersonen als Gesellschafter, ohne Angestellte und Umsätze | 2025, 2026, 2027 |
| **Jahresabschluss GmbH und UG mit laufendem Geschäft, mit Körperschaft- und Gewerbesteuer** | Kleine GmbH und UG, auch mit Angestellten und im Jahr der Gründung | 2025, 2026, 2027 |
| **Journal, Kontoblatt, Saldenliste und Belegliste, mit Vorjahr und Zwischenstand zu jedem Monatsende** | UG und GmbH, deren Abschluss das Programm rechnet, auch kleine Holdings | 2025, 2026, 2027 |
| **Buchungen für die Kanzlei als Buchungsstapel im DATEV-Format** | Alle mit einer EÜR, GmbH, UG oder kleinen Holding, deren Steuerkanzlei die Kontonummern nennt. Der Import bei DATEV ist nicht ausprobiert | 2025, 2026, 2027 |
| **Buchungsstapel der Kanzlei im DATEV-Format lesen und vergleichen** | Alle, die von einer Steuerkanzlei wechseln oder ihre Buchungen nachprüfen wollen: Summen je Konto, Vergleich mit Saldenliste und eigenen Büchern, Anfangswerte | 2025, 2026, 2027 |
| **Offenlegung: Bilanz, Anhang und Beschluss für das Unternehmensregister vorbereiten** | Kleine GmbH und UG, deren Abschluss das Programm gerechnet hat, auch Holdings | 2025, 2026, 2027 |
| **Gewinn ausschütten: Beschluss, Kapitalertragsteuer, Steuerbescheinigung und private Folgen** | Kleine GmbH und UG, auch Holdings, mit Gesellschaftern in Deutschland, die privat oder über eine GmbH beteiligt sind | 2025, 2026, 2027 |
| **Steuerbescheid mit der Erklärung vergleichen, mit Ende der Einspruchsfrist** | Alle mit einem Bescheid vom Finanzamt über Einkommensteuer, Körperschaftsteuer, Soli, Umsatzsteuer oder Gewerbesteuer-Messbetrag. Die Jahre meinen das Datum des Bescheids | 2025, 2026, 2027 |
| **E-Rechnungen lesen und prüfen (XRechnung, ZUGFeRD)** | Alle, die Rechnungen von anderen Firmen bekommen | 2025, 2026, 2027 |
| **Kontoauszug mit den Buchungen abgleichen** | alle mit einer Buchungsdatei und Auszügen als CAMT.053, MT940, CSV, Excel oder aus einem PDF übertragen | 2025, 2026, 2027 |
| **CSV von Depot, Broker oder Börse einlesen** | alle, die Käufe, Verkäufe und Erträge nicht abtippen wollen: für Anlage KAP, Krypto oder das Depot der Holding. Portfolio Performance und der Handelsverlauf von Kraken gehen direkt, andere CSV mit eigener Zuordnung der Spalten. Die Anlage KAP geht nur für deren Jahre | 2025, 2026, 2027 |
| **Umsätze und Belege aus Qonto und Stripe holen** | alle mit einem Konto bei Qonto oder Stripe in Euro. Nur dieser Befehl geht ins Netz | 2025, 2026, 2027 |
| **Prüfung vor der Abgabe: Schätzungen, offene Fragen und unerklärte Umsätze** | Alle, die mit einer Datei dieses Programms etwas abgeben | 2025, 2026, 2027 |
| **Belegablage: Belege nummerieren und mit Buchungen und Kontoumsätzen verbinden** | alle mit einer Buchungsdatei und Belegen als Dateien | 2025, 2026, 2027 |
| **Anteilstausch: GmbH-Anteile zum Buchwert in die eigene Holding, mit Sperrfrist und jährlichem Nachweis** | Gründer, die ihre GmbH- oder UG-Anteile privat halten oder hielten, mit Holding in Deutschland | 2026, 2027 |
| **Firmenverkauf: was nach Steuern bleibt, privat oder über die Holding, mit Prüfung der Sperrfrist** | Gesellschafter einer GmbH oder UG ab 1 % und Holdings, Verkauf gegen einen festen Preis auf einmal | 2025, 2026, 2027 |
| **Investoren und Kapitalerhöhung: neue Anteile und was aus alten Verlusten wird** | GmbH und UG, die neue Gesellschafter aufnehmen oder Anteile verkaufen | 2025, 2026, 2027 |
| **Verluste: Rücktrag in die beiden Vorjahre, Vortrag in spätere Jahre, Vergleich mit dem Verzicht und mit dem Bescheid** | Personen und Paare mit einem Verlust bei der Einkommensteuer, GmbH und UG, dazu der Gewerbeverlust | 2025, 2026, 2027 |
| **Anlage V: Überschuss aus der Vermietung von Wohnungen, Häusern, Ferienwohnungen und einzelnen Zimmern, mit Summe für mehrere Objekte** | Menschen, denen vermietete Wohnungen oder Häuser in Deutschland oder einigen anderen Staaten privat gehören, allein oder als Ehepaar mit gemeinsamer Erklärung | 2025, 2026 |
| **Krypto privat: Gewinne aus Verkäufen, Staking und Lending, mit Haltefrist und Freigrenzen** | Privatpersonen mit Wohnsitz in Deutschland | 2025, 2026 |
| **Geld aus der Firma privat nutzen: Gehalt, Ausschüttung, Rückzahlung, Darlehen und Holding im Vergleich, mit Annahmen** | Gesellschafter einer GmbH oder UG, die dort auch die Geschäfte führen | 2027 |
| **Immobilie privat verkaufen: Zehnjahresfrist, eigene Nutzung, Gewinn und Freigrenze** | Privatpersonen mit Haus, Wohnung oder Grundstück in Deutschland, allein oder gemeinsam mit dem Ehepartner, auch nach Schenkung, Erbschaft oder Entnahme aus dem Betrieb | 2025, 2026, 2027 |
| **Zugewinnausgleich zu Lebzeiten: Anspruch, Schenkungsteuer, angerechnete Geschenke, Zahlung mit Immobilie oder GmbH-Anteilen** | Eheleute in der deutschen Zugewinngemeinschaft, bei Wechsel in die Gütertrennung oder Scheidung | 2025, 2026, 2027 |
| **Aktien, Aktien- und Mischfonds oder Bitcoin privat oder in der Holding: Vergleich über mehrere Jahre, mit Annahmen** | Privatpersonen mit eigener Holding-GmbH oder dem Plan dazu | 2027 |
| **Neues Projekt: selbstständig, eigene UG oder GmbH, Firma unter der Holding oder vorhandene GmbH im Vergleich, mit Annahmen** | Einzelne Personen, auch mit Job und gemeinsamer Steuererklärung, die ein neues Projekt allein starten | 2027 |
| **Vermietete Immobilie privat, in der Holding oder in einer eigenen GmbH: Vergleich bis zum Verkauf, mit Annahmen** | Einzelne Privatpersonen vor dem Kauf einer Wohnung oder eines Wohnhauses in Deutschland | 2027 |
| **Ferienwohnung privat, in einer GbR, einer UG oder GmbH: Vergleich bis zum Verkauf mit Kippgrenze, mit Annahmen** | Privatpersonen mit einer ganzen Ferienwohnung in Deutschland, vor dem Kauf oder wenn sie ihnen schon gehört | 2027 |
| **Altersvorsorgedepot: Zulagen, Steuervorteil und Vergleich mit einem normalen Depot, mit Annahmen** | Privatpersonen mit Anspruch auf die Förderung und einem neuen Vertrag ab 2027 | 2027 |
| **Anlage N: Lohn und Werbungskosten, mit Vergleich zum Pauschbetrag** | Angestellte mit Lohnsteuerbescheinigung, auch mit Pension oder Betriebsrente vom früheren Arbeitgeber | 2025, 2026 |
| **Anlage R: steuerpflichtiger Teil der Rente, nach Jahr des Beginns und mit Rentenerhöhungen** | Menschen mit gesetzlicher Rente, Rente aus einem Versorgungswerk oder Basisrente (Rürup) in Deutschland | 2025, 2026 |
| **Anlage AV: Riester und Altersvorsorgedepot, Zulagen und Abzug bei der Steuer, mit Vergleich** | Privatpersonen und Paare mit eigenem oder mittelbarem Anspruch auf die Zulage, auch mit Kindern | 2025, 2026, 2027 |
| **Anlage KAP: Zinsen, Dividenden und Aktien, mit Verlusten, ausländischer Steuer, 25 % Steuer und Kirchensteuer, Anlage KAP-INV für Fonds und ETFs im ausländischen Depot** | Privatpersonen mit und ohne Kirchensteuer, mit Konten oder Depots im In- und Ausland | 2025, 2026 |
| **Schenkung- und Erbschaftsteuer mit Freibetrag, Zehnjahresregel, Immobilien, Nießbrauch, GmbH-Anteil, Hausrat, Pflege, Zugewinnausgleich, Hinterbliebenenrente, Steuer im Ausland und Anzeige an das Finanzamt** | Privatpersonen, die Geld, Wertpapiere, Gegenstände, eine Immobilie oder einen Anteil an einer GmbH oder UG geschenkt bekommen oder erben | 2025, 2026, 2027 |
| **Darlehen in der Familie und zwischen GmbH oder UG und Gesellschafter: Tilgungsplan, Zinsen, Steuer und Fremdvergleich** | Privatpersonen, die einander Geld leihen, und Gesellschafter einer GmbH oder UG | 2025, 2026, 2027 |
| **Darlehen an die eigene GmbH oder UG in der Krise: Verzicht auf Darlehen oder Zinsen, Rangrücktritt und Ausfall, Folgen für Firma und Geldgeber** | Gesellschafter, Familie oder Holding, die einer GmbH oder UG Geld geliehen haben. Das Jahr meint den Tag von Verzicht, Rangrücktritt oder Ausfall | 2025, 2026, 2027 |
| **Wandeldarlehen und SAFE aus Sicht des Geldgebers: Umwandlung in Anteile, Verkauf und Ausfall** | Privatperson oder Holding, die einer jungen GmbH oder UG Geld gegeben hat, das zu Anteilen werden soll. Das Jahr meint den Tag von Umwandlung, Verkauf oder Ausfall | 2025, 2026, 2027 |
| **Geld von den Eltern für die eigene Holding: Darlehen oder Schenkung, an das Kind oder direkt an die Holding, im Vergleich** | Eltern und ein erwachsenes Kind, dem die Holding (GmbH oder UG) allein gehört. Das Jahr meint die Auszahlung | 2027 |
| **Haus oder Wohnung der Eltern: an das Kind oder in dessen Firma übertragen, geschenkt oder verkauft, im Vergleich** | Eltern und ein erwachsenes Kind, dem die Firma (GmbH oder UG) allein gehört. Das Jahr meint die Übertragung | 2027 |
| **Zu spät dran: Verspätungszuschlag, Säumniszuschlag, Zinsen, Schätzung und Ordnungsgeld, mit Fristen und Vorlagen** | Alle, die eine Frist beim Finanzamt verpasst haben, und GmbH oder UG mit verspäteter Offenlegung. Die Jahre meinen das Steuerjahr | 2020, 2021, 2022, 2023, 2024, 2025, 2026 |
| **Verbindliche Auskunft vor einem großen Schritt: Voraussetzungen, Gebühr und Vorlage für den Antrag** | Privatpersonen, Selbständige, GmbH und UG, für die in Deutschland ein Finanzamt zuständig ist | 2026, 2027 |
| **Anmeldung beim Finanzamt: Fragebogen zur steuerlichen Erfassung und USt-IdNr.** | Wer allein als Einzelunternehmen oder freiberuflich anfängt oder eine GmbH oder UG mit Geld gründet | 2026, 2027 |
| **Selbständigkeit beenden: letzter Gewinn, Übergang, Gewinn aus der Aufgabe, Abmeldungen und Fristen** | Einzelunternehmen und Freiberufler mit EÜR, die ihren einzigen Betrieb ganz aufgeben und in einem Jahr auflösen | 2026 |
| **Vom Einzelunternehmen in die GmbH: einbringen, einzelne Dinge übertragen oder neu anfangen, mit Steuer, Sperrfrist und Schritten** | Einzelunternehmen und Freiberufler, denen Betrieb und GmbH allein gehören. Bei einer UG nur einzelne Dinge und Neuanfang | 2026, 2027 |
| **Auflösung einer GmbH oder UG: Liquidation mit Terminen, Bilanzen, Steuern und Verteilung** | Kleine GmbHs und UGs, die ihre Schulden voll bezahlen können und nach höchstens drei Jahren alles in Geld verteilen | 2026, 2027 |
| **Erbfall: Was ist wann zu tun? Liste mit Fristen, von der Ausschlagung bis zur letzten Steuererklärung** | Erwachsene, die nach deutschem Recht erben oder erben könnten | 2025, 2026, 2027 |
| **Lohn vorbereiten: Geschäftsführergehalt, Minijob und erste Anstellung, mit Liste aller Schritte** | Einzelunternehmen, Freiberufler, GmbH und UG, die das erste Mal Lohn zahlen | 2027 |
| **Firmenwagen der UG oder GmbH: private Nutzung für Lohn und Umsatzsteuer, je Monat nach der 1-%-Regel** | GmbH und UG, die einer angestellten Person ein Auto auch privat überlassen, auch in der Geschäftsführung | 2025, 2026, 2027 |
| **Lohnsteuer-Anmeldung aus den Summen eines Lohnprogramms, mit Zeitraum und Frist** | Arbeitgeber mit einem Lohnprogramm oder Lohnbüro | 2026, 2027 |
| **Abschluss des Vorjahres übernehmen, mit Fundstelle je Wert** | GmbH, UG und Holding, die vorher mit einer anderen Software oder Kanzlei gearbeitet haben. Genannt ist das neue Jahr | 2025, 2026, 2027 |
| **Steuererklärung des Vorjahres Zeile für Zeile mit dem neuen Jahr vergleichen** | Selbständige, Angestellte, Vermieter und Anleger mit Anlage EÜR, V, N oder KAP. Genannt ist das neue Jahr | 2026 |
| **Übersicht aller Fristen für Person, Betrieb und Gesellschaften, mit Stand je Jahr und Kalenderdatei** | Alle, die für sich, ein Einzelunternehmen und kleine GmbHs oder UGs mehrere Fristen im Blick behalten wollen | 2025, 2026, 2027 |
| **Gesamtbild eines Jahres: alle Pflichten von Person, Betrieben und Firmen mit Frist und Anleitung, und wo sich zwei Dinge berühren** | Alle, bei denen mehreres zusammenkommt, z. B. Job, eigener Betrieb, Holding und weitere GmbHs oder UGs | 2025, 2026, 2027 |
| **Nachfragen und Prüfungen des Finanzamts: Steuerordner prüfen, abgegebene Stände festhalten, Buchungen exportieren, Aufbewahrung, Fristen und Vorlagen** | Selbständige, GmbH, UG und Privatpersonen mit Post vom Finanzamt. Das Jahr meint den Stand der Regeln, nicht das Steuerjahr | 2027 |
| **Umzug ins Ausland mit Anteilen an einer GmbH: Wegzugsteuer, Raten, Rückkehr und Ort der Geschäftsleitung** | Privatpersonen, denen mindestens 1 % einer GmbH, UG oder AG gehört oder in den letzten fünf Jahren gehört hat, auch über die eigene Holding | 2025, 2026, 2027 |
| **Haus oder Wohnung kaufen: Grunderwerbsteuer, Nebenkosten, Kreditplan und Ergebnis der Vermietung je Jahr** | Privatpersonen, die ein fertiges Haus oder eine Wohnung in Deutschland kaufen, zum Selbstbewohnen, Vermieten oder beides. Das Jahr meint den Kaufvertrag | 2026, 2027 |
| **Selbst machen oder prüfen lassen: Fragebogen und Unterlagen für eine einmalige Prüfung** | Alle, die vor der Arbeit wissen wollen, ob ihr Fall hier geht | 2025, 2026, 2027 |

## Was geht nicht?

- Einkommensteuer mit Rente aus privater Versicherung, Riester, Pensionskasse oder Direktversicherung, Lohn aus dem Ausland oder Umzug ins Ausland im selben Jahr, und die Lohnabrechnung für Beschäftigte
- Bilanz für Einzelunternehmen, Vereine und mittelgroße oder große Gesellschaften
- KG, GmbH & Co. KG, OHG, Partnerschaftsgesellschaft und Erbengemeinschaft
- Versand an das Finanzamt, auch der Antrag auf Dauerfristverlängerung und die E-Bilanz. Die E-Bilanz-Datei ist ein Entwurf
- Eintragen in „Mein ELSTER“. Nur bei der Umsatzsteuer-Voranmeldung kann ein KI-Programm mit Browser die Werte eintragen, mit dem echten Formular ist das nicht ausprobiert. Anmelden, prüfen und absenden tust du

Dazu kommen 1443 Sonderfälle je Meldung. **Trifft einer davon auf dich zu, stimmt das Ergebnis nicht.** Das Programm erkennt sie nicht immer selbst. Lies [die ganze Liste](docs/was-geht-nicht.md), bevor du echte Zahlen einträgst. Im Terminal zeigt sie `pnpm steuern umfang`.

<!-- umfang:ende -->

Bei Voranmeldung, Umsatzsteuer-Jahreserklärung und EÜR bekommst du jede Zahl mit Zeile und Kennzahl des amtlichen Formulars. Bei Einkommensteuer 2026, Holding und GmbH sind viele Zeilen noch nicht geprüft und stehen als „offen“ da. Erkennt das Programm einen Fall, den es nicht rechnen kann, bricht es mit einer Meldung ab.

## Welche Version habe ich?

Unter jeder Ausgabe stehen Version und Commit, auch in der App. „Freigegeben“ heißt: genau der Stand einer [Freigabe](https://github.com/hecker/steuer/releases), für den alle Tests bestanden sind. Das Testprotokoll liegt dort dabei. „Nicht freigegeben“ ist ein Stand dazwischen. Er trägt schon die Nummer der nächsten Version. „Dateien geändert“ heißt, dass etwas am Programm verändert wurde.

Schau vor jeder Abgabe ins [Änderungsprotokoll](CHANGELOG.md). Dort stehen geänderte Ergebnisse und fehlerhafte Versionen. Das Programm sucht nicht nach neuen Versionen und kann dich nicht selbst warnen.

## Installation

Du brauchst einen KI-Agenten, der auf deinem Rechner Dateien lesen und Befehle ausführen darf, zum Beispiel Claude Code, Grok oder Antigravity. Starte ihn und gib ihm diesen Prompt:

<!-- auftrag:anfang, erzeugt mit "pnpm wissen" aus web/src/lib/auftrag.txt -->

```text
Richte https://github.com/hecker/steuer auf meinem Rechner ein.
Hol das Repo in einen neuen Ordner „steuern“, lies darin AGENTS.md und halte dich daran.
Fehlt ein Programm, frag mich, bevor du es installierst.
Zeig mir zuerst das Beispiel mit erfundenen Zahlen.
Frag mich dann, was ich brauche. Sende nichts ab.
```

Mit fertigem Prompt öffnen: [Grok Build](https://cursor.com/link/prompt?text=Richte%20https%3A%2F%2Fgithub.com%2Fhecker%2Fsteuer%20auf%20meinem%20Rechner%20ein.%0AHol%20das%20Repo%20in%20einen%20neuen%20Ordner%20%E2%80%9Esteuern%E2%80%9C%2C%20lies%20darin%20AGENTS.md%20und%20halte%20dich%20daran.%0AFehlt%20ein%20Programm%2C%20frag%20mich%2C%20bevor%20du%20es%20installierst.%0AZeig%20mir%20zuerst%20das%20Beispiel%20mit%20erfundenen%20Zahlen.%0AFrag%20mich%20dann%2C%20was%20ich%20brauche.%20Sende%20nichts%20ab.) oder [VS Code](https://vscode.dev/redirect?url=vscode%3A%2F%2Fagents%2Fnew%3Fprompt%3DRichte%2520https%253A%252F%252Fgithub.com%252Fhecker%252Fsteuer%2520auf%2520meinem%2520Rechner%2520ein.%250AHol%2520das%2520Repo%2520in%2520einen%2520neuen%2520Ordner%2520%25E2%2580%259Esteuern%25E2%2580%259C%252C%2520lies%2520darin%2520AGENTS.md%2520und%2520halte%2520dich%2520daran.%250AFehlt%2520ein%2520Programm%252C%2520frag%2520mich%252C%2520bevor%2520du%2520es%2520installierst.%250AZeig%2520mir%2520zuerst%2520das%2520Beispiel%2520mit%2520erfundenen%2520Zahlen.%250AFrag%2520mich%2520dann%252C%2520was%2520ich%2520brauche.%2520Sende%2520nichts%2520ab.). Links für Claude Code, Claude Desktop, Codex, Antigravity stehen auf [steuer.so](https://steuer.so/#ausprobieren), GitHub lässt sie nicht zu. Abschicken musst du den Prompt immer selbst.

<!-- auftrag:ende -->

Er legt einen Ordner `steuern` an. Was der Agent liest, geht an seinen Anbieter, siehe [Datenschutz](#umsatzsteuer-voranmeldung-oder-eür-mit-eigenen-zahlen).

### Als Plugin für Claude Code

```text
/plugin install steuern --marketplace hecker/steuer
```

Danach neu starten und `/steuern:start` schreiben. Programm und Anleitungen sind dieselben wie mit jedem anderen Agenten. Ordner einstellen, aktualisieren und was das Plugin darf: [docs/plugin.md](docs/plugin.md).

### Von Hand einrichten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.18, [Git](https://git-scm.com) und [pnpm](https://pnpm.io/installation). Fehlt pnpm, gib einmal `npx get-pnpm` im Terminal ein und öffne danach ein neues Fenster.

```sh
git clone https://github.com/hecker/steuer.git steuern
cd steuern
pnpm install
pnpm steuern ustva beispiel/steuerordner/2026/buchungen-2026.json --zeitraum 2026-Q3
pnpm app --beispiel                       # dieselbe erfundene Firma im Browser, beenden mit Strg+C
```

Die Voranmeldung des erfundenen Fotostudios ergibt 476,92 €.

## Schnellstart mit der Beispielfirma

Alle Zahlen darin sind erfunden.

```sh
pnpm steuern ustva beispiel/atelier-2025.json --zeitraum 2025-Q1
pnpm steuern euer beispiel/atelier-2025.json
pnpm steuern est beispiel/maklerin-einkommensteuer-2025.json --anlage beispiel/maklerin-2025.json
pnpm steuern est beispiel/familie-einkommensteuer-2025.json --anlage beispiel/familie-anlage-n-2025.json --anlage beispiel/atelier-2025.json --anlage beispiel/vermietung-2025.json
pnpm steuern holding beispiel/holding-2026.json
pnpm steuern gmbh beispiel/gmbh-2026.json --angaben beispiel/gmbh-abschluss-2026.json
pnpm steuern buecher beispiel/gmbh-2026.json --angaben beispiel/gmbh-abschluss-2026.json --stand 2026-09
pnpm steuern anlage-v beispiel/vermietung-2025.json
pnpm steuern anlage-v beispiel/vermietungen-2025.json
pnpm steuern bescheid beispiel/bescheid-2025.json
pnpm steuern uebersicht beispiel/fristen  # alle Fristen für eine Person, ihren Betrieb und zwei GmbHs
pnpm steuern gesamtbild beispiel/gesamtbild --jahr 2026  # Job, Selbstständigkeit, Holding und GmbH in einem Jahr
pnpm steuern gesamtbild beispiel/gesamtbild-steuern --jahr 2026  # mit allen Dateien: Summe der Steuern
pnpm steuern eignung                      # Kann ich das selbst machen? Wenige einfache Fragen
pnpm steuern umfang                       # was unterstützt ist und was nicht
```

Die Voranmeldung ergibt 114,50 €, die EÜR einen Gewinn von 14.979,34 €, die Einkommensteuer der Maklerin eine Nachzahlung von 1.587,00 €, die der Familie eine Erstattung von 1.534,00 €, die Holding einen Jahresüberschuss von 80.528,37 €, die GmbH einen von 10.919,15 €, die Vermietung einen Überschuss von 609,10 €. Der Rechenweg steht in [`beispiel/`](beispiel/README.md), alle Befehle stehen in [AGENTS.md](AGENTS.md#befehle).

### Mit deinem KI-Agenten

Starte den Agenten im Ordner `steuern` und schreib:

```text
Zeig mir mit der Beispielfirma die Umsatzsteuer-Voranmeldung für das 1. Quartal 2025.
Mach mir mit der Beispielfirma die EÜR für 2025.
Zeig mir mit der Beispielholding den Jahresabschluss 2026.
```

**Getestet** am 31.12.2026 mit den Skills für Voranmeldung und EÜR und der Beispielfirma, dazu mit erfundenen Belegen, bei denen Angaben fehlten:

| Agent | Starten | Skill direkt aufrufen |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) 2.1 | `claude` | `/umsatzsteuer-voranmeldung` oder `/euer` |
| [Grok Build](https://docs.grok.com/build/features/skills-plugins-marketplaces) (Terminal) 1.0 | `grok`, dann dem Ordner vertrauen | `/umsatzsteuer-voranmeldung` oder `/euer` |
| [Antigravity CLI](https://antigravity.google/docs/skills/) 1.6 | `agy` | `/umsatzsteuer-voranmeldung` oder `/euer` |

**Nicht getestet**, sollte laut Anbieter gehen: [Codex](https://learn.chatgpt.com/docs/build-skills), [Cursor](https://cursor.com/docs/context/skills), [GitHub Copilot](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills), [Gemini CLI](https://geminicli.com/docs/cli/skills/) und [OpenCode](https://opencode.ai/docs/skills/). Wie du dort einen Skill aufrufst, steht beim Anbieter.

Der Skill für die Holding heißt `jahresabschluss-holding`. Getestet ist er bisher nur mit Claude Code, an einer erfundenen Holding mit Dividende und Rechnungen aus dem Ausland.

**Anderer Agent?** Er muss Dateien lesen und Befehle ausführen können. Schreib ihm: „Lies `AGENTS.md` und folge der Anleitung.“

**KI-Programm ohne Terminal?** Der [MCP-Server](docs/mcp.md) gibt ihm die Rechenbefehle und einen Ordner zum Lesen. Mit der Claude-App ist das erst kurz ausprobiert.

## Umsatzsteuer-Voranmeldung oder EÜR mit eigenen Zahlen

1. Lege einen Ordner **außerhalb** dieses Projekts an, z. B. `~/Steuerunterlagen/2026/`. Dort kommen Belege und Kontoauszüge hinein. Nenn ihn nicht `Steuern`, wenn daneben der Ordner `steuern` liegt: Auf Mac und Windows ist das meist derselbe. Nutzt du schon einen Ordner `~/Steuern` außerhalb dieses Projekts, behalt ihn. [Schon Belege im Projekt?](docs/steuerordner.md#belege-liegen-im-ordner-des-programms)
2. Starte deinen Agenten im Ordner `steuern` und sag, was du brauchst: „Bereite meine Umsatzsteuer-Voranmeldung für März 2026 vor. Meine Unterlagen liegen in ~/Steuerunterlagen/2026.“
3. Der Agent fragt nach, was fehlt, und legt deine Buchungsdatei in deinem Ordner an. Das Format steht in [`docs/buchungsdatei.md`](docs/buchungsdatei.md).
4. Lade deinen Kontoauszug als CAMT.053, CSV oder Excel herunter und lass ihn [mit den Buchungen abgleichen](docs/kontoabgleich.md). So siehst du, was fehlt oder doppelt ist. Gibt es nur ein PDF, z. B. von der Kreditkarte, überträgt der Agent es in eine [Auszugsdatei](docs/auszugsdatei.md), und das Programm prüft, ob sie aufgeht. Aus Qonto und Stripe holt [`pnpm abruf`](docs/abruf.md) Umsätze und Belege. Aus der CSV von Depot, Broker oder Börse macht [`depotimport`](docs/depotimport.md) die Einträge für Anlage KAP, Krypto oder Holding. Auch deine Belege kann das Programm [nummerieren und verbinden](docs/belegablage.md).
5. Fehlt ein Beleg noch, kannst du die Zahl als [Schätzung](docs/abgabe.md) markieren. `pnpm steuern abgabe` sagt dir vor der Abgabe, ob noch etwas offen ist.
6. Prüfe das Ergebnis und trag es mit seiner Hilfe in „Mein ELSTER“ ein. Den Knopf zum Versenden drückst du.

Für die Einkommensteuer gibt es den Skill `einkommensteuer` und die [Einkommensteuerdatei](docs/einkommensteuerdatei.md). Für den Jahresabschluss einer Holding geht es genauso, das Format steht in [`docs/holdingdatei.md`](docs/holdingdatei.md). Für eine GmbH oder UG mit laufendem Geschäft gibt es den Skill `jahresabschluss-gmbh` und die [Abschlussdatei](docs/abschlussdatei.md). Für eingebrachte GmbH-Anteile gibt es den Skill `anteilstausch`, das Format steht in [`docs/anteilstauschdatei.md`](docs/anteilstauschdatei.md). Für eine vermietete Wohnung gibt es den Skill `anlage-v` und die [Vermietungsdatei](docs/vermietungsdatei.md). Einen Bescheid vergleicht der Skill `steuerbescheid` mit deiner Erklärung, das Format steht in [`docs/bescheiddatei.md`](docs/bescheiddatei.md). Für Angestellte gibt es den Skill `anlage-n` und die [Datei für die Anlage N](docs/anlage-n-datei.md). Für Zinsen, Dividenden und Aktien gibt es `anlage-kap` und die [Datei für die Anlage KAP](docs/anlage-kap-datei.md). Mit einem Agenten durchgespielt sind diese Skills noch nicht.

**Datenschutz:** Das Rechenprogramm läuft nur auf deinem Rechner. Eine Verbindung ins Netz öffnet es nur, wenn du `pnpm abruf qonto` oder `pnpm abruf stripe` startest: dann zu Qonto oder Stripe, nur zum Lesen, mit einem Schlüssel aus dem Schlüsselbund deines Systems. Alle anderen Befehle, die App und der MCP-Server öffnen keine. Näheres steht unter [Abruf](docs/abruf.md#wann-eine-verbindung-entsteht). Was der Agent liest, also auch deine Belege, geht an den Anbieter des Agenten. Lies vorher, was er damit macht. Willst du das nicht, schreib die Buchungsdatei von Hand und nutze nur die Befehle oben.

## Deine Zahlen im Browser ansehen

```sh
pnpm app --beispiel            # erfundenes Fotostudio
pnpm app ~/Steuerunterlagen    # dein Ordner
```

Die App zeigt den nächsten Schritt mit Frist und Betrag, die Umsatzsteuer je Zeitraum, Einnahmen, Ausgaben und Gewinn. Jede Zahl führt bis zu den Buchungen und ihren Belegen. Für Holding, Anteilstausch und Schenkung oder Erbschaft gibt es je eine Seite mit Ergebnis und Fristen. Hat die Holding ein Depot, zeigt die App jedes Wertpapier und führt von jeder Summe zu Kauf, Verkauf und Ausschüttung.

Als Excel-Datei laden oder als PDF drucken geht auch. Im Terminal macht das [`--tabelle`](docs/tabellen.md).

Für „Mein ELSTER“ gibt es eine Seite zum Danebenlegen oder Drucken. Unter „Offen“ steht, was fehlt und wie du es löst.

Die App läuft nur auf deinem Rechner, ändert keine Datei und sendet nichts. Buchungen erfassen kann sie noch nicht. PDFs mit Skripten, SVG- und HTML-Dateien zeigt sie aus Sicherheit nicht.

## Häufige Fragen

### Kann ich die Umsatzsteuer-Voranmeldung selber machen?

Ja. Du brauchst ein Konto bei [ELSTER](https://www.elster.de), deine Rechnungen und den Kontoauszug. Dieses Werkzeug rechnet die Kennzahlen aus und der Agent zeigt dir, wo sie hingehören.

### Bis wann muss die Voranmeldung beim Finanzamt sein?

Bis zum 10. Tag nach Ende des Monats oder Quartals. Alle Tage stehen in den Übersichten für [2027](docs/steuerwissen/umsatzsteuer-voranmeldung-frist-2027.md), [2026](docs/steuerwissen/umsatzsteuer-voranmeldung-frist-2026.md) und [2025](docs/steuerwissen/umsatzsteuer-voranmeldung-frist-2025.md).

### Was ist mit Laptop und Handy, die ich auch privat nutze?

Das geht, auch der Handyvertrag. Du nennst den betrieblichen Anteil, das Programm teilt Kosten und Vorsteuer. Bei der Umsatzsteuer hast du für Geräte zwei Wege. [So funktioniert es](docs/steuerwissen/laptop-handy-privat-und-geschaeftlich-2026.md).

### Rechnet die KI meine Steuern aus?

Nein. Der Agent ordnet Belege zu und erklärt. Jede Zahl im Ergebnis kommt aus Code mit Tests, deren Ergebnisse von Hand nachgerechnet sind. Prüfen solltest du trotzdem: Ordnet der Agent einen Beleg falsch zu, stimmt auch das Ergebnis nicht.

### Kann ich damit meine Einkommensteuererklärung machen?

Ja, in vielen Fällen: allein oder als Paar, mit Kindern, mit Lohn, gesetzlicher Rente, Pension oder Betriebsrente, eigenem Betrieb, vermieteter Wohnung, Kapitalerträgen, Krypto und dem privaten Verkauf einer Immobilie. `pnpm steuern est` rechnet alles zusammen, prüft, ob Kindergeld oder Freibetrag besser ist, und vergleicht mit Lohnsteuer und Vorauszahlungen. Miete aus dem Ausland geht für [einige Staaten](docs/auslandsdatei.md). Bei Rente aus privater Versicherung, Riester, Pensionskasse oder Direktversicherung, Lohn aus dem Ausland, Umzug über die Grenze oder Abfindungen bricht es ab. Verluste aus anderen Jahren zieht es ab, außer zusammen mit Kapitalerträgen. Kirchensteuer rechnet es nur auf Kapitalerträge. Abgeben musst du selbst in „Mein ELSTER“.

### Bis wann kann ich gegen einen Steuerbescheid Einspruch einlegen?

Meist einen Monat, nachdem er als bekannt gegeben gilt. Das ist nicht das Datum im Bescheid, sondern beim Brief im Inland der vierte Tag nach dem Versand, verschoben auf einen Werktag. `pnpm steuern bescheid` rechnet den Tag aus, auch für Bescheide in „Mein ELSTER“, und zeigt, wo das Finanzamt abweicht. Ob sich ein Einspruch lohnt, sagt es nicht.

### Geht das auch für eine GmbH, UG oder Holding-GmbH?

Die Umsatzsteuer-Voranmeldung geht für jede GmbH und UG. Den Jahresabschluss mit Bilanz, Körperschaft- und Gewerbesteuer gibt es für zwei Fälle:

- **Laufendes Geschäft** (`pnpm steuern gmbh`): kleine GmbH oder UG, auch mit Angestellten und im Jahr der Gründung. Bei einer GmbH darf ein Teil des Stammkapitals noch offen sein.
- **Kleine Holding** (`pnpm steuern holding`): nur Privatpersonen als Gesellschafter, keine Angestellten, keine eigenen Umsätze, Beteiligungen nur an Kapitalgesellschaften in Deutschland.

Alle Bedingungen stehen in der [Liste](docs/was-geht-nicht.md).

Woher eine Zahl kommt, zeigt bei beiden `pnpm steuern buecher`: Konto, Buchung und Beleg, auch mitten im Jahr. In der App geht das mit Klicks. Wie, steht in [`docs/buecher.md`](docs/buecher.md). Für eine Steuerkanzlei gibt `pnpm steuern datev` die Buchungen [im DATEV-Format](docs/datev.md) aus. Kommen Buchungen von der Kanzlei, vergleicht [`pnpm steuern datev-lesen`](docs/datev-lesen.md) sie mit deinen.

SAFEs und Wandlungen sind steuerlich nicht abschließend geklärt. Das Programm rechnet dort nur mit einer Annahme, die du selbst wählst. „Mein ELSTER“ nimmt keine E-Bilanz an, dafür brauchst du ein eigenes Programm. `--saldenliste` gibt die Konten dafür aus, `--ebilanz` eine fertige XBRL-Datei als Entwurf. Beides ist mit einem solchen Programm noch nicht ausprobiert.

Noch hat keine Steuerberatung die Teile für Holding und GmbH gegengelesen. Lass deinen ersten echten Abschluss prüfen.

### Ich habe meine GmbH-Anteile in meine Holding eingebracht. Was muss ich tun?

Sieben Jahre lang jedes Jahr bis 31. Mai nachweisen, dass die Holding die Anteile noch hat. `pnpm steuern anteilstausch` nennt alle Fristen, prüft geplante Schritte, rechnet mit deinen Werten, was ein Verkauf kosten würde, und schreibt eine Vorlage für den Brief. Es unterstützt nur Anteile aus dem Privatvermögen, die zum Buchwert eingebracht wurden. Auch dieses Modul hat noch keine Steuerberatung gegengelesen.

### Kann mir hier jemand bei meinem Steuerfall helfen?

Nein, Fragen zu deinem eigenen Fall können wir nicht beantworten. Frag dein Finanzamt oder eine Steuerberatung. Klappt die Installation nicht oder stimmt eine Zahl nicht, [melde es hier](https://github.com/hecker/steuer/issues/new/choose), bitte ohne echte Daten.

### Was kostet das?

Für deine eigenen Zwecke nichts, auch in der eigenen Firma. Der KI-Agent kann etwas kosten, das hängt vom Anbieter ab.

## Steuerwissen zum Nachlesen

Kurze Antworten mit amtlicher Quelle und Prüfdatum: [alle Themen](docs/steuerwissen/README.md). Zum Beispiel:

- [Wie hoch ist die Kleinunternehmer-Grenze 2026?](docs/steuerwissen/kleinunternehmer-grenze-2026.md)
- [Ausländische Rechnung ohne Umsatzsteuer: Was muss ich melden?](docs/steuerwissen/umsatzsteuer-auslaendische-rechnungen-13b-2026.md)
- [Anlage EÜR 2026: Welche Ausgabe gehört in welche Zeile?](docs/steuerwissen/anlage-euer-zeilen-kennzahlen-2026.md)

## Mitmachen

Fehler melden, eine veraltete Regel nennen, Text oder Code verbessern: So geht es in [CONTRIBUTING.md](CONTRIBUTING.md). Bitte nie echte Belege, Steuernummern oder Firmenzahlen posten.

Bekannte Fehler und Ideen stehen in den [Issues](https://github.com/hecker/steuer/issues). Wie das Repo aufgebaut ist, steht in [AGENTS.md](AGENTS.md#aufbau).

## Lizenz

[PolyForm Shield 1.0.0](LICENSE.md): Du darfst den Quellcode für eigene Zwecke nutzen und ändern, auch in der eigenen Firma. Ein Konkurrenzprodukt darfst du daraus nicht machen. Der Projektinhaber darf das Projekt auch selbst kommerziell anbieten.

Für die [Vorlagen](https://steuer.so/vorlagen) gilt eine [Ausnahme](LICENSE-VORLAGEN.md): Du darfst die Vorlagen kostenlos für dich, deinen Betrieb und deine Kunden ausfüllen, anpassen und verwenden, auch geschäftlich. Ausgefüllte Dokumente gehören dir und dürfen weitergegeben werden. Nicht erlaubt ist, die leeren Vorlagen oder die Sammlung zu verkaufen oder als eigenes Vorlagenangebot zu veröffentlichen.

Zeichen, Farben und Regeln für Texte und Bilder über steuer.so: [steuer.so/design](https://steuer.so/design), für KI-Agenten [DESIGN.md](DESIGN.md).
