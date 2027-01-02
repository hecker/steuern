import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { test } from "node:test";

const wurzel = resolve(import.meta.dirname, "../../..");
const beispiel = (name: string): string => join(wurzel, "beispiel", name);
const cli = (...args: string[]) => spawnSync(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), ...args], { encoding: "utf8", cwd: wurzel });

test("Umwandlung: Beide Ansichten stehen gleich deutlich da", () => {
  const { status, stdout, stderr } = cli("wandeldarlehen", beispiel("wandeldarlehen-2026.json"));
  assert.equal(status, 0, stderr);
  assert.match(stdout, /ZWEI ERGEBNISSE: Amtlich ist nicht geklärt/);
  assert.match(stdout, /Ansicht 1: Ohne Gewinn[^]*55\.125,00 €[^]*Ansicht 2: Tausch[^]*13\.625,00 €/);
  assert.match(stdout, /sendet nichts/);
  const json = JSON.parse(cli("wandeldarlehen", beispiel("wandeldarlehen-2026.json"), "--json").stdout);
  assert.equal(json.sichten.length, 2);
});

test("Ausfall: Der Hinweis zur Insolvenz steht ganz oben, der Eintrag für die Holdingdatei unten", () => {
  const { status, stdout, stderr } = cli("wandeldarlehen", beispiel("wandeldarlehen-holding-2026.json"));
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^!!! ZUERST LESEN: DROHT EINE INSOLVENZ\? !!!/);
  assert.match(stdout, /\{"art":"darlehen-verlust"/);
});

test("Falsche Aufrufe", () => {
  assert.equal(cli("wandeldarlehen").status, 2);
  assert.equal(cli("wandeldarlehen", beispiel("wandeldarlehen-2026.json"), "--jahr", "2026").status, 2);
  assert.equal(cli("wandeldarlehen", beispiel("darlehenskrise-zinsen-2026.json")).status, 1);
});
