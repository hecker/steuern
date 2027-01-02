/** Die Wandeldarlehensdatei: Geld für eine junge GmbH oder UG, das zu Anteilen werden soll, aus Sicht des Geldgebers. */
import type { AUSFALL_GRUENDE, GEGENBEWEIS, Darlehenskrise } from "../darlehenskrise/format.ts";
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Prozent } from "../holding/format.ts";

export const WANDELDARLEHEN_FORMAT = "steuern-wandeldarlehen/1";

export const WANDELFORMEN = { wandeldarlehen: "Wandeldarlehen", safe: "SAFE" } as const;
export type Wandelform = keyof typeof WANDELFORMEN;
export const WANDELEREIGNISSE = { wandlung: "Umwandlung in Anteile", verkauf: "Verkauf", ausfall: "Ausfall" } as const;
export type Wandelereignis = keyof typeof WANDELEREIGNISSE;

/** Jede Frage muss mit true oder false beantwortet sein. Ein true bricht ab. */
export const WANDELDARLEHEN_AUSSCHLUESSE = {
  gewinnabhaengig: "Zins oder Rückzahlung hängen vom Gewinn oder Umsatz ab, oder es ist eine stille Beteiligung, ein Genussrecht oder ein partiarisches Darlehen.",
  wertpapier: "Es geht um eine AG, SE oder Genossenschaft, oder das Recht steckt in einem Wertpapier oder Token, z. B. Wandelanleihe. Dafür gelten andere Regeln (§ 20 Abs. 4a Satz 3 EStG).",
  teilweise: "Nur ein Teil wurde umgewandelt, verkauft oder ist ausgefallen, oder ein Teil kam schon zurück.",
  geaendert: "Es gab vorher einen Verzicht, einen Rangrücktritt oder eine Abschreibung, oder der Vertrag wurde wesentlich geändert.",
  nichtAusgezahlt: "Der Geldgeber hat den Betrag nicht selbst in Geld ausgezahlt, z. B. weil Gehalt oder Rechnung stehen blieb oder er die Forderung gekauft, geerbt oder geschenkt bekommen hat.",
  andereAnteile: "Die neuen Anteile gehören zu einer anderen Firma als der, die das Geld bekommen hat, oder es gab etwas anderes als neue Anteile, z. B. alte Anteile, Optionen oder Geld.",
  verkaufBesonders: "Nur beim Verkauf: Der Käufer steht dem Geldgeber nahe, der Preis ist noch nicht ganz bezahlt, hängt von der Zukunft ab oder besteht nicht aus Geld.",
  betriebsvermoegen: "Der private Geldgeber hält das Geld oder Anteile an der Firma in einem Betrieb.",
  sicherheit: "Es gibt eine Sicherheit, eine Bürgschaft oder jemanden, der für die Schuld einsteht.",
  ausland: "Firma oder Geldgeber sitzen oder wohnen nicht in Deutschland.",
  fremdwaehrung: "Der Betrag lautet auf eine fremde Währung.",
  andereBeteiligte: "Geldgeber ist eine GbR, KG, Stiftung oder ein Verein, mehrere zusammen oder ein Treuhänder.",
  anteileUebertragen: "Der Geldgeber hat Anteile an der Firma schon verkauft oder verschenkt, oder er hat sie selbst geschenkt bekommen.",
  finanzunternehmen: "Die Holding handelt beruflich mit Anteilen oder gehört zu einer Bank (§ 8b Abs. 7 KStG).",
} as const;
export type WandeldarlehenAusschluss = keyof typeof WANDELDARLEHEN_AUSSCHLUESSE;

export type Wandelgeldgeber = { name: string } & (
  /** `hoechsterAnteil`: höchster direkter Anteil in den letzten fünf Jahren vor dem Ereignis, auch "0". `mittelbar`: auch Anteile über eine andere Firma */
  | { art: "privat"; hoechsterAnteil: Prozent; mittelbar: boolean }
  /** `hoechsterAnteil`: je gehalten, direkt und über andere Firmen zusammen. `gegenbeweis`: § 8b Abs. 3 Satz 7 KStG, nur über 25 % oder nahestehend. Beides nicht bei der Umwandlung */
  | { art: "holding"; hoechsterAnteil: Prozent; nahestehend: boolean; gegenbeweis: (typeof GEGENBEWEIS)[number] | null }
);

export interface Wandeldatei {
  gesellschaft: string;
  darlehen: string;
  form: Wandelform;
  gezahltAm: Tag;
  gezahlt: Cent;
  /** Laut Vertrag ganz ohne Zinsen, immer bei einem SAFE */
  zinslos: boolean;
  /** Bis zum Ereignis entstanden und nicht gezahlt */
  zinsenOffen: Cent;
  datum: Tag;
  geldgeber: Wandelgeldgeber;
  ereignis:
    | { art: "wandlung"; neuerAnteil: Prozent; zuzahlung: Cent; zinsen: "gewandelt" | "bar"; wertDerAnteile: Cent | null; nachweis: string | null; mitAbschlag: boolean }
    | { art: "verkauf"; preis: Cent; kosten: Cent }
    | { art: "ausfall"; grund: (typeof AUSFALL_GRUENDE)[number]; krise: Darlehenskrise["krise"] };
}

/** Erkennt das Programm nicht immer selbst */
export const WANDELDARLEHEN_NICHT_UNTERSTUETZT: readonly string[] = [
  "Ob bei der Umwandlung ein Gewinn entsteht. Das ist nicht amtlich geklärt, das Programm zeigt beide Ansichten",
  "Was ein SAFE steuerlich ist. Auch das ist nicht amtlich geklärt",
  "Was die neuen Anteile wert sind. Diesen Wert gibst du an, mit Nachweis",
  "Die Gesellschaft, die das Geld bekommen hat: Kapitalerhöhung, Kapitalrücklage und Zinsen in ihrem Abschluss",
  "Rückzahlung, Verzicht und Abschreibung eines Wandeldarlehens oder SAFE",
  "Kirchensteuer und die Steuer des Geldgebers auf diese Beträge",
  "Die Zeilen in der Steuererklärung des Geldgebers",
  "Ob Vertrag und Kapitalerhöhung wirksam sind",
];
