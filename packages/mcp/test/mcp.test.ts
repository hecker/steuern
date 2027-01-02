import assert from "node:assert/strict";
import { type ChildProcess, execFile, spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { umfang } from "@steuern/rechenkern";
import { KEIN_EIGENER_BETRAG } from "@steuern/umgebung";
import { umfangText } from "../../cli/src/ausgabe.ts";
import { MAX_ANTWORT, MAX_FEHLER, begrenze } from "../src/werkzeuge.ts";

const wurzel = resolve(import.meta.dirname, "../../..");
const SERVER = join(wurzel, "packages/mcp/src/main.ts");
const basis = realpathSync(mkdtempSync(join(tmpdir(), "steuern-mcp-")));
const ordner = join(basis, "Steuern");
cpSync(join(wurzel, "beispiel"), ordner, { recursive: true });
cpSync(join(wurzel, "packages/cli/beispiel/konto"), join(ordner, "konto"), { recursive: true });
cpSync(join(wurzel, "packages/cli/beispiel/abgabe"), join(ordner, "abgabe"), { recursive: true });
/** Liegt neben dem freigegebenen Ordner und wäre eine gültige Buchungsdatei. */
cpSync(join(wurzel, "beispiel/atelier-2025.json"), join(basis, "privat.json"));
mkdirSync(join(ordner, ".versteckt"));
cpSync(join(wurzel, "beispiel/atelier-2025.json"), join(ordner, ".versteckt/a.json"));

/** Ein fester Tag für beide Seiten. Sonst schlägt der Vergleich fehl, wenn er über Mitternacht läuft. */
const uhr = join(basis, "uhr.mjs");
writeFileSync(uhr, `const Echt = Date;
globalThis.Date = class extends Echt {
  constructor(...args) { super(...(args.length === 0 ? ["2027-01-02T12:00:00Z"] : args)); }
};
`);
const FESTER_TAG = { ...process.env, NODE_OPTIONS: `${process.env["NODE_OPTIONS"] ?? ""} --import=${pathToFileURL(uhr).href}`.trim() };

interface Antwort { id?: string | number; result?: any; error?: { code: number; message: string; data?: unknown } }

class Verbindung {
  readonly kind: ChildProcess;
  readonly #offen = new Map<unknown, (a: Antwort) => void>();
  readonly ohneId: Antwort[] = [];
  #id = 0;
  constructor(pfad = ordner) {
    this.kind = spawn(process.execPath, [SERVER, pfad], { stdio: ["pipe", "pipe", "ignore"], env: FESTER_TAG });
    createInterface({ input: this.kind.stdout! }).on("line", (zeile) => {
      const antwort = JSON.parse(zeile) as Antwort & { jsonrpc: string };
      assert.equal(antwort.jsonrpc, "2.0");
      if (antwort.id === undefined) this.ohneId.push(antwort);
      else this.#offen.get(antwort.id)?.(antwort);
      this.#offen.delete(antwort.id);
    });
  }
  roh(text: string): void { this.kind.stdin!.write(`${text}\n`); }
  frage(method: string, params?: object, id: string | number = ++this.#id): Promise<Antwort> {
    return new Promise((fertig) => {
      this.#offen.set(id, fertig);
      this.roh(JSON.stringify({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) }));
    });
  }
  async anmelden(version = "2025-11-25"): Promise<any> {
    const { result } = await this.frage("initialize", { protocolVersion: version, capabilities: {}, clientInfo: { name: "test", version: "1" } });
    this.roh(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
    return result;
  }
  /** Hängt Teile wieder zusammen. Jede einzelne Antwort in diesen Tests muss unter der Grenze bleiben. */
  async rufe(name: string, werte: object = {}): Promise<{ text: string; isError: boolean }> {
    for (let text = "", teil = 1; ; teil++) {
      const { result, error } = await this.frage("tools/call", { name, arguments: teil === 1 ? werte : { ...werte, teil: String(teil) } });
      assert.equal(error, undefined);
      const texte = result.content.map((c: { text: string }) => c.text) as string[];
      assert.ok(texte.join("").length <= (result.isError ? 10_000 : 50_000), `${name} ${JSON.stringify(werte)}, Teil ${teil}: ${texte.join("").length} Zeichen`);
      // Die Regel steht als eigener Text dahinter, nie in einem Ergebnis.
      if (texte.at(-1) === KEIN_EIGENER_BETRAG) texte.pop();
      text += texte.at(-1);
      if (texte.length === 1 || / Das ist der letzte\.$/.test(texte[0] ?? "")) return { text, isError: result.isError };
      assert.match(texte[0] ?? "", new RegExp(`^Teil ${teil} von \\d+\\..*„teil“: "${teil + 1}"`));
    }
  }
  ende(): void { this.kind.kill(); }
}

const v = new Verbindung();
await v.anmelden();
// Ein Server beantwortet Aufrufe nacheinander. Wo viele unabhängig sind, teilen sich mehrere Server die Arbeit.
const server = [v, new Verbindung(), new Verbindung(), new Verbindung()];
await Promise.all(server.slice(1).map((s) => s.anmelden()));
async function nebeneinander<T>(liste: readonly T[], mit: readonly Verbindung[], erledige: (x: T, s: Verbindung) => Promise<void>): Promise<void> {
  const rest = liste.values();
  await Promise.all(mit.map(async (s) => { for (const x of rest) await erledige(x, s); }));
}
after(() => {
  for (const s of server) s.ende();
  rmSync(basis, { recursive: true, force: true });
});

const CLI = join(wurzel, "packages/cli/src/main.ts");
const IM_ORDNER = { cwd: ordner, encoding: "utf8", env: { ...FESTER_TAG, INIT_CWD: ordner }, maxBuffer: 50_000_000 } as const;
const cli = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args], IM_ORDNER);

test("Gleiche Zahlen wie im Terminal", async () => {
  const fragen = JSON.parse(spawnSync(process.execPath, [CLI, "eignung", "--thema", "ustva", "--thema", "euer", "--json"], { ...IM_ORDNER, encoding: "utf8" }).stdout) as { fragen: { id: string }[] };
  const FAHRZEUG = fragen.fragen.find((f) => f.id.startsWith("fahrzeug-"))!.id;
  const faelle: [string, Record<string, string | string[]>][] = [
    ["pruefen", { datei: "atelier-2025.json" }],
    ["ustva", { datei: "atelier-2025.json", zeitraum: "2025-Q1" }],
    ["ustva", { datei: "steuerordner/2026/buchungen-2026.json", zeitraum: "2026-Q3" }],
    ["fristen", { datei: "monatlich-2027.json" }],
    ["sondervorauszahlung", { datei: "monatlich-2027.json" }],
    ["zm", { datei: "eu-kunden-2026.json", zeitraum: "2026-Q1" }],
    ["ust-jahr", { datei: "jahreserklaerung-2026.json" }],
    ["euer", { datei: "atelier-2025.json" }],
    ["holding", { datei: "holding-2026.json" }],
    ["feststellung", { datei: "gbr-feststellung-2025.json", anlage: ["gbr-2025.json"] }],
    ["gewerbesteuer", { datei: "maklerin-2025.json", angaben: "gewerbesteuer-2025.json" }],
    ["gewerbesteuer", { datei: "gbr-2025.json", angaben: "gbr-gewerbesteuer-2025.json", anlage: ["gbr-feststellung-2025.json"] }],
    ["vorauszahlungen", { datei: "vorauszahlungen-atelier-2026.json", anlage: ["atelier-2026.json"] }],
    ["gmbh", { datei: "gmbh-2026.json", angaben: "gmbh-abschluss-2026.json" }],
    ["buecher", { datei: "gmbh-2026.json", angaben: "gmbh-abschluss-2026.json", vorjahr: ["gmbh-2025.json", "gmbh-abschluss-2025.json"], zeige: "journal" }],
    ["buecher", { datei: "gmbh-2026.json", angaben: "gmbh-abschluss-2026.json", vorjahr: ["gmbh-2025.json", "gmbh-abschluss-2025.json"], zeige: "umsatzsteuer" }],
    ["buecher", { datei: "gmbh-2026.json", angaben: "gmbh-abschluss-2026.json", stand: "2026-09", konto: "1500" }],
    ["datev", { datei: "atelier-2026.json", kanzlei: "datev-angaben-2026.json", zeitraum: "2026-Q1" }],
    ["datev-lesen", { datei: "datev/kanzlei-2026-q1.csv", kanzlei: "datev/zuordnung-2026.json", eigene: "atelier-2026.json" }],
    ["anteilstausch", { datei: "anteilstausch-2026.json" }],
    ["firmenverkauf", { datei: "firmenverkauf-2026.json" }],
    ["firmenverkauf", { datei: "firmenverkauf-holding-2027.json", anlage: ["anteilstausch-2026.json"] }],
    ["beteiligungswechsel", { datei: "beteiligungswechsel-2027.json" }],
    ["verluste", { datei: "verluste-bescheid-2025.json", anlage: ["holding-2026.json"] }],
    ["anlage-kap", { datei: "anlage-kap-2026.json" }],
    ["anlage-n", { datei: "anlage-n-2026.json" }],
    ["anlage-r", { datei: "anlage-r-2025.json" }],
    ["est", { datei: "rente-einkommensteuer-2025.json", anlage: ["anlage-r-2025.json", "rente-betriebsrente-2025.json", "rente-lohn-2025.json", "vermietung-2025.json"] }],
    ["anlage-av", { datei: "anlage-av-2025.json" }],
    ["est", { datei: "familie-einkommensteuer-2025.json", anlage: ["familie-anlage-n-2025.json", "atelier-2025.json", "vermietung-2025.json"] }],
    ["bescheid", { datei: "bescheid-2025.json" }],
    ["altersvorsorgedepot", { datei: "altersvorsorgedepot-2027.json" }],
    ["finanzierungsvergleich", { datei: "finanzierungsvergleich-2027.json" }],
    ["hausuebertragung", { datei: "hausuebertragung-2027.json" }],
    ["aktienvergleich", { datei: "aktienvergleich-2027.json" }],
    ["auszahlungsvergleich", { datei: "auszahlungsvergleich-2027.json" }],
    ["ferienwohnungsvergleich", { datei: "ferienwohnungsvergleich-2027.json" }],
    ["projektvergleich", { datei: "projektvergleich-2027.json" }],
    ["immobilienvergleich", { datei: "immobilienvergleich-2027.json" }],
    ["aktienvergleich", { datei: "aktienvergleich-etf-2027.json" }],
    ["aktienvergleich", { datei: "aktienvergleich-ausland-2027.json" }],
    ["aktienvergleich", { datei: "aktienvergleich-bitcoin-2027.json" }],
    ["krypto", { datei: "krypto-2026.json", jahr: "2026" }],
    ["depotimport", { datei: "depotimport/kraken.json", auszug: ["depotimport/kraken-trades.csv"] }],
    ["schenkung", { datei: "schenkung-2026.json" }],
    ["schenkung", { datei: "schenkung-firmenanteil-2026.json" }],
    ["schenkung", { datei: "schenkung-nachsteuer-2025.json" }],
    ["schenkung", { datei: "schenkung-immobilie-2027.json" }],
    ["darlehen", { datei: "darlehen-2026.json", jahr: "2026" }],
    ["darlehenskrise", { datei: "darlehenskrise-verzicht-2026.json" }],
    ["wandeldarlehen", { datei: "wandeldarlehen-2026.json" }],
    ["schenkung", { datei: "erbfall-ehepartner-2025.json" }],
    ["schenkung", { datei: "erbfall-firmenanteil-2025.json" }],
    ["auskunft", { datei: "auskunft-2027.json" }],
    ["anmeldung", { datei: "anmeldung-2027.json" }],
    ["aufgabe", { datei: "fotostudio-2026.json", angaben: "aufgabe-2026.json" }],
    ["liquidation", { datei: "liquidation-2027.json" }],
    ["ausschuettung", { datei: "ausschuettung-2026.json" }],
    ["lohn", { datei: "lohn-minijob-2027.json" }],
    ["firmenwagen", { datei: "firmenwagen-2026.json" }],
    ["lohnsteuer", { datei: "lohnsteuer-2027.json", zeitraum: "2027-Q1" }],
    ["vorjahr", { datei: "vorjahr-gmbh-2025.json" }],
    ["vorjahr", { datei: "vorjahr-euer-2025.json", anlage: "abgang-2026.json" }],
    ["pruefung", { datei: "pruefung-2026.json" }],
    ["ordner", { datei: "steuerordner/2026/buchungen-2026.json" }],
    ["immobilienkauf", { datei: "immobilienkauf-2027.json" }],
    ["einbringung", { datei: "einbringung-2027.json" }],
    ["zugewinn", { datei: "zugewinn-2027.json" }],
    ["immobilienverkauf", { datei: "immobilienverkauf-2025.json" }],
    ["wegzug", { datei: "wegzug-2026.json" }],
    ["offenlegung", { datei: "offenlegung-gmbh-2026.json", anlage: ["gmbh-2026.json", "gmbh-abschluss-2026.json"] }],
    ["verspaetet", { datei: "verspaetet-2024.json" }],
    ["erbfall", { datei: "erbfall-2026.json" }],
    ["uebersicht", { ordner: "fristen" }],
    ["gesamtbild", { ordner: "gesamtbild", jahr: "2026" }],
    ["anlage-v", { datei: "vermietung-2025.json" }],
    ["anlage-v", { datei: "vermietungen-2025.json" }],
    ["anlage-v", { datei: "ferienwohnung-2025.json" }],
    ["rechnung", { datei: "e-rechnung-2026.xml", "bild-brutto": "385,56" }],
    ["konto", { datei: "konto/buchungen-2026.json", auszug: ["konto/auszug-2026-03.xml"] }],
    ["belege", { datei: "konto/buchungen-2026.json", auszug: ["konto/auszug-2026-03.xml"] }],
    ["belege", { datei: "steuerordner/2026/buchungen-2026.json" }],
    ["konto", { datei: "konto/buchungen-2026.json", auszug: ["konto/auszug-2026-03.csv"], angaben: "konto/konto-csv-2026.json" }],
    ["eignung", {}],
    ["eignung", { thema: ["ustva", "euer"] }],
    ["eignung", { thema: ["ustva", "euer"], ja: [FAHRZEUG] }],
    ["eignung", { datei: "eignung-2025.json" }],
    ["abgabe", { datei: "abgabe/buchungen-2026.json", zeitraum: "2026-Q1", auszug: ["abgabe/auszug-2026-q1.xml"], kontoangaben: "abgabe/konto-2026.json" }],
    ["umfang", {}],
    ["umfang", { thema: ["ustva", "euer"] }],
  ];
  const { result } = await v.frage("tools/list");
  const genannt = new Set(faelle.map(([name]) => name));
  assert.deepEqual(result.tools.map((t: { name: string }) => t.name).filter((n: string) => !genannt.has(n)), ["dateien", "anleitung"]);
  const ergebnisse = new Map<string, string>();
  // Zwei Server und daneben je ein Terminal: höchstens vier Programme zugleich
  await nebeneinander(faelle, server.slice(0, 2), async ([name, werte], s) => {
    const args = Object.entries(werte).flatMap(([n, w]) => (n === "datei" || n === "ordner" ? [String(w)] : [w].flat().flatMap((x) => [`--${n}`, x])));
    // Endet das Programm nicht mit 0, schlägt execFile fehl und nennt Befehl und Meldung.
    const [terminal, antwort] = await Promise.all([promisify(execFile)(process.execPath, [CLI, name, ...args, ...(name === "pruefen" ? [] : name !== "umfang" ? ["--json"] : args.length === 0 ? ["--themen"] : [])], IM_ORDNER), s.rufe(name, werte)]);
    assert.deepEqual(antwort, { text: terminal.stdout, isError: false }, name);
    ergebnisse.set([name, ...args].join(" "), antwort.text);
  });
  assert.equal(ergebnisse.size, faelle.length);
  const ergebnis = (befehl: string) => JSON.parse(ergebnisse.get(befehl) ?? "");
  assert.equal(ergebnis("verspaetet verspaetet-2024.json").stand, "2027-01-02"); // Die feste Uhr gilt auch im Programm, das der Server startet.
  // Von Hand gerechnet, siehe beispiel/README.md
  const ustva = ergebnis("ustva atelier-2025.json --zeitraum 2025-Q1");
  assert.equal(ustva.positionen.at(-1).eingabe, "114,50");
});

test("Prüfung vor der Abgabe: Nein ist ein Ergebnis und kein Fehler", async () => {
  const werte = { datei: "abgabe/buchungen-2026.json", zeitraum: "2026-Q2", "ohne-auszug": "Konto von Hand verglichen" };
  const { text, isError } = await v.rufe("abgabe", werte);
  assert.equal(isError, false);
  const a = JSON.parse(text);
  assert.deepEqual([a.bereit, a.offen.map((p: { art: string }) => p.art)], [false, ["schaetzung", "frage"]]);
  assert.match(a.offen[1].text, /Bahnfahrt/);
  assert.equal(JSON.parse((await v.rufe("ustva", { datei: "abgabe/buchungen-2026.json", zeitraum: "2026-Q2" })).text).vorlaeufig, true);
  assert.equal((await v.rufe("abgabe", { datei: "aktienvergleich-2027.json" })).isError, true);
});

test("Außerhalb des Ordners ist nichts lesbar, auch nicht über Links", async () => {
  const pfade = ["../privat.json", "steuerordner/../../privat.json", join(basis, "privat.json"), "~/privat.json", "C:\\privat.json", "..\\privat.json", "./atelier-2025.json", ".versteckt/a.json", "steuerordner//2026/buchungen-2026.json"];
  try {
    symlinkSync(join(basis, "privat.json"), join(ordner, "link.json"));
    symlinkSync(basis, join(ordner, "linkordner"), process.platform === "win32" ? "junction" : "dir");
    pfade.push("link.json", "linkordner/privat.json");
  } catch (fehler) {
    assert.equal(process.platform, "win32", String(fehler)); // Dort sind Links ohne besondere Rechte verboten.
  }
  const aufrufe = pfade.flatMap((datei) => {
    // Alle Wege, auf denen ein Befehl Dateien liest. Jeder Pfad einmal, die wichtigsten auf jedem Weg.
    const wege = [["pruefen", { datei }], ["belege", { datei }], ["belege", { datei: "konto/buchungen-2026.json", auszug: [datei] }], ["rechnung", { datei }], ["konto", { datei: "konto/buchungen-2026.json", auszug: [datei] }], ["konto", { datei: "konto/buchungen-2026.json", auszug: ["konto/auszug-2026-03.csv"], angaben: datei }], ["gmbh", { datei: "gmbh-2026.json", angaben: datei }], ["est", { datei: "familie-einkommensteuer-2025.json", anlage: ["familie-anlage-n-2025.json", datei] }], ["ordner", { datei }], ["ordner", { datei: "atelier-2025.json", stand: [datei] }]] as const;
    const alle = /^\.\.\/|^link|^\.versteckt/.test(datei) || datei === join(basis, "privat.json");
    return (alle ? wege : wege.slice(0, 1)).map(([name, werte]) => ({ datei, name, werte }));
  });
  await nebeneinander(aufrufe, server, async ({ datei, name, werte }, s) => {
    const { text, isError } = await s.rufe(name, werte);
    assert.ok(isError, `${name} ${datei}`);
    assert.match(text, /nur im freigegebenen Ordner|Versteckte Dateien|nicht erlaubt|Symbolische Links|lässt sich nicht lesen/, `${name} ${datei}`);
    assert.doesNotMatch(text, /Atelier|26134/, `${name} ${datei}`);
  });
  const liste = JSON.parse((await v.rufe("dateien")).text);
  assert.ok(liste.dateien.includes("atelier-2025.json"));
  assert.deepEqual(liste.dateien.filter((d: string) => /privat|versteckt|link/.test(d)), []);
});

test("Abbruch des Rechenkerns ist ein Werkzeugfehler mit Grund", async () => {
  const daten = JSON.parse(readFileSync(join(ordner, "atelier-2025.json"), "utf8"));
  writeFileSync(join(ordner, "abbruch.json"), JSON.stringify({ ...daten, jahr: 1999 }));
  const { text, isError } = await v.rufe("euer", { datei: "abbruch.json" });
  assert.equal(isError, true);
  assert.deepEqual(JSON.parse(text).fehler, JSON.parse(cli("euer", "abbruch.json", "--json").stdout).fehler);
  assert.ok(JSON.parse(text).fehler.length > 0);
  const pruefen = await v.rufe("pruefen", { datei: "abbruch.json" });
  assert.equal(pruefen.isError, true);
  assert.match(pruefen.text, /^Abgebrochen, kein Ergebnis:/);
});

test("Kein eigener Betrag: Die Regel steht überall, wo es um nicht unterstützte Fälle geht", async () => {
  const neu = new Verbindung();
  assert.ok((await neu.anmelden()).instructions.includes(KEIN_EIGENER_BETRAG));
  neu.ende();
  const texte = async (name: string, werte: object): Promise<string[]> => (await v.frage("tools/call", { name, arguments: werte })).result.content.map((c: { text: string }) => c.text);
  writeFileSync(join(ordner, "regel.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(ordner, "atelier-2025.json"), "utf8")), jahr: 1999 }));
  for (const [name, werte] of [["euer", { datei: "regel.json" }], ["pruefen", { datei: "regel.json" }], ["anleitung", { name: "docs/buchungsdatei.md" }], ["anleitung", { name: "docs/buchungsdatei.md", teil: "2" }], ["anleitung", { name: "umsatzsteuer-voranmeldung" }]] as const) {
    assert.equal((await texte(name, werte)).at(-1), KEIN_EIGENER_BETRAG, name);
  }
  // Hier gehört sie schon zum Text und steht nur einmal da.
  for (const [name, werte] of [["umfang", {}], ["umfang", { thema: ["ustva"] }]] as const) {
    assert.equal((await texte(name, werte)).join("\n").split(`Für KI-Programme: ${KEIN_EIGENER_BETRAG.replaceAll("**", "")}`).length, 2, name);
  }
  // Ein Ergebnis bleibt reines JSON.
  assert.equal((await texte("euer", { datei: "atelier-2025.json" })).length, 1);
});

test("Kaputte Dateien und zu große Dateien", async () => {
  writeFileSync(join(ordner, "kaputt.json"), "{ nein");
  writeFileSync(join(ordner, "latin.json"), Buffer.from([0x7b, 0xe4, 0x7d]));
  writeFileSync(join(ordner, "gross.json"), "");
  truncateSync(join(ordner, "gross.json"), 21_000_000);
  for (const [datei, grund] of [["kaputt.json", /JSON/], ["latin.json", /UTF-8/], ["gross.json", /zu groß/], ["fehlt.json", /nicht lesen/], ["steuerordner", /keine normale Datei|nicht lesen/]] as const) {
    const { text, isError } = await v.rufe("euer", { datei });
    assert.ok(isError, datei);
    assert.match(text, grund, datei);
  }
});

test("Falsche Angaben: nichts wird zu einer Option des Programms", async () => {
  for (const [name, werte, grund] of [
    ["euer", {}, /„datei“ fehlt/],
    ["euer", { datei: 5 }, /kurzen Text/],
    ["euer", { datei: "a\0b" }, /kurzen Text/],
    ["euer", { datei: "a".repeat(2000) }, /kurzen Text/],
    ["euer", { datei: "--hilfe" }, /nicht lesen/],
    ["ustva", { datei: "atelier-2025.json", zeitraum: "--xml" }, /„zeitraum“ passt nicht/],
    ["ustva", { datei: "atelier-2025.json", zeitraum: "2025-Q1", xml: true }, /„xml“ gibt es hier nicht/],
    ["konto", { datei: "konto/buchungen-2026.json", auszug: [] }, /Liste/],
    ["rechnung", { datei: "e-rechnung-2026.xml", rechnungsdatum: "2026-01-01" }, /zusammen angeben/],
    ["anleitung", { name: "../../../package.json" }, /Möglich sind/],
  ] as const) {
    const { text, isError } = await v.rufe(name, werte);
    assert.ok(isError, name);
    assert.match(text, grund);
    assert.doesNotMatch(text, /Aufruf:/);
  }
});

test("Skills: als Prompt und als Anleitung, aus derselben Datei", async () => {
  const namen = readdirSync(join(wurzel, ".agents/skills")).sort();
  const { result } = await v.frage("prompts/list");
  assert.deepEqual(result.prompts.map((p: { name: string }) => p.name), namen);
  const werkzeuge = (await v.frage("tools/list")).result.tools as { name: string; inputSchema: { properties: { name: { enum: string[] } } } }[];
  const lesbar = new Set(werkzeuge.find((t) => t.name === "anleitung")?.inputSchema.properties.name.enum);
  for (const name of namen) {
    const datei = readFileSync(join(wurzel, ".agents/skills", name, "SKILL.md"), "utf8").replaceAll("\r\n", "\n");
    const prompt = (await v.frage("prompts/get", { name })).result.messages[0].content.text as string;
    assert.ok(prompt.endsWith(datei.slice(datei.indexOf("\n# ") + 1)), name);
    assert.equal((await v.rufe("anleitung", { name })).text, prompt);
    // Was ein Skill zu lesen verlangt, muss auch ohne Terminal lesbar sein.
    for (const [seite] of datei.matchAll(/(?:docs|(?:holding\/|packages\/cli\/)?beispiel)\/[\w/.-]+\.(?:md|json|csv|xml)/g)) assert.ok(lesbar.has(seite), `${name}: ${seite}`);
    assert.doesNotMatch(datei, /packages\/[a-z]+\/src|format\.ts|_AUSSCHLUESSE/, `${name} verweist in den Code`);
  }
  assert.equal((await v.frage("prompts/get", { name: "gibt-es-nicht" })).error?.code, -32602);
});

test("„Lohnt sich das?“: Der Server führt zum Vergleich, mit Werkzeug und Anleitung, und nennt Fragen ohne Vergleich", async () => {
  const { text, isError } = await v.rufe("eignung");
  assert.equal(isError, false);
  const f = JSON.parse(text) as { vergleiche: { thema: string; skill: string; fragen: string[]; zuerstFragen: string[] }[]; ohneVergleich: { frage: string; stattdessen: string }[] };
  assert.ok(f.vergleiche.length >= 6 && f.ohneVergleich.length > 0);
  const werkzeuge = ((await v.frage("tools/list")).result.tools as { name: string; description: string }[]);
  assert.match(werkzeuge.find((t) => t.name === "eignung")!.description, /Lohnt sich das\?.*ohneVergleich/);
  for (const x of f.vergleiche) {
    assert.ok(werkzeuge.some((t) => t.name === x.thema), x.thema);
    assert.ok(x.fragen.length > 1 && x.zuerstFragen.length > 2, x.thema);
    const anleitung = (await v.rufe("anleitung", { name: x.skill })).text;
    assert.ok(anleitung.includes(x.thema) && anleitung.includes("Zuerst zwei Sätze"), x.skill);
  }
  // Mit Themen geht es um den Fragebogen, dann fehlt die Liste.
  assert.deepEqual(JSON.parse((await v.rufe("eignung", { thema: ["euer"] })).text).vergleiche, []);
});

test("Jede Antwort bleibt unter der Grenze", async () => {
  const werkzeuge = (await v.frage("tools/list")).result.tools as { name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }[];
  assert.ok(werkzeuge.every((t) => t.inputSchema.properties["teil"]));
  // Alles, was sich mit „anleitung“ lesen lässt. Nur die Buchungsdatei, der Überblick der Steuerregeln und der Rechenweg aller Beispiele kommen in Teilen.
  const inTeilen: string[] = [];
  const namen = werkzeuge.find((t) => t.name === "anleitung")?.inputSchema.properties["name"]?.enum ?? [];
  await nebeneinander(namen, server, async (name, s) => {
    const { text, isError } = await s.rufe("anleitung", { name });
    assert.equal(isError, false, name);
    if (name.includes("/")) assert.equal(text, readFileSync(join(wurzel, name), "utf8").replaceAll("\r\n", "\n"), name);
    if (text.length > MAX_ANTWORT) inTeilen.push(name);
  });
  assert.deepEqual(inTeilen.sort(), ["beispiel/README.md", "docs/buchungsdatei.md", "docs/steuerwissen/steuern-senken-regeln-grenzen-2027.md"]);
  assert.ok(namen.includes("beispiel/anlage-n-2026.json") && namen.includes("beispiel/depotimport/kraken.json"));
  // Ein Thema passt immer in eine Antwort, und die Liste der Themen bleibt kurz.
  for (const u of umfang()) assert.ok(umfangText([u.id]).length < 30_000, u.id);
  const liste = (await v.rufe("umfang")).text;
  assert.ok(liste.length < 10_000, String(liste.length));
  for (const u of umfang()) assert.ok(liste.includes(`\n${u.id}: ${u.titel}, `), u.id);
  const falsch = await v.rufe("umfang", { thema: ["gibt-es-nicht"] });
  assert.ok(falsch.isError);
  assert.match(falsch.text, /„gibt-es-nicht“ gibt es nicht\. Möglich: ustva, /);
});

test("Lange Texte kommen vollständig in Teilen", () => {
  // Zeilen, eine Zeile ohne Ende und der Rand
  for (const text of ["ä".repeat(99) + "\n", "x", `{\n${"  \"a\": 1,\n".repeat(5)}`].map((t) => t.repeat(Math.ceil(120_000 / t.length))).concat("a".repeat(MAX_ANTWORT + 1))) {
    for (const fehler of [false, true]) {
      const teile = [];
      for (let n = 1; teile.at(-1)?.hinweis?.endsWith("Das ist der letzte.") !== true; n++) teile.push(begrenze({ text, fehler }, n));
      assert.equal(teile.map((t) => t.text).join(""), text);
      assert.ok(teile.every((t) => t.fehler === fehler && t.text.length + (t.hinweis ?? "").length <= (fehler ? MAX_FEHLER : MAX_ANTWORT)));
      assert.deepEqual(begrenze({ text, fehler }, null), teile[0]);
      assert.match(begrenze({ text, fehler }, teile.length + 1).text, /„teil“ passt nicht/);
    }
  }
  const genau = "a".repeat(MAX_ANTWORT);
  assert.deepEqual(begrenze({ text: genau, fehler: false }, null), { text: genau, fehler: false, hinweis: null, regel: null });
  assert.equal(begrenze({ text: "kurz", fehler: false }, 2).fehler, true);
  // Die Regel zählt zur Grenze.
  const mit = begrenze({ text: genau, fehler: false }, 1, KEIN_EIGENER_BETRAG);
  assert.ok(mit.text.length + (mit.hinweis ?? "").length + KEIN_EIGENER_BETRAG.length <= MAX_ANTWORT);
  assert.match(mit.hinweis ?? "", /^Teil 1 von 2\./);
});

test("Neue Fassung des Protokolls: ohne Anmeldung, Version in jeder Anfrage", async () => {
  const neu = new Verbindung();
  try {
    const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
    const entdeckt = (await neu.frage("server/discover", { _meta: meta })).result;
    assert.equal(entdeckt.resultType, "complete");
    assert.deepEqual(entdeckt.supportedVersions, ["2026-07-28"]);
    assert.equal(entdeckt._meta["io.modelcontextprotocol/serverInfo"].name, "steuern");
    const liste = (await neu.frage("tools/list", { _meta: meta })).result;
    assert.equal(liste.cacheScope, "public");
    assert.ok(liste.tools.every((t: any) => t.annotations.readOnlyHint === true && t.inputSchema.additionalProperties === false));
    const ruf = (await neu.frage("tools/call", { _meta: meta, name: "pruefen", arguments: { datei: "atelier-2025.json" } })).result;
    assert.deepEqual([ruf.resultType, ruf.isError], ["complete", false]);
    const falsch = (await neu.frage("tools/list", { _meta: { ...meta, "io.modelcontextprotocol/protocolVersion": "1900-01-01" } })).error;
    assert.deepEqual([falsch?.code, falsch?.data], [-32022, { supported: ["2026-07-28"], requested: "1900-01-01" }]);
    assert.equal((await neu.frage("tools/list")).error?.code, -32602);
    assert.equal((await neu.frage("tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } })).error?.code, -32602);
  } finally {
    neu.ende();
  }
});

test("Ältere Fassung: Version wird ausgehandelt", async () => {
  for (const [gewuenscht, bekommt] of [["2025-06-18", "2025-06-18"], ["2024-11-05", "2024-11-05"], ["2025-03-26", "2025-11-25"], ["2099-01-01", "2025-11-25"]] as const) {
    const alt = new Verbindung();
    const info = await alt.anmelden(gewuenscht);
    assert.equal(info.protocolVersion, bekommt);
    assert.match(info.instructions, /Rechne nie selbst/);
    assert.match(info.instructions, /Lohnt sich das\?.*„eignung“ ohne Angaben/);
    assert.match(info.instructions, /nicht auf Deutsch, antworte in seiner Sprache/);
    assert.deepEqual((await alt.frage("ping")).result, {});
    alt.ende();
  }
});

test("Kaputte Nachrichten beenden den Server nicht", async () => {
  v.ohneId.length = 0;
  v.roh("kein json");
  v.roh("");
  v.roh("[]");
  v.roh('{"jsonrpc":"2.0","id":null,"method":"ping"}');
  v.roh(`{"jsonrpc":"2.0","id":1,"method":"${"x".repeat(1_100_000)}"}`);
  v.roh('{"jsonrpc":"2.0","method":"notifications/unbekannt"}');
  assert.equal((await v.frage("gibt/es/nicht")).error?.code, -32601);
  assert.deepEqual(v.ohneId.map((a) => a.error?.code), [-32700, -32600, -32600, -32700]);
  assert.equal((await v.frage("tools/call", { name: "elster-senden" })).error?.code, -32602);
  assert.equal((await v.frage("tools/call", { name: "euer", arguments: [] })).error?.code, -32602);
  assert.deepEqual((await v.frage("ping", undefined, "text-id")).id, "text-id");
});

test("Abgebrochene Anfrage bekommt keine Antwort, die nächste schon", async () => {
  let beantwortet = false;
  void v.frage("tools/call", { name: "euer", arguments: { datei: "atelier-2025.json" } }, "weg").then(() => { beantwortet = true; });
  v.roh(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: "weg" } }));
  assert.equal((await v.rufe("umfang")).isError, false);
  assert.equal(beantwortet, false);
});

test("Ohne Eingabe endet der Server, falsche Ordner lehnt er ab", async () => {
  const start = (...args: string[]) => spawnSync(process.execPath, [SERVER, ...args], { input: "", encoding: "utf8" });
  const gut = start(ordner);
  assert.deepEqual([gut.status, gut.stdout], [0, ""]);
  assert.equal(start().status, 2);
  assert.equal(start(join(basis, "fehlt")).status, 1);
  assert.equal(start(join(basis, "privat.json")).status, 1);
  // Dieselben Ordner in anderer Schreibweise. Wo das Dateisystem sie unterscheidet, gibt es sie nicht.
  const zuGross = [homedir(), resolve(homedir(), "..")].flatMap((p) => [p, p.toLowerCase(), p.toUpperCase()]);
  if (process.platform === "darwin") zuGross.push("/System", "/System/Volumes/Data", `/System/Volumes/Data${homedir()}`);
  for (const pfad of zuGross.filter((p) => existsSync(p))) {
    const { status, stderr } = start(pfad);
    assert.equal(status, 1, pfad);
    assert.match(stderr, /ganzer Benutzerordner/, pfad);
  }
});
