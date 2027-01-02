import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const wurzel = resolve(import.meta.dirname, "../../..");
const cli = (...args: string[]) => spawnSync(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), "auszahlungsvergleich", ...args], { encoding: "utf8", cwd: wurzel });

test("Auszahlungsvergleich: Text und JSON nennen dieselben Werte, neutral und mit Bedingungen", () => {
  const { status, stdout } = cli("beispiel/auszahlungsvergleich-2027.json");
  assert.equal(status, 0);
  assert.match(stdout, /keine Empfehlung\. Die Reihenfolge ist keine Wertung/);
  assert.match(stdout, /\n1 +0,00 € +0,00 € +17\.749,00 € +0,00 € +0,00 € +42\.251,00 € +0,00 €\n/);
  assert.match(stdout, /\n2c +17\.895,00 € +0,00 € +5\.748,00 € .* 36\.357,00 €/);
  assert.match(stdout, /\n5 +17\.895,00 € .* 42\.105,00 € +42\.105,00 €\n/);
  assert.match(stdout, /\n6a \* /);
  // Ohne Versicherungspflicht gibt es keine leere Spalte.
  assert.doesNotMatch(stdout, /Steuern Firma +Sozialabgaben/);
  const a = JSON.parse(cli("beispiel/auszahlungsvergleich-2027.json", "--json").stdout);
  assert.deepEqual([a.gruppen.length, a.gruppen[0].wege[0].zahlen.privatCent, a.gruppen[1].wege[2].zahlen.privatCent], [7, 4_225_100, 3_635_700]);
  assert.ok(a.programm.version);
  assert.match(stdout, /Ab wann kippt es\? Gemessen nur am Geld auf dem Konto.*\nBetrag vom Gewinn der Firma, vor Steuern\. Bei dir: 60\.000,00 €\n {2}unter 30\.200,00 €: Gehalt\n/);
  assert.equal(a.kippgrenze.abschnitte[1].ab, 3_020_000);
});

test("Auszahlungsvergleich: Ohne Grenze schließt der Satz kurze Stücke nicht aus", () => {
  const ordner = mkdtempSync(join(tmpdir(), "auszahlung-"));
  try {
    const d = JSON.parse(readFileSync(join(wurzel, "beispiel/auszahlungsvergleich-2027.json"), "utf8"));
    writeFileSync(join(ordner, "a.json"), JSON.stringify({ ...d, mischungen: [] }));
    const { stdout } = cli(join(ordner, "a.json"));
    assert.match(stdout, /Bei Beträgen kann auf kurzen Stücken ein anderer Weg etwas mehr übrig lassen\./);
    assert.match(stdout, / {2}Von 100,00 € bis .* bleibt fast überall hier am meisten: Gehalt\.\n/);
    assert.doesNotMatch(stdout, /Es kippt nicht/);
  } finally {
    rmSync(ordner, { recursive: true });
  }
});

test("Auszahlungsvergleich: Aufruffehler", () => {
  assert.equal(cli().status, 2);
  const falsch = cli("beispiel/lohn-minijob-2027.json");
  assert.equal(falsch.status, 1);
  assert.match(falsch.stderr, /steuern-auszahlungsvergleich\/1/);
});
