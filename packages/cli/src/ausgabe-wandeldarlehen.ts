import { WANDELEREIGNISSE, WANDELFORMEN, type Wandelergebnis, type Wandelsicht, alsText, tagAlsText } from "@steuern/rechenkern";
import { SCHLUSS, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

function sicht(s: Wandelsicht, titel: string, ereignis: Wandelergebnis["ereignis"]): string[] {
  const wann = (p: Wandelsicht["posten"][number]): string => p.teil === "offen" ? "offen" : p.jahr !== null ? String(p.jahr) : ereignis === "ausfall" ? "Jahr klären" : "beim Verkauf der Anteile";
  return ["", titel, s.text, ...(s.posten.length === 0 ? [] : ["", ...tabelle(["Was", "zählt", "Euro"], s.posten.map((p) => [p.text, wann(p), alsText(p.betragCent)]), [2])])];
}

export function wandeldarlehenText(e: Wandelergebnis): string {
  const form = WANDELFORMEN[e.form];
  const mehrere = e.sichten.length > 1;
  return [
    ...(e.insolvenz.length === 0 ? [] : ["!!! ZUERST LESEN: DROHT EINE INSOLVENZ? !!!", "", "!!! Das gilt für die Firma, die das Geld bekommen hat. Führst du auch ihre Geschäfte, gilt es für dich.", ...e.insolvenz.map((z) => `!!! ${z}`), ""]),
    `${WANDELEREIGNISSE[e.ereignis]}${e.geplant ? " (geplant)" : ""} am ${tagAlsText(e.datum)}: ${e.darlehen.includes(form) ? "" : `${form} `}${e.darlehen}, ${e.gesellschaft}`,
    `Gezahlt hat ${e.geldgeber} ${alsText(e.gezahltCent)}${e.zinsenOffenCent > 0 ? `, offen sind dazu ${alsText(e.zinsenOffenCent)} Zinsen` : ""}.`,
    e.form === "safe" ? "Ein SAFE heißt: Geld heute, Anteile später, meist ohne Zinsen und ohne Rückzahlung." : "Ein Wandeldarlehen ist ein Kredit, der zu Anteilen werden kann.",
    ...(mehrere ? ["", "ZWEI ERGEBNISSE: Amtlich ist nicht geklärt, welches gilt. Das Programm entscheidet das nicht."] : []),
    ...e.sichten.flatMap((s, i) => sicht(s, mehrere ? `Ansicht ${i + 1}: ${s.name}` : "Was bedeutet das für den Geldgeber?", e.ereignis)),
    "", "Jahresabschluss", e.uebernahmeText, ...(e.uebernahme?.vorgaenge.map((v) => JSON.stringify(v)) ?? []),
    ...liste("Offen:", e.offeneRechtsfragen),
    ...liste("Hinweise:", e.hinweise),
    ...liste("Quellen:", e.quellen.map((q) => `${q.titel}: ${q.url}`)),
    ...nichtUnterstuetzt(e.nichtUnterstuetzt),
    ...SCHLUSS, "",
  ].join("\n");
}
