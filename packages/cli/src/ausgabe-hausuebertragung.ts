import { type Hausuebertragungsvergleich, type Hausweg, alsText, tagAlsText } from "@steuern/rechenkern";
import { SCHLUSS, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

const PUNKTE = [["Geht verloren", "gehtVerloren"], ["Wichtig", "risiken"], ["Offen", "offen"]] as const;

/** Was auf mehreren Wegen gilt, steht nur einmal da. */
function punkte(wege: readonly Hausweg[]): string[] {
  return PUNKTE.flatMap(([titel, feld]) => liste(`${titel}:`, [...new Set(wege.flatMap((w) => w[feld]))].map((text) => `Weg ${wege.flatMap((w, i) => (w[feld].includes(text) ? [i + 1] : [])).join(", ")}: ${text}`)));
}

export function hausuebertragungText(h: Hausuebertragungsvergleich): string {
  const spalte = (wert: (w: Hausweg) => string): string[] => h.wege.map(wert);
  const betraege = (wert: (w: Hausweg) => number): string[] => spalte((w) => alsText(wert(w)));
  const rechts = h.wege.map((_, i) => i + 1);
  const nummer = (w: Hausweg): string => `${h.wege.indexOf(w) + 1} ${w.titel}`;
  const kopf = spalte(nummer);
  const zeilen = (was: string, feld: "schenkungsteuer" | "einkommensteuerSpanne"): string[][] => (h.wege.some((w) => w[feld].vonCent !== w[feld].bisCent)
    ? [[`${was}, mindestens`, ...betraege((w) => w[feld].vonCent)], [`${was}, höchstens`, ...betraege((w) => w[feld].bisCent)]] : [[was, ...betraege((w) => w[feld].bisCent)]]);
  const jahr = h.wege[0]!.jahr.jahr;
  const firmenwege = h.wege.filter((w) => w.rueckkauf !== null);
  return [
    "Senkt der Weg über die Firma die Schenkungsteuer?",
    ...h.antworten.flatMap((a) => [a.text, a.anDererStelle]), h.antwortGilt,
    "", `${h.haus}, ${h.bundesland}: Marktwert ${alsText(h.marktwertCent)}, Wert für das Finanzamt ${alsText(h.grundbesitzwertCent)}. Von ${h.eltern.join(" und ")} an ${h.kind} oder ${h.firma} am ${tagAlsText(h.uebertragungAm)}. Kaufpreis beim Verkauf: ${alsText(h.kaufpreisCent)}.`,
    "", ...tabelle(["Steuern durch die Übertragung", ...kopf], [
      ...zeilen("Schenkungsteuer", "schenkungsteuer"),
      ["Grunderwerbsteuer", ...betraege((w) => w.grunderwerbsteuerCent)],
      ...zeilen("Einkommensteuer", "einkommensteuerSpanne"),
      ["Zusammen, höchstens", ...betraege((w) => w.sofortCent)],
    ], rechts),
    "„Höchstens“ nimmt die höheren Beträge, wenn das Kind beschenkt ist. Ist es die Firma selbst, ist das nicht enthalten und kann mehr sein, siehe „Offen“.",
    `Einkommensteuer: ${h.verkaufsfrist.grund}${h.verkaufsfrist.steuerpflichtig ? " Ein so großer Gewinn kann den Steuersatz erhöhen, dann wird es mehr." : ""}`,
    "", ...tabelle([`Steuer auf die Miete im Jahr ${jahr}`, ...kopf], [
      ["Gewinn nach Abschreibung", ...betraege((w) => w.jahr.gewinnCent)],
      ["Steuer bei Kind oder Eltern", ...betraege((w) => w.jahr.einkommensteuerCent)],
      ["Steuer der Firma", ...betraege((w) => w.jahr.koerperschaftsteuerCent + w.jahr.solidaritaetszuschlagCent + w.jahr.gewerbesteuerCent)],
      ["Dazu, wenn die Firma alles ausschüttet", ...betraege((w) => w.jahr.ausschuettungsteuerCent)],
    ], rechts),
    ...(h.wege.some((w) => w.jahr.steuerCent < 0) ? ["Ein Minus heißt: Der Verlust senkt die Steuer auf andere Einkünfte."] : []),
    ...(firmenwege.length > 0 ? [
      "", ...tabelle([`Haus am ${tagAlsText(firmenwege[0]!.rueckkauf!.am)} aus der Firma zurückkaufen`, ...firmenwege.map(nummer)], [
        ["Preis an die Firma", ...firmenwege.map((w) => alsText(w.rueckkauf!.preisCent))],
        ["Gewinn der Firma", ...firmenwege.map((w) => alsText(w.rueckkauf!.gewinnCent))],
        ["Steuer der Firma", ...firmenwege.map((w) => alsText(w.rueckkauf!.steuerCent - w.rueckkauf!.grunderwerbsteuerCent))],
        ["Grunderwerbsteuer des Kindes", ...firmenwege.map((w) => alsText(w.rueckkauf!.grunderwerbsteuerCent))],
        ["Zusammen", ...firmenwege.map((w) => alsText(w.rueckkauf!.steuerCent))],
        ["Dazu, wenn die Firma diesen Gewinn ausschüttet", ...firmenwege.map((w) => alsText(w.rueckkauf!.ausschuettungsteuerCent))],
      ], [1, 2]),
      "Auf den Wegen 1 bis 3 gehört das Haus dem Kind schon. Der Preis liegt danach in der Firma, nicht beim Kind.",
    ] : []),
    ...punkte(h.wege),
    ...liste("Termine:", h.termine.map((t) => `${tagAlsText(t.am)}: ${t.was}`)),
    ...liste("Annahmen:", h.annahmen), ...liste("Hinweise:", h.hinweise),
    ...nichtUnterstuetzt(h.nichtUnterstuetzt),
    "", "Eine Rechnung mit deinen Annahmen, keine Empfehlung. Jeden Rechenschritt und die Links zu allen Quellen zeigt derselbe Befehl mit --json.",
    ...SCHLUSS, "",
  ].join("\n");
}
