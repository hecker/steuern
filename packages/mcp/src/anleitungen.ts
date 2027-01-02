/** Skills und Dateiformate, gelesen aus denselben Dateien wie im Repo. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const WURZEL = resolve(import.meta.dirname, "../../..");
const FORMATE = ["abgabe", "buchungsdatei", "holdingdatei", "abschlussdatei", "buecher", "datev", "datev-lesen", "anteilstauschdatei", "verkaufsdatei", "beteiligungsdatei", "verlustedatei", "vermietungsdatei", "auslandsdatei", "kryptodatei", "aktienvergleichsdatei", "finanzierungsvergleichsdatei", "hausuebertragungsdatei", "auszahlungsvergleichsdatei", "immobilienvergleichsdatei", "ferienwohnungsvergleichsdatei", "projektvergleichsdatei", "altersvorsorgedatei", "bescheiddatei", "einkommensteuerdatei", "anlage-n-datei", "anlage-r-datei", "anlage-av-datei", "anlage-kap-datei", "depotimport", "schenkungsdatei", "erbfalldatei", "gewerbesteuerdatei", "vorauszahlungsdatei", "lohndatei", "lohnsteuerdatei", "feststellungsdatei", "auskunftsdatei", "vorjahrdatei", "anmeldungsdatei", "aufgabedatei", "liquidationsdatei", "pruefungsdatei", "steuerordner", "immobilienverkaufsdatei", "einbringungsdatei", "zugewinndatei", "wegzugsdatei", "immobilienkaufdatei", "offenlegungsdatei", "ausschuettungsdatei", "darlehensdatei", "darlehenskrisedatei", "wandeldarlehensdatei", "verspaetungsdatei", "eignungsdatei", "aktendatei", "kontoabgleich", "auszugsdatei", "abruf", "tabellen", "belegablage", "e-rechnung", "steuerwissen/steuern-senken-regeln-grenzen-2027", "steuerwissen/einzelunternehmen-in-gmbh-umwandeln-2026"];

export interface Skill { name: string; titel: string; beschreibung: string }

const lies = (datei: string): string => readFileSync(resolve(WURZEL, datei), "utf8").replaceAll("\r\n", "\n");
const skilldatei = (name: string): string => `.agents/skills/${name}/SKILL.md`;

export const SKILLS: readonly Skill[] = readdirSync(resolve(WURZEL, ".agents/skills")).sort().map((name) => {
  const text = lies(skilldatei(name));
  return { name, titel: /^# (.+)$/m.exec(text)?.[1] ?? name, beschreibung: /^description: (.+)$/m.exec(text)?.[1] ?? name };
});

/** Ein Skill „e-rechnung“ und eine Seite „docs/e-rechnung.md“ tragen denselben Namen. Deshalb heißen die Seiten wie ihre Datei. */
const SEITEN = FORMATE.map((name) => `docs/${name}.md`);

/** Die erfundenen Beispiele. Nur Namen aus diesen Ordnern, so führt kein Aufruf an eine andere Stelle. */
const BEISPIELE = ["beispiel", "holding/beispiel", "packages/cli/beispiel"].filter((ordner) => existsSync(resolve(WURZEL, ordner))).flatMap((ordner) =>
  readdirSync(resolve(WURZEL, ordner), { recursive: true, encoding: "utf8" }).map((name) => `${ordner}/${name.replaceAll("\\", "/")}`).filter((pfad) => /\.(json|csv|xml|md)$/.test(pfad)).sort());

export const ANLEITUNGEN: readonly string[] = [...SKILLS.map((s) => s.name), ...SEITEN, ...BEISPIELE];

const VORWORT = `Du arbeitest über den MCP-Server „steuern“ und hast vielleicht kein Terminal. Dann gilt für die Anleitung unten:

- Statt „pnpm steuern <befehl> <datei>“ im Terminal rufst du das Werkzeug mit dem Namen des Befehls auf. Es gibt die Zahlen als JSON zurück, ohne „--json“.
- Pfade gelten ab dem freigegebenen Ordner. Welche Dateien es gibt, zeigt „dateien“.
- „docs/….md“, „beispiel/….json“ und andere Skills liest du mit „anleitung“. Installieren musst du nichts.
- Der Server liest nur. Kannst du selbst keine Dateien schreiben, zeig dem Menschen den vollständigen Inhalt der Buchungsdatei und bitte ihn, sie im freigegebenen Ordner zu speichern.
- Dateien für „Mein ELSTER“, E-Bilanz und Unternehmensregister (--xml, --csv, --ebilanz, --saldenliste, --rtf) und die Kalenderdatei (--ics) gibt es hier nicht. Die erzeugt der Mensch mit dem Programm im Terminal.
- Den Brief von „schenkung … --schreiben“, den Antrag von „auskunft … --schreiben“, das Schreiben von „anmeldung … --schreiben“ und die Mitteilung von „aufgabe … --schreiben“ findest du im Feld „brief“ desselben Ergebnisses. Sag dazu: nur verwenden, wenn jeder Satz stimmt, und die eckigen Klammern füllt der Mensch aus. Steht bei „auskunft“ oder „anmeldung“ etwas im Feld „warnung“, sag das zuerst.
- „ausschuettung“: Die Vorlage für den Beschluss steht im Feld „protokoll“, die Steuerbescheinigungen stehen in „bescheinigungen“.
- Was bei einem Thema nicht geht, zeigt „umfang“ mit „thema“.
- Stell höchstens fünf kurze Fragen je Nachricht. Seltene Fälle kommen in kleinen Gruppen: je Nachricht höchstens eine Liste mit höchstens acht Zeilen, ein Fall je Zeile, mit Buchstaben. Lass keinen Punkt weg. Folgt ein Nein sicher aus einer Antwort oder einem Beleg, zeig es in der Zusammenfassung mit dem Grund und lass es bestätigen, trag es nie still ein. Fachwörter bekommen beim ersten Mal einen Halbsatz.
- Steht unter „programm“ „freigegeben“: false, sag es einmal im Gespräch und gleich dazu: Das ist ein Stand zwischen zwei Versionen, das allein heißt nicht, dass etwas falsch ist. Steht bei „geaendert“ true oder bei „fehlerhaft“ etwas, sag das immer.
- Steht in einem Ergebnis „vorlaeufig“: true, ist etwas geschätzt. Sag das zuerst, mit den Angaben aus „schaetzungen“. Vor jeder Abgabe rufst du „abgabe“ auf.
- „festhalten“ und „export“ gibt es hier nicht, sie schreiben Dateien. Den Befehl führt der Mensch im Terminal aus.
- Das Protokoll von „offenlegung … --protokoll“ steht im Feld „protokoll“, der Inhalt der Datei für das Unternehmensregister im Feld „dokument“.
- „ablage“ gibt es hier nicht, der Befehl schreibt Dateien. Den führt der Mensch im Terminal aus. Was fehlt, zeigt „belege“ auch hier.
- Die Briefe und Vorlagen von „verspaetet … --vorlage“ und „pruefung … --vorlage“ stehen im Feld „vorlagen“ desselben Ergebnisses. Auch hier: nur verwenden, wenn jeder Satz stimmt. Ist „text“ leer, steht unter „grund“, warum der Brief nicht passt.
- „pnpm abruf“ gibt es hier nicht, der Server geht nie ins Netz. Umsätze aus Qonto oder Stripe holt der Mensch selbst im Terminal. Die Dateien liest du danach mit „konto“.
- Das Dokument von „eignung … --paket“ steht im Feld „paket“.
- Der Server öffnet keine Belege als Bild oder PDF-Text. Was du nicht sehen kannst, erfragst du. Nie raten.

---

`;

/** null, wenn es die Anleitung nicht gibt */
export function anleitung(name: string): string | null {
  if (!ANLEITUNGEN.includes(name)) return null;
  return name.includes("/") ? lies(name) : VORWORT + lies(skilldatei(name)).replace(/^---\n[^]*?\n---\n+/, "");
}
