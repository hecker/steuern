/** Die Aktendatei: eine Person, ein Betrieb oder eine Gesellschaft, mit dem Stand je Jahr. Sie liegt im Ordner dieser Person oder Firma. */
import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Prozent } from "../holding/format.ts";

export const AKTE_FORMAT = "steuern-akte/1";

export const AKTE_ARTEN = { person: "Person", betrieb: "Betrieb", gesellschaft: "GmbH oder UG" } as const;
export type Akteart = keyof typeof AKTE_ARTEN;

/** Jede Frage muss mit true oder false beantwortet sein. Ein true bricht ab. */
export const AKTE_AUSSCHLUESSE = {
  anderesWirtschaftsjahr: "Das Wirtschaftsjahr ist nicht das Kalenderjahr. Dann gelten andere Tage.",
  beendet: "Der Betrieb oder die Gesellschaft ist beendet, in Auflösung oder insolvent, oder die Person ist verstorben oder ins Ausland gezogen.",
  landwirtschaft: "Einkünfte aus Land- und Forstwirtschaft.",
  personengesellschaft: "Es geht um eine Personengesellschaft, z. B. GbR, OHG oder KG.",
  nichtKlein: "Die Gesellschaft ist mittelgroß oder groß (§ 267 HGB), an der Börse, eine Bank oder eine Versicherung.",
  wechselImJahr: "Meldungen begannen, endeten oder wechselten mitten im Jahr zwischen Monat und Quartal, oder die Dauerfristverlängerung galt nur für einen Teil des Jahres. Das meint nicht den Beginn der Tätigkeit, der steht unter „seit“.",
} as const;
export type AkteAusschluss = keyof typeof AKTE_AUSSCHLUESSE;

export const AKTE_NICHT_UNTERSTUETZT: readonly string[] = [
  "Jahre vor 2025 und nach 2027. Alte Fristen lassen sich unter „weitere“ selbst eintragen",
  "Was in keiner Akte steht. Ob sie vollständig ist, kann das Programm nicht wissen",
  "Sozialversicherung, Minijob-Zentrale, Berufsgenossenschaft, Lohnsteuerbescheinigungen, Lohnsteuer-Jahresausgleich",
  "Kapitalertragsteuer bei Ausschüttungen. Das Programm weist nur darauf hin, wenn eine in der Akte steht",
  "Grundsteuer, Kammerbeiträge, Transparenzregister",
  "Gesonderte Feststellungen, Anlagen für das Ausland, Meldungen für andere Länder (OSS) und für Bauleistungen",
  "Meldungen von Kleinunternehmern für einzelne Zeiträume, z. B. nach § 13b UStG. Trag sie unter „weitere“ ein",
  "Einspruch gegen Bescheide der Gemeinde, z. B. über Gewerbesteuer, und deren Nachzahlung. Trag die Tage unter „weitere“ ein",
  "Fristen, die nur in einem Brief stehen, wenn du sie nicht einträgst, z. B. nachträgliche Vorauszahlungen",
  "Ob eine Abgabe oder Zahlung beim Finanzamt angekommen ist. Das Programm kennt nur, was in der Akte steht",
  "Zahlungen zwischen den eigenen Firmen, die in keiner Akte stehen. Mit den Buchungen vergleicht das Programm sie nicht",
  "Feiertage, die nur in einzelnen Ländern oder Orten gelten. Das Programm weist auf sie hin",
];

export const PUNKT_STAENDE = {
  "fehlt": "fehlt",
  "in-arbeit": "in Arbeit",
  "abgegeben": "abgegeben",
  "bescheid-da": "Bescheid da",
  "erledigt": "erledigt",
  "offengelegt": "offengelegt",
  "nicht-noetig": "nicht nötig",
} as const;
export type Punktstand = keyof typeof PUNKT_STAENDE;

interface Punktart {
  bezeichnung: string;
  staende: readonly Punktstand[];
  /** erklaerung: Frist nach § 149 AO. Sonst der Name des Werts mit den Monaten nach dem Stichtag. */
  frist: "erklaerung" | "aufstellungKlein" | "feststellungKlein" | "offenlegung";
  grundlage: string;
}

const STEUER = ["fehlt", "in-arbeit", "abgegeben", "bescheid-da", "nicht-noetig"] as const;
const ANLAGE = ["fehlt", "in-arbeit", "abgegeben", "nicht-noetig"] as const;
const steuererklaerung = (bezeichnung: string): Punktart => ({ bezeichnung, staende: STEUER, frist: "erklaerung", grundlage: "§ 149 AO" });
const GEWERBESTEUER = steuererklaerung("Gewerbesteuererklärung");
const UMSATZSTEUER = steuererklaerung("Umsatzsteuererklärung");

/** Was je Jahr zu tun ist. Alle Punkte einer Art müssen in der Akte stehen, damit keiner still fehlt. */
export const PUNKTE: Readonly<Record<Akteart, Readonly<Record<string, Punktart>>>> = {
  person: { einkommensteuer: steuererklaerung("Einkommensteuererklärung") },
  betrieb: {
    euer: { bezeichnung: "Einnahmenüberschussrechnung", staende: ANLAGE, frist: "erklaerung", grundlage: "§ 60 Abs. 4 EStDV, § 149 AO" },
    umsatzsteuer: UMSATZSTEUER,
    gewerbesteuer: GEWERBESTEUER,
  },
  gesellschaft: {
    abschluss: { bezeichnung: "Jahresabschluss aufstellen", staende: ["fehlt", "in-arbeit", "erledigt"], frist: "aufstellungKlein", grundlage: "§ 264 Abs. 1 HGB" },
    koerperschaftsteuer: steuererklaerung("Körperschaftsteuererklärung"),
    gewerbesteuer: GEWERBESTEUER,
    umsatzsteuer: UMSATZSTEUER,
    ebilanz: { bezeichnung: "E-Bilanz", staende: ANLAGE, frist: "erklaerung", grundlage: "§ 5b EStG, § 149 AO" },
    feststellung: { bezeichnung: "Abschluss feststellen und über den Gewinn beschließen", staende: ["fehlt", "in-arbeit", "erledigt"], frist: "feststellungKlein", grundlage: "§ 42a Abs. 2 GmbHG" },
    offenlegung: { bezeichnung: "Abschluss beim Unternehmensregister einreichen", staende: ["fehlt", "in-arbeit", "offengelegt"], frist: "offenlegung", grundlage: "§ 325 Abs. 1a HGB" },
  },
};

export type Ergebnis = "angenommen" | "abgelehnt";

/** Was mit einer Meldung geschehen ist. Alles trägt der Mensch oder sein Agent ein, das Programm sendet nichts. */
export interface Abgabe {
  /** Kennung der Meldung, z. B. "voranmeldung-2026-Q3", oder der Zahlung zur Jahreserklärung, "zahlung-umsatzsteuer-2026" */
  frist: string;
  abgegebenAm: Tag | null;
  transferticket: string | null;
  ergebnis: Ergebnis | null;
  /** Negativ: Erstattung */
  betrag: Cent | null;
  bezahltAm: Tag | null;
  /** Das Finanzamt bucht selbst ab */
  lastschrift: boolean;
}

export interface Jahrespunkt {
  schluessel: string;
  stand: Punktstand;
  /** Tag der Abgabe, des Beschlusses oder des Bescheids. null, solange nichts davon geschehen ist */
  am: Tag | null;
  /** Vom Finanzamt verlängerte oder gesetzte Frist */
  bis: Tag | null;
  /** Warum nichts abzugeben ist */
  grund: string | null;
  /** Nummer der Übertragung, freiwillig */
  transferticket: string | null;
  /** „abgelehnt“ zählt als nicht abgegeben. null: nicht eingetragen */
  ergebnis: Ergebnis | null;
  /** Nur bei „bescheid-da“: Der Mensch hat ihn geprüft, es soll keine Einspruchsfrist mehr erscheinen. */
  geprueft: boolean;
}

export const VORAUSZAHLUNGEN = { einkommensteuer: "Einkommensteuer", koerperschaftsteuer: "Körperschaftsteuer", gewerbesteuer: "Gewerbesteuer" } as const;
export type Vorauszahlungssteuer = keyof typeof VORAUSZAHLUNGEN;
export const VORAUSZAHLUNG_JE_ART: Readonly<Record<Akteart, readonly Vorauszahlungssteuer[]>> = {
  person: ["einkommensteuer"], betrieb: ["gewerbesteuer"], gesellschaft: ["koerperschaftsteuer", "gewerbesteuer"],
};

export interface Meldungen {
  voranmeldung: "monat" | "quartal" | "keine";
  dauerfristverlaengerung: boolean;
  zusammenfassendeMeldung: "monat" | "quartal" | "keine";
  lohnsteuer: "monat" | "quartal" | "jahr" | "keine";
  /** Freiwillig. Nur steuerfreie Umsätze ohne Vorsteuerabzug: Gründer müssen dann nicht jeden Monat melden. */
  nurSteuerfreieUmsaetze: boolean;
}

export interface Aktenjahr {
  jahr: number;
  /** Macht eine Steuerberatung alle Erklärungen dieser Akte? */
  steuerberatung: boolean;
  /** Nur bei Personen: Ist die Einkommensteuererklärung Pflicht? */
  einkommensteuerPflicht: boolean;
  punkte: Jahrespunkt[];
  /** null bei Personen */
  meldungen: Meldungen | null;
  /** Quartale mit festgesetzter Vorauszahlung, je Steuer */
  vorauszahlungen: { steuer: Vorauszahlungssteuer; quartale: number[] }[];
}

/** Was für eine Zahlung zwischen zwei eigenen Akten es war. Beide Seiten müssen dasselbe nennen. */
export const ZAHLUNGSARTEN = {
  ausschuettung: "Gewinnausschüttung",
  darlehen: "Darlehen",
  "darlehen-rueckzahlung": "Rückzahlung eines Darlehens",
  zinsen: "Zinsen",
  gehalt: "Gehalt",
  miete: "Miete",
  rechnung: "Rechnung",
  einlage: "Einlage",
  entnahme: "Entnahme",
  sonstiges: "Sonstiges",
} as const;
export type Zahlungsart = keyof typeof ZAHLUNGSARTEN;

export interface Aktenzahlung {
  /** Tag auf dem Kontoauszug dieser Seite */
  am: Tag;
  richtung: "an" | "von";
  /** Name der anderen Akte */
  partner: string;
  art: Zahlungsart;
  betrag: Cent;
}

/** Einkünfte ohne eigenen Betrieb. Jede gehört in eine eigene Anlage der Einkommensteuererklärung. */
export const EINKUNFTSARTEN = {
  lohn: "Lohn oder Gehalt", rente: "Rente", vermietung: "Vermietung", kapital: "Zinsen, Dividenden oder Fonds", krypto: "Kryptowerte", gbr: "Anteil an einer GbR oder gemeinsame Vermietung",
} as const;
export type Einkunftsart = keyof typeof EINKUNFTSARTEN;

export const TAETIGKEITEN = ["freier-beruf", "gewerbe"] as const;
export const FIRMENARTEN = ["holding", "laufend"] as const;
export type Firmenart = (typeof FIRMENARTEN)[number];

export const ERKLAERUNGSARTEN = ["rechnung", "miete", "zinsen", "gehalt", "darlehen", "sonstiges"] as const;
export type Erklaerungsart = (typeof ERKLAERUNGSARTEN)[number];
export const ERKLAERUNGSORTE = ["akten", "zahler", "empfaenger"] as const;
export type Erklaerungsort = (typeof ERKLAERUNGSORTE)[number];

/** Ein richtiger Unterschied zwischen zwei Seiten, vom Menschen erklärt */
export interface Erklaerung {
  jahr: number;
  /** Bei „darlehen“ der Name des anderen Gesellschafters, er hat keine Akte */
  von: string;
  an: string;
  art: Erklaerungsart;
  /** Wo der Betrag zu viel steht, mit Minus: wo er fehlt */
  wo: Erklaerungsort;
  betragCent: Cent;
  grund: string;
}

/** Steht nur in der Akte der Person: Was gehört ihr, und wie hängt es zusammen? Alle Namen sind die der anderen Akten. */
export interface Gesamtbildangaben {
  einkuenfte: Einkunftsart[];
  /** Was in keine Liste passt, in eigenen Worten */
  anderes: string[];
  /** gleichesFinanzamt: Ist für den Betrieb dasselbe Finanzamt zuständig wie für die Wohnung? */
  betriebe: { akte: string; taetigkeit: (typeof TAETIGKEITEN)[number]; gleichesFinanzamt: boolean }[];
  firmen: { akte: string; art: Firmenart }[];
  beteiligungen: { von: string; an: string; anteil: Prozent }[];
  darlehen: { von: string; an: string; zinsen: boolean }[];
  erklaerungen: Erklaerung[];
}

export const GESAMTBILD_NICHT_UNTERSTUETZT: readonly string[] = [
  "Was am Ende übrig bleibt. Die Summe der Steuern gibt es nur, wenn jeder Befehl sein Ergebnis liefert. Kirchensteuer und Zinsen von der eigenen Firma rechnet keiner, Umsatzsteuer und Lohnsteuer für Angestellte zählen nicht dazu",
  "Zwei Personen auf einmal. Bei einem Paar steht im Gesamtbild nur, was einer Person gehört. Die gemeinsame Einkommensteuer rechnet der Befehl „est“",
  "Entscheiden, ob eine Tätigkeit freier Beruf oder Gewerbe ist. Das entscheidet das Finanzamt",
  "Prüfen, ob Preis, Gehalt, Miete oder Zins zwischen dir und deiner Firma angemessen ist",
  "Prüfen, ob eine Betriebsaufspaltung vorliegt, z. B. weil du deiner GmbH Räume oder Rechte überlässt, oder eine Organschaft",
  "Alles, was niemand eingetragen hat, z. B. weitere Betriebe, Anteile, Darlehen oder Schenkungen",
  "Prüfen, ob die genannten Dateien vollständig sind. Das Programm sieht nur, ob es sie gibt",
  "Entscheiden, ob deine Einkommensteuererklärung Pflicht ist. Das steht in der Akte, das Programm fragt nur nach, wenn andere Einkünfte dagegen sprechen",
  "Weitere Anlagen zur Einkommensteuer, z. B. für Kinder, Vorsorge oder Riester. Danach fragt der Skill „einkommensteuer“",
  "Einen neuen Betrieb oder eine neue Firma beim Finanzamt anmelden. Das macht der Skill „anmeldung“. Welcher Weg wie viel übrig lässt, vergleicht vorher der Skill „neues-projekt“",
  "Steuer aus einem Verlust in anderen Jahren, Wechsel vom Einzelunternehmen in eine GmbH, Darlehen, auf die jemand verzichtet oder die ausfallen. Dafür gibt es die Skills „verluste“, „einbringung“, „darlehenskrise“ und für Wandeldarlehen und SAFE „wandeldarlehen“",
  "Anlagen für das Ausland, Meldungen für andere Länder (OSS) und für Bauleistungen",
  "Zahlungen zwischen dir und deinen Firmen, die weder in den Akten stehen noch in den Büchern mit Namen genannt sind",
  "Prüfen, ob deine Gründe unter „erklaerungen“ stimmen. Das Programm prüft nur, ob die Beträge aufgehen",
  // Kapitalertragsteuer, gesonderte Feststellungen und den Vergleich mit den Büchern kennt das Gesamtbild, anders als die Übersicht.
  ...AKTE_NICHT_UNTERSTUETZT.filter((t) => !/^(Kapitalertragsteuer|Gesonderte Feststellungen|Zahlungen zwischen den eigenen Firmen)/.test(t)),
];

/** Pflichten, die nur das Gesamtbild kennt. Abgehakt werden sie wie alle anderen unter „erledigt“. */
export const GESAMTBILD_KENNUNG = /^(?:kapitalertragsteuer-(\d{4})-\d\d-\d\d|(?:gesonderte|gbr)-feststellung-(\d{4}))$/;

export interface Akte {
  /** Pfad der Datei ab dem durchsuchten Ordner */
  pfad: string;
  name: string;
  art: Akteart;
  /** Gründung oder Beginn der Tätigkeit. null: vor 2025 */
  seit: Tag | null;
  jahre: Aktenjahr[];
  /** Bestätigung des Menschen: Alle Meldungen und Vorauszahlungen, die bis zu diesem Tag fällig waren, sind erledigt. */
  allesErledigtBis: Tag | null;
  abgaben: Abgabe[];
  erledigt: { frist: string; am: Tag }[];
  weitere: { was: string; bis: Tag; erledigtAm: Tag | null }[];
  zahlungen: Aktenzahlung[];
  /** Nur bei Personen und nur, wenn es eingetragen ist */
  gesamtbild: Gesamtbildangaben | null;
}

/** Woran sich im Kalender und in der Liste erkennen lässt, worum es geht */
export type Uebersichtsart = "meldung" | "zahlung" | "erklaerung" | "abschluss" | "offenlegung" | "nachweis" | "anzeige" | "einspruch" | "eigene";

export interface Uebersichtsfrist {
  /** Eindeutig je Akte, z. B. "voranmeldung-2026-Q3". Mit ihr wird die Frist unter „erledigt“ abgehakt. */
  kennung: string;
  akte: string;
  art: Uebersichtsart;
  titel: string;
  faellig: Tag;
  /** Vorher geht es nicht, z. B. bevor das Quartal vorbei ist. null: jederzeit */
  ab: Tag | null;
  /** Vor der Verschiebung auf einen Werktag */
  gesetzlich: Tag;
  verschobenWegen: string | null;
  /** verstrichen: eine Möglichkeit, die vorbei ist, z. B. ein Einspruch. Zu tun ist nichts mehr. */
  stand: "ueberfaellig" | "offen" | "erledigt" | "verstrichen";
  /** Bei Meldungen der Tag, an dem Abgabe und Zahlung beide getan waren */
  erledigtAm: Tag | null;
  /** Nur wenn dazu etwas unter „abgaben“ steht */
  abgabe: (Omit<Abgabe, "frist" | "betrag"> & { betragCent: Cent | null }) | null;
  /** Erledigt, aber nach der Frist */
  zuSpaet: boolean;
  /** Keine Pflicht, z. B. Einspruch oder freiwillige Steuererklärung */
  freiwillig: boolean;
  /** Negativ: so viele Tage vorbei */
  tageNoch: number;
  grundlage: string;
  hinweise: string[];
  /** Datei, aus der die Frist kommt */
  datei: string;
}

/** Kurze feste Kennung für einen Text, z. B. um zwei Schenkungen am selben Tag zu unterscheiden, ohne Namen zu nennen (FNV-1a, 64 Bit). */
export function pruefzahl(text: string): string {
  let h = 0xcbf29ce484222325n;
  for (const zeichen of text) h = BigInt.asUintN(64, (h ^ BigInt(zeichen.codePointAt(0) ?? 0)) * 0x100000001b3n);
  return h.toString(16).padStart(16, "0");
}
