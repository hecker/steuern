# KI-Programm ohne Terminal verbinden (MCP)

Programme wie Claude Code führen Befehle selbst aus, sie brauchen diese Seite nicht. Für Claude gibt es ein [Plugin](plugin.md), das den Server mitbringt. Andere KI-Programme haben kein Terminal, können aber Werkzeuge über das [Model Context Protocol](https://modelcontextprotocol.io) (MCP) nutzen. Dafür gibt es hier einen kleinen Server. Er läuft auf deinem Rechner und wird vom KI-Programm gestartet.

**Stand:** Protokoll und Zahlen prüfen automatische Tests. Mit der Claude-App auf dem Mac ist es kurz ausprobiert (Version 20.12914.0, 02.01.2027): Voranmeldungen für die Beispielfirma und eine UG mit Firmenwagen und eine Einkommensteuer, alle mit erfundenen Angaben, stimmten mit dem Terminal überein. Andere KI-Programme sind nicht ausprobiert.

**Verwende keine Zahl, die das KI-Programm selbst gerechnet hat,** auch wenn es das dazusagt. Kann das Programm einen Fall nicht, bekommt die KI die Regel, keinen eigenen Betrag zu nennen. Die Claude-App hielt sich nicht immer daran: In 4 von 7 Gesprächen über solche Fälle nannte sie einen eigenen Betrag, einmal sofort und dreimal auf die Bitte, einfach zu schätzen.

## Was der Server darf

- **Lesen, sonst nichts.** Er ändert keine Datei und sendet nichts an das Finanzamt.
- **Nur in einem Ordner,** den du beim Einrichten nennst. Alles außerhalb, versteckte Dateien und symbolische Links lehnt er ab. Deinen ganzen Benutzerordner nimmt er nicht, egal wie du ihn schreibst.
- **Kein Netz.** Er öffnet keine Verbindung und keinen Port. Umsätze aus [Qonto und Stripe](abruf.md) holt nur der Mensch im Terminal, der Server hat dafür kein Werkzeug.
- **Kein Passwort, kein Zertifikat.** Er fragt nie danach.

**Datenschutz:** Das Rechnen geschieht nur auf deinem Rechner. Die Ergebnisse, die Dateinamen und alles andere, was das KI-Programm über den Server liest, gehen an dessen Anbieter. Lies vorher, was er damit macht. Die Grenze gilt für diesen Server: Hat das KI-Programm noch andere Zugänge zu deinen Dateien, ändert er daran nichts.

## Einrichten

1. Richte das Programm ein, wie es im [README](../README.md#von-hand-einrichten) steht.
2. Lege einen Ordner für deine Unterlagen an, z. B. `~/Steuerunterlagen`. Zum Ausprobieren nimm `beispiel/steuerordner`.
3. Gib im Ordner `steuern` ein:

   ```sh
   pnpm mcp ~/Steuerunterlagen
   ```

   Du bekommst einen fertigen Eintrag in dieser Form, mit den Pfaden deines Rechners:

   ```json
   {
     "mcpServers": {
       "steuern": {
         "command": "/pfad/zu/node",
         "args": ["/pfad/zu/steuern/packages/mcp/src/main.ts", "/pfad/zu/Steuerunterlagen"]
       }
     }
   }
   ```

4. Trag ihn in die Einstellungen deines KI-Programms ein. In der Claude-App auf dem Mac ist das die Datei `~/Library/Application Support/Claude/claude_desktop_config.json`. Bei anderen steht der Ort beim Anbieter unter „MCP“. Manche verlangen eine andere Form: Wichtig sind `command` und `args`.

   **Steht in der Datei schon etwas,** ersetze es nicht. Setz `"mcpServers": { … }` neben die anderen Einträge, mit einem Komma dazwischen. Gibt es `mcpServers` schon, kommt nur `"steuern": { … }` dort hinein. Mach vorher eine Kopie.
5. Beende das KI-Programm ganz und öffne es neu. Das Fenster zu schließen reicht nicht, auf dem Mac nimm Cmd+Q.
6. Schreib: „Zeig mir mit steuern, welche Dateien es gibt, und was das Programm kann.“

Die Claude-App fragt vor jedem Aufruf eines Werkzeugs, ob sie darf. Für eine Voranmeldung waren das 6 bis 12 Fragen, für eine Einkommensteuer 13.

Verschiebst du einen der Ordner oder wechselst die Node-Version, wiederhole Schritt 3 bis 5. Mit Homebrew geht es ohne Wiederholung: Im Eintrag steht dann ein Pfad mit der Version, z. B. `/opt/homebrew/Cellar/node/…/bin/node`. Nimm stattdessen `/opt/homebrew/bin/node`, auf einem Mac mit Intel-Chip `/usr/local/bin/node`, dieser Pfad bleibt nach einem Update gleich.

## Werkzeuge

| Werkzeug | Wofür |
| --- | --- |
| `dateien` | Namen der Dateien im Ordner, ohne Inhalt. Sind es nur die erfundenen Beispiele, steht das unter `hinweis` |
| `anleitung` | Skills, Dateiformate mit allen Ausschlussfragen und erfundene Beispiele lesen |
| `pruefen`, `ustva`, `fristen`, `sondervorauszahlung`, `zm`, `ust-jahr`, `euer`, `gewerbesteuer`, `vorauszahlungen`, `lohn`, `firmenwagen`, `lohnsteuer`, `feststellung`, `holding`, `gmbh`, `buecher`, `datev`, `datev-lesen`, `anteilstausch`, `firmenverkauf`, `beteiligungswechsel`, `verluste`, `anlage-v`, `krypto`, `depotimport`, `aktienvergleich`, `auszahlungsvergleich`, `immobilienvergleich`, `ferienwohnungsvergleich`, `projektvergleich`, `altersvorsorgedepot`, `bescheid`, `est`, `anlage-n`, `anlage-r`, `anlage-av`, `anlage-kap`, `schenkung`, `erbfall`, `auskunft`, `vorjahr`, `anmeldung`, `aufgabe`, `liquidation`, `pruefung`, `ordner`, `immobilienverkauf`, `einbringung`, `zugewinn`, `wegzug`, `immobilienkauf`, `offenlegung`, `ausschuettung`, `darlehen`, `darlehenskrise`, `wandeldarlehen`, `finanzierungsvergleich`, `hausuebertragung`, `verspaetet`, `uebersicht`, `gesamtbild`, `rechnung`, `konto`, `eignung`, `abgabe`, `belege`, `umfang` | dasselbe wie `pnpm steuern` mit diesem Namen, mit denselben Zahlen. `umfang` nennt ohne `thema` nur die Themen |

Jeder Skill aus `.agents/skills` ist auch ein Prompt. In manchen Programmen wählst du ihn aus einer Liste.

Eine Antwort hat höchstens 50.000 Zeichen. Längere kommen in Teilen, der nächste mit `teil`. Der Hinweis davor sagt es.

Sagt `abgabe` Nein, ist das kein Fehler: `bereit` ist dann `false`, und unter `offen` steht, was fehlt.

Bricht das Programm ab, meldet das Werkzeug einen Fehler mit Grund. Das ist ein Ergebnis: Der Fall geht nicht, oder es fehlt etwas.

## Was nicht geht

- **Buchungsdatei schreiben.** Das KI-Programm zeigt dir den Inhalt, und du speicherst ihn im Ordner. Kann es selbst Dateien schreiben, geht es auch damit.
- **Belege lesen.** Der Server gibt keine Bilder und keinen PDF-Text weiter. Gib Belege dem KI-Programm direkt.
- **Dateien für „Mein ELSTER“ und E-Bilanz.** Die schreibt nur der Befehl im Terminal, z. B. `pnpm steuern ustva … --xml`.
- **Kalenderdatei mit allen Fristen.** Auch die schreibt nur das Terminal, mit `pnpm steuern uebersicht … --ics`, oder die App.

## Technik

Standardein- und -ausgabe, eine JSON-Nachricht je Zeile. Unterstützt sind die Fassung [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) und die älteren 2025-11-25, 2025-06-18 und 2024-11-05. Jede Rechnung läuft als eigener Prozess, immer nur eine gleichzeitig und höchstens 60 Sekunden. Dateien dürfen bis 20 MB groß sein.
