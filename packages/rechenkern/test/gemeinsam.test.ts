import assert from "node:assert/strict";
import { test } from "node:test";
import { bundesweiteFeiertage, istTag, keinWerktag, landesfeiertage, monatsende, naechsterWerktag, ostersonntag, tag } from "../src/gemeinsam/datum.ts";
import { alsEingabe, alsText, anteil, leseBetrag, prozent, summe, volleEuro } from "../src/gemeinsam/geld.ts";
import { ladeWissen, unterstuetzteJahre, wissensdateien } from "../src/gemeinsam/wissen.ts";
import { KATEGORIEN } from "../src/index.ts";
import { abgabefrist } from "../src/umsatzsteuer/zeitraum.ts";
import { bricht } from "./hilfe.ts";

test("Beträge lesen: nur eindeutige Schreibweisen", () => {
  assert.equal(leseBetrag("1234,56"), 123456);
  assert.equal(leseBetrag("1234.56"), 123456);
  assert.equal(leseBetrag("-0,05"), -5);
  assert.ok(Object.is(leseBetrag("-0,00"), 0));
  for (const falsch of ["1.234,56", "1234", "1234,5", "1234,567", "", " 1,00", "1e3", "12 €"]) assert.equal(leseBetrag(falsch), null, falsch);
});

test("Beträge runden und schreiben", () => {
  assert.equal(prozent(50, 19), 10); // 9,5 Cent
  assert.equal(prozent(-50, 19), -10);
  assert.equal(anteil(100, 1, 3), 33);
  assert.equal(volleEuro(12399), 12300);
  assert.equal(volleEuro(-12399), -12300);
  assert.ok(Object.is(volleEuro(-99), 0));
  assert.equal(alsEingabe(-5), "-0,05");
  assert.equal(alsText(123456789), "1.234.567,89 €");
  assert.equal(alsText(-100000), "-1.000,00 €");
  bricht(() => anteil(0.5, 1, 2), /ganzen Zahlen/);
});

test("Runden an den Grenzen: halbe Cent, Vorzeichen, sehr große Beträge", () => {
  // Genau die Hälfte geht vom Nullpunkt weg, knapp darunter zu ihm hin.
  assert.deepEqual([[1, 1, 2], [-1, 1, 2], [3, 1, 2], [-3, 1, 2], [49, 1, 100], [-49, 1, 100], [50, 1, 100]].map(([c = 0, z = 0, n = 1]) => anteil(c, z, n)), [1, -1, 2, -2, 0, 0, 1]);
  assert.ok(Object.is(anteil(-1, 1, 100), 0)); // nie −0, sonst stünde „-0,00“ im Formular
  // 1,15 € × 7 % = 8,05 Cent und 0,50 € × 7 % = 3,5 Cent: mit Kommazahlen leicht falsch
  assert.deepEqual([prozent(115, 7), prozent(50, 7)], [8, 4]);
  // Größter lesbarer Betrag: 9.999.999.999,99 € × 19 % = 1.899.999.999,9981 €
  assert.equal(leseBetrag("9999999999,99"), 999_999_999_999);
  assert.equal(leseBetrag("10000000000,00"), null);
  assert.equal(prozent(999_999_999_999, 19), 190_000_000_000);
  // Zwischenprodukt weit über 2^53: 9.999.999.999,99 € × 9.999.999 / 10.000.000 = 9.999.998.999,990000001 €
  assert.equal(anteil(999_999_999_999, 9_999_999, 10_000_000), 999_999_899_999);
  for (const nenner of [0, -1]) bricht(() => anteil(100, 1, nenner), /ganzen Zahlen/);
  bricht(() => summe([Number.MAX_SAFE_INTEGER, 1]), /keine ganze Centzahl/);
  bricht(() => summe([0.1]), /keine ganze Centzahl/);
  assert.equal(summe([]), 0);
});

test("Kalender", () => {
  // Ostersonntage nach Kalender: 20.04.2025, 05.04.2026, 28.03.2027
  assert.deepEqual([2025, 2026, 2027].map(ostersonntag), ["2025-04-20", "2026-04-05", "2027-03-28"]);
  assert.equal(bundesweiteFeiertage(2026).get("2026-05-14"), "Christi Himmelfahrt");
  assert.equal(monatsende("2024-01-31", 1), "2024-02-29");
  assert.equal(keinWerktag("2026-01-10"), "Samstag");
  assert.equal(naechsterWerktag("2025-04-18"), "2025-04-22"); // Karfreitag bis Ostermontag
  assert.ok(istTag("2024-02-29"));
  for (const falsch of ["2026-02-29", "2026-13-01", "2026-1-1", "01.02.2026"]) assert.ok(!istTag(falsch), falsch);
});

test("Datum aus Zahlen: jeder Tag, auch über Monat und Jahr hinaus, wie im Kalender von JavaScript", () => {
  for (const jahr of [999, 1000, 1900, 2024, 2025, 2026, 2027, 2100, 9998]) for (let monat = -13; monat <= 26; monat++) for (let t = -1; t <= 33; t++) {
    const datum = new Date(0);
    datum.setUTCFullYear(jahr, monat - 1, t);
    assert.equal(tag(jahr, monat, t), datum.toISOString().slice(0, 10), `${jahr} ${monat} ${t}`);
  }
});

test("Feiertage: Wer die Liste ändert, verschiebt keine Frist", () => {
  assert.equal(keinWerktag("2026-05-01"), "Tag der Arbeit");
  const liste = bundesweiteFeiertage(2026) as Map<string, string>;
  liste.delete("2026-05-01");
  liste.set("2026-05-04", "Erfunden");
  assert.equal(keinWerktag("2026-05-01"), "Tag der Arbeit");
  assert.equal(keinWerktag("2026-05-04"), null);
  assert.equal(bundesweiteFeiertage(2026).size, 9);
});

test("Landesfeiertage treffen 2025 bis 2027 keine Abgabefrist", () => {
  const fristen = new Set<string>();
  for (const jahr of unterstuetzteJahre("umsatzsteuer")) {
    for (let monat = 1; monat <= 12; monat++) {
      for (const dauer of [true, false]) fristen.add(abgabefrist(monatsende(tag(jahr, monat, 1)), dauer, ladeWissen("umsatzsteuer", jahr)).faellig);
    }
  }
  const feiertage = [2025, 2026, 2027, 2028].flatMap((j) => [...landesfeiertage(j).keys()]).concat("2025-05-08"); // einmalig in Berlin
  assert.equal(feiertage.length, 4 * 9 + 1);
  assert.equal(fristen.size, 37);
  // Fronleichnam 2027: Ostern 28.03. + 60 Tage = 27.05. Buß- und Bettag 2027: Mittwoch, 17.11.
  assert.deepEqual([landesfeiertage(2027).get("2027-05-27"), landesfeiertage(2027).get("2027-11-17")], ["Fronleichnam", "Buß- und Bettag"]);
  assert.deepEqual(feiertage.filter((t) => fristen.has(t)), []);
});

test("Wissen: jeder Wert hat Quelle, Prüfdatum und Status", () => {
  assert.ok(wissensdateien.length >= 4);
  for (const datei of wissensdateien) {
    const ort = `${datei.jahr}/${datei.thema}`;
    for (const [id, q] of Object.entries(datei.quellen)) {
      assert.match(q.url, /^https:\/\//, `${ort} ${id}`);
      assert.ok(istTag(q.geprueft), `${ort} ${id}`);
    }
    for (const [name, eintrag] of [...Object.entries(datei.werte), ...Object.entries(datei.zeilen), ...Object.entries(datei.staaten ?? {}), ...Object.entries(datei.kohorten ?? {})]) {
      assert.ok(["belegt", "offen"].includes(eintrag.status), `${ort} ${name}`);
      assert.ok(istTag(eintrag.geprueft), `${ort} ${name}`);
      if (eintrag.status === "belegt") assert.ok(eintrag.quelle && datei.quellen[eintrag.quelle], `${ort} ${name}: Quelle fehlt`);
    }
  }
});

test("Wissen: alle Kategorien haben eine Formularzeile, Unbelegtes bricht ab", () => {
  for (const jahr of [2025, 2026]) {
    const w = ladeWissen("euer", jahr);
    for (const k of KATEGORIEN) assert.ok(w.zeile(k).zeile > 0, k);
    bricht(() => w.wert("lastschriftAmWochenende"), /./);
  }
  bricht(() => ladeWissen("euer", 2027), /2027/);
});
