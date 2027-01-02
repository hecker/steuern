import { KRISENEREIGNISSE, type Krisenergebnis, alsText, tagAlsText } from "@steuern/rechenkern";
import { SCHLUSS, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

function firma({ firma: f }: Krisenergebnis): string[] {
  const zeilen: [string, string][] = f.stand === "gerechnet"
    ? [["Einlage, kein Gewinn", alsText(f.einlageCent ?? 0)], ["Gewinn für die Steuer", alsText(f.gewinnCent ?? 0)]]
    : f.stand === "spanne" ? [["Gewinn für die Steuer, höchstens", alsText(f.gewinnCent ?? 0)]] : [];
  return [
    "", "Was bedeutet das für die Gesellschaft?", f.text,
    ...(zeilen.length === 0 ? [] : ["", ...tabelle(["Gesellschaft", "Euro"], zeilen, [1])]),
    ...(f.buchungen.length === 0 ? [] : ["", ...tabelle(["Buchung", "Soll", "Haben", "Euro"], f.buchungen.map((b) => [b.text, b.soll, b.haben, alsText(b.betragCent)]), [3])]),
  ];
}

function geber({ geber: g, geldgeber, ereignis }: Krisenergebnis): string[] {
  const wann = (p: Krisenergebnis["geber"]["posten"][number]): string => p.teil === "offen" ? "offen" : p.jahr !== null ? String(p.jahr) : ereignis === "ausfall" ? "Jahr klären" : "beim Verkauf oder bei der Auflösung";
  return [
    "", `Was bedeutet das für den Geldgeber ${geldgeber}?`, g.text,
    ...(g.posten.length === 0 ? [] : ["", ...tabelle(["Geldgeber", "zählt", "Euro"], g.posten.map((p) => [p.text, wann(p), alsText(p.betragCent)]), [2])]),
  ];
}

function besserung({ besserung: b }: Krisenergebnis): string[] {
  if (b === null) return [];
  return ["", `Die Schuld lebt am ${tagAlsText(b.datum)} wieder auf${b.geplant ? " (geplant)" : ""}`, "", ...tabelle(["Besserung", "Euro"], [
    ["Aufwand der Gesellschaft", alsText(b.aufwandCent)], ["Kapitalrücklage und Einlagekonto sinken um", alsText(b.einlageZurueckCent)], ["Kapitalertrag des Geldgebers", alsText(b.ertragGeldgeberCent)], ["Anschaffungskosten seiner Anteile sinken um", alsText(b.einlageZurueckCent)],
  ], [1])];
}

export function darlehenskriseText(e: Krisenergebnis): string {
  return [
    "!!! ZUERST LESEN: DROHT EINE INSOLVENZ? !!!", "", ...e.insolvenz.map((z) => `!!! ${z}`), "",
    `${KRISENEREIGNISSE[e.ereignis]}${e.geplant ? " (geplant)" : ""} am ${tagAlsText(e.datum)}: ${e.darlehen}, ${e.gesellschaft}`,
    e.betragCent === 0 ? "Es geht um Zinsen, die noch nicht entstanden sind." : `Es geht um ${alsText(e.betragCent)}.`,
    ...firma(e), ...geber(e), ...besserung(e),
    "", "Jahresabschluss", e.uebernahmeText, ...(e.uebernahme ? [JSON.stringify(e.uebernahme.werte)] : []),
    ...liste("Offen:", e.offeneRechtsfragen),
    ...liste("Hinweise:", e.hinweise),
    ...liste("Quellen:", e.quellen.map((q) => `${q.titel}: ${q.url}`)),
    ...nichtUnterstuetzt(e.nichtUnterstuetzt),
    ...SCHLUSS, "",
  ].join("\n");
}
