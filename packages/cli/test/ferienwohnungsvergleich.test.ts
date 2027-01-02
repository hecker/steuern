import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const wurzel = join(import.meta.dirname, "../../..");
const rufe = async (...args: string[]): Promise<string> => (await promisify(execFile)(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), "ferienwohnungsvergleich", ...args], { cwd: wurzel, maxBuffer: 1e8 })).stdout;

test("Ferienwohnungsvergleich: Ausgabe für den Kauf", async () => {
  const text = await rufe("beispiel/ferienwohnungsvergleich-2027.json");
  assert.match(text, /Ausgangslage: Die Wohnung wird jetzt gekauft\./);
  assert.match(text, /lässt am meisten übrig: GbR/);
  assert.match(text, /Offen: Bekommt die Firma die erweiterte Kürzung/);
  assert.match(text, /Kippgrenze: Ab wann[\s\S]*GbR:\n {2}- Einnahmen: eine Grenze/);
  assert.equal(text.split("auf kurzen Stücken").length, 2);
  assert.match(text, /keine Empfehlung und keine Prognose/);
  assert.match(text, /Nicht beschlossen, nicht eingerechnet/);
  // Das Ergebnis steht ganz oben, gleiche Kippgrenzen stehen zusammen, der Rest nur in der Ausgabe mit --json
  assert.match(text.split("\n")[3]!, /^Mit diesen Zahlen lässt am meisten übrig/);
  assert.match(text, /\nUG, GmbH:\n/);
  assert.ok(text.split("\n").length < 90);
});

test("Ferienwohnungsvergleich: Ausgabe, wenn die Wohnung schon gehört, und als JSON dieselben Zahlen", async () => {
  const [text, json] = await Promise.all([rufe("beispiel/ferienwohnungsvergleich-bestand-2027.json"), rufe("beispiel/ferienwohnungsvergleich-bestand-2027.json", "--json")]);
  // (320.000 − 220.000 + 25.000) ÷ 2 = 62.500 × 42 % + 62.500 × 30 % = 45.000
  assert.match(text, /Einkommensteuer auf den Wechsel in die Firma +0,00 € +0,00 € +45\.000,00 € +45\.000,00 €/);
  const v = JSON.parse(json);
  assert.deepEqual(v.wege.map((w: { zahlen: { abzuege: { steuerWechsel: number } } }) => w.zahlen.abzuege.steuerWechsel), [0, 0, 4_500_000, 4_500_000]);
  assert.ok(v.quellen.every((q: { url: string }) => q.url.startsWith("https://")));
});
