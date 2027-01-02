import type { Tag } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, summe } from "../gemeinsam/geld.ts";
import { DEPOTKONTEN } from "./depot/konten.ts";
import { EIN_PROZENT, type Holding, type Prozent } from "./format.ts";

export type Kontoart = "aktiv" | "passiv" | "ertrag" | "aufwand";

export interface Konto {
  nummer: string;
  name: string;
  art: Kontoart;
  /** Schlüssel in AKTIVA, PASSIVA oder GUV */
  posten: string;
}

export const AKTIVA = {
  "A.III.1": "Anteile an verbundenen Unternehmen",
  "A.III.3": "Beteiligungen",
  "A.III.5": "Wertpapiere des Anlagevermögens",
  "A.III.6": "Sonstige Ausleihungen",
  // Eigener Posten nach § 265 Abs. 5 HGB. Finanzanlage: BMF-Schreiben vom 06.03.2025, Rn. 41
  "A.III.7": "Kryptowerte",
  "B.II.4": "Sonstige Vermögensgegenstände",
  // Gesondert auszuweisen (§ 272 Abs. 1 Satz 3 HGB), § 266 HGB hat dafür keine Nummer.
  "B.II.5": "Eingeforderte, noch nicht eingezahlte Einlagen",
  "B.III.2": "Sonstige Wertpapiere",
  "B.IV": "Guthaben bei Kreditinstituten",
  C: "Rechnungsabgrenzungsposten",
} as const;

export const PASSIVA = {
  "A.I": "Gezeichnetes Kapital",
  "A.II": "Kapitalrücklage",
  "A.III": "Gesetzliche Rücklage",
  "A.IV": "Gewinnvortrag",
  "A.V": "Jahresüberschuss",
  "B.2": "Steuerrückstellungen",
  "B.3": "Sonstige Rückstellungen",
  "C.4": "Verbindlichkeiten aus Lieferungen und Leistungen",
  "C.6": "Verbindlichkeiten gegenüber verbundenen Unternehmen",
  "C.7": "Verbindlichkeiten gegenüber Unternehmen, mit denen ein Beteiligungsverhältnis besteht",
  "C.8": "Sonstige Verbindlichkeiten",
} as const;

/** Nummern nach § 275 Abs. 2 HGB */
export const GUV = {
  "4": "Sonstige betriebliche Erträge",
  "8": "Sonstige betriebliche Aufwendungen",
  "9": "Erträge aus Beteiligungen",
  "10": "Erträge aus Ausleihungen",
  "11": "Sonstige Zinsen",
  "12": "Abschreibungen auf Finanzanlagen",
  "13": "Zinsen und ähnliche Aufwendungen",
  "14": "Steuern vom Einkommen und vom Ertrag",
} as const;

const FEST: readonly (readonly [string, string, Kontoart, string])[] = [
  ["1200", "Zinsforderungen aus Ausleihungen", "aktiv", "B.II.4"],
  ["1310", "Zinsforderung gegen Gesellschafter", "aktiv", "B.II.4"],
  ["1350", "Eingeforderte, noch nicht eingezahlte Einlagen", "aktiv", "B.II.5"],
  ["1400", "Forderung Körperschaftsteuer", "aktiv", "B.II.4"],
  ["1410", "Forderung Solidaritätszuschlag", "aktiv", "B.II.4"],
  ["1420", "Forderung Gewerbesteuer", "aktiv", "B.II.4"],
  ["1430", "Vorsteuer und Forderung Umsatzsteuer", "aktiv", "B.II.4"],
  ["1500", "Bank", "aktiv", "B.IV"],
  ["1600", "Rechnungsabgrenzung", "aktiv", "C"],
  ["2000", "Stammkapital", "passiv", "A.I"],
  ["2005", "Nicht eingeforderte ausstehende Einlagen", "passiv", "A.I"],
  ["2010", "Kapitalrücklage", "passiv", "A.II"],
  ["2015", "Gesetzliche Rücklage der UG", "passiv", "A.III"],
  ["2020", "Gewinnvortrag oder Verlustvortrag", "passiv", "A.IV"],
  ["2030", "Jahresergebnis", "passiv", "A.V"],
  ["2040", "Einstellung in die gesetzliche Rücklage", "passiv", "A.V"],
  ["2100", "Rückstellung Gewerbesteuer", "passiv", "B.2"],
  ["2110", "Rückstellung Jahresabschluss und Offenlegung", "passiv", "B.3"],
  ["2120", "Rückstellung Körperschaftsteuer", "passiv", "B.2"],
  ["2130", "Rückstellung Solidaritätszuschlag", "passiv", "B.2"],
  ["2200", "Verbindlichkeiten aus Lieferungen und Leistungen", "passiv", "C.4"],
  ["2310", "Zinsschuld an Gesellschafter", "passiv", "C.8"],
  ["2400", "Einbehaltene Kapitalertragsteuer mit Soli und Kirchensteuer", "passiv", "C.8"],
  ["2410", "Geschuldete Umsatzsteuer", "passiv", "C.8"],
  ["3000", "Dividenden, Beteiligung unter 10 %", "ertrag", "9"],
  ["3010", "Dividenden, Beteiligung ab 10 %", "ertrag", "9"],
  ["3100", "Gewinn aus Anteilsverkauf", "ertrag", "4"],
  ["3105", "Gewinn aus dem Verkauf von Darlehen", "ertrag", "4"],
  ["3110", "Auflösung von Rückstellungen", "ertrag", "4"],
  ["3120", "Rundungsdifferenzen", "ertrag", "4"],
  ["3200", "Zinsen aus Ausleihungen", "ertrag", "10"],
  ["3300", "Zinsen vom Gesellschafter", "ertrag", "11"],
  ["3310", "Bankzinsen", "ertrag", "11"],
  ["4000", "Kosten des Anteilsverkaufs", "aufwand", "8"],
  ["4010", "Verlust aus Anteilsverkauf", "aufwand", "8"],
  ["4015", "Verlust aus dem Verkauf von Darlehen", "aufwand", "8"],
  ["4100", "Rechtsberatung", "aufwand", "8"],
  ["4110", "Software", "aufwand", "8"],
  ["4120", "Kontoführung", "aufwand", "8"],
  ["4130", "Beiträge", "aufwand", "8"],
  ["4140", "Jahresabschluss und Offenlegung", "aufwand", "8"],
  ["4150", "Sonstige Kosten", "aufwand", "8"],
  ["4160", "Umsatzsteuer für Vorjahre", "aufwand", "8"],
  ["4190", "Steuerlich nicht abziehbare Kosten", "aufwand", "8"],
  ["4200", "Abschreibung auf Beteiligungen", "aufwand", "12"],
  ["4205", "Verlust aus Darlehen bei mehr als 25 % Beteiligung, nicht abziehbar", "aufwand", "12"],
  ["4206", "Verlust aus Darlehen bei mehr als 25 % Beteiligung, abziehbar", "aufwand", "12"],
  ["4207", "Verlust aus Darlehen bei höchstens 25 % Beteiligung", "aufwand", "12"],
  ["4300", "Zinsen an Gesellschafter", "aufwand", "13"],
  ["4305", "Zinsen an Gesellschafter mit höchstens 25 % Beteiligung", "aufwand", "13"],
  ["4310", "Zinsen nach § 233a AO, abziehbar", "aufwand", "13"],
  ["4315", "Zinsen nach § 233a AO, nicht abziehbar", "aufwand", "13"],
  ["4320", "Zinsen nach §§ 234 bis 237 AO, abziehbar", "aufwand", "13"],
  ["4325", "Zinsen nach §§ 234 bis 237 AO, nicht abziehbar", "aufwand", "13"],
  ["4330", "Andere Nebenleistungen zu Steuern, abziehbar", "aufwand", "13"],
  ["4335", "Andere Nebenleistungen zu Steuern, nicht abziehbar", "aufwand", "13"],
  ["4400", "Körperschaftsteuer", "aufwand", "14"],
  ["4410", "Solidaritätszuschlag", "aufwand", "14"],
  ["4420", "Gewerbesteuer", "aufwand", "14"],
  ["4430", "Steuern für Vorjahre", "aufwand", "14"],
];

/** Mindern das Jahresergebnis, aber nicht das Einkommen (§ 8b Abs. 3 Satz 3 und 4 KStG) */
export const NICHT_ABZIEHBARE_ABSCHREIBUNG = ["4200", "4205"] as const;
export const DARLEHENSVERLUST = ["4205", "4206", "4207"] as const;

/** Die E-Bilanz trennt Zinsen an Gesellschafter nach der Höhe ihrer Beteiligung. Für die Steuer zählen beide gleich. */
export const GESELLSCHAFTERZINSEN = ["4300", "4305"] as const;

/** Anteil am 31.12., nach allen Käufen, Wandlungen und Verkäufen des Jahres */
export function anteilJahresende(h: Pick<Holding, "vorgaenge">, name: string, jahresbeginn: Prozent): Prozent {
  const vorgaenge = [...h.vorgaenge].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
  return vorgaenge.reduce((anteil, v) => {
    if ((v.art === "anteilskauf" || v.art === "wandlung") && v.beteiligung === name) return anteil + v.anteil;
    if (v.art === "anteilsverkauf" && v.beteiligung === name) return (anteil * (v.anteileVorher - v.verkaufteAnteile)) / v.anteileVorher;
    return anteil;
  }, jahresbeginn);
}

/** Eingeforderte, noch nicht gezahlte Einlage bei der Beteiligung auf diesem Konto: 1010 wird 2510 */
export const einlagenkonto = (beteiligung: string): string => `25${beteiligung.slice(2)}`;

export function kontenplan(h: Pick<Holding, "beteiligungen" | "darlehen" | "vorgaenge"> & { depot?: Holding["depot"] }): ReadonlyMap<string, Konto> {
  const konten: Konto[] = [
    ...FEST.map(([nummer, name, art, posten]) => ({ nummer, name, art, posten })),
    ...(h.depot ? DEPOTKONTEN : []),
    ...h.beteiligungen.flatMap((b): Konto[] => {
      // Mit der Mehrheit ist es ein verbundenes Unternehmen (§ 271 Abs. 2, § 290 Abs. 2 Nr. 1 HGB).
      const verbunden = anteilJahresende(h, b.name, b.anteilJahresbeginn) > 50 * EIN_PROZENT;
      return [
        { nummer: b.konto, name: `Beteiligung ${b.name}`, art: "aktiv", posten: verbunden ? "A.III.1" : "A.III.3" },
        { nummer: einlagenkonto(b.konto), name: `Eingeforderte Einlage ${b.name}`, art: "passiv", posten: verbunden ? "C.6" : "C.7" },
      ];
    }),
    ...h.darlehen.map((d): Konto => {
      const { name } = d;
      if (d.art === "vom-gesellschafter") return { nummer: d.konto, name, art: "passiv", posten: "C.8" };
      return { nummer: d.konto, name, art: "aktiv", posten: d.art === "an-gesellschafter" ? "B.II.4" : "A.III.6" };
    }),
  ];
  return new Map(konten.sort((a, b) => a.nummer.localeCompare(b.nummer)).map((k) => [k.nummer, k]));
}

export interface Buchungssatz {
  datum: Tag;
  soll: string;
  haben: string;
  betragCent: Cent;
  text: string;
  herkunft: Herkunft;
  /** true: Abschlussbuchung zum 31.12., z. B. Abschreibung, Inventur oder Steuer des Jahres */
  abschluss: boolean;
}

/** Woher ein Buchungssatz kommt. So führt jede Zahl zurück zur Datei und zum Beleg (§ 238 Abs. 1 Satz 3 HGB). */
export interface Herkunft {
  /** buchung: Buchungsdatei, vorgang: Holdingdatei, angabe: Abschnitt der Abschluss- oder Holdingdatei, programm: berechnet */
  art: "buchung" | "vorgang" | "angabe" | "programm";
  /** `id` der Buchung, Nummer des Vorgangs oder Name des Abschnitts, bei Listen mit Nummer */
  id: string;
  text: string;
  beleg: string | null;
}

export const PROGRAMM: Herkunft = { art: "programm", id: "", text: "", beleg: null };

/** Doppelte Buchführung: Jeder Satz hat ein Soll- und ein Habenkonto, deshalb gleichen sich die Summen immer aus. */
export class Journal {
  readonly saetze: Buchungssatz[] = [];
  readonly konten: ReadonlyMap<string, Konto>;
  /** Soll minus Haben */
  private readonly salden = new Map<string, Cent>();
  /** Gilt für alle folgenden Buchungen, bis sie neu gesetzt wird. */
  herkunft: Herkunft = PROGRAMM;
  /** Zwischenstand bis zu diesem Tag: Spätere Buchungen und Abschlussbuchungen fehlen. null: ganzes Jahr */
  readonly bis: Tag | null;

  constructor(konten: ReadonlyMap<string, Konto>, anfang: ReadonlyMap<string, Cent>, bis: Tag | null = null) {
    this.konten = konten;
    this.bis = bis;
    for (const [nummer, betrag] of anfang) {
      const { art } = this.konto(nummer);
      if (art !== "aktiv" && art !== "passiv") throw new SteuernFehler(`Konto ${nummer} hat keinen Anfangssaldo.`);
      this.salden.set(nummer, art === "aktiv" ? betrag : -betrag);
    }
    if (summe([...this.salden.values()]) !== 0) throw new SteuernFehler("Interner Fehler: Die Anfangssalden gehen nicht auf.");
  }

  private konto(nummer: string): Konto {
    const k = this.konten.get(nummer);
    if (!k) throw new SteuernFehler(`Das Konto ${nummer} gibt es nicht im Kontenplan.`);
    return k;
  }

  /** Ein negativer Betrag dreht Soll und Haben, 0 bucht nichts. */
  buche(datum: Tag, soll: string, haben: string, betrag: Cent, text: string, abschluss = false): void {
    this.konto(soll);
    this.konto(haben);
    if (!Number.isSafeInteger(betrag)) throw new SteuernFehler("Interner Fehler: Buchung ohne ganze Centzahl.");
    if (betrag === 0 || (this.bis !== null && (abschluss || datum > this.bis))) return;
    if (betrag < 0) return this.buche(datum, haben, soll, -betrag, text, abschluss);
    this.saetze.push({ datum, soll, haben, betragCent: betrag, text, herkunft: this.herkunft, abschluss });
    this.salden.set(soll, summe([this.salden.get(soll) ?? 0, betrag]));
    this.salden.set(haben, summe([this.salden.get(haben) ?? 0, -betrag]));
  }

  /** Abschlussbuchung. Im Zwischenstand gibt es sie nicht. */
  schliesse(datum: Tag, soll: string, haben: string, betrag: Cent, text: string): void {
    this.buche(datum, soll, haben, betrag, text, true);
  }

  sollsaldo(nummer: string): Cent {
    this.konto(nummer);
    return this.salden.get(nummer) ?? 0;
  }

  /** Saldo, positiv auf der üblichen Seite des Kontos */
  saldo(nummer: string): Cent {
    const { art } = this.konto(nummer);
    const s = this.sollsaldo(nummer);
    return s === 0 || art === "aktiv" || art === "aufwand" ? s : -s;
  }

  /** Summe der Salden aller Konten eines Bilanz- oder GuV-Postens */
  posten(arten: readonly Kontoart[], posten: string): Cent {
    return summe([...this.konten.values()].filter((k) => arten.includes(k.art) && k.posten === posten).map((k) => this.saldo(k.nummer)));
  }
}

/** Vermögen mit negativem Saldo und umgekehrt. Vortrag und Ergebnis dürfen beides sein, 2005 steht immer mit Minus. */
export const falscheSeite = (j: Journal): string[] =>
  [...j.konten.values()].filter((k) => (k.art === "aktiv" || k.art === "passiv") && !["2020", "2030", "2005"].includes(k.nummer) && j.saldo(k.nummer) < 0).map((k) => k.nummer);
