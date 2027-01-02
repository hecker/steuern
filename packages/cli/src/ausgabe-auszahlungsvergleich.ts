import { type Auszahlungsvergleich, type Auszahlungszahlen, alsText } from "@steuern/rechenkern";
import { SCHLUSS, kippgrenzenText, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

const SPALTEN: [string, (z: Auszahlungszahlen) => number][] = [
  ["Steuern Firma", (z) => z.firmensteuernCent],
  ["Sozialabgaben", (z) => z.sozialabgabenFirmaCent + z.sozialabgabenPersonCent],
  ["Holding", (z) => z.holdingCent],
  ["Deine Steuer", (z) => z.privateSteuerCent],
  ["Bleibt in Firma", (z) => z.bleibtInFirmaCent],
  ["Bleibt in Holding", (z) => z.bleibtInHoldingCent],
  ["Privat auf dem Konto", (z) => z.privatCent],
  ["Schulden danach", (z) => z.schuldenCent],
];

/** Ein Grund, der für alle Wege der Gruppe gilt, steht nur einmal da. */
function gruende(wege: readonly { nr: string; name: string; gehtNicht: string | null }[]): string[] {
  const erster = wege[0]?.gehtNicht ?? null;
  const alle = wege.length > 1 && erster !== null && wege.every((w) => w.gehtNicht?.startsWith(erster)) ? erster : null;
  return [
    ...(alle === null ? [] : [`  * ${alle}`]),
    ...wege.map((w) => {
      const rest = alle === null ? w.gehtNicht : (w.gehtNicht ?? "").slice(alle.length).trim();
      return `  ${w.nr}: ${w.name}${rest ? `. * ${rest}` : ""}`;
    }),
  ];
}

export function auszahlungsvergleichText(a: Auszahlungsvergleich): string {
  const gruppen = a.gruppen.map((g, i) => ({ ...g, wege: g.wege.map((w, j) => ({ ...w, nr: `${i + 1}${g.wege.length > 1 ? String.fromCharCode(97 + j) : ""}` })) }));
  const wege = gruppen.flatMap((g) => g.wege);
  const spalten = SPALTEN.filter(([, wert]) => wege.some((w) => w.zahlen && wert(w.zahlen) !== 0));
  return [
    `Geld aus der Firma privat nutzen, ${a.jahr}: ${a.name}`,
    "", `Jeder Weg beginnt mit ${alsText(a.betragCent)} Gewinn der Firma vor Steuern. Rechnung mit Annahmen, keine Empfehlung. Die Reihenfolge ist keine Wertung.`, "",
    ...tabelle(["Weg", ...spalten.map(([titel]) => titel)], wege.map((w) => [`${w.nr}${w.gehtNicht === null ? "" : " *"}`, ...spalten.map(([, wert]) => (w.zahlen ? alsText(wert(w.zahlen)) : "–"))]), spalten.map((_, i) => i + 1)),
    ...(wege.some((w) => w.gehtNicht !== null) ? ["", "* Geht so nicht oder ist nicht gerechnet. Der Grund steht unten beim Weg."] : []),
    ...(a.kippgrenze ? kippgrenzenText("Gemessen nur am Geld auf dem Konto, nicht an Rente, Versicherung oder Aufwand, bei der Ausschüttung mit der niedrigsten möglichen Steuer, oft nur auf Antrag.", [a.kippgrenze]) : ["", a.kippgrenzeFehlt!]),
    ...gruppen.flatMap((g, i) => [
      "", `${i + 1}. ${g.titel}`,
      ...gruende(g.wege),
      ...liste("Bedingungen:", g.bedingungen), ...liste("Risiken und Folgen:", g.risiken),
    ]),
    ...liste("Annahmen:", a.annahmen),
    ...liste("Hinweise:", a.hinweise),
    ...liste("Quellen:", a.quellen.map((q) => `${q.titel}: ${q.url}`)),
    ...nichtUnterstuetzt(a.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}
