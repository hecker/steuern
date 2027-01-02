/**
 * Erzeugt aus den Vorlagen in packages/rechenkern/wissen/seiten je Steuerjahr eine lesbare Seite in docs/steuerwissen,
 * dazu die Übersicht, llms.txt, docs/was-geht-nicht.md, die Stände der Fragen im Beispiel zur Eignung, die Ausschlussfragen in den Seiten zu den Eingabedateien und in der README den Auftrag für KI-Agenten und die Kurzfassung dessen, was unterstützt ist und was nicht, und auf der Website den Mittelteil der zwei Ratgeber zu den Regeln, die Steuern senken. Zahlen, Zeilen, Quellen und Prüfdaten kommen aus dem Steuerwissen des Rechenkerns.
 *
 * node scripts/steuerwissen.ts            schreiben
 * node scripts/steuerwissen.ts --pruefen  nur vergleichen
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AUSSCHLUSSFRAGEN, NIE_ENTHALTEN, alsText, eignungsfragen, tagAlsText, umfang } from "@steuern/rechenkern";
import { type Quelle, type Wissen, ladeWissen, unterstuetzteJahre } from "../packages/rechenkern/src/gemeinsam/wissen.ts";
import { ADRESSE, NAME } from "../web/src/adresse.ts";
import { agenten } from "../web/src/lib/agenten.ts";
import { abgabefrist, leseZeitraum } from "../packages/rechenkern/src/umsatzsteuer/zeitraum.ts";

const VORLAGEN = "packages/rechenkern/wissen/seiten";
const ZIEL = "docs/steuerwissen";
const UMFANG_DATEI = "docs/was-geht-nicht.md";
const EIGNUNG_BEISPIEL = "beispiel/eignung-2025.json";
const RATGEBER = "web/src/content/ratgeber";
const REPO = "https://github.com/hecker/steuer/blob/main";
const THEMEN: Readonly<Record<string, string>> = { umsatzsteuer: "Umsatzsteuer", euer: "Einnahmenüberschussrechnung (EÜR)", fahrzeug: "Auto im Betrieb", krypto: "Krypto im Privatvermögen", aktienvergleich: "Aktien privat oder in der Holding", hausuebertragung: "Haus der Eltern an das Kind oder in seine Firma", projektvergleich: "Neues Projekt: selbstständig oder welche Firma", immobilienvergleich: "Vermietete Immobilie privat oder in der GmbH", ferienwohnungsvergleich: "Ferienwohnung privat, in einer GbR oder über eine Firma", altersvorsorgedepot: "Altersvorsorgedepot", aufgabe: "Selbständigkeit beenden oder in eine GmbH wechseln", wege: "Regeln, mit denen Steuern sinken oder später fällig werden" };
const KURZ = "Werkzeug, mit dem Selbstständige und kleine Firmen in Deutschland ihre Umsatzsteuer-Voranmeldung, EÜR und den Jahresabschluss einer kleinen Holding mit einem KI-Agenten selbst vorbereiten. Gerechnet wird in getestetem Code, abgegeben wird vom Menschen in „Mein ELSTER“.";

interface Seite { datei: string; thema: string; jahr: number; titel: string; beschreibung: string; inhalt: string; text: string }

function wertAlsText(wissen: Wissen, name: string): string {
  const cent = wissen.wert(name);
  const einheit = wissen.datei.werte[name]?.einheit;
  if (einheit === "Cent") return alsText(cent).replace(/,00 €$/, " €");
  return einheit === "Prozent" ? `${String(cent).replace(".", ",")} %` : String(cent);
}

function tabelle(kopf: readonly string[], zeilen: readonly (readonly string[])[]): string {
  return [kopf, kopf.map(() => "---"), ...zeilen].map((z) => `| ${z.join(" | ")} |`).join("\n");
}

function fristen(wissen: Wissen): string {
  const { jahr } = wissen.datei;
  const monate = Array.from({ length: 12 }, (_, i) => `${jahr}-${String(i + 1).padStart(2, "0")}`);
  return tabelle(["Zeitraum", "Frist", "mit Dauerfristverlängerung"], [...monate, ...[1, 2, 3, 4].map((q) => `${jahr}-Q${q}`)].map((s) => {
    const z = leseZeitraum(s);
    return [z.bezeichnung, ...[false, true].map((dauer) => tagAlsText(abgabefrist(z.bis, dauer, wissen).faellig))];
  }));
}

function zeilentabelle(wissen: Wissen): string {
  const alle = Object.values(wissen.datei.zeilen);
  const formulare = [...new Set(alle.map((z) => z.formular ?? ""))];
  return formulare.map((f) => {
    const zeilen = alle.filter((z) => (z.formular ?? "") === f).sort((a, b) => a.zeile - b.zeile || Number(a.kennzahl) - Number(b.kennzahl));
    const t = tabelle(["Zeile", "Kennzahl", "Inhalt"], zeilen.map((z) => [String(z.zeile), z.kennzahl, z.text]));
    return formulare.length > 1 ? `### ${f}\n\n${t}` : t;
  }).join("\n\n");
}

/** Jede Fundstelle nur einmal. „Abs. 1“ entfällt, wenn „Abs. 1 bis 3“ oder „Abs. 1 und 2“ dabei ist, genauere Stellen wie „Abs. 1 Satz 2“ bleiben. */
export function fasseStellen(stellen: readonly string[]): string[] {
  const einzeln = [...new Set(stellen.flatMap((s) => s.split("; ")))];
  const umfasst = new Set<string>();
  for (const s of einzeln) {
    const m = /^(Abs\.|Satz|Rz\.|Rn\.|Tz\.) (\d+) (bis|und) (\d+)$/.exec(s);
    if (!m) continue;
    const [von, bis] = [Number(m[2]), Number(m[4])];
    for (let n = von; n <= bis; n += m[3] === "und" ? Math.max(1, bis - von) : 1) umfasst.add(`${m[1]} ${n}`);
  }
  return einzeln.filter((s) => !umfasst.has(s));
}

function baueSeite(name: string, vorlage: string, jahr: number, thema: string, kopf: Record<string, string>): Seite {
  // {{ab:2027}}…{{/ab}} und {{bis:2026}}…{{/bis}}: Text nur für diese Jahre
  vorlage = vorlage.replace(/\{\{(ab|bis):(\d{4})\}\}\n?([\s\S]*?)\{\{\/\1\}\}\n?/g, (_, art: string, grenze: string, text: string) => ((art === "ab" ? jahr >= Number(grenze) : jahr <= Number(grenze)) ? text : ""));
  const wissen = ladeWissen(thema, jahr);
  // „thema@jahr.name“ holt Wert oder Quelle aus einem anderen Thema, damit keine Zahl doppelt im Wissen steht.
  const suche = (platz: string): { aus: Wissen; n: string } => {
    const m = /^([a-z-]+)@(\d{4})\.(\w+)$/.exec(platz);
    return m ? { aus: ladeWissen(m[1] ?? "", Number(m[2])), n: m[3] ?? "" } : { aus: wissen, n: platz };
  };
  const stellen = new Map<string, { quelle: Quelle; stellen: Set<string> }>();
  const belege = (platz: string, stelle: string, wo: string, aus = suche(platz).aus): Quelle => {
    const quelle = aus.datei.quellen[suche(platz).n];
    if (!quelle) throw new Error(`${name}: Quelle „${platz}“ fehlt in ${aus.datei.jahr}/${aus.datei.thema}.json (${wo}).`);
    const eintrag = stellen.get(quelle.url) ?? { quelle, stellen: new Set<string>() };
    if (stelle) eintrag.stellen.add(stelle);
    stellen.set(quelle.url, eintrag);
    return quelle;
  };
  const liste = (text: string): [string, string][] => [...text.matchAll(/([\w@.-]+)(?: \(([^)]*)\))?(?:, |$)/g)].map((m) => [m[1] ?? "", m[2] ?? ""]);
  const daten: string[] = [];
  const wert = (platz: string): string => {
    const { aus, n } = suche(platz);
    const text = wertAlsText(aus, n);
    const w = aus.datei.werte[n];
    if (w) {
      belege(w.quelle, w.stelle, n, aus);
      daten.push(w.geprueft);
    }
    return text;
  };
  const fuelle = (text: string): string => text.replace(/\{\{([^}]+)\}\}/g, (_, platz: string) => {
    if (platz === "jahr") return String(jahr);
    if (platz === "vorjahr") return String(jahr - 1);
    if (platz === "folgejahr") return String(jahr + 1);
    if (platz === "tabelle:fristen") return fristen(wissen);
    if (platz === "tabelle:zeilen") return zeilentabelle(wissen);
    if (platz.startsWith("zeile:")) {
      const z = wissen.zeile(platz.slice(6));
      belege(z.quelle, "", platz);
      daten.push(z.geprueft);
      return `Zeile ${z.zeile} (Kennzahl ${z.kennzahl})`;
    }
    if (platz.startsWith("beleg:")) {
      const belegt = liste(platz.slice(6)).map(([id, stelle]) => ({ q: belege(id, stelle, platz), stelle }));
      if (belegt.length === 0) throw new Error(`${name}: „${platz}“ nennt keine Quelle.`);
      return `${belegt.map(({ q, stelle }) => `[${q.titel}](${q.url})${stelle ? `, ${stelle}` : ""}`).join("; ")}. Geprüft am ${tagAlsText(belegt.map(({ q }) => q.geprueft).sort()[0] ?? "")}.`;
    }
    return wert(platz);
  });

  const titel = fuelle(kopf["titel"] ?? "");
  const beschreibung = fuelle(kopf["beschreibung"] ?? "");
  const text = fuelle(vorlage).trim();
  for (const n of (kopf["werte"] ?? "").split(",").map((s) => s.trim()).filter(Boolean)) wert(n);
  for (const [id, stelle] of liste(kopf["quellen"] ?? "")) belege(id, stelle, "Kopf");

  const eintraege = [...stellen.values()].map((e): [Quelle, string[]] => [e.quelle, fasseStellen([...e.stellen])]);
  const geprueft = [...daten, ...eintraege.map(([q]) => q.geprueft)].sort()[0] ?? "";
  const quellenliste = eintraege.map(([q, s]) => `- [${q.titel}](${q.url})${s.length > 0 ? `: ${s.join("; ")}` : ""}. Geprüft am ${tagAlsText(q.geprueft)}.${q.hinweis ? ` ${q.hinweis}` : ""}`);
  const inhalt = `---
titel: ${JSON.stringify(titel)}
beschreibung: ${JSON.stringify(beschreibung)}
thema: ${thema}
steuerjahr: ${jahr}
geprueft: ${geprueft}
---

<!-- Erzeugt mit "pnpm wissen" aus ${VORLAGEN}/${name}.md. Nicht von Hand ändern. -->

# ${titel}

${text.replaceAll("](/ratgeber/", `](${ADRESSE}/ratgeber/`)}

## Quellen

Steuerjahr ${jahr}, geprüft am ${tagAlsText(geprueft)}.

${quellenliste.join("\n")}

Diese Seite ist eine allgemeine Information, keine Steuerberatung. [Alle Themen](README.md) · [Mit KI-Agent selbst vorbereiten](../../README.md)
`;
  return { datei: `${name}-${jahr}.md`, thema, jahr, titel, beschreibung, inhalt, text };
}

const punkte = (p: readonly string[]): string => p.map((x) => `- ${x}`).join("\n");
const umfangTabelle = (): string => tabelle(["", "Für wen", "Jahre"], umfang().map((u) => [`**${u.titel}**`, u.fuerWen, u.jahre.join(", ")]));

/** Was unterstützt ist und was nicht, ganze Liste für docs/was-geht-nicht.md und Freigaben */
export function umfangMarkdown(tiefe: string): string {
  return `${umfangTabelle()}

${tiefe} Was geht nicht?

**Trifft einer dieser Fälle auf dich zu, stimmt das Ergebnis nicht.** Das Programm erkennt sie nicht immer selbst.

${umfang().map((u) => `**${u.titel}**\n\n${punkte(u.nichtUnterstuetzt)}${u.ausschluesse.length === 0 ? "" : `\n\n<details><summary>Danach fragt das Programm und bricht dann ab</summary>\n\n${punkte(u.ausschluesse)}\n\n</details>`}`).join("\n\n")}

**Gar nicht enthalten**

${punkte(NIE_ENTHALTEN)}`;
}

/** Kurzfassung für die README. Die ganze Liste ist zu lang für die Startseite des Repos. */
function umfangKurz(): string {
  const faelle = umfang().reduce((n, u) => n + u.nichtUnterstuetzt.length + u.ausschluesse.length, 0);
  return `${umfangTabelle()}

## Was geht nicht?

${punkte(NIE_ENTHALTEN)}

Dazu kommen ${faelle} Sonderfälle je Meldung. **Trifft einer davon auf dich zu, stimmt das Ergebnis nicht.** Das Programm erkennt sie nicht immer selbst. Lies [die ganze Liste](${UMFANG_DATEI}), bevor du echte Zahlen einträgst. Im Terminal zeigt sie \`pnpm steuern umfang\`.`;
}

/** Der Auftrag zum Kopieren für KI-Agenten. Er steht nur in dieser Datei, auch für die Startseite. */
function auftrag(wurzel: string): string {
  const text = readFileSync(join(wurzel, "web/src/lib/auftrag.txt"), "utf8").replaceAll("\r\n", "\n").trim();
  const links = agenten.flatMap((a) => a.web ? [`[${a.name}](${a.web(text)})`] : []).join(" oder ");
  const uebrige = agenten.filter((a) => !a.web).map((a) => a.name).join(", ");
  return `\`\`\`text\n${text}\n\`\`\`\n\nMit fertigem Prompt öffnen: ${links}. Links für ${uebrige} stehen auf [${NAME}](${ADRESSE}/#ausprobieren), GitHub lässt sie nicht zu. Abschicken musst du den Prompt immer selbst.`;
}

/** Setzt Inhalte zwischen die Marken einer Datei, deren Rest von Hand geschrieben ist. */
function zwischenMarken(wurzel: string, pfad: string, inhalte: Readonly<Record<string, string>>): string {
  const text = readFileSync(join(wurzel, pfad), "utf8").replaceAll("\r\n", "\n");
  return Object.entries(inhalte).reduce((bisher, [marke, inhalt]) => {
    const m = new RegExp(`^([\\s\\S]*<!-- ${marke}:anfang[^\\n]*-->\\n)[\\s\\S]*(<!-- ${marke}:ende -->[\\s\\S]*)$`).exec(bisher);
    if (!m) throw new Error(`${pfad}: Die Marken „${marke}:anfang“ und „${marke}:ende“ fehlen.`);
    return `${m[1]}\n${inhalt}\n\n${m[2]}`;
  }, text);
}

/** Feldname und Frage für jede Eingabedatei, damit niemand dafür in den Code sehen muss */
function fragentabellen(seite: string): string {
  return `## Ausschlussfragen\n\n${(AUSSCHLUSSFRAGEN[seite] ?? []).map(({ wo, fragen }) =>
    `${wo === null ? "" : `${wo}:\n\n`}${tabelle(["Feld", "`true`, wenn das zutrifft"], Object.entries(fragen).map(([feld, text]) => [`\`${feld}\``, [text].flat().join(" ").replaceAll("|", "\\|")]))}`).join("\n\n")}`;
}

/** Ändern sich Fragen, passen die Kennungen im Beispiel nicht mehr. Dort trifft nur zu, dass die Wohnung geerbt ist. */
function eignungsbeispiel(wurzel: string): string {
  const daten = JSON.parse(readFileSync(join(wurzel, EIGNUNG_BEISPIEL), "utf8")) as { themen: { thema: string }[]; antworten: Record<string, string | string[]> };
  daten.antworten = Object.fromEntries(eignungsfragen(daten.themen.map((t) => t.thema)).map((f) => {
    const geerbt = f.punkte.filter((p) => p.text.startsWith("Geerbt")).map((p) => p.buchstabe);
    return [f.id, f.jaWenn !== null && geerbt.length === 0 ? "nein" : geerbt];
  }));
  return `${JSON.stringify(daten, null, 2)}\n`;
}

/** Alle erzeugten Dateien: Pfad und Inhalt. */
export function erzeuge(wurzel: string): Map<string, string> {
  const seiten: Seite[] = [];
  for (const datei of readdirSync(join(wurzel, VORLAGEN)).sort()) {
    const name = datei.replace(/\.md$/, "");
    const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(wurzel, VORLAGEN, datei), "utf8").replaceAll("\r\n", "\n"));
    if (!m) throw new Error(`${datei}: Kopfbereich fehlt.`);
    const kopf = Object.fromEntries((m[1] ?? "").split("\n").map((z) => [z.slice(0, z.indexOf(":")), z.slice(z.indexOf(":") + 1).trim()]));
    const thema = kopf["thema"] ?? "";
    if (!THEMEN[thema] || !kopf["titel"] || !kopf["beschreibung"]) throw new Error(`${datei}: titel, beschreibung und bekanntes thema sind Pflicht.`);
    for (const jahr of unterstuetzteJahre(thema)) seiten.push(baueSeite(name, m[2] ?? "", jahr, thema, kopf));
  }
  // Die Website zeigt dieselben Wege, aus derselben Vorlage. In einem Artikel wäre die Seite zu groß.
  const ratgeber = seiten.filter((s) => s.thema === "wege").flatMap((s) => {
    const schnitt = s.text.indexOf("\n## Familie");
    if (schnitt < 0) throw new Error(`${s.datei}: Der Abschnitt „Familie“ fehlt, dort beginnt der zweite Artikel.`);
    return [["steuern-senken-regeln-grenzen", s.text.slice(0, schnitt)], ["steuern-senken-familie-immobilien-geldanlage", s.text.slice(schnitt)]].map(([name, wege]): [string, string] => {
      const pfad = `${RATGEBER}/${name}.md`;
      return [pfad, zwischenMarken(wurzel, pfad, { wege: (wege ?? "").trim() })];
    });
  });
  // Nicht jedes Thema gibt es für jedes Jahr. Verweise auf fehlende Seiten entfallen.
  const namen = new Set(seiten.map((s) => s.datei));
  for (const s of seiten) s.inhalt = s.inhalt.replace(/^- \[[^\]]*\]\(([a-z0-9-]+-\d{4}\.md)\)\n/gm, (zeile, ziel: string) => (namen.has(ziel) ? zeile : "")).replace("## Siehe auch\n\n\n", "");
  const jahre = [...new Set(seiten.map((s) => s.jahr))].sort((a, b) => b - a);
  const liste = (jahr: number, thema: string, pfad: string): string =>
    seiten.filter((s) => s.jahr === jahr && s.thema === thema).map((s) => `- [${s.titel}](${pfad}${s.datei}): ${s.beschreibung}`).join("\n");
  const abschnitte = (pfad: string, tiefe: string): string => jahre.flatMap((j) =>
    Object.entries(THEMEN).filter(([id]) => seiten.some((s) => s.jahr === j && s.thema === id)).map(([id, titel]) => `${tiefe} ${titel} ${j}\n\n${liste(j, id, pfad)}`)).join("\n\n");

  const uebersicht = `<!-- Erzeugt mit "pnpm wissen". Nicht von Hand ändern. -->

# Steuerwissen für Selbstständige und kleine Firmen

Kurze Antworten zur Umsatzsteuer-Voranmeldung, zur EÜR, zur privaten Geldanlage und ein Überblick der Regeln, die Steuern senken oder aufschieben, je Steuerjahr, mit amtlicher Quelle und Prüfdatum. Dieselben Werte nutzt der Rechenkern dieses Projekts.

${abschnitte("", "##")}

Stimmt etwas nicht mehr? Bitte [melden oder selbst verbessern](../../CONTRIBUTING.md). Allgemeine Information, keine Steuerberatung.
`;
  const llms = `# steuern

> ${KURZ}

Kein Ersatz für Steuerberatung. Das Werkzeug sendet nichts an das Finanzamt. Website: ${ADRESSE}

## Mit einem KI-Agenten einrichten

Der Agent muss Dateien lesen und Befehle ausführen dürfen. Diesen Prompt gibt ihm der Nutzer:

${auftrag(wurzel)}

## Anleitungen

- [README](${REPO}/README.md): Was geht, Installation, Schnellstart, häufige Fragen
- [Was geht nicht](${REPO}/${UMFANG_DATEI}): alle Fälle, die das Programm nicht rechnet
- [AGENTS.md](${REPO}/AGENTS.md): Regeln und Befehle für KI-Agenten
- [Buchungsdatei](${REPO}/docs/buchungsdatei.md): Format der Eingabedatei für Voranmeldung und EÜR
- [Einkommensteuerdatei](${REPO}/docs/einkommensteuerdatei.md): Format der Eingabedatei für die Einkommensteuer von Alleinstehenden, Paaren und Familien
- [Holdingdatei](${REPO}/docs/holdingdatei.md): Format der Eingabedatei für den Jahresabschluss einer kleinen Holding
- [Abschlussdatei](${REPO}/docs/abschlussdatei.md): Format der zweiten Eingabedatei für den Jahresabschluss einer GmbH oder UG mit laufendem Geschäft
- [Bücher](${REPO}/docs/buecher.md): Journal, Konten, Belege und Zwischenstand einer GmbH, UG oder Holding
- [DATEV-Format](${REPO}/docs/datev.md): Buchungen für die Steuerkanzlei als Buchungsstapel ausgeben
- [Buchungen der Kanzlei lesen](${REPO}/docs/datev-lesen.md): Buchungsstapel der Steuerkanzlei summieren und mit den eigenen Büchern vergleichen
- [Datei für die Anlage N](${REPO}/docs/anlage-n-datei.md): Format der Eingabedatei für Lohn und Werbungskosten von Angestellten, auch für Pensionen und Betriebsrenten
- [Datei für die Anlage R](${REPO}/docs/anlage-r-datei.md): Format der Eingabedatei für gesetzliche Rente, Versorgungswerk und Basisrente
- [Datei für die Anlage AV](${REPO}/docs/anlage-av-datei.md): Format der Eingabedatei für Riester und Altersvorsorgedepot, mit Zulagen und Abzug bei der Steuer
- [Datei für die Anlage KAP](${REPO}/docs/anlage-kap-datei.md): Format der Eingabedatei für Zinsen, Dividenden, Aktien und Fonds im ausländischen Depot
- [Anteilstauschdatei](${REPO}/docs/anteilstauschdatei.md): Format der Eingabedatei für die Einbringung von GmbH-Anteilen in die eigene Holding
- [Vermietungsdatei](${REPO}/docs/vermietungsdatei.md): Format der Eingabedatei für die Anlage V, für eine vermietete Wohnung oder mehrere Objekte
- [Kryptodatei](${REPO}/docs/kryptodatei.md): Format der Eingabedatei für private Gewinne mit Kryptowerten
- [Datei für Geld von den Eltern](${REPO}/docs/finanzierungsvergleichsdatei.md): Format der Annahmen für Darlehen oder Schenkung an das Kind oder seine Holding
- [Datei für das Haus der Eltern](${REPO}/docs/hausuebertragungsdatei.md): Format der Annahmen, um ein Haus an das Kind oder in dessen Firma zu geben, mit Schenkungsteuer, Grunderwerbsteuer und Rückweg
- [Datei für den Auszahlungsvergleich](${REPO}/docs/auszahlungsvergleichsdatei.md): Format der Annahmen für Gehalt, Ausschüttung, Rückzahlung, Darlehen und Holding im Vergleich
- [Datei für den Projektvergleich](${REPO}/docs/projektvergleichsdatei.md): Format der Annahmen für ein neues Projekt, selbstständig, in einer eigenen Firma, unter der Holding oder in einer vorhandenen GmbH
- [Datei für den Immobilienvergleich](${REPO}/docs/immobilienvergleichsdatei.md): Format der Annahmen für eine vermietete Immobilie privat, in der Holding oder in einer eigenen GmbH
- [Datei für den Vergleich der Ferienwohnung](${REPO}/docs/ferienwohnungsvergleichsdatei.md): Format der Angaben für eine Ferienwohnung privat, in einer GbR, UG oder GmbH, mit Kippgrenze
- [Datei für den Aktienvergleich](${REPO}/docs/aktienvergleichsdatei.md): Format der Annahmen für Aktien, Fonds oder Bitcoin privat oder in der Holding
- [Datei für das Altersvorsorgedepot](${REPO}/docs/altersvorsorgedatei.md): Format der Annahmen für Zulagen, Steuervorteil und Vergleich mit einem normalen Depot
- [Bescheiddatei](${REPO}/docs/bescheiddatei.md): Format der Eingabedatei für den Vergleich eines Steuerbescheids mit der Erklärung und das Ende der Einspruchsfrist
- [Feststellungsdatei](${REPO}/docs/feststellungsdatei.md): Format der Eingabedatei für GbR und gemeinsame Vermietung
- [Gewerbesteuerdatei](${REPO}/docs/gewerbesteuerdatei.md): Format der Eingabedatei für die Gewerbesteuererklärung eines Einzelunternehmens oder einer GbR
- [Vorauszahlungsdatei](${REPO}/docs/vorauszahlungsdatei.md): Format der Eingabedatei für die Schätzung der Jahressteuer, den Antrag auf niedrigere Vorauszahlungen und den Betrag zum Zurücklegen
- [Schenkungsdatei](${REPO}/docs/schenkungsdatei.md): Format der Eingabedatei für Schenkung- und Erbschaftsteuer
- [Darlehensdatei](${REPO}/docs/darlehensdatei.md): Format der Eingabedatei für Darlehen in der Familie und mit der eigenen GmbH
- [Krisendatei](${REPO}/docs/darlehenskrisedatei.md): Format der Eingabedatei für Verzicht, Rangrücktritt und Ausfall bei Darlehen an die eigene GmbH oder UG
- [Wandeldarlehensdatei](${REPO}/docs/wandeldarlehensdatei.md): Format der Eingabedatei für Umwandlung, Verkauf und Ausfall von Wandeldarlehen und SAFE, aus Sicht des Geldgebers
- [Lohndatei](${REPO}/docs/lohndatei.md): Format der Eingabedatei für die Vorbereitung einer Anstellung oder eines Geschäftsführergehalts
- [Lohnsteuerdatei](${REPO}/docs/lohnsteuerdatei.md): Format der Eingabedatei für die Lohnsteuer-Anmeldung
- [Auskunftsdatei](${REPO}/docs/auskunftsdatei.md): Format der Eingabedatei für einen Antrag auf verbindliche Auskunft
- [Anmeldungsdatei](${REPO}/docs/anmeldungsdatei.md): Format der Eingabedatei für den Fragebogen zur steuerlichen Erfassung und die USt-IdNr.
- [Aufgabedatei](${REPO}/docs/aufgabedatei.md): Format der Eingabedatei, um eine Selbständigkeit zu beenden
- [Liquidationsdatei](${REPO}/docs/liquidationsdatei.md): Format der Eingabedatei für die Auflösung einer GmbH oder UG
- [Verkaufsdatei](${REPO}/docs/verkaufsdatei.md): Format der Eingabedatei für den Verkauf von GmbH-Anteilen, privat oder über die Holding
- [Beteiligungsdatei](${REPO}/docs/beteiligungsdatei.md): Format der Eingabedatei für Investoren, Kapitalerhöhung und alte Verluste einer GmbH oder UG
- [Verlustdatei](${REPO}/docs/verlustedatei.md): Format der Eingabedatei für Verlustrücktrag, Verlustvortrag und den Vergleich mit dem Bescheid
- [Vorjahrdatei](${REPO}/docs/vorjahrdatei.md): Format der Eingabedatei für die Übernahme des Abschlusses und den Vergleich der Steuererklärung des Vorjahres
- [Prüfungsdatei](${REPO}/docs/pruefungsdatei.md): Format der Eingabedatei für Nachfragen des Finanzamts, Außenprüfung, Berichtigung, Aufbewahrung und Verfahrensdokumentation
- [Tabellen](${REPO}/docs/tabellen.md): Ergebnisse als Excel-Datei, CSV oder PDF ausgeben
- [Steuerordner](${REPO}/docs/steuerordner.md): Belege prüfen, abgegebene Stände festhalten, Buchungen für eine Außenprüfung exportieren
- [Immobilienkaufdatei](${REPO}/docs/immobilienkaufdatei.md): Format der Eingabedatei für den Kauf eines Hauses oder einer Wohnung
- [Immobilienverkaufsdatei](${REPO}/docs/immobilienverkaufsdatei.md): Format der Eingabedatei für den privaten Verkauf von Haus, Wohnung oder Grundstück
- [Einbringungsdatei](${REPO}/docs/einbringungsdatei.md): Format der Eingabedatei für den Wechsel vom Einzelunternehmen in eine GmbH
- [Zugewinndatei](${REPO}/docs/zugewinndatei.md): Format der Eingabedatei für den Zugewinnausgleich unter Eheleuten zu Lebzeiten
- [Wegzugsdatei](${REPO}/docs/wegzugsdatei.md): Format der Eingabedatei für einen Umzug ins Ausland mit GmbH-Anteilen
- [Offenlegungsdatei](${REPO}/docs/offenlegungsdatei.md): Format der Eingabedatei für die Offenlegung beim Unternehmensregister
- [Verspätungsdatei](${REPO}/docs/verspaetungsdatei.md): Format der Eingabedatei für verpasste Fristen, Schätzung und Ordnungsgeld
- [Eignungsdatei](${REPO}/docs/eignungsdatei.md): Format der Antworten auf den Fragebogen, ob sich ein Fall zum Selbermachen eignet
- [Ausschüttungsdatei](${REPO}/docs/ausschuettungsdatei.md): Format der Eingabedatei für eine Gewinnausschüttung
- [Erbfalldatei](${REPO}/docs/erbfalldatei.md): Format der Eingabedatei für die Liste mit Fristen nach einem Todesfall
- [Aktendatei](${REPO}/docs/aktendatei.md): Format der Akte je Person und Firma für die Übersicht mit allen Fristen und das Gesamtbild eines Jahres
- [Belegablage](${REPO}/docs/belegablage.md): Belege nummerieren, mit Buchungen und Kontoumsätzen verbinden, Lücken finden
- [Vor der Abgabe prüfen](${REPO}/docs/abgabe.md): Schätzungen markieren, offene Punkte finden
- [Kontoabgleich](${REPO}/docs/kontoabgleich.md): Kontoauszug mit den Buchungen vergleichen
- [CSV von Depot oder Börse](${REPO}/docs/depotimport.md): Käufe, Verkäufe und Erträge aus einer CSV übernehmen, mit Zuordnung der Spalten
- [Auszugsdatei](${REPO}/docs/auszugsdatei.md): Format für einen Kontoauszug aus einem PDF
- [Abruf](${REPO}/docs/abruf.md): Umsätze und Belege aus Qonto und Stripe holen
- [E-Rechnung](${REPO}/docs/e-rechnung.md): XRechnung und ZUGFeRD lesen und prüfen
- [MCP-Server](${REPO}/docs/mcp.md): KI-Programm ohne Terminal verbinden
- [Plugin für Claude](${REPO}/docs/plugin.md): einrichten, Ordner wählen, aktualisieren

${abschnitte(`${REPO}/${ZIEL}/`, "##")}
`;
  return new Map([...seiten.map((s): [string, string] => [`${ZIEL}/${s.datei}`, s.inhalt]), [`${ZIEL}/README.md`, uebersicht], ["llms.txt", llms], ["README.md", zwischenMarken(wurzel, "README.md", { umfang: umfangKurz(), auftrag: auftrag(wurzel) })], ...ratgeber, ...Object.keys(AUSSCHLUSSFRAGEN).map((seite): [string, string] => [`docs/${seite}.md`, zwischenMarken(wurzel, `docs/${seite}.md`, { fragen: fragentabellen(seite) })]), [EIGNUNG_BEISPIEL, eignungsbeispiel(wurzel)],
    [UMFANG_DATEI, `<!-- Erzeugt mit "pnpm wissen" aus packages/rechenkern/src/umfang.ts. Nicht von Hand ändern. -->\n\n# steuern: Was geht und was nicht\n\n${umfangMarkdown("##")}\n`]]);
}

/** Dateien, die fehlen, veraltet sind oder keine Vorlage mehr haben. */
export function abweichungen(wurzel: string, soll = erzeuge(wurzel)): string[] {
  const lies = (p: string): string | null => (existsSync(join(wurzel, p)) ? readFileSync(join(wurzel, p), "utf8").replaceAll("\r\n", "\n") : null);
  const vorhanden = existsSync(join(wurzel, ZIEL)) ? readdirSync(join(wurzel, ZIEL)).map((d) => `${ZIEL}/${d}`) : [];
  return [...[...soll].filter(([p, inhalt]) => lies(p) !== inhalt).map(([p]) => p), ...vorhanden.filter((p) => !soll.has(p))];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wurzel = resolve(import.meta.dirname, "..");
  const soll = erzeuge(wurzel);
  if (!process.argv.includes("--pruefen")) {
    for (const [pfad, inhalt] of soll) {
      mkdirSync(dirname(join(wurzel, pfad)), { recursive: true });
      writeFileSync(join(wurzel, pfad), inhalt);
    }
  }
  const rest = abweichungen(wurzel, soll);
  for (const p of rest) console.error(`${p}: ${soll.has(p) ? "veraltet, bitte „pnpm wissen“ ausführen" : "hat keine Vorlage, bitte löschen"}`);
  if (rest.length > 0) process.exitCode = 1;
}
