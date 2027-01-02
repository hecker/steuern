import type { GemeldeteVoranmeldung } from "../buchungen/format.ts";
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Nebenleistung, Nebenleistungskonto } from "../gemeinsam/nebenleistungen.ts";
import type { Einlagen } from "./einlagen.ts";
import type { Depot } from "./depot/format.ts";
import type { Gruendung } from "./gruendung.ts";
import type { Verlustbescheid } from "../verluste/bescheid.ts";

export const HOLDING_FORMAT = "steuern-holding/1";

/** Prozentsatz in Millionstel Prozent: 6,25 % = 6_250_000. So bleiben Anteile wie 9,9999 % genau. */
export type Prozent = number;
export const EIN_PROZENT = 1_000_000;

export const HOLDING_RECHTSFORMEN = ["gmbh", "ug"] as const;

/** Tätigkeit nach Gesellschaftsvertrag und nach Wirklichkeit. Beides wird getrennt gefragt. */
export const ZWECKE = ["nur-beteiligungen", "mit-eingriff", "auch-anderes", "unklar"] as const;
export type Zweck = (typeof ZWECKE)[number];

/** Fälle außerhalb des Umfangs. Jeder muss ausdrücklich mit false verneint werden. */
export const AUSSCHLUESSE = {
  zahlungsprobleme: "Die Gesellschaft kann Rechnungen nicht bezahlen, ist vielleicht überschuldet oder das ist in den nächsten 24 Monaten absehbar. Bitte sofort rechtlich beraten lassen: Für einen Insolvenzantrag laufen kurze Fristen.",
  organschaft: "Organschaft oder Gewinnabführungsvertrag.",
  umwandlung: "Umwandlung, Verschmelzung, Spaltung oder Anteilstausch.",
  liquidation: "Die Gesellschaft ist aufgelöst oder wird abgewickelt.",
  gesellschafterwechsel: "In den letzten fünf Jahren sind mehr als 50 % der Anteile an der Holding übergegangen oder neu ausgegeben worden. Die Ausgabe bei der Gründung zählt nicht mit. Verlustvorträge können dann verloren sein.",
  ausland: "Ausländische Beteiligung außerhalb des Depots, ausländischer Gesellschafter oder Geschäftsleitung im Ausland.",
  auslandSonstiges: "Waren aus dem Ausland, oder eine ausländische Rechnung für den Kauf oder Verkauf einer Beteiligung oder für den Jahresabschluss. Dafür kann Umsatzsteuer anfallen.",
  personengesellschaft: "Beteiligung an einer Personengesellschaft, z. B. GmbH & Co. KG oder GbR.",
  konzernabschluss: "Die Holding muss einen Konzernabschluss aufstellen.",
  arbeitnehmer: "Die Holding hat Arbeitnehmer oder zahlt ein Geschäftsführergehalt.",
  eigeneUmsaetze: "Die Holding verkauft Leistungen oder vermietet etwas.",
  mehrereBetriebsstaetten: "Betriebsstätten in mehreren Gemeinden. Die Gewerbesteuer wird dann aufgeteilt.",
  abweichendesWirtschaftsjahr: "Das Geschäftsjahr endet nicht am 31.12., oder es ist aus einem anderen Grund als der Gründung kürzer als ein Jahr.",
  anderesVermoegen: "Immobilien, Edelmetalle oder andere Anlagen. Nicht gemeint sind Beteiligungen, Darlehen und der Abschnitt „depot“ mit börsennotierten Aktien, Fonds, Anleihen und Kryptowerten.",
  wertaufholung: "Eine früher abgeschriebene Beteiligung ist wieder mehr wert.",
  ausleihungGefaehrdet: "Ein Darlehen, Wandeldarlehen oder SAFE ist ausgefallen oder gefährdet. Nicht gemeint ist, was als Vorgang „darlehen-verlust“ oder „zinsverzicht“ in der Datei steht, wenn der Rest sicher ist.",
  andereSteuerwerte: "Die Steuerbilanz weicht von der Handelsbilanz ab, z. B. bei Beteiligungen mit anderem steuerlichen Wert. Nicht gemeint ist die Abgrenzung kleiner Beträge, dafür gibt es „wahlrechte“, und das Depot, das seine Steuerwerte selbst nennt.",
  verdeckteAusschuettung: "Geschäfte mit dem Gesellschafter, die ein Fremder so nicht gemacht hätte (verdeckte Gewinnausschüttung).",
} as const;
export type Ausschluss = keyof typeof AUSSCHLUESSE;

export const WANDLUNG_ANNAHMEN = ["ohne-gewinn"] as const;
export const SAFE_ANNAHMEN = ["wie-forderung", "wie-anteil"] as const;

export interface Annahmen {
  wandlung: (typeof WANDLUNG_ANNAHMEN)[number] | null;
  safe: (typeof SAFE_ANNAHMEN)[number] | null;
}

/** § 5 Abs. 5 Satz 2 EStG: kleine Ausgaben für das nächste Jahr steuerlich verteilen oder sofort abziehen. Gilt für alle gleich. */
export const KLEINE_ABGRENZUNG = ["verteilen", "sofort-abziehen"] as const;

export interface Wahlrechte {
  kleineAbgrenzung: (typeof KLEINE_ABGRENZUNG)[number] | null;
}

export interface Holdinggesellschafter {
  name: string;
  /** Teil des Stammkapitals, null beim einzigen Gesellschafter: Ihm gehört alles */
  anteil: Cent | null;
}

export interface Gesellschaft {
  name: string;
  rechtsform: (typeof HOLDING_RECHTSFORMEN)[number];
  sitz: string;
  /** In Prozent, von der Gemeinde */
  hebesatz: number;
  /** Nur Privatpersonen */
  gesellschafter: readonly Holdinggesellschafter[];
  kirchensteuer: boolean;
}

export const HOLDING_UMSATZSTEUER = ["nicht-unternehmer", "kleinunternehmer", "vorsteuerabzug", "unklar"] as const;

export interface HoldingUmsatzsteuer {
  status: (typeof HOLDING_UMSATZSTEUER)[number];
  /** Der Holding wurde eine USt-IdNr. erteilt */
  ustIdNr: boolean;
  voranmeldung: "monat" | "quartal";
  auslandsrechnungen: boolean;
  /** Was gemeldet oder vom Finanzamt für das ganze Jahr festgesetzt ist, nur für den Abgleich mit den Konten */
  voranmeldungen?: readonly GemeldeteVoranmeldung[] | null;
  festgesetzt?: Cent | null;
}

export const ANBIETER = ["inland", "eu", "drittland"] as const;
export const AUSLANDSLEISTUNGEN = ["steuerfreie-finanzleistung", "digital", "vor-ort-im-ausland", "andere", "unklar"] as const;
export const RECHNUNGSSTEUERN = ["keine", "auslaendisch", "deutsch"] as const;

/** Leistung eines Anbieters ohne beteiligte Niederlassung in Deutschland */
export interface Auslandsleistung {
  anbieter: "eu" | "drittland";
  leistung: (typeof AUSLANDSLEISTUNGEN)[number];
  leistungsdatum: Tag;
  /** Deutscher Steuersatz für diese Leistung */
  steuersatz: 19 | 7;
  rechnungssteuer: (typeof RECHNUNGSSTEUERN)[number];
  /** Betrag in Euro ohne Umsatzsteuer, von dem die Steuer berechnet wird */
  entgelt: Cent;
  vorsteuerabzug: boolean;
}

export interface Zweckangaben {
  lautVertrag: Zweck;
  tatsaechlich: Zweck;
  imJahrGeaendert: boolean;
}

export interface Vorjahr {
  /** Schlusssalden je Konto, positiv auf der üblichen Seite des Kontos */
  salden: ReadonlyMap<string, Cent>;
  verlustvortragKoerperschaftsteuer: Cent;
  verlustvortragGewerbesteuer: Cent;
  verlustbescheid: Verlustbescheid | null;
  einlagekonto: Cent;
  /** Tag des Beschlusses über den Vorjahresabschluss, null wenn noch keiner gefasst ist */
  feststellung: Tag | null;
  umsatz: Cent;
  arbeitnehmer: number;
  /** Teil der Abgrenzung auf Konto 1600, der steuerlich schon früher abgezogen wurde */
  abgrenzungNurHandelsbilanz: Cent;
}

export interface Beteiligung {
  konto: string;
  name: string;
  anteilJahresbeginn: Prozent;
  /** Am 31.12. noch nicht eingezahlter Teil der Stammeinlage */
  ausstehendeEinlage: Cent;
  /** Davon schon angefordert */
  eingefordert: Cent;
  anzeichenWertminderung: boolean;
}

export const DARLEHEN_ARTEN = ["wandeldarlehen", "safe", "darlehen", "an-gesellschafter", "vom-gesellschafter"] as const;
export const ZINSMETHODEN = ["30/360", "act/365", "act/360"] as const;

export interface Darlehen {
  konto: string;
  name: string;
  art: (typeof DARLEHEN_ARTEN)[number];
  zinssatz: Prozent;
  zinsmethode: (typeof ZINSMETHODEN)[number];
  /** Bei Rückzahlung: Trägt der Tag der Rückzahlung noch Zinsen? */
  letzterTagZaehlt: boolean;
  /** Offene Zinsen aus Vorjahren */
  zinsenJahresbeginn: Cent;
  /** Mit wem, nur bei Darlehen mit Gesellschaftern */
  gesellschafter: string | null;
  /** Grenze der E-Bilanz-Taxonomie. Zählt nur für Zinsen an Gesellschafter. */
  ueber25Prozent: boolean;
}

export const KOSTENARTEN = {
  rechtsberatung: "4100",
  software: "4110",
  kontofuehrung: "4120",
  beitraege: "4130",
  jahresabschluss: "4140",
  sonstige: "4150",
  "nicht-abziehbar": "4190",
} as const;
export type Kostenart = keyof typeof KOSTENARTEN;

export const HOLDING_NEBENLEISTUNGEN: Readonly<Record<Nebenleistungskonto, string>> = {
  "233a abziehbar": "4310", "233a nicht abziehbar": "4315", "234bis237 abziehbar": "4320", "234bis237 nicht abziehbar": "4325", "andere abziehbar": "4330", "andere nicht abziehbar": "4335",
};

export const STEUERARTEN = ["koerperschaftsteuer", "solidaritaetszuschlag", "gewerbesteuer", "kapitalertragsteuer", "umsatzsteuer"] as const;
export type Steuerart = (typeof STEUERARTEN)[number];

/** Teil einer Rechnung. null: noch nicht bezahlt */
export interface Zahlung {
  datum: Tag | null;
  betrag: Cent;
}

/** Einbehaltene Steuer aller Gesellschafter zusammen */
export interface Steuerabzug {
  kapitalertragsteuer: Cent;
  solidaritaetszuschlag: Cent;
  kirchensteuer: Cent;
}

interface Basis {
  datum: Tag;
  text: string;
  beleg: string | null;
}

export type HoldingVorgang = Basis & (
  | { art: "dividende"; beteiligung: string; betrag: Cent; kapitalertragsteuer: Cent; solidaritaetszuschlag: Cent }
  /** Mit Anteil 0: Zuzahlung ohne neue Anteile */
  | { art: "anteilskauf"; beteiligung: string; anteil: Prozent; betrag: Cent }
  | { art: "anteilsverkauf"; beteiligung: string; verkaufteAnteile: number; anteileVorher: number; preis: Cent }
  | { art: "verkaufskosten"; beteiligung: string; betrag: Cent }
  /** `datum` ist der Rechnungstag */
  | {
    art: "kosten"; kategorie: Kostenart; betrag: Cent; zeitraum: { von: Tag; bis: Tag } | null;
    /** Alle Teile zusammen ergeben den Betrag. */
    zahlungen: Zahlung[];
    /** Abziehbare deutsche Vorsteuer aus der Rechnung */
    vorsteuer: Cent;
    leistungsdatum: Tag | null;
    ausland: Auslandsleistung | null;
    /** Zinsen oder Zuschläge zu einer Steuer. Ersetzt das Konto der Kategorie. */
    nebenleistung: Nebenleistung | null;
    /** Notar, Handelsregister und andere Kosten der eigenen Gründung */
    gruendungskosten: boolean;
  }
  | { art: "kostenerstattung"; kategorie: Kostenart; betrag: Cent }
  | { art: "abgrenzung-aufloesung"; kategorie: Kostenart; betrag: Cent; steuerlichSchonAbgezogen: boolean }
  | { art: "abschlusskosten-vorjahr"; betrag: Cent; erledigt: boolean }
  | { art: "offene-rechnung-bezahlt"; betrag: Cent }
  | { art: "darlehen-auszahlung" | "darlehen-rueckzahlung" | "zinszahlung"; darlehen: string; betrag: Cent }
  | { art: "wandlung"; darlehen: string; beteiligung: string; anteil: Prozent; zinsen: "gewandelt" | "bar"; mitAbschlag: boolean; /** Wert der Forderung am Tag der Wandlung, nur für den Hinweis auf die andere Ansicht */ wertDerForderung: Cent | null }
  /** Verzicht oder endgültiger Ausfall, Werte aus dem Befehl „darlehenskrise“. `gegenbeweis` nur über 25 % (§ 8b Abs. 3 Satz 7 KStG), sonst null */
  /** `beteiligung`: null, wenn die Holding an der Firma nie Anteile hatte */
  | { art: "darlehen-verlust"; darlehen: string; betrag: Cent; anlass: "verzicht" | "ausfall"; werthaltig: Cent; beteiligung: string | null; hoechsterAnteil: Prozent; gegenbeweis: boolean | null }
  /** Verzicht auf schon entstandene Zinsen, Werte aus dem Befehl „darlehenskrise“ */
  | { art: "zinsverzicht"; darlehen: string; beteiligung: string; betrag: Cent; werthaltig: Cent; hoechsterAnteil: Prozent }
  /** Verzicht auf Zinsen, die noch nicht entstanden sind. Im Zeitraum entstehen keine. `bis` null: bis auf Weiteres */
  | { art: "zinspause"; darlehen: string; von: Tag; bis: Tag | null }
  /** Verkauf eines Darlehens oder Wandeldarlehens, Werte aus dem Befehl „wandeldarlehen“ */
  | { art: "darlehen-verkauf"; darlehen: string; preis: Cent; kosten: Cent; hoechsterAnteil: Prozent; nahestehend: boolean }
  | { art: "bankzinsen"; betrag: Cent; kapitalertragsteuer: Cent; solidaritaetszuschlag: Cent }
  /** `gesellschafter`: null, wenn es nur einen gibt */
  | { art: "einlage"; betrag: Cent; gesellschafter: string | null }
  /** `steuer`: aus dem Befehl „ausschuettung“. null: Das Programm rechnet sie selbst, für einen Gesellschafter ohne Kirchensteuer. */
  | { art: "ausschuettung"; betrag: Cent; steuer: Steuerabzug | null }
  /** Positiv: gezahlt. Negativ: erstattet. */
  | { art: "steuerzahlung"; steuer: Steuerart; fuerJahr: number; betrag: Cent; erledigt: boolean }
);
export type HoldingArt = HoldingVorgang["art"];

export interface Wertminderung {
  beteiligung: string;
  wert: Cent;
  nachweis: string;
  beleg: string | null;
}

/** Angaben zur Gesellschaft, die nur die E-Bilanz braucht */
export interface Gesellschaftsangaben {
  /** 13 Stellen, wie im ELSTER-Format */
  steuernummer: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
  /** Womit sich die Gesellschaft beschäftigt, in Worten */
  geschaeftstaetigkeit: string;
  /** Meist der 1. Januar, nach einer Gründung im Vorjahr später. null: im Gründungsjahr, da gibt es keines */
  vorjahrBeginn: Tag | null;
}

export interface EBilanzangaben extends Gesellschaftsangaben {
  /** Abschreibungen aus Vorjahren auf Beteiligungen, die am Jahresanfang noch da waren */
  fruehereAbschreibungen: { beteiligung: string; betrag: Cent }[];
}

export interface Holding {
  jahr: number;
  gesellschaft: Gesellschaft;
  zweck: Zweckangaben;
  umsatzsteuer: HoldingUmsatzsteuer;
  annahmen: Annahmen;
  wahlrechte: Wahlrechte;
  /** Nur im Gründungsjahr */
  gruendung: Gruendung | null;
  /** Im Gründungsjahr die Werte der Eröffnung */
  vorjahr: Vorjahr;
  /** Nur wenn am 1. Januar Stammkapital offen war */
  einlagen: Einlagen | null;
  beteiligungen: Beteiligung[];
  darlehen: Darlehen[];
  vorgaenge: HoldingVorgang[];
  jahresende: { bank: Cent; rueckstellungAbschluss: Cent; wertminderungen: Wertminderung[] };
  /** Stände der Bank im Jahr, dazu der Stand am 31.12., wenn er angegeben ist */
  kontostaende: { datum: Tag; betrag: Cent; beleg: string | null }[];
  ebilanz: EBilanzangaben | null;
  /** Börsennotierte Aktien, Fonds, Anleihen und Kryptowerte */
  depot: Depot | null;
}
