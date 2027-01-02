import { type Projektkippgrenze, type Projektvergleich, type Projektweg, alsText } from "@steuern/rechenkern";
import { KURZE_STUECKE, SCHLUSS, kippzeilen, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

const ZEILEN: [string, (w: Projektweg) => number, immer?: boolean][] = [
  ["Ergebnis des Projekts, mit Verkauf", (w) => w.summe.projektCent, true],
  ["Kosten", (w) => -w.summe.kostenCent, true],
  ["Steuern von Betrieb, Firma und Holding", (w) => -w.summe.betriebssteuernCent, true],
  ["Deine Einkommensteuer mit Soli, plus: gespart", (w) => -w.summe.privateSteuerCent, true],
  ["Krankenkasse, geschätzt", (w) => -w.summe.krankenkasseCent],
  ["Füllt das Minus der GmbH, für andere Gläubiger", (w) => -w.summe.glaeubigerCent],
  ["Teil der anderen Gesellschafter", (w) => -w.summe.andereCent],
  ["Davon privat angekommen", (w) => w.summe.privatCent, true],
  ["Davon für dein Darlehen an die GmbH", (w) => w.summe.darlehenCent],
  ["Davon noch in der Firma", (w) => w.summe.inFirmaCent],
  ["Davon noch in der Holding", (w) => w.summe.inHoldingCent],
  ["A. Privat und in den Firmen zusammen", (w) => w.bleibtCent, true],
  ["Steuer, wenn am Ende alles zu dir kommt, plus: gespart", (w) => -w.spaetereSteuerCent],
  ["Krankenkasse darauf, geschätzt", (w) => -w.spaetereKrankenkasseCent],
  ["B. Alles privat ausgezahlt", (w) => w.allesPrivatCent, true],
];

function grenzeText(k: Projektkippgrenze, titel: (weg: string) => string): string[] {
  const wert = (x: number): string => (k.was === "gewinn" ? alsText(x) : `${x} %`);
  return kippzeilen({ titel: k.titel, jetzt: k.jetzt, von: k.bereich.von, bis: k.bereich.bis, genau: k.was !== "gewinn", abschnitte: k.abschnitte.map((a) => ({ ab: a.ab, vorn: titel(a.vorn) })) }, wert);
}

/** Was für mehrere Wege gleich gilt, steht nur einmal da. */
function nichtInEuro(v: Projektvergleich): string[] {
  const texte = new Map<string, string[]>();
  for (const w of v.wege) for (const text of w.nichtInEuro) texte.set(text, [...(texte.get(text) ?? []), w.titel]);
  return [...texte].map(([text, titel]) => `${titel.join(", ")}: ${text}`);
}

export function projektvergleichText(v: Projektvergleich): string {
  const rechts = v.wege.map((_, i) => i + 1);
  const titel = (weg: string): string => v.wege.find((w) => w.weg === weg)!.titel;
  return [
    `Neues Projekt, ${v.startjahr} bis ${v.startjahr + v.jahre - 1}: ${v.name}`,
    "", ...v.ergebnis, "", "Rechnung mit deinen Annahmen, keine Empfehlung. Die Reihenfolge der Spalten ist keine Wertung.", "",
    ...tabelle(["Summe aller Jahre", ...v.wege.map((w) => w.titel)], ZEILEN.filter(([, wert, immer]) => immer || v.wege.some((w) => wert(w) !== 0)).map(([name, wert]) => [name, ...v.wege.map((w) => alsText(wert(w)))]), rechts),
    "", "A enthält Geld, das noch in Firma oder Holding liegt. Die Steuer auf seine Auszahlung fehlt dort. B zieht sie ab.",
    ...v.raenge.flatMap((r, i) => ["", `${i === 0 ? "A" : "B"}. ${r.titel}: am meisten bei „${titel(r.vorn)}“`, ...r.saetze.map((s) => `  ${s}`)]),
    "", `Ab wann kippt es? Alle anderen Angaben bleiben gleich, die Grenzen sind rund. ${KURZE_STUECKE}`,
    ...v.kippgrenzen.flatMap((k) => ["", ...grenzeText(k, titel)]),
    ...(v.kippgrenzen.some((k) => k.was === "gewinn") ? ["", "Gewinn heißt hier: Durchschnitt deiner Jahre mit Gewinn, vor Kosten und Steuern. Jahre mit Verlust und ein Verkaufspreis bleiben, wie sie sind."] : []),
    ...(v.kippgrenzeFehlt ? ["", v.kippgrenzeFehlt] : []),
    ...(v.minusInBilanz.length > 0 ? liste("Minus in der Bilanz der vorhandenen GmbH:", v.minusInBilanz) : []),
    ...(v.alterVerlust ? liste("Alter Verlust der vorhandenen GmbH:", v.alterVerlust.text) : []),
    ...liste("Nicht in Euro:", nichtInEuro(v)),
    ...liste("Offen, nicht gerechnet:", v.offen),
    ...liste("Annahmen:", v.annahmen), ...liste("Hinweise:", v.hinweise),
    "", "Jedes Jahr einzeln und alle Quellen mit Links stehen in der Ausgabe mit --json.",
    ...nichtUnterstuetzt(v.nichtUnterstuetzt),
    ...SCHLUSS, "",
  ].join("\n");
}
