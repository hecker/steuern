# Vor der Abgabe prüfen: Schätzungen und offene Punkte

`abgabe` prüft alles auf einmal und sagt Ja oder Nein: Ist noch etwas geschätzt, eine Frage offen oder ein Umsatz auf dem Konto unerklärt? Der Befehl ändert keine Datei und sendet nichts.

```sh
pnpm steuern abgabe packages/cli/beispiel/abgabe/buchungen-2026.json --zeitraum 2026-Q1 --auszug packages/cli/beispiel/abgabe/auszug-2026-q1.xml --kontoangaben packages/cli/beispiel/abgabe/konto-2026.json
```

Mit `--zeitraum 2026-Q2` sagt dasselbe Beispiel Nein. Mit `--json` kommt das Ergebnis für Programme, `bereit` ist dann `true` oder `false`.

**Ja heißt nur:** In den geprüften Dateien ist nichts mehr offen. Ob alles vollständig und richtig ist, weiß das Programm nicht. Vergleiche die Zahlen selbst, bevor du sendest.

## 1. Eine Zahl schätzen

Fehlt ein Beleg noch, trag die geschätzte Zahl an ihrer normalen Stelle ein und markier sie mit `schaetzungen` im selben Eintrag:

```json
{
  "id": "a02", "art": "ausgabe", "text": "Leder", "kategorie": "waren", "steuerfall": "inland-19",
  "netto": "200,00", "steuer": "38,00",
  "rechnungsdatum": "2026-06-15", "leistungsdatum": "2026-06-15", "zahlungsdatum": "2026-06-15",
  "schaetzungen": [
    {
      "felder": ["netto", "steuer"],
      "grund": "Die Rechnung ist noch nicht da",
      "grundlage": "Gleiche Menge Leder wie im Juni 2025, damals 200,00 € netto",
      "ersetztDurch": "Rechnung der Gerberei über die Lieferung vom 15.06.2026"
    }
  ]
}
```

| Feld | Bedeutung |
| --- | --- |
| `felder` | welche Zahlen in diesem Eintrag geschätzt sind |
| `grund` | warum der Beleg fehlt |
| `grundlage` | woher die Zahl kommt |
| `ersetztDurch` | welcher Beleg sie ersetzt |

- Alle vier Felder sind Pflicht. Fehlt eines, bricht jeder Befehl ab.
- Das geht in jeder Datei mit deinen Angaben, auch bei Holding, Vermietung oder Einkommensteuer. In Kontoangaben geht es nicht.
- Nur Zahlen lassen sich schätzen. Ein unklarer Tag, ein Text oder ein Ja oder Nein gehört als Frage in die Liste offener Punkte.
- **Der Beleg ist da:** Trag die richtigen Zahlen ein und lösch `schaetzungen`.
- Verlangt ein Feld selbst eine Vorhersage, z. B. die erwartete Steuer in der [Auskunftsdatei](auskunftsdatei.md), ist das keine Schätzung in diesem Sinn. Das gilt auch für die Kilometer eines Autos vor Jahresende: Für die Voranmeldung reicht eine begründete Annahme, z. B. nach dem Vorjahr. `ustva` zeigt sie bei den Hinweisen. Vor der Jahreserklärung trägst du die echten ein.

Jeder Befehl rechnet mit der Schätzung weiter und schreibt darüber „VORLÄUFIG, NICHT ABGEBEN“. Bei `--json` stehen dafür `vorlaeufig` und `schaetzungen` im Ergebnis.

## 2. Offene Fragen aufschreiben

Fragen stehen in einer Datei im selben Ordner, deren Name mit `offene-punkte` beginnt, z. B. `offene-punkte-2026.md`:

```md
- [x] Falzbein und Ahlen: nur für den Betrieb, ja.
- [ ] 2026-Q2: Bahnfahrt am 03.06.2026: War das ein Besuch beim Kunden?
```

- `[ ]` ist offen, `[x]` ist erledigt.
- Beginnt eine Frage mit einem Monat (`2026-10:`) oder Quartal (`2026-Q4:`), hält sie frühere Zeiträume nicht auf. Ohne so einen Anfang hält sie jede Abgabe auf. Für das ganze Jahr zählen alle Fragen.
- Ein Jahr im Dateinamen gilt nur für dieses Jahr. Ein Thema im Namen, z. B. `offene-punkte-schenkung.md`, gilt nur dafür. `offene-punkte-geldanlage.md` zählt auch für eine Holding mit Depot. Fragen, die deshalb nicht zählen, nennt der Befehl trotzdem.
- Gibt es keine solche Datei, sagt der Befehl das.

## 3. Prüfen

Der Befehl rechnet zuerst wie sonst auch. Bricht die Rechnung ab, gibt es auch hier kein Ja.

| Was du abgibst | Aufruf |
| --- | --- |
| Voranmeldung, Zusammenfassende Meldung | `pnpm steuern abgabe buchungen-2026.json --zeitraum 2026-Q1` |
| Umsatzsteuer-Jahreserklärung, EÜR | `pnpm steuern abgabe buchungen-2026.json` |
| Gewerbesteuer | `pnpm steuern abgabe buchungen-2025.json --anlage gewerbesteuer-2025.json` |
| Gewerbesteuer einer GbR | `pnpm steuern abgabe gbr-2025.json --anlage gewerbesteuer-2025.json --anlage feststellung-2025.json` |
| Feststellungserklärung einer GbR | `pnpm steuern abgabe feststellung-2025.json --anlage gbr-2025.json` |
| Jahresabschluss einer GmbH oder UG | `pnpm steuern abgabe buchungen-2026.json --anlage abschluss-2026.json` |
| Jahresabschluss einer Holding | `pnpm steuern abgabe holding-2026.json` |
| Hinterlegen oder Veröffentlichen | `pnpm steuern abgabe offenlegung-2026.json --anlage holding-2026.json` |
| Einkommensteuer | `pnpm steuern abgabe einkommensteuer-2025.json --anlage buchungen-2025.json` |
| Anlage N, R, AV, KAP oder V, Immobilienverkauf, Schenkung, Anteilstausch, Auskunft | `pnpm steuern abgabe <datei>` |
| Krypto | `pnpm steuern abgabe krypto-2026.json --jahr 2026` |

**Das Geschäftskonto gehört dazu.** Gib zu einer Buchungsdatei die Auszüge mit `--auszug` an und deine Entscheidungen mit `--kontoangaben`. Beides erklärt [Kontoauszug abgleichen](kontoabgleich.md). Der Auszug muss den ganzen Zeitraum abdecken, und du musst jede Zuordnung bestätigt haben.

Gibt es keinen passenden Auszug, z. B. bei einer Holdingdatei, nenn den Grund: `--ohne-auszug "Konto von Hand verglichen"`. Der Grund steht dann in der Ausgabe. Das entscheidest du, nicht dein KI-Programm.

Mit `--zeitraum` gilt: Ist etwas erst danach wichtig, hält es diesen Zeitraum nicht auf und steht getrennt da. Eine frühere Schätzung hält dagegen auch jeden späteren Zeitraum auf, bis der Beleg da ist.

**Ohne `--zeitraum` zählt alles, was in der Jahresdatei steht**, auch eine Zahlung im Januar danach. Sie kann noch zum alten Jahr gehören, z. B. die Umsatzsteuer für das 4. Quartal ([§ 11 EStG](https://www.gesetze-im-internet.de/estg/__11.html)). Gib deshalb auch den Auszug an, auf dem sie steht.

Ein Zeitraum, der noch läuft, bekommt immer ein Nein.

| Rückgabewert | Bedeutung |
| --- | --- |
| 0 | Ja, nichts offen |
| 3 | Nein, etwas ist offen |
| 1 | abgebrochen, kein Ergebnis |
| 2 | falscher Aufruf |

**Für KI-Programme:** Nenn bei einem Nein die offenen Punkte und klär sie einzeln mit dem Menschen. Streich keine Schätzung und hak keine Frage ab, nur damit das Programm Ja sagt.

## 4. Dateien zum Abgeben

Diese Dateien entstehen erst, wenn die Prüfung Ja sagt: `ustva --xml`, `zm --csv`, `--ebilanz` und `--saldenliste` bei `holding` und `gmbh`, `offenlegung --rtf`. Sonst bricht der Befehl ab und nennt, was offen ist. Gib dort dieselben Angaben zum Konto an:

```sh
pnpm steuern ustva packages/cli/beispiel/abgabe/buchungen-2026.json --zeitraum 2026-Q1 --xml --auszug packages/cli/beispiel/abgabe/auszug-2026-q1.xml --kontoangaben packages/cli/beispiel/abgabe/konto-2026.json
```

Für die Datei der Eröffnungsbilanz (`--ebilanz --eroeffnung`) braucht es weder Konto noch abgelaufenes Jahr. Sie hängt nur an Schätzungen in `gruendung` und an offenen Fragen.

Die App zeigt Schätzungen und offene Punkte ebenfalls. Den Kontoauszug sieht sie nicht.

## 5. Voranmeldung vom KI-Programm eintragen lassen

Kann dein KI-Programm einen Browser bedienen, kann es die Werte in das Formular der Umsatzsteuer-Voranmeldung eintragen. Danach liest es jede Kennzahl zurück und vergleicht sie mit dem Ergebnis. **Anmelden, prüfen und absenden tust du.** Andere Formulare füllst du von Hand aus. Den Ablauf gibt der [Skill zur Voranmeldung](../.agents/skills/umsatzsteuer-voranmeldung/SKILL.md) vor. Kann dein KI-Programm das nicht, steht hier mehr zu einem [passenden Browser](browser.md).

- **Noch nicht ausprobiert:** Mit dem echten Formular hat das noch niemand getestet.
- **Dein KI-Anbieter sieht die Seite**, auch Namen und Steuernummer. Das KI-Programm muss dich vorher fragen.
- **Technisch gesperrt ist das Absenden nicht.** Es ist eine Anweisung an das KI-Programm. Bleib dabei und sieh zu.

**Erlaubt ELSTER das?** Das ist offen. Auf den öffentlichen Seiten haben wir am 02.01.2027 weder ein Verbot noch eine Erlaubnis für Programme gefunden, die das Formular im Browser bedienen. Gelesen haben wir [Rechtliches](https://www.elster.de/eportal/infoseite/rechtliches), [Sicherheit](https://www.elster.de/eportal/infoseite/sicherheit_%28allgemein%29) und [Impressum](https://www.elster.de/eportal/helpGlobal?themaGlobal=impressum_public), nach Stichworten durchsucht [Datenschutz](https://www.elster.de/eportal/helpGlobal?themaGlobal=datenschutz_public) und die [Hilfe](https://www.elster.de/eportal/helpGlobal?themaGlobal=help). Nicht gesehen haben wir, was bei der Registrierung und nach dem Anmelden steht. Findest du dort Bedingungen, gelten sie.

Klar ist: ELSTER sagt, Passwort, PIN und dein persönliches Zertifikat gehören nicht in die Hand von Dritten ([Sicherheit](https://www.elster.de/eportal/infoseite/sicherheit_%28allgemein%29), „Geräte- und Passwortsicherheit“ und „Weitergabe von Zertifikaten“). Gib sie auch keinem KI-Programm, auch kein Organisationszertifikat.

## Die Frist läuft ab und etwas fehlt noch

Das Programm entscheidet nicht, ob du trotzdem abgeben darfst. Was belegt ist:

- Angaben in einer Steuererklärung müssen wahr sein, nach bestem Wissen und Gewissen ([§ 150 Abs. 2 AO](https://www.gesetze-im-internet.de/ao_1977/__150.html)), und vollständig ([§ 90 Abs. 1 Satz 2 AO](https://www.gesetze-im-internet.de/ao_1977/__90.html)). Die Voranmeldung zählt dazu ([AEAO zu § 150](https://ao.bundesfinanzministerium.de/ao/2026/Abgabenordnung/Vierter-Teil/Zweiter-Abschnitt/Zweiter-Unterabschnitt/Paragraf-150/inhalt.html)).
- Das Finanzamt kann die Frist verlängern ([§ 109 Abs. 1 AO](https://www.gesetze-im-internet.de/ao_1977/__109.html)).
- Der Erlass kennt vorläufige Angaben, wenn der Sachverhalt noch nicht abschließend bekannt ist und du keine Frist versäumen willst. Die Berichtigung kann dann später nachfolgen ([AEAO zu § 153](https://ao.bundesfinanzministerium.de/ao/2026/Abgabenordnung/Vierter-Teil/Zweiter-Abschnitt/Zweiter-Unterabschnitt/Paragraf-153/inhalt.html)).
- Merkst du später, dass etwas falsch war und dadurch zu wenig Steuer herauskommen kann, musst du das unverzüglich anzeigen und richtigstellen ([§ 153 Abs. 1 AO](https://www.gesetze-im-internet.de/ao_1977/__153.html)).
- Gibst du nichts ab, kann das Finanzamt selbst schätzen ([§ 162 AO](https://www.gesetze-im-internet.de/ao_1977/__162.html)). Was eine verpasste Frist kostet, rechnet `pnpm steuern verspaetet` ([Format](verspaetungsdatei.md)).
- Vorsteuer aus einer Rechnung gibt es erst, wenn du die Rechnung hast ([§ 15 Abs. 1 Satz 1 Nr. 1 Satz 2 UStG](https://www.gesetze-im-internet.de/ustg_1980/__15.html)).

**Offen, dazu haben wir nichts Amtliches gefunden:** ob und wo du eine eigene Schätzung im Formular angeben musst, wann du selbst schätzen darfst und wie genau die Schätzung sein muss. In der Voranmeldung für 2026 gibt es Zeile 55 (Kennzahl 500) für ergänzende Angaben ([Vordruck für 2026](https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Umsatzsteuer/2025-12-29-vordruckmuster-USt-voranmeldung-2026.pdf?__blob=publicationFile&v=7)). Als Grund 1 steht dort „konnten steuererhebliche Sachverhalte nicht erklärt werden“. Ob eine eigene Schätzung darunter fällt, sagt der Vordruck nicht. Frag im Zweifel dein Finanzamt.

## Grenzen

- Der Befehl sieht nur, was in den Dateien steht. Eine Einnahme, die niemand eingetragen und nach der niemand gefragt hat, findet er nur über den Kontoauszug.
- Steht „geschätzt“ nur in einem Text und nicht unter `schaetzungen`, ist das nur ein Hinweis.
- Alle Hinweise und offenen Punkte aus der Rechnung stehen auch hier, bei jeder Datei, die der Befehl prüft. Offene Punkte halten die Abgabe auf, z. B. eine ungeklärte Auslandsrechnung der Holding, die Frage zur Berichtigung der Vorsteuer bei Kleinunternehmern oder eine USt-IdNr. mit falschem Aufbau. Hinweise halten nicht auf. Beginnt einer mit „Offen“, ist meist eine Regel nicht amtlich geklärt. Auch „Bitte klären“ kann dort stehen. Lies die Hinweise vor der Abgabe.
- Die Werte und Hinweise der Anlagen N, R, KAP und V, von Krypto und vom privaten Immobilienverkauf zeigt bei der Einkommensteuer nur ihr eigener Befehl. Prüf auch diese Dateien einzeln mit `abgabe`.
- Lässt sich die EÜR aus einer Buchungsdatei nicht rechnen, kommt für das ganze Jahr ein Nein. Fehlt nur die Umsatzsteuer-Jahreserklärung oder die Zusammenfassende Meldung, steht der Grund bei den Hinweisen. Ein Ja gilt dann nicht für sie. Bei einer GmbH oder UG ohne Abschlussdatei zählt nur die Jahreserklärung, dort hält ihr Abbruch auf.
- Trägst du Zahlen von Hand in „Mein ELSTER“ ein, hält dich niemand auf. Gesperrt sind nur die Dateien dieses Programms.
- Bei einer Liquidation rechnet das Programm nur Zahlen. Eine Prüfung vor der Abgabe gibt es dafür nicht.
- Lohnsteuer-Anmeldung, Gewinnausschüttung und Antrag auf andere Vorauszahlungen prüft der Befehl noch nicht. Die Werte zeigen `lohnsteuer`, `ausschuettung` und `vorauszahlungen`.
- Auch den Fragebogen zur steuerlichen Erfassung und das Ende eines Betriebs prüft der Befehl noch nicht. Die Werte und Fristen zeigen `anmeldung` und `aufgabe`.
- Für den Umzug ins Ausland und eine Außenprüfung zeigen `wegzug` und `pruefung` nur Zahlen, Fristen und Vorlagen. Geprüft wird dafür nichts.
- Nicht geprüft werden Steuerbescheid, Aktienvergleich, Auszahlungsvergleich, Immobilienkauf, Immobilienvergleich, Vergleich für die Ferienwohnung, Projektvergleich, Altersvorsorgedepot, der Vergleich für Geld von den Eltern, der für das Haus der Eltern, die Datei für verpasste Fristen und andere Dateien, aus denen keine Meldung entsteht, z. B. Akte, Vorjahr, Erbfall, Lohn, Darlehen, Firmenverkauf, Beteiligungswechsel und Verluste. Dort gibt es nichts abzugeben.

Quellen geprüft am 01.01.2027.
