import type { Kategorie } from "../buchungen/format.ts";
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Nebenleistung } from "../gemeinsam/nebenleistungen.ts";
import type { Gesellschaftsangaben } from "../holding/format.ts";
import type { Einlagen } from "../holding/einlagen.ts";
import type { Gruendung } from "../holding/gruendung.ts";
import type { Verlustbescheid } from "../verluste/bescheid.ts";

export const GMBH_FORMAT = "steuern-abschluss/1";

/** Fälle mit eigenen Regeln. Jede Frage braucht ein Ja oder Nein, „ja“ bricht ab. */
export const GMBH_AUSSCHLUESSE = {
  zahlungsprobleme: "Die Gesellschaft kann Rechnungen nicht bezahlen, ist vielleicht überschuldet oder das ist in den nächsten 24 Monaten absehbar. Bitte sofort rechtlich beraten lassen: Für einen Insolvenzantrag laufen kurze Fristen.",
  organschaft: "Organschaft oder Gewinnabführungsvertrag.",
  umwandlung: "Umwandlung, Verschmelzung, Spaltung oder Einbringung, auch wenn die Firma vorher ein Einzelunternehmen war und in diesem Jahr eingebracht wurde.",
  liquidation: "Die Gesellschaft ist aufgelöst oder wird abgewickelt.",
  abweichendesWirtschaftsjahr: "Das Geschäftsjahr endet nicht am 31.12., oder es ist aus einem anderen Grund als der Gründung kürzer als ein Jahr.",
  gesellschafterwechsel: "In den letzten fünf Jahren sind mehr als 50 % der Anteile übergegangen oder neu ausgegeben worden. Die Ausgabe bei der Gründung zählt nicht mit. Verlustvorträge können dann verloren sein.",
  ausschuettung: "In diesem Jahr gab es eine Ausschüttung, die nicht in „ausschuettungen“ passt: am 31.12. beschlossen, aber noch nicht ausgezahlt, in einem früheren Jahr beschlossen, Gewinn des laufenden Jahres (Vorabausschüttung), Geld aus Rücklagen, Sachwerte oder nicht nach Anteilen verteilt.",
  kapital: "In diesem Jahr kam eine Kapitalerhöhung oder freiwillige Einlage dazu, oder Stammkapital aus einer Erhöhung ist noch offen. Nicht gemeint ist das Stammkapital aus der Gründung: Was davon gezahlt wurde oder offen ist, steht unter „gruendung“ oder „einlagen“. Auch nicht gemeint ist ein Verzicht, der beim Darlehen unter „verzicht“ steht.",
  beteiligungen: "Die Gesellschaft hält Anteile an anderen Firmen, Wertpapiere, Kryptowerte oder vergebene Darlehen.",
  immobilien: "Die Gesellschaft besitzt ein Grundstück oder Gebäude.",
  fahrzeuge: "Die Gesellschaft hat ein Fahrzeug gekauft oder geleast, das nicht als Firmenwagen in der Buchungsdatei steht, auch ein Fahrrad. Oder sie darf oder muss ein geleastes Auto laut Vertrag zu einem festen Preis kaufen oder weiter leasen, auch beim Mietkauf.",
  kapitalertraege: "Die Gesellschaft hat Zinsen oder andere Kapitalerträge bekommen, von denen Steuer einbehalten wurde.",
  ausland: "Geschäftsleitung oder Betriebsstätte im Ausland, ausländischer Gesellschafter oder Steuern, die im Ausland gezahlt wurden.",
  mehrereBetriebsstaetten: "Betriebsstätten in mehreren Gemeinden. Die Gewerbesteuer wird dann aufgeteilt.",
  konzernabschluss: "Die Gesellschaft gehört zu einer Gruppe, die einen Konzernabschluss aufstellen muss.",
  unfertigeLeistungen: "Am 31.12. gab es angefangene, noch nicht fertige Aufträge, selbst hergestellte Waren oder selbst entwickelte Software, die als Vermögen gelten soll.",
  forderungsausfall: "Bei offenen Rechnungen ist unsicher, ob der Kunde zahlt, oder ein Kunde hat endgültig nicht gezahlt.",
  fremdwaehrung: "Am 31.12. gab es Guthaben, offene Rechnungen oder Darlehen in fremder Währung.",
  pensionen: "Zusagen für Betriebsrenten, Abfindungen oder Beteiligungsprogramme für Mitarbeitende.",
  foerderung: "Zuschüsse, Zulagen, Spenden, Sonderabschreibungen oder Investitionsabzugsbetrag.",
  besondereRueckstellungen: "Rückstellungen für drohende Verluste aus Aufträgen, für Schadenersatz oder mit mehr als zwölf Monaten Laufzeit. Steuerlich gelten dafür eigene Regeln.",
  weitereAbgrenzungen: "Eine Rechnung oder Zahlung betrifft einen Zeitraum über den 31.12. hinaus und steht nicht in „abgrenzungen“.",
  andereSteuerwerte: "Die Steuerbilanz weicht aus einem anderen Grund von der Handelsbilanz ab, z. B. nach einem Rangrücktritt, bei dem nur aus künftigen Gewinnen oder Überschüssen zu zahlen ist.",
  verdeckteAusschuettung: "Geschäfte mit Gesellschaftern, die ein Fremder so nicht gemacht hätte, z. B. Gehalt ohne Vertrag im Voraus, zu hohes Gehalt, private Nutzung von Firmeneigentum ohne Vereinbarung (verdeckte Gewinnausschüttung).",
} as const;
export type GmbhAusschluss = keyof typeof GMBH_AUSSCHLUESSE;

/** Auf die GuV umgelegter Teil einer Rechnung, der in spätere Jahre gehört (§ 250 HGB) */
export interface AbgrenzungVorjahr {
  text: string;
  art: "umsatz" | Kategorie;
  /** Teil ab dem 1. Januar dieses Jahres */
  betrag: Cent;
  /** Erster Tag des ganzen Zeitraums, auch vor diesem Jahr. null: nicht angegeben */
  von: Tag | null;
  bis: Tag;
  beleg: string | null;
}

export interface Rueckstellung {
  name: string;
  art: "personal" | "uebrige";
  vorjahr: Cent;
  /** Teil, für den in diesem Jahr Kosten gebucht sind */
  verbraucht: Cent;
  /** Teil, dessen Grund entfallen ist */
  aufgeloest: Cent;
  jahresende: Cent;
  beleg: string | null;
}

export const GMBH_DARLEHEN = ["bank", "gesellschafter", "kaution"] as const;
export interface GmbhDarlehen {
  name: string;
  /** kaution: von der Gesellschaft hinterlegt */
  art: (typeof GMBH_DARLEHEN)[number];
  vorjahr: Cent;
  jahresende: Cent;
  /** Jede Auszahlung (positiv) und Tilgung (negativ) mit Tag. null: nicht angegeben, dann steht die Änderung am 31.12. */
  bewegungen: readonly { datum: Tag; betrag: Cent; beleg: string | null }[] | null;
  beleg: string | null;
  /** Nur bei „gesellschafter“: Zinsen dieses Jahres, schon in den Buchungen enthalten. null: nicht angegeben */
  zinsen: Cent | null;
  /** Hält dieser Gesellschafter mehr als 25 %, allein oder als nahestehende Person? Die E-Bilanz trennt danach. */
  ueber25Prozent: boolean;
  /** Nur bei „gesellschafter“: Verzicht in diesem Jahr, Werte aus dem Befehl „darlehenskrise“ */
  verzicht: Darlehensverzicht | null;
  /** Nur bei „gesellschafter“: Verzicht auf schon entstandene Zinsen, Werte aus dem Befehl „darlehenskrise“ */
  zinsverzicht: Omit<Darlehensverzicht, "besserungsschein"> | null;
}

export interface Darlehensverzicht {
  datum: Tag;
  betrag: Cent;
  /** Einlage in die Kapitalrücklage. Der Rest ist Ertrag. */
  werthaltig: Cent;
  besserungsschein: boolean;
  beleg: string | null;
}

export const GMBH_STEUERN = ["koerperschaftsteuer", "solidaritaetszuschlag", "gewerbesteuer"] as const;
export type GmbhSteuer = (typeof GMBH_STEUERN)[number];
export interface GmbhSteuerzahlung {
  steuer: GmbhSteuer;
  fuerJahr: number;
  /** negativ: Erstattung */
  betrag: Cent;
  datum: Tag;
  beleg: string | null;
}

/** Stand eines Kontos am Ende eines Tages, laut Auszug oder gezählter Kasse */
export interface Geldstand {
  datum: Tag;
  betrag: Cent;
  beleg: string | null;
}

/** Ausschüttung eines festgestellten Gewinns früherer Jahre, in diesem Jahr beschlossen und ausgezahlt. Die Werte rechnet der Befehl „ausschuettung“. */
export interface GmbhAusschuettung {
  beschlossenAm: Tag;
  ausgezahltAm: Tag;
  /** vor Steuern */
  betrag: Cent;
  kapitalertragsteuer: Cent;
  solidaritaetszuschlag: Cent;
  kirchensteuer: Cent;
  /** tatsächlich an das Finanzamt gezahlt, Kapitalertragsteuer auf volle Euro abgerundet */
  steuerGezahlt: Cent;
  steuerGezahltAm: Tag;
  beleg: string | null;
}

/** andere: z. B. ein Guthaben bei einem Zahlungsdienst, der keine Bank ist */
export const GELDKONTO_ARTEN = ["bank", "kasse", "andere"] as const;

/** Was nicht in der Buchungsdatei steht. Entsteht nur durch `leseAbschlussangaben`. */
export interface Abschlussangaben {
  jahr: number;
  sitz: string;
  hebesatz: number;
  arbeitnehmer: number;
  /** Nur im Gründungsjahr. `kosten`: Ausgaben der Buchungsdatei, die Gründungskosten sind */
  gruendung: (Gruendung & { kosten: readonly string[] }) | null;
  /** Im Gründungsjahr die Werte der Eröffnung */
  vorjahr: {
    salden: ReadonlyMap<string, Cent>;
    verlustvortragKoerperschaftsteuer: Cent;
    verlustvortragGewerbesteuer: Cent;
    verlustbescheid: Verlustbescheid | null;
    einlagekonto: Cent;
    umsatz: Cent;
    arbeitnehmer: number;
    abgegrenzt: readonly AbgrenzungVorjahr[];
    /** true: alle Bescheide für frühere Jahre sind da und bezahlt. null: nicht angegeben */
    steuernErledigt: boolean | null;
  };
  /** Nur wenn am 1. Januar Stammkapital offen war */
  einlagen: Einlagen | null;
  /** Stand am 31.12. laut Auszug, auch Kasse und Zahlungsdienste */
  geldkonten: readonly {
    name: string;
    jahresende: Cent;
    /** Nur für die E-Bilanz nötig. null: nicht angegeben */
    art: (typeof GELDKONTO_ARTEN)[number] | null;
    /** Stände im Jahr, dazu der Stand am 31.12., wenn er angegeben ist */
    staende: readonly Geldstand[];
  }[];
  /** Waren und Material am 31.12. laut Inventur, zu Einkaufspreisen */
  vorraete: Cent;
  vorraeteBeleg: string | null;
  /** Teil der Kategorie „personal“, der auf Sozialabgaben des Arbeitgebers entfällt */
  sozialabgaben: Cent;
  sozialabgabenBeleg: string | null;
  abgrenzungen: readonly { buchung: string; von: Tag; bis: Tag }[];
  rueckstellungen: readonly Rueckstellung[];
  darlehen: readonly GmbhDarlehen[];
  /** Zinsen und Zuschläge zu Steuern, je Ausgabe der Buchungsdatei */
  nebenleistungen: readonly (Nebenleistung & { buchung: string })[];
  steuern: readonly GmbhSteuerzahlung[];
  ausschuettungen: readonly GmbhAusschuettung[];
  ebilanz: Gesellschaftsangaben | null;
}
