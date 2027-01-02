import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const wurzel = resolve(import.meta.dirname, "../../..");
const beispiel = (name: string): string => join(wurzel, "beispiel", name);

function cli(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), ...args], { encoding: "utf8", cwd: wurzel });
  return { status, stdout, stderr };
}

test("Krypto: Text, JSON und Aufruffehler", () => {
  const { status, stdout } = cli("krypto", beispiel("krypto-2026.json"), "--jahr", "2026");
  assert.equal(status, 0);
  assert.match(stdout, /0,01 BTC +01\.09\.2025 +02\.09\.2026 +1\.100,00 € +902,00 € +2,00 € +196,00 € +zählt/);
  assert.match(stdout, /Zu versteuern: 1\.306,00 €/);
  assert.match(stdout, /Zu versteuern: 270,00 €/);
  assert.match(stdout, /Anlage SO 2026: Die Zeilen sind nicht am amtlichen Vordruck geprüft/);
  const k = JSON.parse(cli("krypto", beispiel("krypto-2026.json"), "--jahr", "2026", "--json").stdout);
  assert.equal(k.veraeusserungen.zuVersteuernCent, 130_600);
  assert.ok(k.programm.version);
  assert.equal(cli("krypto", beispiel("krypto-2026.json")).status, 2);
  assert.equal(cli("euer", beispiel("atelier-2025.json"), "--jahr", "2025").status, 2);
  const spaeter = cli("krypto", beispiel("krypto-2026.json"), "--jahr", "2027");
  assert.equal(spaeter.status, 1);
  assert.match(spaeter.stderr, /nicht beschlossen/);
});

test("Aktienvergleich: Text und JSON nennen dieselben Werte und keine Empfehlung", () => {
  const { status, stdout } = cli("aktienvergleich", beispiel("aktienvergleich-2027.json"));
  assert.equal(status, 0);
  const a = JSON.parse(cli("aktienvergleich", beispiel("aktienvergleich-2027.json"), "--json").stdout);
  assert.equal(a.verlauf.length, 10);
  assert.match(stdout, /keine Empfehlung/);
  assert.match(stdout, /Stand 01\.01\.2027/);
  assert.match(stdout, /Am Ende privat auf dem Konto +342\.281,48 € +310\.964,32 €/);
  assert.deepEqual([a.privat.nachVerkaufCent, a.holding.privatAusgeschuettetCent], [34_228_148, 31_096_432]);
});

test("Immobilienvergleich: Text und JSON nennen dieselben Werte, alle Wege nebeneinander und keine Empfehlung", () => {
  const { status, stdout } = cli("immobilienvergleich", beispiel("immobilienvergleich-2027.json"));
  assert.equal(status, 0);
  const v = JSON.parse(cli("immobilienvergleich", beispiel("immobilienvergleich-2027.json"), "--json").stdout);
  assert.equal(v.verlauf.length, 12);
  assert.match(stdout, /keine Empfehlung und keine Prognose/);
  assert.doesNotMatch(stdout, /bringt .* mehr/);
  assert.match(stdout, /Am Ende privat auf dem Konto +239\.631,86 € +187\.367,96 € +200\.119,76 €/);
  assert.deepEqual([v.privat.amEndePrivatCent, v.holding.amEndePrivatCent, v.eigeneGmbh.amEndePrivatCent], [23_963_186, 18_736_796, 20_011_976]);
  // Auf Antrag: Holding 76.969,65 × 60 % × 42 % = 19.396,35, GmbH 75.798,82 × 60 % × 42 % = 19.101,30
  assert.match(stdout, /Auf Antrag, 60 % mit deinem Steuersatz: Steuer +19\.396,35 € +19\.101,30 €/);
  assert.deepEqual([v.holding.teileinkuenfte.amEndePrivatCent, v.eigeneGmbh.teileinkuenfte.amEndePrivatCent], [18_827_235, 20_101_040]);
  assert.ok(v.quellen.some((q: { url: string }) => q.url.endsWith("/estg/__32d.html")));
  assert.match(stdout, /egal über wie viele Jahre/);
  assert.doesNotMatch(stdout, /fällt dafür allein keine an/);
  assert.match(stdout, /Verkaufsvertrag ab dem 18\.11\.2036/);
  assert.match(stdout, /Geplante Gesetze:/);
});

test("Projektvergleich: Text und JSON nennen dieselben Werte, mit Grenze, Warum und ohne Empfehlung", () => {
  const { status, stdout } = cli("projektvergleich", beispiel("projektvergleich-2027.json"));
  assert.equal(status, 0);
  const v = JSON.parse(cli("projektvergleich", beispiel("projektvergleich-2027.json"), "--json").stdout);
  assert.match(stdout, /keine Empfehlung/);
  // Verlust 2027: 9.852 − 3.523 = 6.329 weniger Steuer auf das Gehalt
  assert.equal(v.wege[0].jahre[0].privateSteuerCent, -632_900);
  assert.match(stdout, /A\. Privat und in den Firmen zusammen +110\.728,85 € +124\.017,49 € +118\.650,69 €/);
  assert.deepEqual(v.wege.map((w: { bleibtCent: number }) => w.bleibtCent), [11_072_885, 12_401_749, 11_865_069]);
  assert.match(stdout, /^Neues Projekt.*\n\nSchüttet die Firma 30 % aus und bleibt der Rest dort, liegt „Eigene UG“ vorn: 124\.017,49 €.*\nBrauchst du am Ende alles privat, liegt „Selbstständig“ vorn: 110\.728,85 €/);
  // Einzelne Jahre und Quellen nur in --json
  assert.doesNotMatch(stdout, /https:\/\/www\.gesetze|^2028 /m);
  assert.ok(v.quellen.length > 30);
  assert.equal(stdout.split("Für Schulden der Firma haftet").length, 2);
  assert.match(stdout, /Ab wann kippt es\?/);
  assert.match(stdout, /unter 27\.000,00 €: Selbstständig/);
  assert.match(stdout, /Warum: /);
  assert.match(stdout, /Offen, nicht gerechnet:\n- Krankenkasse/);
  const verlust = cli("projektvergleich", beispiel("projektvergleich-verlust-2027.json")).stdout;
  assert.match(verlust, /Alter Verlust der vorhandenen GmbH:\n- Die alten Verluste sparen .* 27\.549,35 €/);
  assert.match(verlust, /Teil der anderen Gesellschafter +0,00 € +0,00 € +-20\.851,89 €/);
  assert.match(verlust, /für andere Gläubiger +0,00 € +0,00 € +-20\.000,00 €/);
  assert.match(verlust, /Minus in der Bilanz der vorhandenen GmbH:\n- Heute fehlen ihr 50\.000,00 €/);
});

test("Vergleich mit ETF, ausländischen Aktien und Bitcoin: Entwurf und dritter Weg stehen getrennt", () => {
  const text = (name: string): string => {
    const { status, stdout } = cli("aktienvergleich", beispiel(`aktienvergleich-${name}-2027.json`));
    assert.equal(status, 0);
    assert.match(stdout, /keine Empfehlung/);
    return stdout;
  };
  const etf = text("etf");
  assert.match(etf, /^Aktienfonds privat oder in der Holding/m);
  assert.match(etf, /Vorabpauschale, versteuert im genannten Jahr/);
  assert.doesNotMatch(etf, /Entwurf|Quellensteuer, einbehalten/);
  const bitcoin = text("bitcoin");
  assert.match(bitcoin, /Am Ende privat auf dem Konto +70\.015,00 €/);
  assert.match(bitcoin, /Nur falls der Entwurf zu Kryptowerten Gesetz wird: .*Das ist geplant und gilt noch nicht/);
  const ausland = text("ausland");
  assert.match(ausland, /Steuer auf die Ausschüttung am Anfang +26\.111,25 € +26\.111,25 €/);
  assert.match(ausland, /Bleibt das Geld in der Holding, liegen dort am Ende 174\.905,30 €\. Zuerst ausgeschüttet und wieder eingelegt wären es 127\.764,97 €/);
  assert.match(ausland, /Ausländische Quellensteuer, einbehalten und davon angerechnet/);
});

test("Altersvorsorgedepot: Text und JSON nennen dieselben Werte und kein Versprechen", () => {
  const { status, stdout } = cli("altersvorsorgedepot", beispiel("altersvorsorgedepot-2027.json"));
  assert.equal(status, 0);
  const a = JSON.parse(cli("altersvorsorgedepot", beispiel("altersvorsorgedepot-2027.json"), "--json").stdout);
  assert.match(stdout, /kein Versprechen/);
  assert.match(stdout, /keine Garantie/);
  // 1.200 €: 180 + 840 × 25 % = 390. Steuer: 1.590 × 35 % = 556,50 − 390 = 166,50
  assert.match(stdout, /2027 +1\.200,00 € +390,00 € +200,00 € +0,00 € +166,50 €/);
  // 42 × 390 + 200 + 19 × 300 = 22.280
  assert.equal(a.zulagenCent, 2_228_000);
  assert.equal(a.ansparen.length, 42);
});

test("Vergleiche mit fallenden Kursen und Preisen zeigen die Ersparnis durch den Verlust mit der Firma", (t) => {
  const ordner = mkdtempSync(join(tmpdir(), "steuern-verlust-"));
  t.after(() => rmSync(ordner, { recursive: true }));
  const mit = (befehl: string, name: string, aendere: (d: Record<string, any>) => void) => {
    const d = JSON.parse(readFileSync(beispiel(name), "utf8"));
    aendere(d);
    writeFileSync(join(ordner, name), JSON.stringify(d));
    return cli(befehl, join(ordner, name));
  };
  // 65.702,68 × 60 % × 42 % = 16.557,08 und 81.114,91 × 60 % × 42 % = 20.440,96
  const i = mit("immobilienvergleich", "immobilienvergleich-2027.json", (d) => { d["verkauf"].wertentwicklung = "-3"; d["holdingAmEnde"] = "aufgeloest"; });
  assert.match(i.stdout, /Verlust mit der Firma sparst, in beiden Fällen +16\.557,08 € +20\.440,96 €/);
  // Das Beispiel hat eine Holding, die bestehen bleibt: keine Ersparnis
  const bleibt = mit("immobilienvergleich", "immobilienvergleich-2027.json", (d) => { d["verkauf"].wertentwicklung = "-3"; });
  assert.match(bleibt.stdout, /Am Ende privat auf dem Konto +72\.481,61 € +64\.996,37 € +63\.197,97 €/);
  assert.doesNotMatch(bleibt.stdout, /Firma sparst/);
  // 43.536,13 × 60 % × 44,31 % = 11.574,52
  const a = mit("aktienvergleich", "aktienvergleich-2027.json", (d) => { d["kursentwicklung"] = "-3"; d["steuersatzVerlust"] = "44,31"; });
  assert.match(a.stdout, /Verlust mit der Holding sparst +11\.574,52 €/);
  const ohne = mit("aktienvergleich", "aktienvergleich-2027.json", (d) => { d["kursentwicklung"] = "-3"; });
  assert.deepEqual([ohne.status, /steuersatzVerlust/.test(ohne.stderr)], [1, true]);
});

test("Immobilien und Aktien: Der Abschnitt zur Kippgrenze ist kurz und sagt auch, wenn nichts kippt", () => {
  const kipp = (...args: string[]): string => cli(...args).stdout.match(/Ab wann kippt es\?[\s\S]*?\n\n/)![0];
  const immobilie = kipp("immobilienvergleich", beispiel("immobilienvergleich-2027.json"));
  assert.match(immobilie, /Jahre bis zum Verkauf\. Bei dir: 12\n {2}Von 1 bis 40 bleibt immer hier am meisten: Privat\. Es kippt nicht\./);
  // Schon in der Holding: Ab 83.000 € decken die Vorteile ihre festen Kosten
  const aktien = kipp("aktienvergleich", beispiel("aktienvergleich-ausland-2027.json"));
  assert.match(aktien, /unter 83\.000,00 €: .*\n {2}ab 83\.000,00 €: Holding\n/);
  for (const text of [immobilie, aktien]) assert.ok(text.trim().split("\n").length <= 7, text);
});
