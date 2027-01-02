# Bauplan Holding

Zielfall: GmbH oder UG, Privatpersonen als Gesellschafter, keine Angestellten, wenige Buchungen, Beteiligungen an deutschen Kapitalgesellschaften. Stand 31.12.2026.

## 1. Was das Werkzeug tut

**Zuverlässig rechnen** (feste Regeln, Test ist die [Musterlösung](beispiel/README.md)): Buchungen aus Kontoauszug und Verträgen, Zinsen, Abgrenzungen, Bilanz und GuV, § 8b KStG, Körperschaftsteuer mit Soli, Gewerbesteuer, Verlustvorträge, UG-Rücklage, Steuerabzug bei Ausschüttungen, Fristen.

**Nachfragen**, weil es kein Kontoauszug zeigt:
- Wie hoch war jede Beteiligung am 1. Januar, was kam im Jahr dazu?
- Liegt zu jeder Dividende die Steuerbescheinigung vor? Kam etwas aus dem Einlagekonto?
- Hat eine Beteiligung dauerhaft an Wert verloren? Womit belegt?
- Darlehen mit dem Gesellschafter: vorher schriftlich vereinbart, Zins marktüblich?
- Greift die Holding in Beteiligungen ein oder berechnet sie Leistungen? (Größenklasse, Umsatzsteuer)
- Rechnungen aus dem Ausland: Was wurde geleistet, steht Umsatzsteuer darauf, hat die Holding eine USt-IdNr.? Unklares bleibt im Ergebnis offen.
- Einlagen noch nicht voll gezahlt? Anzeichen, dass eine Beteiligung weniger wert ist?
- Wandlung mit Abschlag?
- Bescheide des Vorjahres: Verlustvorträge, Einlagekonto, Vorauszahlungen.

**Abbrechen und an eine Steuerberatung verweisen:**
- **Krise:** Schulden höher als das Vermögen, halbes Stammkapital verloren, Rechnungen nicht bezahlbar oder in den nächsten 24 Monaten absehbar nicht. Bei Verdacht auf Insolvenzreife zusätzlich sofort Rechtsberatung, die Antragsfrist läuft.
- **Struktur:** Organschaft, Umwandlung, Liquidation, mehr als 50 % der Holding-Anteile übertragen, Konzernabschluss, Beteiligung an Personengesellschaften.
- **Eingebrachte Anteile:** Verkauf von Anteilen, die der Gesellschafter in den letzten sieben Jahren unter Wert eingebracht hat ([§ 22 UmwStG](https://www.gesetze-im-internet.de/umwstg_2006/__22.html)).
- **Ausland:** ausländische Beteiligung, ausländischer Gesellschafter, Geschäftsleitung im Ausland.
- **Ungeklärt:** Verkauf oder Abschreibung eines SAFE, sein Ausfall nur mit mehr als 25 % Anteil ohne Nachweis; offene Zinsen eines ausgefallenen Darlehens bei mehr als 25 % Anteil; mögliche verdeckte Gewinnausschüttung; Immobilien.
- **Depot:** Finanzunternehmen nach § 8b Abs. 7 KStG, Optionen und andere Derivate, Kredit auf das Depot, Fremdwährungskonten, Kapitalmaßnahmen, Staking und Lending. Aktien, Fonds, Anleihen und Kryptowerte ohne solche Fälle rechnet das Werkzeug ([`depot`](../docs/holdingdatei.md#depot)).

Abbrechen heißt: Das Werkzeug nennt den Grund und gibt keine fertigen Steuerzahlen aus.

## 2. Wie die E-Bilanz zum Finanzamt kommt

„Mein ELSTER“ nimmt keine E-Bilanz an ([Beleg](wissen/README.md#2-e-bilanz)). Zwei Wege:

1. **Zuerst: Saldenliste ausgeben**, die ein vorhandenes Programm einliest und sendet. [myebilanz](https://www.myebilanz.de/050-funktionen.php) (Windows) liest Kontensalden als CSV und sendet laut Anbieter schon in der [kostenlosen Fassung](https://www.myebilanz.de/075-plus-funktionen.php). Von uns noch nicht ausprobiert.
2. **Später: selbst senden** mit [ERiC](https://www.elster.de/elsterweb/infoseite/entwickler), der kostenlosen Bibliothek der Finanzverwaltung. Nötig sind eine Registrierung als Hersteller, ein ELSTER-Zertifikat der GmbH und ein lokales Programm, das eine C-Bibliothek laden kann. Ob ERiC mit unserem Programm ausgeliefert werden darf, ist vorher zu klären.

Körperschaftsteuer, Gewerbesteuer und Kapitalertragsteuer tippt man in „Mein ELSTER“ ein, Bilanz und Anhang gehen über das Unternehmensregister. Dafür gibt das Werkzeug Ausfüllhilfen aus.

## 3. Was der Rechenkern braucht

- **Doppelte Buchführung** als eigenes Modul neben den einfachen Buchungen: Soll gleich Haben je Buchung, Beträge in Cent, festgeschriebene Jahre. Ein Konto ohne Bilanzposten ist ein Fehler und darf nie still fehlen.
- **Eigener kleiner Kontenplan** wie im Beispiel. Eine Zuordnung zu SKR04 kommt für den Import alter Daten dazu, vorher Nutzungsrechte klären.
- **Vorjahreswerte:** Schlusssalden sind Anfangssalden. Verlustvorträge und Einlagekonto kommen aus den Bescheiden, nicht aus der Bilanz.
- **Verzeichnis der Beteiligungen und Darlehen:** Anteil mit Datum, Anschaffungskosten, Abschreibungen, Verträge.
- **Wissen:** Die JSON-Dateien liegen beim Rechenkern. Sätze wie 5,5 % und 3,5 % rechnet er mit ganzen Zahlen.

## 4. Reihenfolge

Punkte 1 bis 6 sind umgesetzt, mit diesen Lücken: Ausfüllhilfe meist ohne Zeilen, kein Entwurf für Anhang und Beschluss, kein Import von Kontoauszügen, Saldenliste noch nicht mit myebilanz ausprobiert, E-Bilanz-Datei (`--ebilanz`) noch nicht mit ERiC geprüft.

1. **Doppelte Buchführung:** Konten, Buchungen, Anfangssalden, Saldenliste. Test: `buchungen.csv` ergibt die Bilanz aus `loesung.json`.
2. **Steuern:** § 8b, Körperschaftsteuer, Soli, Gewerbesteuer, Verluste, Steuerrückstellung. Test: `loesung.json` und `pruefaelle.json`.
3. **Vorgänge:** aus Verträgen und Kontoauszug werden Buchungen, mit Nachfragen und Abbruchgründen.
4. **Abschluss:** Bilanz, GuV, Anhang, Beschluss, Fristenliste, Ausschüttung.
5. **Ausfüllhilfen:** Zeilen der Vordrucke prüfen (noch offen) und ausgeben, dazu die Saldenliste für die E-Bilanz. Einmal mit einer Testsendung ausprobieren.
6. **Skill für KI-Agenten**, der durch das Jahr führt und nur mit den festen Regeln rechnet.
7. **ERiC** im lokalen Programm.

Vor dem ersten echten Einsatz sollte eine Steuerberaterin oder ein Steuerberater Musterlösung und strittige Punkte gegenlesen.
