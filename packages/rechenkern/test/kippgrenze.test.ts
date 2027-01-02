import assert from "node:assert/strict";
import { test } from "node:test";
import { sucheKippgrenze, unabhaengigVon } from "../src/gemeinsam/kippgrenze.ts";
import { SteuernFehler, kippabschnitte } from "../src/index.ts";

const B = { von: 0, bis: 1000, schritt: 1, abstand: 50 };

test("Kippgrenze: genau der erste Wert, ab dem ein anderer Weg vorn liegt", () => {
  assert.deepEqual(kippabschnitte(B, (x) => (x < 337 ? "a" : x < 800 ? "b" : "c")), [{ ab: 0, vorn: "a" }, { ab: 337, vorn: "b" }, { ab: 800, vorn: "c" }]);
  assert.deepEqual(kippabschnitte(B, () => "a"), [{ ab: 0, vorn: "a" }]);
  // Wechsel gleich nach dem Anfang und erst beim letzten Wert
  assert.deepEqual(kippabschnitte(B, (x) => (x < 1 ? "a" : x < 1000 ? "b" : "a")), [{ ab: 0, vorn: "a" }, { ab: 1, vorn: "b" }, { ab: 1000, vorn: "a" }]);
  // Zwei Wechsel im selben Abstand
  assert.deepEqual(kippabschnitte(B, (x) => (x < 110 ? "a" : x < 130 ? "b" : "c")), [{ ab: 0, vorn: "a" }, { ab: 110, vorn: "b" }, { ab: 130, vorn: "c" }]);
});

test("Kippgrenze: Springt es nah an der Grenze hin und her, zählt der letzte Wechsel", () => {
  assert.deepEqual(kippabschnitte(B, (x) => (x < 320 || x === 325 || x === 331 ? "a" : "b")), [{ ab: 0, vorn: "a" }, { ab: 332, vorn: "b" }]);
  // Auch über die Stelle hinweg, an der grob gesucht wird: bei 350 schon b, von 352 bis 405 noch einmal a
  assert.deepEqual(kippabschnitte(B, (x) => (x < 349 || (x >= 352 && x < 405) ? "a" : "b")), [{ ab: 0, vorn: "a" }, { ab: 405, vorn: "b" }]);
});

test("Kippgrenze: Ein Bereich, der nicht aufgeht, bricht ab", () => {
  for (const falsch of [{ schritt: 0 }, { abstand: 0 }, { schritt: 3 }, { bis: 0 }, { bis: 10.5 }]) assert.throws(() => kippabschnitte({ ...B, ...falsch }, () => "a"), /Kippgrenze/);
});

test("Kippgrenze: Eine Lücke ohne Vergleich bleibt sichtbar, auch eine kurze", () => {
  assert.deepEqual(kippabschnitte<string | null>(B, (x) => (x < 110 ? null : x < 120 ? "a" : x < 500 ? "b" : x < 503 ? null : "b"), 501), [{ ab: 0, vorn: null }, { ab: 110, vorn: "a" }, { ab: 120, vorn: "b" }, { ab: 500, vorn: null }, { ab: 503, vorn: "b" }]);
});

test("Kippgrenze: Beim Wert aus der Datei stimmt der Abschnitt immer mit dem Ergebnis überein", () => {
  const f = (x: number): string => (x >= 420 && x < 425 ? "b" : "a");
  assert.deepEqual(kippabschnitte(B, f), [{ ab: 0, vorn: "a" }]);
  assert.deepEqual(kippabschnitte(B, f, 422), [{ ab: 0, vorn: "a" }, { ab: 420, vorn: "b" }, { ab: 425, vorn: "a" }]);
});

test("Kippgrenze: Gleichstand, Grund für eine Lücke und fehlende Angabe", () => {
  const k = sucheKippgrenze({ was: "jahre", titel: "Jahre", jetzt: 3 }, { von: 1, bis: 5, schritt: 1, abstand: 1 }, (x) => {
    if (x === 5) throw new SteuernFehler("Zu lang.");
    return { a: 2, b: x };
  });
  // Bei 2 sind beide gleich, der zuerst genannte zählt
  assert.deepEqual([k.abschnitte, k.nichtVerglichen], [[{ ab: 1, vorn: "a" }, { ab: 3, vorn: "b" }, { ab: 5, vorn: null }], ["Zu lang."]]);
  // Ein Fehler im Programm ist kein Grund
  assert.throws(() => sucheKippgrenze({ was: "jahre", titel: "Jahre", jetzt: 3 }, { von: 1, bis: 5, schritt: 1, abstand: 1 }, () => { throw new TypeError("kaputt"); }), /kaputt/);
  assert.deepEqual(unabhaengigVon({ a: 1, b: 2 }, { a: 3, b: 4 }, "fehlt"), { a: 1, b: 2 });
  assert.equal(unabhaengigVon({ a: 1, b: 2 }, { a: 5, b: 4 }, "fehlt"), "fehlt");
});

test("Kippgrenze: Fein suchen und trotzdem kurze Stücke weglassen", () => {
  const f = (x: number): string => ((x >= 210 && x < 230) || (x >= 410 && x < 440) ? "b" : "a");
  assert.deepEqual(kippabschnitte(B, f), [{ ab: 0, vorn: "a" }]);
  assert.deepEqual(kippabschnitte({ ...B, abstand: 10, mindestens: 25 }, f), [{ ab: 0, vorn: "a" }, { ab: 410, vorn: "b" }, { ab: 440, vorn: "a" }]);
});
