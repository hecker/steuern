import { type Tag, jahrVon, plusMonate } from "./datum.ts";
import { SteuernFehler } from "./fehler.ts";
import type { Cent } from "./geld.ts";

export interface Kippbereich {
  von: number;
  bis: number;
  /** So genau wird die Grenze gesucht */
  schritt: number;
  /** In diesem Abstand wird zuerst gesucht. Ein kürzeres Stück kann fehlen. */
  abstand: number;
  /** Liegt ein Weg nur auf einem kürzeren Stück vorn, zählt das nicht. Ohne Angabe wie `abstand` */
  mindestens?: number;
}

export interface Kippabschnitt<K extends string | null> {
  /** Ab hier liegt `vorn` vorn, bis zum nächsten Abschnitt. null: Dort lässt sich nichts vergleichen */
  ab: number;
  vorn: K;
}

/** In so viele Teile wird ein Stück mit Wechsel zerlegt, so oft, bis `schritt` erreicht ist. */
const TEILE = 10;

/**
 * Welcher Weg liegt bei welchem Wert vorn, und wo wechselt es? `vorn` rechnet für einen Wert alles neu.
 * Durch das Abrunden der Steuern springt das Ergebnis nah an der Grenze manchmal hin und her. Gemeldet wird dann der letzte Wechsel, und ein Stück, das kürzer als `mindestens` ist und von demselben Weg umgeben, fällt weg.
 * `jetzt` ist der Wert aus der Datei. Dort stimmt der Abschnitt immer mit dem Ergebnis überein.
 */
export function kippabschnitte<K extends string | null>({ von, bis, schritt, abstand, mindestens = abstand }: Kippbereich, vorn: (wert: number) => K, jetzt: number = von): Kippabschnitt<K>[] {
  if (![von, bis, schritt, abstand, mindestens, jetzt].every(Number.isSafeInteger) || schritt <= 0 || abstand <= 0 || abstand % schritt !== 0 || bis <= von) throw new SteuernFehler("Interner Fehler: Der Bereich für die Kippgrenze passt nicht.");
  const gemerkt = new Map<number, K>();
  const bei = (x: number): K => {
    if (!gemerkt.has(x)) gemerkt.set(x, vorn(x));
    return gemerkt.get(x)!;
  };
  /** Alle Wechsel zwischen zwei Stellen mit verschiedenem Ergebnis */
  const wechsel = (links: number, rechts: number): Kippabschnitt<K>[] => {
    const weite = schritt * Math.max(Math.ceil((rechts - links) / schritt / TEILE), 1);
    const stellen: number[] = [];
    for (let x = links + weite; x < rechts; x += weite) stellen.push(x);
    stellen.push(rechts);
    const gefunden: Kippabschnitt<K>[] = [];
    // Von jedem Weg zählt, ab wann er nicht mehr vom vorigen verdrängt wird.
    let bisher = bei(links);
    for (let i = 0; i < stellen.length && bisher !== bei(rechts);) {
      const n = Math.max(stellen.findLastIndex((x, k) => k >= i && bei(x) === bisher) + 1, i);
      bisher = bei(stellen[n]!);
      // Ein Teil weiter wird mitgesucht, falls es kurz nach dieser Stelle noch einmal springt.
      const ende = stellen[n + 1] !== undefined && bei(stellen[n + 1]!) === bisher ? stellen[n + 1]! : stellen[n]!;
      gefunden.push(...(weite > schritt ? wechsel(stellen[n - 1] ?? links, ende) : [{ ab: stellen[n]!, vorn: bisher }]));
      i = n + 1;
    }
    return gefunden;
  };
  const raster = new Set([von, jetzt, bis].filter((x) => x >= von && x <= bis));
  for (let x = von; x < bis; x += abstand) raster.add(x);
  const punkte = [...raster].sort((a, b) => a - b);
  const abschnitte = [{ ab: von, vorn: bei(von) }, ...punkte.slice(1).flatMap((p, i) => (bei(punkte[i]!) === bei(p) ? [] : wechsel(punkte[i]!, p)))];
  return glaette(abschnitte, mindestens, jetzt);
}

function glaette<K extends string | null>(abschnitte: readonly Kippabschnitt<K>[], mindestens: number, jetzt: number): Kippabschnitt<K>[] {
  const ruhig: Kippabschnitt<K>[] = [];
  for (const a of abschnitte) {
    const [vorher, kurz] = ruhig.slice(-2);
    const hierJetzt = kurz !== undefined && kurz.ab <= jetzt && jetzt < a.ab;
    if (vorher && kurz && vorher.vorn !== null && kurz.vorn !== null && vorher.vorn === a.vorn && a.ab - kurz.ab < mindestens && !hierJetzt) ruhig.pop();
    else ruhig.push(a);
  }
  return ruhig;
}

/** Ab wann lässt ein anderer Weg mehr übrig, wenn sich nur dieser eine Wert ändert? */
export interface Kippsuche {
  was: "betrag" | "jahre";
  titel: string;
  /** Cent oder Jahre, so steht es in der Datei */
  jetzt: number;
  von: number;
  bis: number;
  abschnitte: Kippabschnitt<string | null>[];
  /** Warum sich manche Werte nicht vergleichen lassen */
  nichtVerglichen: string[];
}

/** Was jeder Weg übrig lässt, oder ein Grund, warum sich nichts vergleichen lässt */
export type Kippwerte = Record<string, Cent> | string;

/** Bei Gleichstand zählt der zuerst genannte Weg. Ein Abbruch der Rechnung ist ein Grund, keine Grenze. */
export function sucheKippgrenze(s: Pick<Kippsuche, "was" | "titel" | "jetzt">, bereich: Kippbereich, werte: (x: number) => Kippwerte): Kippsuche {
  const gruende = new Map<number, string>();
  const abschnitte = kippabschnitte<string | null>(bereich, (x) => {
    const w = versuche(() => werte(x));
    if (typeof w !== "string") return Object.entries(w).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    gruende.set(x, w);
    return null;
  }, s.jetzt);
  return { ...s, von: bereich.von, bis: bereich.bis, abschnitte, nichtVerglichen: [...new Set(abschnitte.filter((a) => a.vorn === null).map((a) => gruende.get(a.ab)!))] };
}

function versuche(rechne: () => Kippwerte): Kippwerte {
  try {
    return rechne();
  } catch (fehler) {
    if (fehler instanceof SteuernFehler) return fehler.message;
    throw fehler;
  }
}

/** Fehlt eine Angabe, zählt ein Ergebnis nur, wenn es mit beiden äußersten Werten dasselbe ist. */
export function unabhaengigVon(a: Kippwerte, b: Kippwerte, grund: string): Kippwerte {
  if (typeof a === "string") return a;
  if (typeof b === "string") return b;
  const erster = (w: Record<string, Cent>): string => Object.entries(w).reduce((x, y) => (y[1] > x[1] ? y : x))[0];
  return erster(a) === erster(b) ? a : grund;
}

/** Von `von` bis höchstens `bis`, rund hundert Stellen, auf 1.000 € genau */
export function betragsbereich(von: Cent, bis: Cent): Kippbereich {
  const schritt = 100_000;
  return { von, bis, schritt, abstand: schritt * Math.ceil((bis - von) / schritt / 100) };
}

/** Jede Dauer wird einzeln gerechnet, es kann also kein Wechsel fehlen. */
export const JAHRESBEREICH: Kippbereich = { von: 1, bis: 40, schritt: 1, abstand: 1 };

/** Dieselbe Datei mit anderer Dauer. Der Tag des Verkaufsvertrags bleibt, nur das Jahr ändert sich. */
export function mitJahren<D extends { startjahr: number; jahre: number; verkauf: { vertrag: Tag } }>(d: D, jahre: number): D {
  return { ...d, jahre, verkauf: { ...d.verkauf, vertrag: plusMonate(d.verkauf.vertrag, 12 * (d.startjahr + jahre - 1 - jahrVon(d.verkauf.vertrag))) } };
}
