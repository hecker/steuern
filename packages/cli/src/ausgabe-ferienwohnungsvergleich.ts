import { ABZUEGE, type Abzug, type Ferienwohnungsvergleich, type Fewovergleichsweg, type Wegzahlen, alsText } from "@steuern/rechenkern";
import { KURZE_STUECKE, SCHLUSS, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

/** Wege mit genau denselben Grenzen stehen zusammen. */
function kippgrenzen(v: Ferienwohnungsvergleich): string[] {
  const gruppen = new Map<string, { namen: string[]; text: string[] }>();
  for (const { name, text } of v.kippgrenzen) {
    const gruppe = gruppen.get(text.join("\n"));
    if (gruppe) gruppe.namen.push(name);
    else gruppen.set(text.join("\n"), { namen: [name], text });
  }
  return [...gruppen.values()].flatMap((g) => [`${g.namen.join(", ")}:`, ...g.text.map((t) => `  - ${t}`)]);
}

export function ferienwohnungsvergleichText(v: Ferienwohnungsvergleich): string {
  const spalten = ["", ...v.wege.map((w) => w.name)];
  const rechts = [1, 2, 3, 4];
  const zeile = (titel: string, wert: (z: Wegzahlen, w: Fewovergleichsweg) => string): string[] => [titel, ...v.wege.map((w) => (w.zahlen ? wert(w.zahlen, w) : "–"))];
  const cent = (titel: string, wert: (z: Wegzahlen) => number): string[] => zeile(titel, (z) => alsText(wert(z)));
  const gibtEs = (wert: (z: Wegzahlen) => number): boolean => v.wege.some((w) => w.zahlen && wert(w.zahlen) !== 0);
  const posten = (Object.keys(ABZUEGE) as Abzug[]).filter((a) => gibtEs((z) => z.abzuege[a]));
  const privatGezahlt = gibtEs((z) => z.privatGezahltCent);
  const mitKuerzung = v.wege.filter((w) => w.mitKuerzung);
  return [
    `Ferienwohnung privat oder über eine Firma, ${v.von} bis ${v.bis}: ${v.name}`,
    `${v.ausgangslage === "kauf" ? "Ausgangslage: Die Wohnung wird jetzt gekauft." : "Ausgangslage: Die Wohnung gehört euch schon."} ${v.einordnung === "gewerbe" ? "Gerechnet als Gewerbe, wie angegeben." : "Gerechnet als private Vermietung, kein Gewerbe."}`,
    "", ...v.ergebnis, "", v.hinweise[0]!, "",
    "Was übrig bleibt:",
    ...tabelle(spalten, [
      cent("Eigenes Geld und Wert der Wohnung ohne Kredit", (z) => z.eingezahltCent),
      ...(gibtEs((z) => z.nachgelegtCent) ? [cent("  davon später nachgelegt", (z) => z.nachgelegtCent)] : []),
      ...(privatGezahlt ? [cent("Dazu privat gezahlt*", (z) => z.privatGezahltCent)] : []),
      cent("Am Ende auf euren Konten, mit Auszahlungen davor", (z) => z.amEndeCent),
      cent("Plus: am Ende minus alles Gezahlte", (z) => z.plusCent),
      ["  mehr oder weniger als privat", ...v.wege.map((w) => (w.weg === "privat" || w.mehrAlsPrivatCent === null ? "–" : alsText(w.mehrAlsPrivatCent)))],
    ], rechts),
    ...(privatGezahlt ? ["* Steuer auf den Wechsel in die Firma, Kosten für den alten Kredit und Miete an die eigene Firma."] : []),
    ...v.wege.filter((w) => w.gehtNicht).flatMap((w) => ["", `${w.name} ist nicht gerechnet: ${w.gehtNicht}`]),
    ...(mitKuerzung.length > 0 ? [
      "", "Offen: Bekommt die Firma die erweiterte Kürzung (weniger Gewerbesteuer auf Mieten, § 9 Nr. 1 Satz 2 GewStG)? Oben ist ohne gerechnet. Mit Kürzung wäre es:",
      ...tabelle(["", "Gewerbesteuer", "Plus", "mehr oder weniger als privat"], mitKuerzung.map((w) => [
        `${w.name}${w.mitKuerzung!.kuerzung === "ohne-verkaufsjahr" ? ", Kürzung nicht im Verkaufsjahr" : ""}`, alsText(w.mitKuerzung!.gewerbesteuerCent), alsText(w.mitKuerzung!.plusCent), w.mitKuerzung!.mehrAlsPrivatCent === null ? "–" : alsText(w.mitKuerzung!.mehrAlsPrivatCent),
      ]), [1, 2, 3]),
    ] : []),
    "", `Kippgrenze: Ab wann lässt ein anderer Weg mehr übrig als privat? Alles andere bleibt wie angegeben.${v.kippgrenzen.length > 0 ? ` ${KURZE_STUECKE}` : ""}`,
    ...(v.kippgrenzen.length === 0 ? ["Nicht berechnet, weil sich kein Weg mit dem privaten vergleichen lässt."] : kippgrenzen(v)),
    "", "Woher der Unterschied kommt:",
    ...tabelle(spalten, [
      ["Gemeinsamer Ertrag vor allen Abzügen", ...v.wege.map((w) => (w.zahlen ? alsText(v.gemeinsamerErtragCent) : "–"))],
      ...posten.map((a) => cent(`− ${ABZUEGE[a]}`, (z) => z.abzuege[a])),
      cent("  Plus", (z) => z.plusCent),
    ], rechts),
    "Steht vor Steuern ein Minus, spart die Vermietung Steuern auf andere Einkünfte. Beim Runden kann ein Cent je Jahr fehlen.",
    ...liste("Hinweise:", v.hinweise.slice(1)),
    ...liste("Annahmen:", v.annahmen),
    ...liste("Keine erweiterte Kürzung bei der Gewerbesteuer, weil:", v.kuerzungAusgefallen),
    ...liste("Offen:", v.offen),
    ...liste("Geplante Gesetze:", v.geplant),
    "", "Abschreibung, Gewerbesteuer und Gewinn aus dem Verkauf je Weg, weitere Einzelheiten und alle Quellen mit Links stehen in der Ausgabe mit --json.",
    ...nichtUnterstuetzt(v.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}
