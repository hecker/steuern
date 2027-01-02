/** Einzige Stelle, aus der README, Befehle, App und Freigaben nehmen, was das Programm kann und was nicht. */
import { SteuernFehler } from "./gemeinsam/fehler.ts";
import { AKTE_AUSSCHLUESSE, AKTE_NICHT_UNTERSTUETZT, GESAMTBILD_NICHT_UNTERSTUETZT } from "./akte/format.ts";
import { ABGABE_NICHT_UNTERSTUETZT } from "./abgabe/format.ts";
import { FINANZIERUNG_AUSSCHLUESSE, FINANZIERUNG_NICHT_UNTERSTUETZT } from "./finanzierungsvergleich/format.ts";
import { AUSZAHLUNG_AUSSCHLUESSE, AUSZAHLUNG_NICHT_UNTERSTUETZT } from "./auszahlungsvergleich/format.ts";
import { FEWO_VERGLEICH_AUSSCHLUESSE, FEWO_VERGLEICH_NICHT_UNTERSTUETZT } from "./ferienwohnungsvergleich/format.ts";
import { HAUS_AUSSCHLUESSE, HAUS_NICHT_UNTERSTUETZT } from "./hausuebertragung/format.ts";
import { PROJEKT_AUSSCHLUESSE, PROJEKT_NICHT_UNTERSTUETZT, VORHANDENE_AUSSCHLUESSE } from "./projektvergleich/format.ts";
import { IMMOBILIEN_AUSSCHLUESSE, IMMOBILIEN_NICHT_UNTERSTUETZT } from "./immobilienvergleich/format.ts";
import { AKTIEN_DEUTSCH_AUSSCHLUESSE, AKTIEN_IMMER_AUSSCHLUESSE, AKTIEN_NICHT_UNTERSTUETZT, ANLAGE_AUSSCHLUESSE, ANLAGE_NICHT_UNTERSTUETZT } from "./aktienvergleich/format.ts";
import { ALTERSVORSORGE_AUSSCHLUESSE, ALTERSVORSORGE_NICHT_UNTERSTUETZT } from "./altersvorsorgedepot/format.ts";
import { ANLAGE_KAP_NICHT_UNTERSTUETZT } from "./anlage-kap/anlage-kap.ts";
import { ANLAGE_KAP_INV_AUSSCHLUESSE } from "./anlage-kap/fonds-format.ts";
import { ANLAGE_KAP_AUSSCHLUESSE } from "./anlage-kap/format.ts";
import { ANLAGE_AV_AUSSCHLUESSE, ANLAGE_AV_NICHT_UNTERSTUETZT } from "./anlage-av/format.ts";
import { ANLAGE_N_NICHT_UNTERSTUETZT } from "./anlage-n/anlage-n.ts";
import { ANLAGE_N_AUSSCHLUESSE } from "./anlage-n/format.ts";
import { ANLAGE_R_NICHT_UNTERSTUETZT } from "./anlage-r/anlage-r.ts";
import { ANLAGE_R_AUSSCHLUESSE } from "./anlage-r/format.ts";
import { ANMELDUNG_AUSSCHLUESSE, ANMELDUNG_NICHT_UNTERSTUETZT } from "./anmeldung/format.ts";
import { TAUSCH_AUSSCHLUESSE, TAUSCH_NICHT_UNTERSTUETZT } from "./anteilstausch/format.ts";
import { EINBRINGUNG_AUSSCHLUESSE, EINBRINGUNG_NICHT_UNTERSTUETZT } from "./einbringung/format.ts";
import { AUFGABE_AUSSCHLUESSE, AUFGABE_NICHT_UNTERSTUETZT } from "./aufgabe/format.ts";
import { AUSKUNFT_AUSSCHLUESSE, AUSKUNFT_NICHT_UNTERSTUETZT, AUSKUNFT_PRUEFT_NICHT } from "./auskunft/format.ts";
import { AUSSCHUETTUNG_AUSSCHLUESSE, AUSSCHUETTUNG_NICHT_UNTERSTUETZT } from "./ausschuettung/format.ts";
import { WECHSEL_AUSSCHLUESSE, WECHSEL_NICHT_UNTERSTUETZT } from "./beteiligungswechsel/format.ts";
import { BELEGE_NICHT_UNTERSTUETZT } from "./belege/verknuepfung.ts";
import { IMMOBILIENKAUF_AUSSCHLUESSE, IMMOBILIENKAUF_NICHT_UNTERSTUETZT, VERMIETUNG_BEIM_KAUF_AUSSCHLUESSE } from "./immobilienkauf/format.ts";
import { WEGZUG_AUSSCHLUESSE, WEGZUG_NICHT_UNTERSTUETZT } from "./wegzug/format.ts";
import { BESCHEID_NICHT_UNTERSTUETZT } from "./bescheid/bescheid.ts";
import { BUECHER_NICHT_UNTERSTUETZT } from "./buecher/format.ts";
import { EIGNUNG_NICHT_UNTERSTUETZT } from "./eignung/format.ts";
import { EST_NICHT_UNTERSTUETZT } from "./einkommensteuer/umfang.ts";
import { EIGENHEIM_AUSSCHLUESSE } from "./denkmal/format.ts";
import { AUSLAND_AUSSCHLUESSE } from "./ausland/format.ts";
import { EST_AUSSCHLUESSE } from "./einkommensteuer/format.ts";
import { DATEV_NICHT_UNTERSTUETZT } from "./datev/format.ts";
import { DATEV_LESEN_NICHT_UNTERSTUETZT } from "./datev/lesung.ts";
import { DARLEHENSVERTRAG_AUSSCHLUESSE, DARLEHEN_NICHT_UNTERSTUETZT } from "./darlehen/format.ts";
import { WANDELDARLEHEN_AUSSCHLUESSE, WANDELDARLEHEN_NICHT_UNTERSTUETZT } from "./wandeldarlehen/format.ts";
import { DARLEHENSKRISE_AUSSCHLUESSE, DARLEHENSKRISE_NICHT_UNTERSTUETZT } from "./darlehenskrise/format.ts";
import { NICHT_UNTERSTUETZT } from "./euer/euer.ts";
import { VERKAUF_AUSSCHLUESSE, VERKAUF_AUSSCHLUESSE_HOLDING, VERKAUF_AUSSCHLUESSE_PRIVAT, VERKAUF_NICHT_UNTERSTUETZT } from "./firmenverkauf/format.ts";
import { FIRMENWAGEN_LOHN_NICHT_UNTERSTUETZT, UEBERLASSUNG_AUSSCHLUESSE } from "./fahrzeug/format.ts";
import { FESTSTELLUNG_AUSSCHLUESSE, FESTSTELLUNG_NICHT_UNTERSTUETZT } from "./feststellung/format.ts";
import { unterstuetzteJahre } from "./gemeinsam/wissen.ts";
import { GEWST_AUSSCHLUESSE, GEWST_NICHT_UNTERSTUETZT } from "./gewerbesteuer/format.ts";
import { GMBH_NICHT_UNTERSTUETZT } from "./gmbh/abschluss.ts";
import { GMBH_AUSSCHLUESSE } from "./gmbh/format.ts";
import { HOLDING_NICHT_UNTERSTUETZT } from "./holding/abschluss.ts";
import { DEPOT_AUSSCHLUESSE } from "./holding/depot/format.ts";
import { AUSSCHLUESSE } from "./holding/format.ts";
import { DEPOTIMPORT_NICHT_UNTERSTUETZT } from "./depotimport/format.ts";
import { KONTO_NICHT_UNTERSTUETZT } from "./konto/abgleich.ts";
import { ABRUF_NICHT_UNTERSTUETZT } from "./konto/auszugsdatei.ts";
import { ZUGEWINN_ANTEILE_AUSSCHLUESSE, ZUGEWINN_AUSSCHLUESSE, ZUGEWINN_IMMOBILIE_AUSSCHLUESSE, ZUGEWINN_NICHT_UNTERSTUETZT, ZUGEWINN_SACHE_AUSSCHLUESSE } from "./zugewinn/format.ts";
import { IMMOBILIENVERKAUF_AUSSCHLUESSE, IMMOBILIENVERKAUF_NICHT_UNTERSTUETZT } from "./immobilienverkauf/format.ts";
import { KRYPTO_AUSSCHLUESSE, KRYPTO_NICHT_UNTERSTUETZT } from "./krypto/format.ts";
import { LIQUIDATION_AUSSCHLUESSE, LIQUIDATION_NICHT_UNTERSTUETZT } from "./liquidation/format.ts";
import { LOHNSTEUER_AUSSCHLUESSE, LOHNSTEUER_NICHT_UNTERSTUETZT } from "./lohn/anmeldung-format.ts";
import { GEHALT_AUSSCHLUESSE, KEIN_MINIJOB_AUSSCHLUESSE, LOHN_AUSSCHLUESSE, LOHN_NICHT_UNTERSTUETZT } from "./lohn/format.ts";
import { OFFENLEGUNG_AUSSCHLUESSE, OFFENLEGUNG_NICHT_UNTERSTUETZT } from "./offenlegung/format.ts";
import { RECHNUNG_NICHT_UNTERSTUETZT } from "./rechnung/pruefen.ts";
import { FIRMENANTEIL_AUSSCHLUESSE } from "./schenkung/firmenanteil-format.ts";
import { ERBFALL_AUSSCHLUESSE, ERBFALL_NICHT_UNTERSTUETZT } from "./erbfall/format.ts";
import { AUSSENPRUEFUNG_AUSSCHLUESSE, BERICHTIGUNG_AUSSCHLUESSE, PRUEFUNG_AUSSCHLUESSE, PRUEFUNG_NICHT_UNTERSTUETZT, VERFAHREN_AUSSCHLUESSE } from "./pruefung/format.ts";
import { SCHENKUNG_AUSSCHLUESSE, SCHENKUNG_NICHT_UNTERSTUETZT } from "./schenkung/format.ts";
import { FRISTEN_NICHT_UNTERSTUETZT } from "./umsatzsteuer/pflicht.ts";
import { SONDERVORAUSZAHLUNG_NICHT_UNTERSTUETZT } from "./umsatzsteuer/sondervorauszahlung.ts";
import { JAHR_AUSSCHLUESSE } from "./buchungen/format.ts";
import { JAHR_NICHT_UNTERSTUETZT } from "./umsatzsteuer/jahreserklaerung.ts";
import { USTVA_NICHT_UNTERSTUETZT } from "./umsatzsteuer/voranmeldung.ts";
import { VERMIETUNG_NICHT_UNTERSTUETZT } from "./vermietung/anlagev.ts";
import { FERIENWOHNUNG_AUSSCHLUESSE } from "./vermietung/ferienwohnung-format.ts";
import { ZIMMER_AUSSCHLUESSE } from "./vermietung/zimmer-format.ts";
import { VERMIETUNG_AUSSCHLUESSE } from "./vermietung/format.ts";
import { DARLEHEN_AUSSCHLUESSE, PAAR_AUSSCHLUESSE } from "./vermietung/objekte-format.ts";
import { VORAUS_AUSSCHLUESSE, VORAUS_NICHT_UNTERSTUETZT } from "./vorauszahlungen/format.ts";
import { VERSPAETUNG_AUSSCHLUESSE, VERSPAETUNG_NICHT_UNTERSTUETZT } from "./verspaetung/format.ts";
import { VERLUSTE_AUSSCHLUESSE, VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT, VERLUSTE_AUSSCHLUESSE_PERSON, VERLUSTE_NICHT_UNTERSTUETZT } from "./verluste/format.ts";
import { ZM_NICHT_UNTERSTUETZT } from "./umsatzsteuer/zusammenfassend.ts";
import { vergleichbareJahre } from "./vorjahr/erklaerung.ts";
import { ABSCHLUSS_AUSSCHLUESSE, ERKLAERUNG_AUSSCHLUESSE, VORJAHR_ABSCHLUSS_NICHT_UNTERSTUETZT, VORJAHR_ERKLAERUNG_NICHT_UNTERSTUETZT } from "./vorjahr/format.ts";

export interface Umfang {
  /** Name des Befehls. Hat ein Befehl zwei Einträge, steht dahinter ein Zusatz. */
  id: string;
  titel: string;
  fuerWen: string;
  jahre: readonly number[];
  /** Erkennt das Programm nicht immer selbst */
  nichtUnterstuetzt: readonly string[];
  /** Danach fragt das Programm und bricht ab */
  ausschluesse: readonly string[];
}

export const umfang = (): readonly Umfang[] => [
  {
    id: "ustva",
    titel: "Umsatzsteuer-Voranmeldung",
    fuerWen: "Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer",
    jahre: unterstuetzteJahre("umsatzsteuer"),
    nichtUnterstuetzt: USTVA_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "fristen",
    titel: "Abgabefristen der Voranmeldung, je Monat oder je Quartal",
    fuerWen: "Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer",
    jahre: unterstuetzteJahre("umsatzsteuer"),
    nichtUnterstuetzt: FRISTEN_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "sondervorauszahlung",
    titel: "Sondervorauszahlung für die Dauerfristverlängerung",
    fuerWen: "Firmen, die je Monat melden",
    jahre: unterstuetzteJahre("sondervorauszahlung"),
    nichtUnterstuetzt: SONDERVORAUSZAHLUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "zm",
    titel: "Zusammenfassende Meldung für Umsätze in andere EU-Länder",
    fuerWen: "Einzelunternehmen, Freiberufler, GbR, UG, GmbH",
    jahre: unterstuetzteJahre("zusammenfassende-meldung"),
    nichtUnterstuetzt: ZM_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "ust-jahr",
    titel: "Umsatzsteuer-Jahreserklärung mit Abgleich der Voranmeldungen",
    fuerWen: "Einzelunternehmen, Freiberufler, GbR, UG, GmbH, Kleinunternehmer",
    jahre: unterstuetzteJahre("umsatzsteuerjahr"),
    nichtUnterstuetzt: JAHR_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(JAHR_AUSSCHLUESSE),
  },
  {
    id: "euer",
    titel: "EÜR (Gewinn für das Finanzamt)",
    fuerWen: "Einzelunternehmen, Freiberufler und GbR",
    jahre: unterstuetzteJahre("euer"),
    nichtUnterstuetzt: NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "est",
    titel: "Einkommensteuer mit Soli, für Alleinstehende, Paare und Familien",
    fuerWen: "Angestellte, Selbstständige, Vermieter und Menschen mit Rente oder Pension, einzeln oder als Paar mit gemeinsamer Erklärung, mit Kindern, auch mit Kapitalerträgen, Krypto, dem privaten Verkauf einer Immobilie und Miete aus einigen anderen Staaten",
    jahre: unterstuetzteJahre("einkommensteuer"),
    nichtUnterstuetzt: EST_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(EST_AUSSCHLUESSE), ...Object.values(AUSLAND_AUSSCHLUESSE), ...Object.values(EIGENHEIM_AUSSCHLUESSE).map((t) => `Nur bei einem eigenen Denkmal oder Haus im Sanierungsgebiet: ${t}`)],
  },
  {
    id: "gewerbesteuer",
    titel: "Gewerbesteuererklärung für Einzelunternehmen und GbR, mit Freibetrag, Messbetrag und Gewerbesteuer",
    fuerWen: "Einzelunternehmen und GbR mit Gewerbe und EÜR, mit Räumen in nur einer Gemeinde",
    jahre: unterstuetzteJahre("gewerbesteuererklaerung"),
    nichtUnterstuetzt: GEWST_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(GEWST_AUSSCHLUESSE),
  },
  {
    id: "vorauszahlungen",
    titel: "Vorauszahlungen: Steuern des Jahres schätzen, zu hohe Raten erkennen und Geld zurücklegen, mit Annahmen",
    fuerWen: "Freiberufler, Einzelunternehmen, kleine GmbH und UG",
    jahre: unterstuetzteJahre("vorauszahlungen"),
    nichtUnterstuetzt: VORAUS_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(VORAUS_AUSSCHLUESSE),
  },
  {
    id: "feststellung",
    titel: "GbR und gemeinsame Vermietung: Gewinn aufteilen und Feststellungserklärung vorbereiten",
    fuerWen: "GbR mit EÜR, mit Gewerbe oder freiem Beruf, und Menschen, denen eine vermietete Wohnung gemeinsam gehört. Alle Beteiligten sind volljährige Privatpersonen in Deutschland",
    jahre: unterstuetzteJahre("feststellung"),
    nichtUnterstuetzt: FESTSTELLUNG_NICHT_UNTERSTUETZT,
    ausschluesse: ([["", "immer"], ["Mit Betrieb: ", "betrieb"], ["Freie Berufe: ", "freiberuflich"], ["Vermietung: ", "vermietung"]] as const).flatMap(([wann, art]) => Object.values(FESTSTELLUNG_AUSSCHLUESSE[art]).map((t) => `${wann}${t}`)),
  },
  {
    id: "holding",
    titel: "Jahresabschluss kleine Holding mit Körperschaft- und Gewerbesteuer, auch mit Aktien, Fonds, Anleihen und Kryptowerten",
    fuerWen: "GmbH und UG mit Beteiligungen oder Depot, mit Privatpersonen als Gesellschafter, ohne Angestellte und Umsätze",
    jahre: unterstuetzteJahre("jahresabschluss"),
    nichtUnterstuetzt: HOLDING_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(AUSSCHLUESSE), ...Object.values(DEPOT_AUSSCHLUESSE)],
  },
  {
    id: "gmbh",
    titel: "Jahresabschluss GmbH und UG mit laufendem Geschäft, mit Körperschaft- und Gewerbesteuer",
    fuerWen: "Kleine GmbH und UG, auch mit Angestellten und im Jahr der Gründung",
    jahre: unterstuetzteJahre("jahresabschluss"),
    nichtUnterstuetzt: GMBH_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(GMBH_AUSSCHLUESSE),
  },
  {
    id: "buecher",
    titel: "Journal, Kontoblatt, Saldenliste und Belegliste, mit Vorjahr und Zwischenstand zu jedem Monatsende",
    fuerWen: "UG und GmbH, deren Abschluss das Programm rechnet, auch kleine Holdings",
    jahre: unterstuetzteJahre("buecher"),
    nichtUnterstuetzt: BUECHER_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "datev",
    titel: "Buchungen für die Kanzlei als Buchungsstapel im DATEV-Format",
    fuerWen: "Alle mit einer EÜR, GmbH, UG oder kleinen Holding, deren Steuerkanzlei die Kontonummern nennt. Der Import bei DATEV ist nicht ausprobiert",
    jahre: unterstuetzteJahre("datev"),
    nichtUnterstuetzt: DATEV_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "datev-lesen",
    titel: "Buchungsstapel der Kanzlei im DATEV-Format lesen und vergleichen",
    fuerWen: "Alle, die von einer Steuerkanzlei wechseln oder ihre Buchungen nachprüfen wollen: Summen je Konto, Vergleich mit Saldenliste und eigenen Büchern, Anfangswerte",
    jahre: unterstuetzteJahre("datev"),
    nichtUnterstuetzt: DATEV_LESEN_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "offenlegung",
    titel: "Offenlegung: Bilanz, Anhang und Beschluss für das Unternehmensregister vorbereiten",
    fuerWen: "Kleine GmbH und UG, deren Abschluss das Programm gerechnet hat, auch Holdings",
    jahre: unterstuetzteJahre("offenlegung"),
    nichtUnterstuetzt: OFFENLEGUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(OFFENLEGUNG_AUSSCHLUESSE),
  },
  {
    id: "ausschuettung",
    titel: "Gewinn ausschütten: Beschluss, Kapitalertragsteuer, Steuerbescheinigung und private Folgen",
    fuerWen: "Kleine GmbH und UG, auch Holdings, mit Gesellschaftern in Deutschland, die privat oder über eine GmbH beteiligt sind",
    jahre: unterstuetzteJahre("ausschuettung"),
    nichtUnterstuetzt: AUSSCHUETTUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(AUSSCHUETTUNG_AUSSCHLUESSE),
  },
  {
    id: "bescheid",
    titel: "Steuerbescheid mit der Erklärung vergleichen, mit Ende der Einspruchsfrist",
    fuerWen: "Alle mit einem Bescheid vom Finanzamt über Einkommensteuer, Körperschaftsteuer, Soli, Umsatzsteuer oder Gewerbesteuer-Messbetrag. Die Jahre meinen das Datum des Bescheids",
    jahre: unterstuetzteJahre("bescheid"),
    nichtUnterstuetzt: BESCHEID_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "rechnung",
    titel: "E-Rechnungen lesen und prüfen (XRechnung, ZUGFeRD)",
    fuerWen: "Alle, die Rechnungen von anderen Firmen bekommen",
    jahre: unterstuetzteJahre("rechnung"),
    nichtUnterstuetzt: RECHNUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "konto",
    titel: "Kontoauszug mit den Buchungen abgleichen",
    fuerWen: "alle mit einer Buchungsdatei und Auszügen als CAMT.053, MT940, CSV, Excel oder aus einem PDF übertragen",
    jahre: unterstuetzteJahre("umsatzsteuer"),
    nichtUnterstuetzt: KONTO_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "depotimport",
    titel: "CSV von Depot, Broker oder Börse einlesen",
    fuerWen: "alle, die Käufe, Verkäufe und Erträge nicht abtippen wollen: für Anlage KAP, Krypto oder das Depot der Holding. Portfolio Performance und der Handelsverlauf von Kraken gehen direkt, andere CSV mit eigener Zuordnung der Spalten. Die Anlage KAP geht nur für deren Jahre",
    jahre: unterstuetzteJahre("wertpapiere"),
    nichtUnterstuetzt: DEPOTIMPORT_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "abruf",
    titel: "Umsätze und Belege aus Qonto und Stripe holen",
    fuerWen: "alle mit einem Konto bei Qonto oder Stripe in Euro. Nur dieser Befehl geht ins Netz",
    jahre: unterstuetzteJahre("umsatzsteuer"),
    nichtUnterstuetzt: ABRUF_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "abgabe",
    titel: "Prüfung vor der Abgabe: Schätzungen, offene Fragen und unerklärte Umsätze",
    fuerWen: "Alle, die mit einer Datei dieses Programms etwas abgeben",
    jahre: unterstuetzteJahre("abgabe"),
    nichtUnterstuetzt: ABGABE_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "belege",
    titel: "Belegablage: Belege nummerieren und mit Buchungen und Kontoumsätzen verbinden",
    fuerWen: "alle mit einer Buchungsdatei und Belegen als Dateien",
    jahre: unterstuetzteJahre("umsatzsteuer"),
    nichtUnterstuetzt: BELEGE_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
  {
    id: "anteilstausch",
    titel: "Anteilstausch: GmbH-Anteile zum Buchwert in die eigene Holding, mit Sperrfrist und jährlichem Nachweis",
    fuerWen: "Gründer, die ihre GmbH- oder UG-Anteile privat halten oder hielten, mit Holding in Deutschland",
    jahre: unterstuetzteJahre("anteilstausch"),
    nichtUnterstuetzt: TAUSCH_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(TAUSCH_AUSSCHLUESSE),
  },
  {
    id: "firmenverkauf",
    titel: "Firmenverkauf: was nach Steuern bleibt, privat oder über die Holding, mit Prüfung der Sperrfrist",
    fuerWen: "Gesellschafter einer GmbH oder UG ab 1 % und Holdings, Verkauf gegen einen festen Preis auf einmal",
    jahre: unterstuetzteJahre("firmenverkauf"),
    nichtUnterstuetzt: VERKAUF_NICHT_UNTERSTUETZT.alle,
    ausschluesse: [...Object.values(VERKAUF_AUSSCHLUESSE), ...Object.values(VERKAUF_AUSSCHLUESSE_PRIVAT), ...Object.values(VERKAUF_AUSSCHLUESSE_HOLDING)],
  },
  {
    id: "beteiligungswechsel",
    titel: "Investoren und Kapitalerhöhung: neue Anteile und was aus alten Verlusten wird",
    fuerWen: "GmbH und UG, die neue Gesellschafter aufnehmen oder Anteile verkaufen",
    jahre: unterstuetzteJahre("beteiligungswechsel"),
    nichtUnterstuetzt: WECHSEL_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(WECHSEL_AUSSCHLUESSE),
  },
  {
    id: "verluste",
    titel: "Verluste: Rücktrag in die beiden Vorjahre, Vortrag in spätere Jahre, Vergleich mit dem Verzicht und mit dem Bescheid",
    fuerWen: "Personen und Paare mit einem Verlust bei der Einkommensteuer, GmbH und UG, dazu der Gewerbeverlust",
    jahre: unterstuetzteJahre("verluste"),
    nichtUnterstuetzt: VERLUSTE_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(VERLUSTE_AUSSCHLUESSE), ...Object.values(VERLUSTE_AUSSCHLUESSE_PERSON), ...Object.values(VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT)],
  },
  {
    id: "anlage-v",
    titel: "Anlage V: Überschuss aus der Vermietung von Wohnungen, Häusern, Ferienwohnungen und einzelnen Zimmern, mit Summe für mehrere Objekte",
    fuerWen: "Menschen, denen vermietete Wohnungen oder Häuser in Deutschland oder einigen anderen Staaten privat gehören, allein oder als Ehepaar mit gemeinsamer Erklärung",
    jahre: unterstuetzteJahre("vermietung"),
    nichtUnterstuetzt: VERMIETUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [
      ...Object.values(VERMIETUNG_AUSSCHLUESSE),
      ...Object.values(FERIENWOHNUNG_AUSSCHLUESSE).map((t) => `Nur bei einer Ferienwohnung: ${t}`),
      ...Object.values(ZIMMER_AUSSCHLUESSE).map((t) => `Nur bei einem Zimmer: ${t}`),
      ...Object.values(PAAR_AUSSCHLUESSE).map((t) => `Nur bei einem Paar: ${t}`),
      ...Object.values(DARLEHEN_AUSSCHLUESSE).map((t) => `Nur bei einem Darlehen für mehrere Zwecke: ${t}`),
    ],
  },
  {
    id: "krypto",
    titel: "Krypto privat: Gewinne aus Verkäufen, Staking und Lending, mit Haltefrist und Freigrenzen",
    fuerWen: "Privatpersonen mit Wohnsitz in Deutschland",
    jahre: unterstuetzteJahre("krypto"),
    nichtUnterstuetzt: KRYPTO_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(KRYPTO_AUSSCHLUESSE),
  },
  {
    id: "auszahlungsvergleich",
    titel: "Geld aus der Firma privat nutzen: Gehalt, Ausschüttung, Rückzahlung, Darlehen und Holding im Vergleich, mit Annahmen",
    fuerWen: "Gesellschafter einer GmbH oder UG, die dort auch die Geschäfte führen",
    jahre: unterstuetzteJahre("auszahlungsvergleich"),
    nichtUnterstuetzt: AUSZAHLUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(AUSZAHLUNG_AUSSCHLUESSE),
  },
  {
    id: "immobilienverkauf",
    titel: "Immobilie privat verkaufen: Zehnjahresfrist, eigene Nutzung, Gewinn und Freigrenze",
    fuerWen: "Privatpersonen mit Haus, Wohnung oder Grundstück in Deutschland, allein oder gemeinsam mit dem Ehepartner, auch nach Schenkung, Erbschaft oder Entnahme aus dem Betrieb",
    jahre: unterstuetzteJahre("immobilienverkauf"),
    nichtUnterstuetzt: IMMOBILIENVERKAUF_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(IMMOBILIENVERKAUF_AUSSCHLUESSE),
  },
  {
    id: "zugewinn",
    titel: "Zugewinnausgleich zu Lebzeiten: Anspruch, Schenkungsteuer, angerechnete Geschenke, Zahlung mit Immobilie oder GmbH-Anteilen",
    fuerWen: "Eheleute in der deutschen Zugewinngemeinschaft, bei Wechsel in die Gütertrennung oder Scheidung",
    jahre: unterstuetzteJahre("zugewinn"),
    nichtUnterstuetzt: ZUGEWINN_NICHT_UNTERSTUETZT,
    ausschluesse: [
      ...Object.values(ZUGEWINN_AUSSCHLUESSE),
      ...Object.values(ZUGEWINN_SACHE_AUSSCHLUESSE).map((x) => `Nur bei Zahlung mit Sachen: ${x}`),
      ...Object.values(ZUGEWINN_IMMOBILIE_AUSSCHLUESSE).map((x) => `Nur bei Zahlung mit Immobilien: ${x}`),
      ...Object.values(ZUGEWINN_ANTEILE_AUSSCHLUESSE).map((x) => `Nur bei Zahlung mit GmbH-Anteilen: ${x}`),
    ],
  },
  {
    id: "aktienvergleich",
    titel: "Aktien, Aktien- und Mischfonds oder Bitcoin privat oder in der Holding: Vergleich über mehrere Jahre, mit Annahmen",
    fuerWen: "Privatpersonen mit eigener Holding-GmbH oder dem Plan dazu",
    jahre: unterstuetzteJahre("aktienvergleich"),
    nichtUnterstuetzt: [...AKTIEN_NICHT_UNTERSTUETZT, ...ANLAGE_NICHT_UNTERSTUETZT],
    ausschluesse: [
      ...Object.values(AKTIEN_DEUTSCH_AUSSCHLUESSE).map((x) => `Nur bei deutschen Aktien: ${x}`),
      ...Object.values(AKTIEN_IMMER_AUSSCHLUESSE),
      `Nur bei ausländischen Aktien: ${ANLAGE_AUSSCHLUESSE["auslaendische-aktien"].besondereGesellschaft}`,
      `Nur bei Fonds: ${ANLAGE_AUSSCHLUESSE.aktienfonds.besondererFonds}`,
      `Nur bei Bitcoin: ${ANLAGE_AUSSCHLUESSE.bitcoin.andereKryptovorgaenge}`,
    ],
  },
  {
    id: "projektvergleich",
    titel: "Neues Projekt: selbstständig, eigene UG oder GmbH, Firma unter der Holding oder vorhandene GmbH im Vergleich, mit Annahmen",
    fuerWen: "Einzelne Personen, auch mit Job und gemeinsamer Steuererklärung, die ein neues Projekt allein starten",
    jahre: unterstuetzteJahre("projektvergleich"),
    nichtUnterstuetzt: PROJEKT_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(PROJEKT_AUSSCHLUESSE), ...Object.values(VORHANDENE_AUSSCHLUESSE).map((x) => `Nur bei einer vorhandenen GmbH oder UG: ${x}`)],
  },
  {
    id: "immobilienvergleich",
    titel: "Vermietete Immobilie privat, in der Holding oder in einer eigenen GmbH: Vergleich bis zum Verkauf, mit Annahmen",
    fuerWen: "Einzelne Privatpersonen vor dem Kauf einer Wohnung oder eines Wohnhauses in Deutschland",
    jahre: unterstuetzteJahre("immobilienvergleich"),
    nichtUnterstuetzt: IMMOBILIEN_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(IMMOBILIEN_AUSSCHLUESSE),
  },
  {
    id: "ferienwohnungsvergleich",
    titel: "Ferienwohnung privat, in einer GbR, einer UG oder GmbH: Vergleich bis zum Verkauf mit Kippgrenze, mit Annahmen",
    fuerWen: "Privatpersonen mit einer ganzen Ferienwohnung in Deutschland, vor dem Kauf oder wenn sie ihnen schon gehört",
    jahre: unterstuetzteJahre("ferienwohnungsvergleich"),
    nichtUnterstuetzt: FEWO_VERGLEICH_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(FEWO_VERGLEICH_AUSSCHLUESSE),
  },
  {
    id: "altersvorsorgedepot",
    titel: "Altersvorsorgedepot: Zulagen, Steuervorteil und Vergleich mit einem normalen Depot, mit Annahmen",
    fuerWen: "Privatpersonen mit Anspruch auf die Förderung und einem neuen Vertrag ab 2027",
    jahre: unterstuetzteJahre("altersvorsorgedepot"),
    nichtUnterstuetzt: ALTERSVORSORGE_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ALTERSVORSORGE_AUSSCHLUESSE),
  },
  {
    id: "anlage-n",
    titel: "Anlage N: Lohn und Werbungskosten, mit Vergleich zum Pauschbetrag",
    fuerWen: "Angestellte mit Lohnsteuerbescheinigung, auch mit Pension oder Betriebsrente vom früheren Arbeitgeber",
    jahre: unterstuetzteJahre("anlage-n"),
    nichtUnterstuetzt: ANLAGE_N_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ANLAGE_N_AUSSCHLUESSE),
  },
  {
    id: "anlage-r",
    titel: "Anlage R: steuerpflichtiger Teil der Rente, nach Jahr des Beginns und mit Rentenerhöhungen",
    fuerWen: "Menschen mit gesetzlicher Rente, Rente aus einem Versorgungswerk oder Basisrente (Rürup) in Deutschland",
    jahre: unterstuetzteJahre("rente"),
    nichtUnterstuetzt: ANLAGE_R_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ANLAGE_R_AUSSCHLUESSE),
  },
  {
    id: "anlage-av",
    titel: "Anlage AV: Riester und Altersvorsorgedepot, Zulagen und Abzug bei der Steuer, mit Vergleich",
    fuerWen: "Privatpersonen und Paare mit eigenem oder mittelbarem Anspruch auf die Zulage, auch mit Kindern",
    jahre: unterstuetzteJahre("anlage-av"),
    nichtUnterstuetzt: ANLAGE_AV_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ANLAGE_AV_AUSSCHLUESSE),
  },
  {
    id: "anlage-kap",
    titel: "Anlage KAP: Zinsen, Dividenden und Aktien, mit Verlusten, ausländischer Steuer, 25 % Steuer und Kirchensteuer, Anlage KAP-INV für Fonds und ETFs im ausländischen Depot",
    fuerWen: "Privatpersonen mit und ohne Kirchensteuer, mit Konten oder Depots im In- und Ausland",
    jahre: unterstuetzteJahre("anlage-kap"),
    nichtUnterstuetzt: ANLAGE_KAP_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(ANLAGE_KAP_AUSSCHLUESSE), ...Object.values(ANLAGE_KAP_INV_AUSSCHLUESSE).map((t) => `Fonds im ausländischen Depot: ${t}`)],
  },
  {
    id: "schenkung",
    titel: "Schenkung- und Erbschaftsteuer mit Freibetrag, Zehnjahresregel, Immobilien, Nießbrauch, GmbH-Anteil, Hausrat, Pflege, Zugewinnausgleich, Hinterbliebenenrente, Steuer im Ausland und Anzeige an das Finanzamt",
    fuerWen: "Privatpersonen, die Geld, Wertpapiere, Gegenstände, eine Immobilie oder einen Anteil an einer GmbH oder UG geschenkt bekommen oder erben",
    jahre: unterstuetzteJahre("schenkung"),
    nichtUnterstuetzt: SCHENKUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(SCHENKUNG_AUSSCHLUESSE), ...Object.values(FIRMENANTEIL_AUSSCHLUESSE).map((t) => `Firmenanteil: ${t}`)],
  },
  {
    id: "darlehen",
    titel: "Darlehen in der Familie und zwischen GmbH oder UG und Gesellschafter: Tilgungsplan, Zinsen, Steuer und Fremdvergleich",
    fuerWen: "Privatpersonen, die einander Geld leihen, und Gesellschafter einer GmbH oder UG",
    jahre: unterstuetzteJahre("darlehen"),
    nichtUnterstuetzt: DARLEHEN_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(DARLEHENSVERTRAG_AUSSCHLUESSE),
  },
  {
    id: "darlehenskrise",
    titel: "Darlehen an die eigene GmbH oder UG in der Krise: Verzicht auf Darlehen oder Zinsen, Rangrücktritt und Ausfall, Folgen für Firma und Geldgeber",
    fuerWen: "Gesellschafter, Familie oder Holding, die einer GmbH oder UG Geld geliehen haben. Das Jahr meint den Tag von Verzicht, Rangrücktritt oder Ausfall",
    jahre: unterstuetzteJahre("darlehenskrise"),
    nichtUnterstuetzt: DARLEHENSKRISE_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(DARLEHENSKRISE_AUSSCHLUESSE),
  },
  {
    id: "wandeldarlehen",
    titel: "Wandeldarlehen und SAFE aus Sicht des Geldgebers: Umwandlung in Anteile, Verkauf und Ausfall",
    fuerWen: "Privatperson oder Holding, die einer jungen GmbH oder UG Geld gegeben hat, das zu Anteilen werden soll. Das Jahr meint den Tag von Umwandlung, Verkauf oder Ausfall",
    jahre: unterstuetzteJahre("wandeldarlehen"),
    nichtUnterstuetzt: WANDELDARLEHEN_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(WANDELDARLEHEN_AUSSCHLUESSE),
  },
  {
    id: "finanzierungsvergleich",
    titel: "Geld von den Eltern für die eigene Holding: Darlehen oder Schenkung, an das Kind oder direkt an die Holding, im Vergleich",
    fuerWen: "Eltern und ein erwachsenes Kind, dem die Holding (GmbH oder UG) allein gehört. Das Jahr meint die Auszahlung",
    jahre: unterstuetzteJahre("finanzierungsvergleich"),
    nichtUnterstuetzt: FINANZIERUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(FINANZIERUNG_AUSSCHLUESSE),
  },
  {
    id: "hausuebertragung",
    titel: "Haus oder Wohnung der Eltern: an das Kind oder in dessen Firma übertragen, geschenkt oder verkauft, im Vergleich",
    fuerWen: "Eltern und ein erwachsenes Kind, dem die Firma (GmbH oder UG) allein gehört. Das Jahr meint die Übertragung",
    jahre: unterstuetzteJahre("hausuebertragung"),
    nichtUnterstuetzt: HAUS_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(HAUS_AUSSCHLUESSE),
  },
  {
    id: "verspaetet",
    titel: "Zu spät dran: Verspätungszuschlag, Säumniszuschlag, Zinsen, Schätzung und Ordnungsgeld, mit Fristen und Vorlagen",
    fuerWen: "Alle, die eine Frist beim Finanzamt verpasst haben, und GmbH oder UG mit verspäteter Offenlegung. Die Jahre meinen das Steuerjahr",
    jahre: unterstuetzteJahre("verspaetung"),
    nichtUnterstuetzt: VERSPAETUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(VERSPAETUNG_AUSSCHLUESSE),
  },
  {
    id: "auskunft",
    titel: "Verbindliche Auskunft vor einem großen Schritt: Voraussetzungen, Gebühr und Vorlage für den Antrag",
    fuerWen: "Privatpersonen, Selbständige, GmbH und UG, für die in Deutschland ein Finanzamt zuständig ist",
    jahre: unterstuetzteJahre("auskunft"),
    nichtUnterstuetzt: [...AUSKUNFT_PRUEFT_NICHT, ...AUSKUNFT_NICHT_UNTERSTUETZT],
    ausschluesse: Object.values(AUSKUNFT_AUSSCHLUESSE).map(([frage]) => frage),
  },
  {
    id: "anmeldung",
    titel: "Anmeldung beim Finanzamt: Fragebogen zur steuerlichen Erfassung und USt-IdNr.",
    fuerWen: "Wer allein als Einzelunternehmen oder freiberuflich anfängt oder eine GmbH oder UG mit Geld gründet",
    jahre: unterstuetzteJahre("anmeldung"),
    nichtUnterstuetzt: ANMELDUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ANMELDUNG_AUSSCHLUESSE).map(([frage]) => frage),
  },
  {
    id: "aufgabe",
    titel: "Selbständigkeit beenden: letzter Gewinn, Übergang, Gewinn aus der Aufgabe, Abmeldungen und Fristen",
    fuerWen: "Einzelunternehmen und Freiberufler mit EÜR, die ihren einzigen Betrieb ganz aufgeben und in einem Jahr auflösen",
    jahre: unterstuetzteJahre("aufgabe"),
    nichtUnterstuetzt: AUFGABE_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(AUFGABE_AUSSCHLUESSE).map(([frage]) => frage),
  },
  {
    id: "einbringung",
    titel: "Vom Einzelunternehmen in die GmbH: einbringen, einzelne Dinge übertragen oder neu anfangen, mit Steuer, Sperrfrist und Schritten",
    fuerWen: "Einzelunternehmen und Freiberufler, denen Betrieb und GmbH allein gehören. Bei einer UG nur einzelne Dinge und Neuanfang",
    jahre: unterstuetzteJahre("einbringung"),
    nichtUnterstuetzt: EINBRINGUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(EINBRINGUNG_AUSSCHLUESSE),
  },
  {
    id: "liquidation",
    titel: "Auflösung einer GmbH oder UG: Liquidation mit Terminen, Bilanzen, Steuern und Verteilung",
    fuerWen: "Kleine GmbHs und UGs, die ihre Schulden voll bezahlen können und nach höchstens drei Jahren alles in Geld verteilen",
    jahre: unterstuetzteJahre("liquidation"),
    nichtUnterstuetzt: LIQUIDATION_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(LIQUIDATION_AUSSCHLUESSE),
  },
  {
    id: "erbfall",
    titel: "Erbfall: Was ist wann zu tun? Liste mit Fristen, von der Ausschlagung bis zur letzten Steuererklärung",
    fuerWen: "Erwachsene, die nach deutschem Recht erben oder erben könnten",
    jahre: unterstuetzteJahre("erbfall"),
    nichtUnterstuetzt: ERBFALL_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ERBFALL_AUSSCHLUESSE),
  },
  {
    id: "lohn",
    titel: "Lohn vorbereiten: Geschäftsführergehalt, Minijob und erste Anstellung, mit Liste aller Schritte",
    fuerWen: "Einzelunternehmen, Freiberufler, GmbH und UG, die das erste Mal Lohn zahlen",
    jahre: unterstuetzteJahre("lohn"),
    nichtUnterstuetzt: LOHN_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(LOHN_AUSSCHLUESSE), ...Object.values(KEIN_MINIJOB_AUSSCHLUESSE).map((t) => `Nur bei Anstellung und Geschäftsführung: ${t}`), ...Object.values(GEHALT_AUSSCHLUESSE)],
  },
  {
    id: "firmenwagen",
    titel: "Firmenwagen der UG oder GmbH: private Nutzung für Lohn und Umsatzsteuer, je Monat nach der 1-%-Regel",
    fuerWen: "GmbH und UG, die einer angestellten Person ein Auto auch privat überlassen, auch in der Geschäftsführung",
    jahre: unterstuetzteJahre("fahrzeug"),
    nichtUnterstuetzt: FIRMENWAGEN_LOHN_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(UEBERLASSUNG_AUSSCHLUESSE),
  },
  {
    id: "lohnsteuer",
    titel: "Lohnsteuer-Anmeldung aus den Summen eines Lohnprogramms, mit Zeitraum und Frist",
    fuerWen: "Arbeitgeber mit einem Lohnprogramm oder Lohnbüro",
    jahre: unterstuetzteJahre("lohnsteuer"),
    nichtUnterstuetzt: LOHNSTEUER_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(LOHNSTEUER_AUSSCHLUESSE),
  },
  {
    id: "vorjahr",
    titel: "Abschluss des Vorjahres übernehmen, mit Fundstelle je Wert",
    fuerWen: "GmbH, UG und Holding, die vorher mit einer anderen Software oder Kanzlei gearbeitet haben. Genannt ist das neue Jahr",
    jahre: unterstuetzteJahre("vorjahr"),
    nichtUnterstuetzt: VORJAHR_ABSCHLUSS_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ABSCHLUSS_AUSSCHLUESSE),
  },
  {
    id: "vorjahr-vergleich",
    titel: "Steuererklärung des Vorjahres Zeile für Zeile mit dem neuen Jahr vergleichen",
    fuerWen: "Selbständige, Angestellte, Vermieter und Anleger mit Anlage EÜR, V, N oder KAP. Genannt ist das neue Jahr",
    jahre: vergleichbareJahre(),
    nichtUnterstuetzt: VORJAHR_ERKLAERUNG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(ERKLAERUNG_AUSSCHLUESSE),
  },
  {
    id: "uebersicht",
    titel: "Übersicht aller Fristen für Person, Betrieb und Gesellschaften, mit Stand je Jahr und Kalenderdatei",
    fuerWen: "Alle, die für sich, ein Einzelunternehmen und kleine GmbHs oder UGs mehrere Fristen im Blick behalten wollen",
    jahre: unterstuetzteJahre("uebersicht"),
    nichtUnterstuetzt: AKTE_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(AKTE_AUSSCHLUESSE),
  },
  {
    id: "gesamtbild",
    titel: "Gesamtbild eines Jahres: alle Pflichten von Person, Betrieben und Firmen mit Frist und Anleitung, und wo sich zwei Dinge berühren",
    fuerWen: "Alle, bei denen mehreres zusammenkommt, z. B. Job, eigener Betrieb, Holding und weitere GmbHs oder UGs",
    jahre: unterstuetzteJahre("gesamtbild"),
    nichtUnterstuetzt: GESAMTBILD_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(AKTE_AUSSCHLUESSE),
  },
  {
    id: "pruefung",
    titel: "Nachfragen und Prüfungen des Finanzamts: Steuerordner prüfen, abgegebene Stände festhalten, Buchungen exportieren, Aufbewahrung, Fristen und Vorlagen",
    fuerWen: "Selbständige, GmbH, UG und Privatpersonen mit Post vom Finanzamt. Das Jahr meint den Stand der Regeln, nicht das Steuerjahr",
    jahre: unterstuetzteJahre("pruefung"),
    nichtUnterstuetzt: PRUEFUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [PRUEFUNG_AUSSCHLUESSE, AUSSENPRUEFUNG_AUSSCHLUESSE, BERICHTIGUNG_AUSSCHLUESSE, VERFAHREN_AUSSCHLUESSE].flatMap((a) => Object.values(a)),
  },
  {
    id: "wegzug",
    titel: "Umzug ins Ausland mit Anteilen an einer GmbH: Wegzugsteuer, Raten, Rückkehr und Ort der Geschäftsleitung",
    fuerWen: "Privatpersonen, denen mindestens 1 % einer GmbH, UG oder AG gehört oder in den letzten fünf Jahren gehört hat, auch über die eigene Holding",
    jahre: unterstuetzteJahre("wegzug"),
    nichtUnterstuetzt: WEGZUG_NICHT_UNTERSTUETZT,
    ausschluesse: Object.values(WEGZUG_AUSSCHLUESSE),
  },
  {
    id: "immobilienkauf",
    titel: "Haus oder Wohnung kaufen: Grunderwerbsteuer, Nebenkosten, Kreditplan und Ergebnis der Vermietung je Jahr",
    fuerWen: "Privatpersonen, die ein fertiges Haus oder eine Wohnung in Deutschland kaufen, zum Selbstbewohnen, Vermieten oder beides. Das Jahr meint den Kaufvertrag",
    jahre: unterstuetzteJahre("immobilienkauf"),
    nichtUnterstuetzt: IMMOBILIENKAUF_NICHT_UNTERSTUETZT,
    ausschluesse: [...Object.values(IMMOBILIENKAUF_AUSSCHLUESSE), ...Object.values(VERMIETUNG_BEIM_KAUF_AUSSCHLUESSE)],
  },
  {
    id: "eignung",
    titel: "Selbst machen oder prüfen lassen: Fragebogen und Unterlagen für eine einmalige Prüfung",
    fuerWen: "Alle, die vor der Arbeit wissen wollen, ob ihr Fall hier geht",
    jahre: unterstuetzteJahre("fristen"),
    nichtUnterstuetzt: EIGNUNG_NICHT_UNTERSTUETZT,
    ausschluesse: [],
  },
];

/** Die gewählten Themen in der Reihenfolge von `alle`. Ein unbekanntes bricht ab. */
export function waehleThemen(alle: readonly Umfang[], gewaehlt: readonly string[]): readonly Umfang[] {
  const unbekannt = gewaehlt.filter((id) => !alle.some((u) => u.id === id));
  if (unbekannt.length > 0) throw new SteuernFehler(`Das Thema „${unbekannt.join("“, „")}“ gibt es nicht. Möglich: ${alle.map((u) => u.id).join(", ")}.`);
  return alle.filter((u) => gewaehlt.includes(u.id));
}

/** Ganze Fälle, für die es keinen Befehl gibt */
export const OHNE_BEFEHL: readonly string[] = [
  "Einkommensteuer mit Rente aus privater Versicherung, Riester, Pensionskasse oder Direktversicherung, Lohn aus dem Ausland oder Umzug ins Ausland im selben Jahr, und die Lohnabrechnung für Beschäftigte",
  "Bilanz für Einzelunternehmen, Vereine und mittelgroße oder große Gesellschaften",
  "KG, GmbH & Co. KG, OHG, Partnerschaftsgesellschaft und Erbengemeinschaft",
];

export const NIE_ENTHALTEN: readonly string[] = [
  ...OHNE_BEFEHL,
  "Versand an das Finanzamt, auch der Antrag auf Dauerfristverlängerung und die E-Bilanz. Die E-Bilanz-Datei ist ein Entwurf",
  "Eintragen in „Mein ELSTER“. Nur bei der Umsatzsteuer-Voranmeldung kann ein KI-Programm mit Browser die Werte eintragen, mit dem echten Formular ist das nicht ausprobiert. Anmelden, prüfen und absenden tust du",
];
