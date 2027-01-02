/** Die Verlustdatei: ein Verlustjahr mit den Bescheiden der beiden Vorjahre, und festgestellte Verluste zum Vergleich mit der Erklärung */
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Verluststeuer } from "./verlustabzug.ts";

export const VERLUSTE_FORMAT = "steuern-verluste/1";

/** Jede Frage muss mit true oder false beantwortet sein. true bricht ab. */
export const VERLUSTE_AUSSCHLUESSE = {
  eigeneVerrechnung: "Im Verlust steckt einer mit eigenen Regeln: aus Kapitalerträgen, privaten Verkäufen wie Krypto oder Immobilien, sonstigen Leistungen, Termingeschäften, Steuerstundungsmodellen oder dem Ausland. Er darf nur mit Gewinnen derselben Art verrechnet werden und gehört nicht hierher.",
  weitererVerlust: "In einem der Vorjahre soll noch ein anderer Verlust abgezogen werden, der nicht im Bescheid steht.",
} as const;
export const VERLUSTE_AUSSCHLUESSE_PERSON = {
  verkaufOderAufgabe: "In einem der Jahre, auch im Verlustjahr, steckt ein Verlust aus dem Verkauf oder der Aufgabe eines Betriebs oder aus dem Verkauf von GmbH-Anteilen, auch aus der Auflösung einer GmbH (§§ 16, 17 EStG). Für ihn gelten eigene Regeln, auch bei der Anrechnung der Gewerbesteuer.",
  veranlagungGewechselt: "Ihr habt in den Jahren der Datei geheiratet oder euch getrennt, ein Partner ist gestorben, oder ihr wart nicht in jedem Jahr gleich veranlagt (§ 62d EStDV).",
  kapitalImBescheid: "In einem der Jahre stehen Kapitalerträge im Steuerbescheid. Hat die Bank die Steuer einbehalten und stehen sie nicht im Bescheid, ist die Antwort false.",
  freibetragOderRiester: "In einem der Vorjahre hat das Finanzamt Kinderfreibeträge oder Riester-Beiträge vom Einkommen abgezogen.",
} as const;
export const VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT = {
  gesellschafterwechsel: "Seit Beginn des ersten Jahres in der Datei oder in den fünf Jahren davor sind zusammen mehr als 50 % der Anteile übergegangen oder neu ausgegeben worden. Was dann wegfällt, rechnet der Befehl „beteiligungswechsel“ (§ 8c KStG).",
  aufloesung: "Die Gesellschaft ist aufgelöst. Dafür gibt es den Befehl „liquidation“.",
  sonderfall: "Es gibt einen Gewinnabführungsvertrag, eine Umwandlung, ein Geschäftsjahr, das nicht das Kalenderjahr ist, oder einen Verlustvortrag nach § 8d KStG.",
} as const;

export const VERLUSTE_NICHT_UNTERSTUETZT: readonly string[] = [
  "Vorjahre, deren Steuer sich nicht aus dem Tarif nachrechnen lässt, z. B. mit Elterngeld, Abfindung oder ausländischer Steuer, und Annahmen für spätere Jahre bei angerechneter Gewerbesteuer. Dann bricht das Programm ab",
  "Kirchensteuer: Auch sie sinkt durch den Rücktrag, der Betrag fehlt",
  "Verluste, die nur mit Gewinnen derselben Art verrechnet werden, z. B. aus Aktien oder Krypto",
  "Vorjahre mit schon abgezogenem Verlust, wenn der neue Verlust dort nicht ganz Platz hat",
  "Die Erstattung aus dem Rücktrag in der Bilanz der Gesellschaft",
  "Was aus Verlusten bei neuen Gesellschaftern, beim Verkauf der Anteile oder bei der Auflösung wird. Dafür gibt es eigene Befehle",
  "Zinsen auf die Erstattung und neue Vorauszahlungen",
];

export const VERLUSTSTEUERN: Readonly<Record<Verluststeuer, string>> = { einkommensteuer: "Einkommensteuer", koerperschaftsteuer: "Körperschaftsteuer", gewerbesteuer: "Gewerbesteuer" };

/** Ein Bescheid über den verbleibenden Verlust am Jahresende */
export interface Feststellungsbescheid {
  steuer: Verluststeuer;
  /** Nur bei der Einkommensteuer: Name wie in der Einkommensteuerdatei */
  person: string | null;
  /** Verlust zum 31.12. dieses Jahres */
  zumEnde: number;
  betrag: Cent;
  bescheidVom: Tag;
}

/** Für die Anrechnung der Gewerbesteuer im Vorjahr (§ 35 EStG) */
export interface Gewerbeperson {
  name: string;
  /** Gewerbliche Einkünfte zusammen, auch negativ */
  gewerblich: Cent;
  /** Jede andere Einkunftsart einzeln, auch negativ */
  andere: Cent[];
  betriebe: { messbetragCent: Cent; zuZahlenCent: Cent }[];
}

export interface Vorjahresbescheid {
  jahr: number;
  /** null: Der Bescheid fehlt noch, die Werte sind selbst gerechnet */
  bescheidVom: Tag | null;
  gesamtbetrag: Cent;
  abgezogeneVerluste: Cent;
  zuVersteuern: Cent;
  /** Festgesetzte Einkommensteuer oder Körperschaftsteuer */
  steuer: Cent;
  solidaritaetszuschlag: Cent;
  /** § 35a EStG, nur bei Personen */
  ermaessigungHaushalt: Cent;
  /** Leer: keine Gewerbesteuer angerechnet. Sonst alle Personen der Erklärung */
  gewerbesteuer: Gewerbeperson[];
}

export interface Verlustjahr {
  verlustjahr: number;
  zusammen: boolean;
  verlust: Cent;
  vortragJahresbeginn: Cent;
  gewerbe: { verlust: Cent; vortragJahresbeginn: Cent } | null;
  /** Zuerst das Jahr direkt vor dem Verlust */
  vorjahre: Vorjahresbescheid[];
  /** Annahmen für spätere Jahre, ohne Verlustabzug */
  erwartet: { jahr: number; gesamtbetrag: Cent; zuVersteuern: Cent }[];
}

export interface Verlustdatei {
  name: string;
  art: "person" | "gesellschaft";
  festgestellt: Feststellungsbescheid[];
  ruecktrag: Verlustjahr | null;
}
