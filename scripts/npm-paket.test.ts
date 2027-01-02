import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { type Stand, ermittleStand } from "@steuern/umgebung";
import { alsJavaScript, bauePaket, npm, ohnePnpm, packe } from "./npm-paket.ts";

const wurzel = resolve(import.meta.dirname, "..");
const ziel = mkdtempSync(join(tmpdir(), "steuern-paket-"));
const installiert = join(ziel, "leer/node_modules/steuern");

before(() => {
  bauePaket(wurzel, join(ziel, "paket"));
  const datei = packe(ziel);
  mkdirSync(join(ziel, "leer"));
  npm(join(ziel, "leer"), "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error", `../${datei}`);
});
after(() => rmSync(ziel, { recursive: true, force: true }));

const KONTO = "packages/cli/beispiel/konto";
const AUFRUFE: readonly string[][] = [
  ...["abgang-2026", "arbeitszimmer-2026", "atelier-2025", "atelier-2026", "auto-2026", "betrieb-ferienwohnung-2026", "eu-kunden-2026", "gemischt-2026", "kleinunternehmer-2026", "jahreserklaerung-2026", "monatlich-2027", "steuerordner/2026/buchungen-2026"].flatMap((name) => {
    const datei = `beispiel/${name}.json`;
    const jahr = /(\d{4})$/.exec(name)![1];
    return [["pruefen", datei], ["fristen", datei, "--json"], ["ustva", datei, "--zeitraum", jahr === "2027" ? "2027-01" : `${jahr}-Q1`, "--json"], ["euer", datei, "--json"], ["ust-jahr", datei, "--json"]];
  }),
  ["ustva", "beispiel/atelier-2026.json", "--zeitraum", "2026-Q1"],
  ["ustva", "beispiel/atelier-2026.json", "--zeitraum", "2026-Q1", "--xml", "--ohne-auszug", "Konto von Hand verglichen"],
  ["zm", "beispiel/eu-kunden-2026.json", "--zeitraum", "2026-Q1", "--json"],
  ["datev-lesen", "beispiel/datev/kanzlei-2026-q1.csv", "--kanzlei", "beispiel/datev/zuordnung-2026.json", "--eigene", "beispiel/atelier-2026.json", "--json"],
  ["sondervorauszahlung", "beispiel/monatlich-2027.json", "--json"],
  ["holding", "beispiel/holding-2026.json", "--json"],
  ["holding", "beispiel/holding-2026.json", "--saldenliste", "--ohne-auszug", "Konto von Hand verglichen"],
  ["abgabe", "beispiel/atelier-2026.json", "--zeitraum", "2026-Q1", "--ohne-auszug", "Konto von Hand verglichen", "--json"],
  ["feststellung", "beispiel/gbr-feststellung-2025.json", "--anlage", "beispiel/gbr-2025.json", "--json"],
  ["feststellung", "beispiel/vermietung-feststellung-2025.json", "--anlage", "beispiel/vermietung-gemeinsam-2025.json", "--json"],
  ["est", "beispiel/gbr-einkommensteuer-2025.json", ...["gbr-2025", "gbr-feststellung-2025", "vermietung-gemeinsam-2025", "vermietung-feststellung-2025"].flatMap((name) => ["--anlage", `beispiel/${name}.json`]), "--json"],
  ["gewerbesteuer", "beispiel/gbr-2025.json", "--angaben", "beispiel/gbr-gewerbesteuer-2025.json", "--anlage", "beispiel/gbr-feststellung-2025.json", "--json"],
  ["gewerbesteuer", "beispiel/maklerin-2025.json", "--angaben", "beispiel/gewerbesteuer-2025.json", "--json"],
  ["vorauszahlungen", "beispiel/vorauszahlungen-2027.json", "--json"],
  ["vorauszahlungen", "beispiel/vorauszahlungen-atelier-2026.json", "--anlage", "beispiel/atelier-2026.json", "--json"],
  ["gmbh", "beispiel/gmbh-2026.json", "--angaben", "beispiel/gmbh-abschluss-2026.json", "--json"],
  ["gmbh", "beispiel/gmbh-gruendung-2026.json", "--angaben", "beispiel/gmbh-gruendung-abschluss-2026.json", "--json"],
  ["holding", "beispiel/holding-gruendung-2026.json", "--json"],
  ["holding", "beispiel/holding-depot-2026.json", "--json"],
  ["buecher", "beispiel/holding-depot-2026.json", "--stand", "2026-06", "--json"],
  ["buecher", "beispiel/gmbh-2026.json", "--angaben", "beispiel/gmbh-abschluss-2026.json", "--vorjahr", "beispiel/gmbh-2025.json", "--vorjahr", "beispiel/gmbh-abschluss-2025.json", "--json"],
  ["buecher", "beispiel/holding-2026.json", "--stand", "2026-06", "--zeige", "belege"],
  ["datev", "beispiel/atelier-2026.json", "--kanzlei", "beispiel/datev-angaben-2026.json", "--zeitraum", "2026-Q1", "--json"],
  ["holding", "beispiel/holding-gesellschafter-2026.json", "--json"],
  ["anteilstausch", "beispiel/anteilstausch-2026.json", "--json"],
  ["firmenverkauf", "beispiel/firmenverkauf-2026.json", "--json"],
  ["firmenverkauf", "beispiel/firmenverkauf-holding-2027.json", "--anlage", "beispiel/anteilstausch-2026.json", "--json"],
  ["beteiligungswechsel", "beispiel/beteiligungswechsel-2027.json", "--json"],
  ["verluste", "beispiel/verluste-2026.json", "--json"],
  ["verluste", "beispiel/verluste-gmbh-2026.json", "--json"],
  ["verluste", "beispiel/verluste-bescheid-2025.json", "--anlage", "beispiel/holding-2026.json", "--json"],
  ["anlage-v", "beispiel/vermietung-2025.json", "--json"],
  ["anlage-v", "beispiel/vermietungen-2025.json"],
  ["anlage-v", "beispiel/denkmal-vermietung-2025.json", "--json"],
  ["est", "beispiel/denkmal-einkommensteuer-2025.json", "--anlage", "beispiel/maklerin-2025.json", "--json"],
  ["krypto", "beispiel/krypto-2026.json", "--jahr", "2026", "--json"],
  ["depotimport", "beispiel/depotimport/kraken.json", "--auszug", "beispiel/depotimport/kraken-trades.csv", "--json"],
  ["finanzierungsvergleich", "beispiel/finanzierungsvergleich-2027.json", "--json"],
  ["hausuebertragung", "beispiel/hausuebertragung-2027.json", "--json"],
  ["aktienvergleich", "beispiel/aktienvergleich-2027.json", "--json"],
  ["auszahlungsvergleich", "beispiel/auszahlungsvergleich-2027.json", "--json"],
  ["ferienwohnungsvergleich", "beispiel/ferienwohnungsvergleich-2027.json", "--json"],
  ["ferienwohnungsvergleich", "beispiel/ferienwohnungsvergleich-bestand-2027.json", "--json"],
  ["projektvergleich", "beispiel/projektvergleich-2027.json", "--json"],
  ["projektvergleich", "beispiel/projektvergleich-verlust-2027.json", "--json"],
  ["immobilienvergleich", "beispiel/immobilienvergleich-2027.json", "--json"],
  ["aktienvergleich", "beispiel/aktienvergleich-etf-2027.json", "--json"],
  ["aktienvergleich", "beispiel/aktienvergleich-ausland-2027.json"],
  ["aktienvergleich", "beispiel/aktienvergleich-bitcoin-2027.json"],
  ["altersvorsorgedepot", "beispiel/altersvorsorgedepot-2027.json", "--json"],
  ["bescheid", "beispiel/bescheid-2025.json", "--json"],
  ["est", "beispiel/maklerin-einkommensteuer-2025.json", "--anlage", "beispiel/maklerin-2025.json", "--json"],
  ["est", "beispiel/ausland-einkommensteuer-2025.json", "--anlage", "beispiel/maklerin-2025.json", "--anlage", "beispiel/ausland-vermietungen-2025.json", "--anlage", "beispiel/ausland-2025.json"],
  ["est", "beispiel/familie-einkommensteuer-2025.json", "--anlage", "beispiel/familie-anlage-n-2025.json", "--anlage", "beispiel/atelier-2025.json", "--anlage", "beispiel/vermietung-2025.json", "--json"],
  ["anlage-n", "beispiel/anlage-n-2026.json", "--json"],
  ["anlage-r", "beispiel/anlage-r-2025.json", "--json"],
  ["est", "beispiel/rente-einkommensteuer-2025.json", "--anlage", "beispiel/anlage-r-2025.json", "--anlage", "beispiel/rente-betriebsrente-2025.json", "--anlage", "beispiel/rente-lohn-2025.json", "--anlage", "beispiel/vermietung-2025.json", "--json"],
  ["anlage-av", "beispiel/anlage-av-2025.json", "--json"],
  ["anlage-av", "beispiel/anlage-av-2027.json"],
  ["anlage-kap", "beispiel/anlage-kap-2026.json", "--json"],
  ["anlage-kap", "beispiel/anlage-kap-inv-2025.json", "--json"],
  ["anlage-kap", "beispiel/anlage-kap-kirche-2026.json", "--json"],
  ["schenkung", "beispiel/schenkung-2026.json", "--json"],
  ["schenkung", "beispiel/schenkung-firmenanteil-2026.json", "--json"],
  ["schenkung", "beispiel/schenkung-nachsteuer-2025.json", "--json"],
  ["schenkung", "beispiel/schenkung-immobilie-2027.json", "--json"],
  ["darlehen", "beispiel/darlehen-2026.json", "--jahr", "2026", "--json"],
  ["darlehen", "beispiel/darlehen-familie-2027.json", "--jahr", "2027", "--json"],
  ["darlehen", "beispiel/darlehen-zinslos-2027.json", "--jahr", "2027", "--json"],
  ["darlehenskrise", "beispiel/darlehenskrise-verzicht-2026.json", "--json"],
  ["darlehenskrise", "beispiel/darlehenskrise-holding-2026.json", "--json"],
  ["darlehenskrise", "beispiel/darlehenskrise-rangruecktritt-2027.json", "--json"],
  ["darlehenskrise", "beispiel/darlehenskrise-zinsen-2026.json", "--json"],
  ["wandeldarlehen", "beispiel/wandeldarlehen-2026.json", "--json"],
  ["wandeldarlehen", "beispiel/wandeldarlehen-verkauf-2026.json", "--json"],
  ["wandeldarlehen", "beispiel/wandeldarlehen-holding-2026.json", "--json"],
  ["schenkung", "beispiel/schenkung-zinsvorteil-2027.json", "--json"],
  ["schenkung", "beispiel/erbfall-ehepartner-2025.json", "--json"],
  ["schenkung", "beispiel/erbfall-ausland-2026.json", "--json"],
  ["schenkung", "beispiel/erbfall-erklaerung-2026.json", "--json"],
  ["schenkung", "beispiel/erbfall-firmenanteil-2025.json", "--json"],
  ["auskunft", "beispiel/auskunft-2027.json", "--json"],
  ["anmeldung", "beispiel/anmeldung-2027.json", "--json"],
  ["anmeldung", "beispiel/anmeldung-ug-2026.json", "--schreiben"],
  ["aufgabe", "beispiel/fotostudio-2026.json", "--angaben", "beispiel/aufgabe-2026.json", "--json"],
  ["liquidation", "beispiel/liquidation-2027.json", "--json"],
  ["ausschuettung", "beispiel/ausschuettung-2026.json", "--bescheinigung"],
  ["lohn", "beispiel/lohn-minijob-2027.json", "--json"],
  ["lohn", "beispiel/lohn-geschaeftsfuehrung-2027.json", "--json"],
  ["firmenwagen", "beispiel/firmenwagen-2026.json", "--json"],
  ["gmbh", "beispiel/firmenwagen-2026.json", "--angaben", "beispiel/firmenwagen-abschluss-2026.json", "--json"],
  ["lohnsteuer", "beispiel/lohnsteuer-2027.json", "--zeitraum", "2027-Q1", "--json"],
  ["vorjahr", "beispiel/vorjahr-gmbh-2025.json", "--json"],
  ["vorjahr", "beispiel/vorjahr-euer-2025.json", "--anlage", "beispiel/abgang-2026.json", "--json"],
  ["pruefung", "beispiel/pruefung-2026.json", "--json"],
  ["ordner", "beispiel/steuerordner/2026/buchungen-2026.json", "--json"],
  ["export", "beispiel/steuerordner/2026/buchungen-2026.json"],
  ["immobilienkauf", "beispiel/immobilienkauf-2027.json", "--json"],
  ["immobilienkauf", "beispiel/immobilienkauf-gemischt-2027.json", "--json"],
  ["einbringung", "beispiel/einbringung-2027.json", "--json"],
  ["zugewinn", "beispiel/zugewinn-2027.json", "--json"],
  ["anlage-v", "beispiel/ferienwohnung-2025.json", "--json"],
  ["anlage-v", "beispiel/zimmer-untermiete-2025.json", "--json"],
  ["anlage-v", "beispiel/zimmer-gaeste-2025.json", "--json"],
  ["ustva", "beispiel/ferienwohnung-buchungen-2025.json", "--zeitraum", "2025-Q3", "--json"],
  ["ustva", "beispiel/ferienwohnung-buchungen-2026.json", "--zeitraum", "2026-Q3", "--json"],
  ["immobilienverkauf", "beispiel/immobilienverkauf-2025.json", "--json"],
  ["wegzug", "beispiel/wegzug-2026.json", "--json"],
  ["offenlegung", "beispiel/offenlegung-gmbh-2026.json", "--anlage", "beispiel/gmbh-2026.json", "--anlage", "beispiel/gmbh-abschluss-2026.json", "--protokoll"],
  ["offenlegung", "beispiel/offenlegung-gmbh-gruendung-2026.json", "--anlage", "beispiel/gmbh-gruendung-2026.json", "--anlage", "beispiel/gmbh-gruendung-abschluss-2026.json", "--json"],
  ["offenlegung", "beispiel/offenlegung-holding-2026.json", "--anlage", "beispiel/holding-2026.json", "--json"],
  ["verspaetet", "beispiel/verspaetet-2024.json", "--json"],
  ["erbfall", "beispiel/erbfall-2026.json", "--json"],
  ["erbfall", "beispiel/erbfall-einfach-2026.json", "--json"],
  ["uebersicht", "beispiel/fristen", "--json"],
  ["uebersicht", "beispiel/fristen", "--ics"],
  ["gesamtbild", "beispiel/gesamtbild", "--jahr", "2026", "--json"],
  ["rechnung", "beispiel/e-rechnung-2026.xml", "--json"],
  ["konto", `${KONTO}/buchungen-2026.json`, "--auszug", `${KONTO}/auszug-2026-03.xml`, "--json"],
  ["belege", `${KONTO}/buchungen-2026.json`, "--auszug", `${KONTO}/auszug-2026-03.xml`, "--json"],
  ["konto", `${KONTO}/buchungen-2026.json`, "--auszug", `${KONTO}/auszug-2026-03.csv`, "--angaben", `${KONTO}/konto-csv-2026.json`, "--json"],
  ["eignung", "--thema", "euer"],
  ["eignung", "beispiel/eignung-2025.json", "--paket"],
  ["konto", `${KONTO}/buchungen-2026.json`, "--auszug", `${KONTO}/auszug-2026-03.xml`, "--auszug", `${KONTO}/kreditkarte-2026-03.json`, "--json"],
  ["umfang"],
  ["--hilfe"],
];

interface Ausgabe { code: number; stdout: string; stderr: string }

const starte = (ordner: string, skript: string, args: string[]): Promise<Ausgabe> => new Promise((fertig) => {
  const env = { ...process.env };
  delete env["INIT_CWD"]; // Setzt pnpm. Hier zählt der Ordner, in dem der Befehl läuft.
  execFile(process.execPath, [join(ordner, skript), ...args], { cwd: ordner, env, maxBuffer: 50_000_000 }, (fehler, stdout, stderr) => fertig({ code: typeof fehler?.code === "number" ? fehler.code : fehler ? -1 : 0, stdout, stderr }));
});

/** Der Stand darf abweichen, sonst nichts. */
const ohneStand = (text: string): string => ohnePnpm(text).replace(/^Version .*$/gm, "").replace(/"programm": \{[^}]*\}/, "");

test("Paket in leerem Ordner: alle Beispiele ergeben dasselbe wie im Repo", async () => {
  const genannt = new Set(AUFRUFE.flat());
  const beispiele = readdirSync(join(wurzel, "beispiel")).filter((d) => /\.(json|xml)$/.test(d)).map((d) => `beispiel/${d}`);
  assert.deepEqual(beispiele.filter((d) => !genannt.has(d)), [], "Neues Beispiel bitte in AUFRUFE aufnehmen");
  const offen = [...AUFRUFE];
  let gerechnet = 0;
  await Promise.all([1, 2].map(async () => {
    for (let args = offen.shift(); args; args = offen.shift()) {
      const [repo, paket] = await Promise.all([starte(wurzel, "packages/cli/src/main.ts", args), starte(installiert, "packages/cli/src/paket.js", args)]);
      // Den Pfad zum Ordner nennt das Programm nur, wenn eine Datei fehlt.
      assert.deepEqual({ ...paket, stdout: ohneStand(paket.stdout), stderr: ohneStand(paket.stderr) }, { ...repo, stdout: ohneStand(repo.stdout), stderr: ohneStand(repo.stderr) }, args.join(" "));
      if (repo.code === 0) gerechnet++;
      else assert.equal(repo.code, 1, args.join(" ")); // z. B. Jahreserklärung für ein Jahr, das nicht unterstützt ist
    }
  }));
  assert.ok(gerechnet > AUFRUFE.length / 2);
});

test("Paket: Version und Commit stimmen auch ohne .git", () => {
  const repo = ermittleStand(wurzel);
  const paket: Stand = ermittleStand(installiert);
  assert.deepEqual(paket, { ...repo, commit: repo.geaendert ? null : repo.commit, freigegeben: repo.freigegeben, geaendert: null });
  const manifest = JSON.parse(readFileSync(join(installiert, "package.json"), "utf8"));
  assert.equal(manifest.private, repo.freigegeben ? undefined : true);
  assert.equal(manifest.dependencies, undefined);
});

test("Paket: Befehl, App, MCP-Server, Skills und Lizenz sind dabei, Tests und TypeScript nicht", () => {
  const hilfe = execFileSync("npx", ["--no-install", "steuern", "app", "--hilfe"], { cwd: join(ziel, "leer"), encoding: "utf8", shell: process.platform === "win32" });
  assert.match(hilfe, /steuern app --beispiel/);
  // „abruf“ ohne Auftrag zeigt nur die Hilfe und öffnet keine Verbindung.
  const abruf = spawnSync(process.execPath, [join(installiert, "packages/cli/src/paket.js"), "abruf"], { encoding: "utf8" });
  assert.match(abruf.stdout, /steuern abruf zugang qonto/, abruf.stderr);
  const frage = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "1" } } });
  const mcp = spawnSync(process.execPath, [join(installiert, "packages/cli/src/paket.js"), "mcp", join(installiert, "beispiel")], { input: `${frage}\n`, encoding: "utf8" });
  assert.equal(JSON.parse(mcp.stdout).result.serverInfo.version, ermittleStand(wurzel).version, mcp.stderr);
  const dateien = readdirSync(installiert, { recursive: true, encoding: "utf8" }).map((d) => d.replaceAll("\\", "/"));
  assert.deepEqual(dateien.filter((d) => /\.ts$|(^|\/)test(\/|$)|^(web|scripts|node_modules)(\/|$)/.test(d)), []);
  for (const datei of ["LICENSE.md", "LICENSE-VORLAGEN.md", "fehlerhafte-versionen.json", "packages/app/src/stil.css", "docs/buchungsdatei.md"]) assert.ok(existsSync(join(installiert, datei)), datei);
  const skills = readdirSync(join(wurzel, ".agents/skills"));
  assert.ok(skills.length > 0);
  for (const name of skills) assert.doesNotMatch(readFileSync(join(installiert, ".agents/skills", name, "SKILL.md"), "utf8"), /pnpm|im Ordner dieses Repos/, name);
});

test("Paket: Verweise führen zu einer Datei im Paket oder zu GitHub", () => {
  const seiten = readdirSync(installiert, { recursive: true, encoding: "utf8" }).filter((d) => d.endsWith(".md"));
  assert.ok(seiten.length > 20);
  const tot = seiten.flatMap((seite) => [...readFileSync(join(installiert, seite), "utf8").matchAll(/\]\((?![a-z]+:|#)([^)\s#]+)/g)]
    .filter(([, verweis]) => !existsSync(resolve(installiert, dirname(seite), verweis!))).map(([, verweis]) => `${seite}: ${verweis}`));
  assert.deepEqual(tot, []);
  assert.match(readFileSync(join(installiert, "docs/mcp.md"), "utf8"), /\]\(https:\/\/github\.com\/hecker\/steuer\/blob\/main\/README\.md#von-hand-einrichten\)/);
  // Die Fragen stehen auf den Seiten selbst, keine Seite zu einer Eingabedatei schickt in den Code.
  for (const seite of seiten.filter((d) => /^docs\/[^/]+datei\.md$/.test(d.replaceAll("\\", "/")))) assert.doesNotMatch(readFileSync(join(installiert, seite), "utf8"), /\]\([^)]*rechenkern\/src/, seite);
  assert.match(readFileSync(join(installiert, "README.md"), "utf8"), /Nicht jeder Fall geht/);
});

test("JavaScript: Typen weg, Verweise angepasst", () => {
  const js = alsJavaScript('import { type A, b } from "@steuern/rechenkern";\nimport c from "./c.ts";\nimport w from "./w.json" with { type: "json" };\nconst x: number = await import("../d.ts");', "packages/cli/src/konto/x.ts");
  assert.match(js, /from "\.\.\/\.\.\/\.\.\/rechenkern\/src\/index\.js"/);
  assert.match(js, /from "\.\/c\.js"/);
  assert.match(js, /from "\.\/w\.json"/);
  assert.match(js, /import\("\.\.\/d\.js"\)/);
  assert.doesNotMatch(js, /number|type A/);
});
