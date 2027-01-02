/** Ab wann lässt ein anderer Weg mehr übrig? Gesucht wird mit derselben Rechnung wie im Vergleich, nur mit anderen Einnahmen oder Jahren. */
import { type Cent, anteil } from "../gemeinsam/geld.ts";
import { type Kippabschnitt, JAHRESBEREICH, kippabschnitte, mitJahren } from "../gemeinsam/kippgrenze.ts";
import type { Ferienwohnungsvergleichsdatei } from "./format.ts";

type Datei = Ferienwohnungsvergleichsdatei;
const EURO = 100;
/** So viel Mal die angegebenen Einnahmen werden durchsucht, und in so vielen Schritten. */
export const EINNAHMEN_FAKTOR = 4;
export const EINNAHMEN_SCHRITTE = 160;

/** Mehr (1), weniger (-1) oder gleich viel (0) als privat */
export type Vorsprung = 1 | 0 | -1;
/** Abschnitt, in dem derselbe Weg vorn liegt, beide Enden eingeschlossen */
export interface Abschnitt { von: number; bis: number; mehrAls: Vorsprung }
/** Wie viel der Weg mehr übrig lässt als privat. null: Einer von beiden geht so nicht */
export type Abstand = (d: Datei) => Cent | null;

/** Dieselbe Datei mit anderen Einnahmen. Was für Gäste anfällt, wächst im selben Verhältnis mit, alles andere bleibt. */
export function mitEinnahmen(d: Datei, gaeste: Cent): Datei {
  const mal = (c: Cent): Cent => anteil(c, gaeste, d.einnahmen.gaeste);
  return {
    ...d, einnahmen: { ...d.einnahmen, gaeste, davon19: mal(d.einnahmen.davon19) },
    kosten: { ...d.kosten, gaeste: { netto: mal(d.kosten.gaeste.netto), umsatzsteuer: mal(d.kosten.gaeste.umsatzsteuer) } },
  };
}

type Stand = "mehr" | "gleich" | "weniger";
const stand = (x: Cent | null): Stand | null => (x === null ? null : x > 0 ? "mehr" : x < 0 ? "weniger" : "gleich");
const VORSPRUNG: Record<Stand, Vorsprung> = { mehr: 1, gleich: 0, weniger: -1 };

/** Abschnitte mit beiden Enden, ohne die Lücken, in denen sich nichts vergleichen lässt */
const mitEnde = (abschnitte: readonly Kippabschnitt<Stand | null>[], bis: number): Abschnitt[] =>
  abschnitte.flatMap((a, i) => (a.vorn === null ? [] : [{ von: a.ab, bis: (abschnitte[i + 1]?.ab ?? bis + 1) - 1, mehrAls: VORSPRUNG[a.vorn] }]));

/** So weit sucht das Programm, auf volle Euro abgerundet */
export const sucheBis = (d: Datei, hoechstens: Cent): Cent => Math.trunc(Math.min(d.einnahmen.gaeste * EINNAHMEN_FAKTOR, hoechstens) / EURO) * EURO;

/** Abschnitte nach Einnahmen von Gästen im ersten Jahr, in Cent. Lücken, in denen sich nichts vergleichen lässt, fehlen. */
export function sucheNachEinnahmen(d: Datei, abstand: Abstand, hoechstens: Cent): Abschnitt[] {
  const bis = sucheBis(d, hoechstens) / EURO;
  const weite = Math.ceil(bis / EINNAHMEN_SCHRITTE);
  const gefunden = kippabschnitte({ von: 0, bis, schritt: 1, abstand: weite }, (euro) => stand(abstand(mitEinnahmen(d, euro * EURO))), Math.trunc(d.einnahmen.gaeste / EURO));
  // Genau auf der Grenze kann es für ein paar Euro gleich viel sein. Das ist kein eigener Abschnitt.
  const ohneGleichstand = gefunden.flatMap((a, i) => {
    const [vorher, danach] = [gefunden[i - 1], gefunden[i + 1]];
    if (vorher?.vorn === "gleich" && a.vorn !== null && a.ab - vorher.ab < weite && (gefunden[i - 2]?.vorn ?? null) !== null) return [{ ...a, ab: vorher.ab }];
    return a.vorn === "gleich" && vorher && vorher.vorn !== null && danach && danach.vorn !== null && danach.ab - a.ab < weite ? [] : [a];
  });
  return mitEnde(ohneGleichstand, bis).map((a) => ({ ...a, von: a.von * EURO, bis: a.bis * EURO }));
}

/** Jede Dauer einzeln gerechnet, es kann also kein Wechsel fehlen. `ohne`: Jahre, in denen sich nichts vergleichen lässt */
export function sucheNachJahren(d: Datei, abstand: Abstand): { abschnitte: Abschnitt[]; ohne: number[] } {
  const ohne: number[] = [];
  const gefunden = kippabschnitte(JAHRESBEREICH, (jahre) => {
    const x = stand(abstand(mitJahren(d, jahre)));
    if (x === null) ohne.push(jahre);
    return x;
  });
  return { abschnitte: mitEnde(gefunden, JAHRESBEREICH.bis), ohne: ohne.sort((a, b) => a - b) };
}
