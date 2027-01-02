# Beispiel: Muster Kranichsee Beteiligungen GmbH, Jahr 2026

**Alles hier ist frei erfunden.** Kim Muster hält 100 % der GmbH und führt sie ohne Gehalt. Die GmbH kauft, hält und verkauft nur Beteiligungen. Der Hebesatz von Musterstadt ist 400 %.

| Datei | Inhalt |
|---|---|
| `stammdaten.json`, `vertraege.json`, `kontoumsaetze.csv` | **Aufgabe:** Gesellschaft, Vorjahreswerte, Verträge, Kontoauszug |
| `kontenplan.csv`, `buchungen.csv`, `loesung.json` | **Musterlösung:** Konten, alle Buchungen, Abschluss und Steuern |
| [`beispiel/holding-2026.json`](../../beispiel/holding-2026.json) | Dieselbe Aufgabe im Format des Rechenkerns |
| `pruefaelle.json` | Kleine Grenzfälle für Tests, etwa 9,99 % und 10 % |

Beträge in JSON sind Cent. Der Kontenplan ist ein eigener, kein DATEV-Kontenrahmen. Die Regeln mit Quellen stehen in [wissen/README.md](../wissen/README.md).

## 1. Anfangsbilanz am 01.01.2026

| Vermögen | € | Kapital und Schulden | € |
|---|---:|---|---:|
| Beteiligungen | 178.000,00 | Stammkapital | 25.000,00 |
| Wandeldarlehen Gezeitenlabor | 50.000,00 | Kapitalrücklage | 200.000,00 |
| Zinsforderung daraus | 1.500,00 | Verluste bis 2025 | −14.500,00 |
| Bank | 41.500,00 | Rückstellung Jahresabschluss | 500,00 |
| | | Darlehen von Kim | 60.000,00 |
| **Summe** | **271.000,00** | **Summe** | **271.000,00** |

Der steuerliche Verlustvortrag beträgt nur 14.200 €: 300 € Verlust aus einem Anteilsverkauf 2025 zählen steuerlich nicht.

## 2. Was 2026 passiert

| Vorgang | Rechnung | Ergebnis vor Steuern |
|---|---|---:|
| Dividende Algenwerk (6 %) | ausgezahlt 22.087,50 + einbehaltene Steuer 7.912,50 | 30.000,00 |
| Dividende Blitzkran (12 %) | 14.725,00 + 5.275,00 | 20.000,00 |
| Dividende Cirruspost (20 %) | 8.835,00 + 3.165,00 | 12.000,00 |
| Verkauf Eulenpfad (5 %) | Preis 80.000 − Buchwert 20.000 | 60.000,00 |
| Anwalt für diesen Verkauf | | −2.000,00 |
| Verkauf Farnkraft (11 %) | Preis 6.000 − Buchwert 15.000 | −9.000,00 |
| Wandeldarlehen Gezeitenlabor | 50.000 × 6 % × 180/360 | 1.500,00 |
| Wandeldarlehen Hafenlicht | 30.000 × 8 % × 90/360 | 600,00 |
| SAFE Inselgarn | 10.000 gezahlt, kein Ertrag | 0,00 |
| Darlehen von Kim | 60.000 × 4 % × 270/360 + 40.000 × 4 % × 90/360 | −2.200,00 |
| Darlehen an Kim | 12.000 × 5 % × 180/360 | 300,00 |
| Abschreibung Dünenfunk | Buchwert 25.000 − Wert 5.000 | −20.000,00 |
| Laufende Kosten | siehe unten | −2.795,00 |
| Rest der alten Rückstellung | 500 − 428 | 72,00 |
| **Ergebnis vor Steuern** | | **88.477,00** |

- **Laufende Kosten:** Rechtsberatung 1.190 + 595 (offene Rechnung), Buchhaltungsprogramm 240 (nur das halbe Jahr, der Rest gehört zu 2027), Kontoführung 120, IHK 150, neue Rückstellung für Abschluss und Offenlegung 500. Alles brutto, weil die Holding keine Vorsteuer abziehen darf.
- **Wandlung Gezeitenlabor am 30.06.:** 50.000 € Darlehen und 3.000 € Zinsen (2025 und 2026) werden zu Anteilen von 53.000 €. Die Wandlung selbst bringt keinen Gewinn. Ob das auch für die Steuer gilt, ist amtlich nicht geklärt.
- **SAFE:** steht mit 10.000 € bei den sonstigen Ausleihungen. Auch das ist eine Annahme, siehe „Strittig“ im Wissen.
- **Annahmen:** Die Zinsen mit Kim sind marktüblich und vorher schriftlich vereinbart. Alle Steuerbescheinigungen liegen vor. Kein verkaufter Anteil wurde früher von Kim eingebracht.

## 3. Körperschaftsteuer und Soli

| Schritt | € |
|---|---:|
| Ergebnis vor Steuern | 88.477,00 |
| − Dividenden ab 10 % (Blitzkran, Cirruspost) | −32.000,00 |
| + 5 % davon | 1.600,00 |
| − Gewinn Eulenpfad nach Verkaufskosten (60.000 − 2.000) | −58.000,00 |
| + 5 % davon | 2.900,00 |
| + Verlust Farnkraft, nicht abziehbar | 9.000,00 |
| + Abschreibung Dünenfunk, nicht abziehbar | 20.000,00 |
| **Einkommen vor Verlustabzug** | **31.977,00** |
| − Verlustvortrag | −14.200,00 |
| **Zu versteuern** | **17.777,00** |
| Körperschaftsteuer 15 % = 2.666,55, abgerundet | 2.666,00 |
| Soli 5,5 % | 146,63 |

Die Algenwerk-Dividende bleibt voll drin, weil die Beteiligung unter 10 % liegt.

Einbehalten wurden schon 15.500 € Kapitalertragsteuer und 852,50 € Soli. Das Finanzamt **erstattet** also 12.834,00 € und 705,87 €, zusammen 13.539,87 €.

## 4. Gewerbesteuer

| Schritt | € |
|---|---:|
| Gewinn, wie oben vor Verlustabzug | 31.977,00 |
| + freier Teil der Blitzkran-Dividende (12 %, also unter 15 %) | 19.000,00 |
| + Zinsen an Kim: 2.200 € liegen unter 200.000 € | 0,00 |
| **Gewerbeertrag vor Verlustabzug** | **50.977,00** |
| − Verlustvortrag | −14.200,00 |
| Ergebnis 36.777, abgerundet auf volle 100 | 36.700,00 |
| × 3,5 % = 1.284,50, abgerundet | 1.284,00 |
| **× 400 % = Gewerbesteuer** | **5.136,00** |

## 5. Gewinn- und Verlustrechnung 2026

Nummern nach § 275 Abs. 2 HGB.

| Posten | € |
|---|---:|
| 4. Sonstige betriebliche Erträge | 60.072,00 |
| 8. Sonstige betriebliche Aufwendungen | −13.795,00 |
| 9. Erträge aus Beteiligungen | 62.000,00 |
| 10. Erträge aus Ausleihungen | 2.100,00 |
| 11. Sonstige Zinsen (vom Gesellschafter) | 300,00 |
| 12. Abschreibungen auf Finanzanlagen | −20.000,00 |
| 13. Zinsen und ähnliche Aufwendungen (an den Gesellschafter) | −2.200,00 |
| 14. Steuern vom Einkommen und vom Ertrag | −7.948,63 |
| **17. Jahresüberschuss** | **80.528,37** |

## 6. Bilanz am 31.12.2026

| Vermögen | € | Kapital und Schulden | € |
|---|---:|---|---:|
| A. III. Beteiligungen | 176.000,00 | A. I. Stammkapital | 25.000,00 |
| A. III. Sonstige Ausleihungen | 40.000,00 | A. II. Kapitalrücklage | 200.000,00 |
| B. II. Sonstige Vermögensgegenstände | 26.439,87 | A. IV. Verlustvortrag | −14.500,00 |
| B. IV. Bank | 94.579,50 | A. V. Jahresüberschuss | 80.528,37 |
| C. Rechnungsabgrenzung | 240,00 | B. Steuerrückstellungen | 5.136,00 |
| | | B. Sonstige Rückstellungen | 500,00 |
| | | C. Offene Rechnungen | 595,00 |
| | | C. Darlehen von Kim | 40.000,00 |
| **Summe** | **337.259,37** | **Summe** | **337.259,37** |

- **Beteiligungen:** Algenwerk 30.000, Blitzkran 48.000, Cirruspost 40.000, Dünenfunk 5.000, Gezeitenlabor 53.000.
- **Sonstige Vermögensgegenstände:** Steuererstattung 13.539,87, Darlehen an Kim mit Zinsen 12.300, Zinsen Hafenlicht 600.
- **Größe:** Nach den Zahlen wäre die GmbH eine Kleinstgesellschaft. Als reine Beteiligungsholding ist sie trotzdem „klein“ und braucht einen Anhang.
- **In den Anhang** gehören mindestens: Bewertungsmethoden, die Abschreibung auf Dünenfunk, das Darlehen an Kim (Betrag, Zinssatz, Bedingungen), das Darlehen von Kim und seine Laufzeit, null Arbeitnehmer.

## 7. Danach

- **Ausschüttung 2027:** Verfügbar sind 80.528,37 − 14.500,00 = 66.028,37 €. Beschließt Kim 10.000 €, gehen 2.500,00 € Kapitalertragsteuer und 137,50 € Soli am Tag der Auszahlung an das Finanzamt. Kim bekommt 7.362,50 € (ohne Kirchensteuer).
- **Wäre es eine UG,** müsste sie ein Viertel von 66.028,37 € in die gesetzliche Rücklage einstellen: 16.507,10 € (genau 16.507,0925 €, aufgerundet).
- Beide Verlustvorträge sind aufgebraucht.
