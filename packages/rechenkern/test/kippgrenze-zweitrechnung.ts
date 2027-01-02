import assert from "node:assert/strict";
import type { Kippsuche } from "../src/index.ts";

/**
 * Prüft eine Kippgrenze mit einzelnen Läufen: `bester` rechnet die ganze Datei mit dem anderen Wert und liest das Ergebnis aus der Tabelle.
 * An jeder Grenze muss der Weg stimmen, einen Schritt davor der vorige, und an `stellen` Stellen dazwischen auch.
 */
export function pruefeKippgrenze(k: Kippsuche, schritt: number, stellen: number, bester: (x: number) => string | null): void {
  const beiUns = (x: number): string | null => k.abschnitte.findLast((a) => a.ab <= x)!.vorn;
  for (const [i, a] of k.abschnitte.entries()) {
    assert.equal(bester(a.ab), a.vorn, `${k.titel} ab ${a.ab}`);
    if (i > 0) assert.equal(bester(a.ab - schritt), k.abschnitte[i - 1]!.vorn, `${k.titel} vor ${a.ab}`);
  }
  for (const x of new Set([k.jetzt, k.bis, ...Array.from({ length: stellen }, (_, i) => k.von + schritt * Math.floor(((k.bis - k.von) / schritt) * (i / stellen)))])) assert.equal(bester(x), beiUns(x), `${k.titel} bei ${x}`);
}

export const vorn = (werte: Record<string, number>): string => Object.entries(werte).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
export const euro = (cent: number): string => `${Math.trunc(cent / 100)},${String(cent % 100).padStart(2, "0")}`;
