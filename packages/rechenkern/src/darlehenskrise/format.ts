/** Die Krisendatei: Was ein Verzicht, ein Rangrücktritt oder ein Ausfall eines Darlehens an eine GmbH oder UG für die Steuer bedeutet. */
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Prozent } from "../holding/format.ts";

export const DARLEHENSKRISE_FORMAT = "steuern-darlehenskrise/1";

export const KRISENEREIGNISSE = { verzicht: "Verzicht", zinsverzicht: "Verzicht auf Zinsen", rangruecktritt: "Rangrücktritt", ausfall: "Ausfall" } as const;
export type Krisenereignis = keyof typeof KRISENEREIGNISSE;

export const GELDGEBER_ARTEN = ["gesellschafter", "nahestehende-person", "holding"] as const;
/** Wie das Darlehen zur Krise der Gesellschaft steht, nur ab 1 % Anteil (BMF vom 07.06.2022, Rn. 10 bis 18) */
export const KRISENARTEN = ["stehen-gelassen", "in-der-krise-gegeben", "fuer-die-krise-zugesagt", "teil-der-gruendungsfinanzierung", "keine", "unklar"] as const;
/** Woraus die Gesellschaft nach dem Rangrücktritt zurückzahlen muss */
export const ZAHLT_AUS = ["auch-freies-vermoegen", "nur-gewinne-oder-ueberschuesse", "nur-rang", "unklar"] as const;
export const AUSFALL_GRUENDE = ["mangels-masse-abgelehnt", "masseunzulaenglich", "beendet-ohne-rueckzahlung", "insolvenz-eroeffnet", "zahlt-nicht"] as const;
/** § 8b Abs. 3 Satz 7 KStG */
export const GEGENBEWEIS = ["ja", "nein", "unklar"] as const;

/** Jede Frage muss mit true oder false beantwortet sein. Ein true bricht ab. */
export const DARLEHENSKRISE_AUSSCHLUESSE = {
  sanierung: "Auch andere verzichten, z. B. Bank, Lieferanten oder Vermieter, oder der Verzicht gehört zu einem Plan, der die Firma retten soll. Dann kann der Gewinn steuerfrei sein, dafür gehen alte Verluste verloren (§ 3a EStG).",
  geschaeftlich: "Der Verzicht hat einen geschäftlichen Grund, den auch ein Fremder gehabt hätte, z. B. eine Lieferbeziehung. Dann ist er keine Einlage.",
  zinsen: "In „betrag“ stecken Darlehen und Zinsen zusammen. Für beides gelten andere Regeln. Mach daraus zwei Dateien: eine mit „verzicht“ nur für das Darlehen und eine mit „zinsverzicht“ nur für die Zinsen.",
  nichtAusgezahlt: "Der Geldgeber hat den Betrag nicht selbst in Geld ausgezahlt, z. B. weil Gehalt, Kaufpreis oder Miete stehen blieb oder er die Forderung gekauft, geerbt oder geschenkt bekommen hat.",
  frueher: "Dasselbe Darlehen wurde früher schon ganz oder teilweise abgeschrieben, erlassen oder mit einem Rangrücktritt geändert.",
  umwandelbar: "Es ist ein Wandeldarlehen, ein SAFE oder eine stille Beteiligung, oder Zins oder Rückzahlung hängen vom Gewinn ab. Was Wandeldarlehen und SAFE für den Geldgeber bedeuten, rechnet der Befehl „wandeldarlehen“.",
  betriebsvermoegen: "Der private Geldgeber hält das Darlehen oder seine Anteile in einem Betrieb, oder es gibt eine Betriebsaufspaltung (Firma und Geldgeber teilen sich z. B. ein Grundstück und dieselben Eigentümer).",
  sicherheit: "Es gibt eine Sicherheit, eine Bürgschaft oder jemanden, der für die Schuld einsteht.",
  ausland: "Jemand der Beteiligten wohnt oder sitzt nicht in Deutschland.",
  fremdwaehrung: "Das Darlehen lautet auf eine fremde Währung.",
  andereBeteiligte: "Geldgeber oder Gesellschafter ist eine GbR, KG, Stiftung oder ein Verein, oder die Anteile liegen ganz oder zum Teil bei einem Treuhänder.",
  anteileUebertragen: "Der Geldgeber hat seine Anteile an der Gesellschaft schon verkauft oder verschenkt, ganz oder zum Teil, oder er hat sie selbst geschenkt bekommen.",
  finanzunternehmen: "Die Holding handelt beruflich mit Anteilen oder gehört zu einer Bank (§ 8b Abs. 7 KStG).",
} as const;
export type DarlehenskriseAusschluss = keyof typeof DARLEHENSKRISE_AUSSCHLUESSE;

export type Krisengeldgeber = { name: string } & (
  /** `hoechsterAnteil`: nur direkte Anteile. `mittelbar`: auch oder nur Anteile über eine andere Firma, z. B. die eigene Holding */
  | { art: "gesellschafter"; hoechsterAnteil: Prozent; mittelbar: boolean }
  | { art: "nahestehende-person"; zinslos: boolean; mittelbar: boolean }
  /** `hoechsterAnteil`: direkt und über andere Firmen zusammen. `nahestehend`: einem Gesellschafter mit mehr als 25 %, nur gefragt bis 25 % eigenem Anteil */
  | { art: "holding"; hoechsterAnteil: Prozent; nahestehend: boolean; gegenbeweis: (typeof GEGENBEWEIS)[number] | null }
);

export interface Darlehenskrise {
  gesellschaft: string;
  darlehen: string;
  datum: Tag;
  gewaehrtAm: Tag;
  /** Rückzahlungsbetrag ohne Zinsen, kurz vor dem Ereignis. Beim Zinsverzicht die offenen Zinsen, 0 vor der Entstehung */
  offenVorher: Cent;
  /** Der Teil, um den es geht */
  betrag: Cent;
  geldgeber: Krisengeldgeber;
  /** Nur bei einem Gesellschafter ab 1 % ohne Anteile über andere Firmen. `wert`: Was der Betrag beim Eintritt der Krise noch wert war, nur bei „stehen-gelassen“ */
  krise: { art: (typeof KRISENARTEN)[number]; wert: Cent | null } | null;
  ereignis:
    | { art: "verzicht"; werthaltig: Cent | null; nachweis: string | null; kapitalruecklage: boolean; besserungsschein: boolean; besserungAm: Tag | null }
    /** `vorEntstehung`: nur Zinsen ab dem Tag des Verzichts, sonst nur Zinsen bis dahin. `bis` null: bis auf Weiteres */
    | { art: "zinsverzicht"; von: Tag; bis: Tag | null; vorEntstehung: boolean; werthaltig: Cent | null; nachweis: string | null; kapitalruecklage: boolean }
    | { art: "rangruecktritt"; zahltAus: (typeof ZAHLT_AUS)[number]; werthaltig: Cent | null; nachweis: string | null }
    | { art: "ausfall"; grund: (typeof AUSFALL_GRUENDE)[number] };
}

/** Erkennt das Programm nicht immer selbst */
export const DARLEHENSKRISE_NICHT_UNTERSTUETZT: readonly string[] = [
  "Ob die Gesellschaft zahlungsunfähig oder überschuldet ist",
  "Was das Darlehen noch wert ist. Diesen Wert gibst du an, mit Nachweis",
  "Ob ein Verzicht, Rangrücktritt oder Besserungsschein wirksam ist, und der Text dafür",
  "Wandeldarlehen und SAFE aus Sicht der Gesellschaft. Die Sicht des Geldgebers rechnet der Befehl „wandeldarlehen“",
  "Anfechtung von Rückzahlungen nach der Insolvenzordnung",
  "Kirchensteuer und die Steuer des Geldgebers auf diese Beträge",
  "Die Zeilen in der Steuererklärung des Geldgebers",
  "Die Holding als Schuldnerin: Verzicht, Rangrücktritt und Ausfall eines Darlehens an die Holding selbst",
];
