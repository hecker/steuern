import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";
import { eignungsfragen, umfang } from "@steuern/rechenkern";

const wurzel = resolve(import.meta.dirname, "../../..");
const cli = (...args: string[]) => spawnSync(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), ...args], { encoding: "utf8", cwd: wurzel, env: { ...process.env, INIT_CWD: wurzel } });
const BEISPIEL = "beispiel/eignung-2025.json";
const ordner = mkdtempSync(join(tmpdir(), "steuern-eignung-"));
after(() => rmSync(ordner, { recursive: true, force: true }));

type Datei = { jahr: number; themen: { thema: string; rechnung?: object }[]; antworten: object };
const keine = (...themen: string[]) => Object.fromEntries(eignungsfragen(themen).map((f) => [f.id, f.jaWenn === null ? [] : "nein"]));
/** Kein Sonderfall trifft zu. Die Datei liegt im Testordner. */
const einThema = (thema: string, jahr: number, rechnung: object) => ohneSonderfall(jahr, [{ thema, rechnung }]);
function ohneSonderfall(jahr: number, themen: { thema: string; rechnung: object }[]) {
  writeFileSync(join(ordner, "thema.json"), JSON.stringify({ format: "steuern-eignung/2", jahr, themen, antworten: keine(...themen.map((t) => t.thema)), anderes: [] }));
  const { stdout, stderr } = cli("eignung", join(ordner, "thema.json"), "--json");
  return { stderr, ...(stdout ? JSON.parse(stdout) as { paket: string; themen: { thema: string; stufe: string; rechenweg: string | null; gruende: string[] }[] } : { paket: "", themen: [] }) };
}
function mitRechnung(rechnung: object, buchungen?: (text: string) => string) {
  const daten = JSON.parse(readFileSync(join(wurzel, BEISPIEL), "utf8")) as Datei;
  daten.themen = daten.themen.filter((t) => t.thema === "euer").map((t) => ({ ...t, rechnung }));
  daten.antworten = keine("euer");
  writeFileSync(join(ordner, "eignung.json"), JSON.stringify(daten));
  const quelle = join(wurzel, "beispiel/atelier-2025.json");
  if (buchungen) writeFileSync(join(ordner, "atelier-2025.json"), buchungen(readFileSync(quelle, "utf8")));
  else copyFileSync(quelle, join(ordner, "atelier-2025.json"));
  return cli("eignung", join(ordner, "eignung.json"), "--json");
}

test("Eignung: Themen, Fragen und Ergebnis des Beispiels", () => {
  const auswahl = cli("eignung").stdout;
  for (const u of umfang()) assert.equal(new RegExp(`--thema ${u.id}(\\s|$)`, "m").test(auswahl), u.id !== "eignung", u.id);
  assert.match(cli("eignung", "--thema", "euer", "--thema", "ustva").stdout, /ustva: Umsatz[\s\S]*euer: EÜR[\s\S]*1\. [^\n]*\[[a-z-]+-[0-9a-f]{4}\]\n   Ja, wenn[\s\S]*"antworten": \{\n\s+"[a-z-]+-[0-9a-f]{4}": null/);
  const auto = eignungsfragen(["euer"]).find((f) => f.id.startsWith("fahrzeug-"))!;
  const einzeln = cli("eignung", "--thema", "euer", "--ja", auto.id).stdout;
  for (const p of auto.punkte) assert.ok(einzeln.includes(`   ${p.buchstabe}. ${p.text}`), p.text);
  assert.doesNotMatch(einzeln, /Ja, wenn|"antworten"/);

  assert.match(cli("eignung", "--thema", "bescheid", "--thema", "pruefung").stdout, /bescheid: [^\n]*nicht das Steuerjahr\.\n[^]*pruefung: [^\n]*Das Jahr ist hier egal/);

  const { status, stdout, stderr } = cli("eignung", BEISPIEL);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Geht mit Vorsicht: EÜR/);
  assert.match(stdout, /Lass es prüfen: Anlage V[\s\S]*Geerbt[\s\S]*Lass es prüfen: Einkommensteuer[\s\S]*Anlage V/);
  assert.match(stdout, /mit Auftrag zur Erstellung bis 01\.03\.2027/);
  assert.match(stdout, /sendet nichts/);
});

test("Eignung: Der Rechenweg im Paket ist genau die Ausgabe des Befehls", () => {
  const { stdout, stderr } = cli("eignung", BEISPIEL, "--paket");
  assert.match(stderr, /außerhalb dieses Repos/);
  for (const args of [["ustva", "beispiel/atelier-2025.json", "--zeitraum", "2025-Q1"], ["euer", "beispiel/atelier-2025.json"]]) {
    const einzeln = cli(...args).stdout.replace(/\nVersion [^]*$/, "").trimEnd();
    assert.ok(stdout.includes(einzeln), args[0]);
  }
  // Von Hand gerechnet, siehe beispiel/README.md
  assert.match(stdout, /114,50 €/);
  assert.match(stdout, /sonst nicht ausrechnet oder liefert, zeigt „pnpm steuern umfang“/);
  assert.match(stdout, /Gerechnet mit: atelier-2025\.json\. Bitte mitgeben/);
  assert.match(stdout, /- \[ \] EÜR[^\n]*Beleg fehlt: Mietvertrag für den Büroplatz/);
  assert.match(stdout, /### Anlage V[^\n]*\n\nKein Ergebnis/);
  assert.equal(JSON.parse(cli("eignung", BEISPIEL, "--json").stdout).paket, stdout);
});

test("Eignung: Bricht der Befehl ab, steht das im Ergebnis", () => {
  const ok = JSON.parse(mitRechnung({ datei: "atelier-2025.json" }).stdout);
  assert.deepEqual([ok.themen[0].stufe, typeof ok.themen[0].rechenweg], ["vorsicht", "string"]);
  const kaputt = JSON.parse(mitRechnung({ datei: "atelier-2025.json" }, (t) => t.replace('"kategorie": "edv"', '"kategorie": "gibtesnicht"')).stdout);
  assert.deepEqual([kaputt.themen[0].stufe, kaputt.themen[0].rechenweg], ["pruefen", null]);
  assert.match(kaputt.themen[0].gruende[0], /abgebrochen: [^]*kategorie/);
  // Ein Name mit Backticks beendet den Block nicht.
  assert.match(JSON.parse(mitRechnung({ datei: "atelier-2025.json" }, (t) => t.replace("Atelier Beispiel", "```` Atelier")).stdout).paket, /\n`````text\n/);
});

test("Eignung: Eine Auskunft, für die es zu spät ist, geht nicht mit Vorsicht durch", () => {
  const mitJahr = (jahr: number, umsetzungAb: string) => {
    writeFileSync(join(ordner, "auskunft.json"), readFileSync(join(wurzel, "beispiel/auskunft-2027.json"), "utf8").replace("2028-01-03", umsetzungAb));
    return einThema("auskunft", jahr, { datei: "auskunft.json" });
  };
  // Antrag am 01.02.2027, Schritt einen Monat später: Das Finanzamt hat sechs Monate Zeit.
  const { stufe, gruende } = mitJahr(2027, "2027-03-01").themen[0]!;
  assert.equal(stufe, "pruefen");
  assert.match(gruende[0]!, /^Das Programm warnt: ACHTUNG/);
  assert.match(mitJahr(2026, "2028-01-03").stderr, /gehört zu 2027, unter „jahr“ steht 2026/);
});

test("Eignung: Das Arbeitszimmer in der EÜR sperrt auch den letzten Gewinn in „aufgabe“", () => {
  const b = (datei: string) => join(wurzel, "beispiel", datei);
  const themen = [{ thema: "euer", rechnung: { datei: b("fotostudio-2026.json") } }, { thema: "aufgabe", rechnung: { datei: b("fotostudio-2026.json"), angaben: b("aufgabe-2026.json") } }];
  const antworten = Object.fromEntries(eignungsfragen(["euer", "aufgabe"]).map((f) => [f.id, f.punkte.filter((p) => p.text.startsWith("Arbeitszimmer im Betrieb")).map((p) => p.buchstabe)]));
  writeFileSync(join(ordner, "aufgabe.json"), JSON.stringify({ format: "steuern-eignung/2", jahr: 2026, themen, antworten, anderes: [] }));
  const ergebnis = JSON.parse(cli("eignung", join(ordner, "aufgabe.json"), "--json").stdout) as { themen: { stufe: string; rechenweg: string | null }[] };
  assert.deepEqual(ergebnis.themen.map((t) => [t.stufe, t.rechenweg]), [["pruefen", null], ["pruefen", null]]);
});

test("Eignung: Beim Bescheid zählt sein Datum, nicht das Steuerjahr", () => {
  const text = readFileSync(join(wurzel, "beispiel/bescheid-2025.json"), "utf8");
  const daten = JSON.parse(text) as { jahr: number; bescheiddatum: string };
  writeFileSync(join(ordner, "bescheid.json"), JSON.stringify({ ...daten, jahr: 2024, bescheiddatum: "2026-09-14" }));
  const gut = einThema("bescheid", 2026, { datei: "bescheid.json" });
  assert.equal(gut.themen[0]?.stufe, "vorsicht", gut.stderr + gut.themen[0]?.gruende);
  assert.match(gut.themen[0]!.rechenweg!, /14\.09\.2026/);
  assert.match(einThema("bescheid", 2025, { datei: "bescheid.json" }).stderr, /gehört zu 2026, unter „jahr“ steht 2025/);
});

test("Eignung: Jede Beispieldatei läuft über „rechnung“", () => {
  const b = (datei: string) => join(wurzel, "beispiel", datei), k = (datei: string) => join(wurzel, "packages/cli/beispiel/konto", datei);
  const faelle: [string, number, object][] = [
    ["ustva", 2026, { datei: b("atelier-2026.json"), zeitraum: "2026-Q1" }],
    ["fristen", 2027, { datei: b("monatlich-2027.json") }],
    ["sondervorauszahlung", 2027, { datei: b("monatlich-2027.json") }],
    ["zm", 2026, { datei: b("eu-kunden-2026.json"), zeitraum: "2026-Q1" }],
    ["ust-jahr", 2026, { datei: b("jahreserklaerung-2026.json") }],
    ["euer", 2025, { datei: b("atelier-2025.json") }],
    ["est", 2025, { datei: b("maklerin-einkommensteuer-2025.json"), anlagen: [b("maklerin-2025.json")] }],
    ["gewerbesteuer", 2025, { datei: b("maklerin-2025.json"), angaben: b("gewerbesteuer-2025.json") }],
    ["holding", 2026, { datei: b("holding-2026.json") }],
    ["gmbh", 2026, { datei: b("gmbh-2026.json"), angaben: b("gmbh-abschluss-2026.json") }],
    ["offenlegung", 2026, { datei: b("offenlegung-gmbh-2026.json"), anlagen: [b("gmbh-2026.json"), b("gmbh-abschluss-2026.json")] }],
    ["bescheid", 2026, { datei: b("bescheid-2025.json") }],
    ["rechnung", 2026, { datei: b("e-rechnung-2026.xml") }],
    ["konto", 2026, { datei: k("buchungen-2026.json"), auszuege: [k("auszug-2026-03.xml")] }],
    ["depotimport", 2026, { datei: b("depotimport/auslandsdepot-2026.json"), auszuege: [b("depotimport/auslandsdepot-2026.csv")] }],
    ["anteilstausch", 2026, { datei: b("anteilstausch-2026.json") }],
    ["anlage-v", 2025, { datei: b("vermietung-2025.json") }],
    ["krypto", 2026, { datei: b("krypto-2026.json") }],
    ["aktienvergleich", 2027, { datei: b("aktienvergleich-2027.json") }],
    ["altersvorsorgedepot", 2027, { datei: b("altersvorsorgedepot-2027.json") }],
    ["anlage-n", 2026, { datei: b("anlage-n-2026.json") }],
    ["anlage-r", 2025, { datei: b("anlage-r-2025.json") }],
    ["anlage-av", 2025, { datei: b("anlage-av-2025.json") }],
    ["einbringung", 2027, { datei: b("einbringung-2027.json") }],
    ["darlehenskrise", 2026, { datei: b("darlehenskrise-verzicht-2026.json") }],
    ["wandeldarlehen", 2026, { datei: b("wandeldarlehen-2026.json") }],
    ["zugewinn", 2027, { datei: b("zugewinn-2027.json") }],
    ["anlage-kap", 2026, { datei: b("anlage-kap-2026.json") }],
    ["schenkung", 2026, { datei: b("schenkung-2026.json") }],
    ["verspaetet", 2024, { datei: b("verspaetet-2024.json") }],
    ["auskunft", 2027, { datei: b("auskunft-2027.json") }],
    ["vorauszahlungen", 2027, { datei: b("vorauszahlungen-2027.json") }],
    ["feststellung", 2025, { datei: b("gbr-feststellung-2025.json"), anlagen: [b("gbr-2025.json")] }],
    ["buecher", 2026, { datei: b("gmbh-2026.json"), angaben: b("gmbh-abschluss-2026.json") }],
    ["ausschuettung", 2026, { datei: b("ausschuettung-2026.json") }],
    ["firmenverkauf", 2026, { datei: b("firmenverkauf-2026.json") }],
    ["beteiligungswechsel", 2027, { datei: b("beteiligungswechsel-2027.json") }],
    ["verluste", 2026, { datei: b("verluste-2026.json") }],
    ["auszahlungsvergleich", 2027, { datei: b("auszahlungsvergleich-2027.json") }],
    ["immobilienverkauf", 2025, { datei: b("immobilienverkauf-2025.json") }],
    ["ferienwohnungsvergleich", 2027, { datei: b("ferienwohnungsvergleich-2027.json") }],
    ["projektvergleich", 2027, { datei: b("projektvergleich-2027.json") }],
    ["immobilienvergleich", 2027, { datei: b("immobilienvergleich-2027.json") }],
    ["immobilienkauf", 2027, { datei: b("immobilienkauf-2027.json") }],
    ["darlehen", 2026, { datei: b("darlehen-2026.json") }],
    ["finanzierungsvergleich", 2027, { datei: b("finanzierungsvergleich-2027.json") }],
    ["hausuebertragung", 2027, { datei: b("hausuebertragung-2027.json") }],
    ["anmeldung", 2027, { datei: b("anmeldung-2027.json") }],
    ["aufgabe", 2026, { datei: b("fotostudio-2026.json"), angaben: b("aufgabe-2026.json") }],
    ["liquidation", 2027, { datei: b("liquidation-2027.json") }],
    ["erbfall", 2026, { datei: b("erbfall-2026.json") }],
    ["lohn", 2027, { datei: b("lohn-minijob-2027.json") }],
    ["firmenwagen", 2026, { datei: b("firmenwagen-2026.json") }],
    ["lohnsteuer", 2027, { datei: b("lohnsteuer-2027.json"), zeitraum: "2027-Q1" }],
    ["vorjahr", 2026, { datei: b("vorjahr-gmbh-2025.json") }],
    ["vorjahr-vergleich", 2026, { datei: b("vorjahr-euer-2025.json"), anlagen: [b("abgang-2026.json")] }],
    ["pruefung", 2027, { datei: b("pruefung-2026.json") }],
    ["wegzug", 2026, { datei: b("wegzug-2026.json") }],
  ];
  const ohne = ["abruf", "abgabe", "belege", "datev", "datev-lesen", "uebersicht", "gesamtbild"];
  assert.deepEqual([...faelle.map(([thema]) => thema), ...ohne, "eignung"].sort(), umfang().map((u) => u.id).sort());
  for (const thema of ohne) assert.match(einThema(thema, 2026, { datei: b("gmbh-2026.json") }).stderr, /„rechnung“ gibt es bei/, thema);
  for (const jahr of new Set(faelle.map((f) => f[1]))) {
    const auswahl = faelle.filter((f) => f[1] === jahr).map(([thema, , rechnung]) => ({ thema, rechnung }));
    const { stderr, themen } = ohneSonderfall(jahr, auswahl);
    assert.equal(themen.length, auswahl.length, stderr);
    for (const t of themen) assert.ok(t.stufe !== "pruefen" && t.rechenweg, `${t.thema}: ${t.gruende}`);
  }
});

test("Eignung: Private Umsätze vom Konto stehen nicht im Paket", () => {
  const k = (datei: string) => join(wurzel, "packages/cli/beispiel/konto", datei);
  const { paket, themen } = einThema("konto", 2026, { datei: k("buchungen-2026.json"), auszuege: [k("auszug-2026-03.xml")] });
  assert.match(themen[0]!.rechenweg!, /Anzahl:/);
  const { umsaetze } = JSON.parse(cli("konto", k("buchungen-2026.json"), "--auszug", k("auszug-2026-03.xml"), "--json").stdout) as { umsaetze: Record<string, unknown>[] };
  assert.ok(umsaetze.length > 0);
  const texte = umsaetze.flatMap((u) => Object.values(u)).filter((w): w is string => typeof w === "string" && w.length > 10);
  assert.ok(texte.length > 0);
  for (const text of texte) assert.ok(!paket.includes(text), text);
});

test("Eignung: Eine Schätzung steht genau einmal über ihrem eigenen Rechenweg", () => {
  const mit = (t: string) => {
    const daten = JSON.parse(t) as { buchungen: Record<string, unknown>[] };
    const b = daten.buchungen.find((x) => x["art"] === "ausgabe")!;
    b["schaetzungen"] = [{ felder: [Object.keys(b).find((k) => /brutto|netto/i.test(k))], grund: "Beleg fehlt", grundlage: "Vormonat", ersetztDurch: "Rechnung" }];
    return JSON.stringify(daten);
  };
  const { stdout, stderr } = mitRechnung({ datei: "atelier-2025.json" }, mit);
  const ergebnis = JSON.parse(stdout || "{}") as { schaetzungen?: unknown; themen: { rechenweg: string | null }[] };
  assert.equal(ergebnis.themen[0]?.rechenweg?.match(/VORLÄUFIG, NICHT ABGEBEN: 1 Angabe ist geschätzt/g)?.length, 1, stderr);
  assert.equal(ergebnis.schaetzungen, undefined);
});

test("Eignung: falsche Aufrufe", () => {
  assert.match(mitRechnung({ datei: "fehlt.json" }).stderr, /fehlt\.json“ zu „euer 2025“ lässt sich nicht lesen/);
  assert.match(mitRechnung({ datei: "atelier-2025.json", zeitraum: "2025-Q1" }).stderr, /„rechnung“ bei „euer 2025“: --zeitraum/);
  assert.match(mitRechnung({ datei: "atelier-2025.json" }, (t) => t.replace('"jahr": 2025', '"jahr": 2026')).stdout, /abgebrochen|gehört zu 2026/);
  for (const args of [["--paket"], [BEISPIEL, "--thema", "euer"], [BEISPIEL, "--ja", "fahrzeug-0000"], [BEISPIEL, "--json", "--paket"], [BEISPIEL, "--xml"]]) assert.equal(cli("eignung", ...args).status, 2, args.join(" "));
  assert.equal(cli("euer", "beispiel/atelier-2025.json", "--paket").status, 2);
  assert.equal(cli("euer", "beispiel/atelier-2025.json", "--ja", "fahrzeug-0000").status, 2);
  assert.equal(cli("eignung", "--thema", "pacht").status, 1);
  assert.match(cli("eignung", "--ja", "fahrzeug-0000").stderr, /gehören dieselben Themen/);
});

test("„Lohnt sich das?“: Schritt 1 nennt Vergleiche mit Befehl und Fragen ohne Vergleich", () => {
  const { stdout } = cli("eignung");
  assert.match(stdout, /Ferienwohnung privat, in einer GbR, einer UG oder GmbH: pnpm steuern ferienwohnungsvergleich\n   Fragen wie: .*\n   Passt, wenn: .*\n   Das ändert das Ergebnis am ehesten:\n   - /);
  assert.match(stdout, /Keinen Vergleich gibt es für:\n   - Laufender Betrieb: .* Stattdessen: .*--thema euer[^]*jede andere Frage dieser Art/);
  assert.doesNotMatch(cli("eignung", "--thema", "euer").stdout, /Keinen Vergleich/);
});
