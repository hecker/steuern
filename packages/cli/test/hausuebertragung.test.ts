import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const wurzel = resolve(import.meta.dirname, "../../..");
const beispiel = join(wurzel, "beispiel/hausuebertragung-2027.json");
const cli = (...args: string[]) => spawnSync(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), ...args], { encoding: "utf8", cwd: wurzel });

test("Haus der Eltern: Die Antwort steht zuerst, dann was es an anderer Stelle kostet", () => {
  const { status, stdout, stderr } = cli("hausuebertragung", beispiel);
  assert.equal(status, 0, stderr);
  const zeilen = stdout.split("\n");
  assert.equal(zeilen[0], "Senkt der Weg über die Firma die Schenkungsteuer?");
  assert.match(zeilen[1]!, /^Ohne Kaufpreis: Nein, .* 2\.898,00 € bis 22\.000,00 € über die Firma, 700,00 € direkt an das Kind\.$/);
  assert.match(zeilen[2]!, /^An anderer Stelle: Grunderwerbsteuer 58\.500,00 €, Einkommensteuer 160\.160,00 € bis 192\.192,00 € \(offen, ob Eltern oder Kind sie zahlen\), später 110\.544,64 €/);
  assert.match(stdout, /Schenkungsteuer, höchstens +700,00 € +0,00 € +0,00 € +22\.000,00 € +0,00 €/);
  assert.match(stdout, /Einkommensteuer, mindestens +0,00 € +0,00 € +96\.096,00 € +160\.160,00 € +176\.176,00 €/);
  assert.match(stdout, /Ist es die Firma selbst, ist das nicht enthalten und kann mehr sein, siehe „Offen“/);
  assert.match(stdout, /Steuerklasse III: 231\.000,00 € ohne Preis und 96\.000,00 € mit Preis\..* Körperschaftsteuer mit Soli, 158\.250,00 € ohne Preis und 79\.125,00 € mit Preis, und Gewerbesteuer, bis zu 157\.500,00 € ohne Preis und 78\.750,00 € mit Preis/);
  assert.match(stdout, /Offen:\n- Weg 4/);
  assert.match(stdout, /- 16\.08\.2027: Weg in die Firma/);
  const punkte = zeilen.filter((z) => z.startsWith("- "));
  assert.deepEqual(punkte.filter((z, i) => punkte.indexOf(z) !== i), []);
});

test("Haus der Eltern: keine Empfehlung, JSON mit Rechenweg und Quellen", () => {
  const text = cli("hausuebertragung", beispiel).stdout;
  assert.match(text, /keine Empfehlung/);
  assert.doesNotMatch(text, /wir empfehlen|lohnt sich|am besten|solltest du|günstigster/i);
  const e = JSON.parse(cli("hausuebertragung", beispiel, "--json").stdout);
  assert.equal(e.wege.length, 5);
  assert.ok(e.quellen.every((q: { url: string }) => q.url.startsWith("https://")));
  assert.ok(e.programm.version);
});

test("Haus der Eltern: Abbruch nennt den Grund, ohne Rückkauf und mit Kind im Haus bleibt der Text richtig", () => {
  const ordner = mkdtempSync(join(tmpdir(), "haus-"));
  try {
    const mit = (aendern: (d: Record<string, any>) => void) => {
      const d = JSON.parse(readFileSync(beispiel, "utf8"));
      aendern(d);
      const datei = join(ordner, "haus.json");
      writeFileSync(datei, JSON.stringify(d));
      return cli("hausuebertragung", datei);
    };
    const abbruch = mit((d) => { d["ausschluss"].kredit = true; });
    assert.equal(abbruch.status, 1);
    assert.match(abbruch.stderr, /Nicht unterstützt: Auf dem Haus liegt ein Kredit/);
    assert.equal(abbruch.stdout, "");
    const wohnt = mit((d) => { d["danach"] = { nutzung: "kind-wohnt", miete: "10000,00", kosten: "6000,00" }; d["rueckkauf"] = null; });
    assert.equal(wohnt.status, 0, wohnt.stderr);
    assert.match(wohnt.stdout, /es fehlen 9\.348,00 € im Jahr/);
    assert.doesNotMatch(wohnt.stdout, /zurückkaufen|privat zurückkauft/);
  } finally {
    rmSync(ordner, { recursive: true });
  }
});
