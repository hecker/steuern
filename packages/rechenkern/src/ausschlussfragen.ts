/**
 * Alle Ausschlussfragen der Eingabedateien, je Seite in docs. „pnpm wissen“ macht daraus die Tabellen dort.
 * So stehen Feldname und Frage nur einmal da: im Format, das auch der Rechenkern liest.
 */
import { AKTE_AUSSCHLUESSE } from "./akte/format.ts";
import { AKTIEN_DEUTSCH_AUSSCHLUESSE, AKTIEN_IMMER_AUSSCHLUESSE, ANLAGE_AUSSCHLUESSE } from "./aktienvergleich/format.ts";
import { ALTERSVORSORGE_AUSSCHLUESSE } from "./altersvorsorgedepot/format.ts";
import { ANLAGE_AV_AUSSCHLUESSE } from "./anlage-av/format.ts";
import { ANLAGE_KAP_INV_AUSSCHLUESSE } from "./anlage-kap/fonds-format.ts";
import { ANLAGE_KAP_AUSSCHLUESSE } from "./anlage-kap/format.ts";
import { ANLAGE_N_AUSSCHLUESSE } from "./anlage-n/format.ts";
import { ANLAGE_R_AUSSCHLUESSE } from "./anlage-r/format.ts";
import { ANMELDUNG_AUSSCHLUESSE } from "./anmeldung/format.ts";
import { TAUSCH_AUSSCHLUESSE } from "./anteilstausch/format.ts";
import { AUFGABE_AUSSCHLUESSE } from "./aufgabe/format.ts";
import { ARBEITSZIMMER_AUSSCHLUESSE, ARBEITSZIMMER_KOSTEN_AUSSCHLUESSE } from "./arbeitszimmer/format.ts";
import { AUSKUNFT_AUSSCHLUESSE } from "./auskunft/format.ts";
import { AUSLAND_AUSSCHLUESSE } from "./ausland/format.ts";
import { AUSSCHUETTUNG_AUSSCHLUESSE } from "./ausschuettung/format.ts";
import { AUSZAHLUNG_AUSSCHLUESSE } from "./auszahlungsvergleich/format.ts";
import { WECHSEL_AUSSCHLUESSE } from "./beteiligungswechsel/format.ts";
import { JAHR_AUSSCHLUESSE } from "./buchungen/format.ts";
import { DARLEHENSVERTRAG_AUSSCHLUESSE } from "./darlehen/format.ts";
import { DARLEHENSKRISE_AUSSCHLUESSE } from "./darlehenskrise/format.ts";
import { WANDELDARLEHEN_AUSSCHLUESSE } from "./wandeldarlehen/format.ts";
import { EIGENHEIM_AUSSCHLUESSE } from "./denkmal/format.ts";
import { EST_AUSSCHLUESSE, PARTEISPENDEN_AUSSCHLUESSE } from "./einkommensteuer/format.ts";
import { ERBFALL_AUSSCHLUESSE } from "./erbfall/format.ts";
import { UEBERLASSUNG_AUSSCHLUESSE } from "./fahrzeug/format.ts";
import { FESTSTELLUNG_AUSSCHLUESSE } from "./feststellung/format.ts";
import { FINANZIERUNG_AUSSCHLUESSE } from "./finanzierungsvergleich/format.ts";
import { VERKAUF_AUSSCHLUESSE, VERKAUF_AUSSCHLUESSE_HOLDING, VERKAUF_AUSSCHLUESSE_PRIVAT } from "./firmenverkauf/format.ts";
import { GEWST_AUSSCHLUESSE } from "./gewerbesteuer/format.ts";
import { GMBH_AUSSCHLUESSE } from "./gmbh/format.ts";
import { DEPOT_AUSSCHLUESSE } from "./holding/depot/format.ts";
import { AUSSCHLUESSE } from "./holding/format.ts";
import { IMMOBILIENKAUF_AUSSCHLUESSE, VERMIETUNG_BEIM_KAUF_AUSSCHLUESSE } from "./immobilienkauf/format.ts";
import { FEWO_VERGLEICH_AUSSCHLUESSE } from "./ferienwohnungsvergleich/format.ts";
import { HAUS_AUSSCHLUESSE } from "./hausuebertragung/format.ts";
import { PROJEKT_AUSSCHLUESSE, VORHANDENE_AUSSCHLUESSE } from "./projektvergleich/format.ts";
import { IMMOBILIEN_AUSSCHLUESSE, KUERZUNG_FRAGEN } from "./immobilienvergleich/format.ts";
import { IMMOBILIENVERKAUF_AUSSCHLUESSE } from "./immobilienverkauf/format.ts";
import { KRYPTO_AUSSCHLUESSE } from "./krypto/format.ts";
import { LIQUIDATION_AUSSCHLUESSE } from "./liquidation/format.ts";
import { LOHNSTEUER_AUSSCHLUESSE } from "./lohn/anmeldung-format.ts";
import { GEHALT_AUSSCHLUESSE, KEIN_MINIJOB_AUSSCHLUESSE, LOHN_AUSSCHLUESSE } from "./lohn/format.ts";
import { OFFENLEGUNG_AUSSCHLUESSE } from "./offenlegung/format.ts";
import { AUSSENPRUEFUNG_AUSSCHLUESSE, BERICHTIGUNG_AUSSCHLUESSE, PRUEFUNG_AUSSCHLUESSE, VERFAHREN_AUSSCHLUESSE } from "./pruefung/format.ts";
import { FIRMENANTEIL_AUSSCHLUESSE } from "./schenkung/firmenanteil-format.ts";
import { SCHENKUNG_AUSSCHLUESSE } from "./schenkung/format.ts";
import { FERIENWOHNUNG_AUSSCHLUESSE } from "./vermietung/ferienwohnung-format.ts";
import { VERLUSTE_AUSSCHLUESSE, VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT, VERLUSTE_AUSSCHLUESSE_PERSON } from "./verluste/format.ts";
import { VERMIETUNG_AUSSCHLUESSE } from "./vermietung/format.ts";
import { ZIMMER_AUSSCHLUESSE } from "./vermietung/zimmer-format.ts";
import { DARLEHEN_AUSSCHLUESSE, PAAR_AUSSCHLUESSE } from "./vermietung/objekte-format.ts";
import { VERSPAETUNG_AUSSCHLUESSE } from "./verspaetung/format.ts";
import { VORAUS_AUSSCHLUESSE } from "./vorauszahlungen/format.ts";
import { ABSCHLUSS_AUSSCHLUESSE, ERKLAERUNG_AUSSCHLUESSE } from "./vorjahr/format.ts";
import { WEGZUG_AUSSCHLUESSE } from "./wegzug/format.ts";
import { EINBRINGUNG_AUSSCHLUESSE } from "./einbringung/format.ts";
import { ZUGEWINN_ANTEILE_AUSSCHLUESSE, ZUGEWINN_AUSSCHLUESSE, ZUGEWINN_IMMOBILIE_AUSSCHLUESSE, ZUGEWINN_SACHE_AUSSCHLUESSE } from "./zugewinn/format.ts";

/** Ein Paar besteht aus der Frage und dem Grund für den Abbruch. */
export type Fragen = Readonly<Record<string, string | readonly [frage: string, grund: string]>>;
export interface Fragentabelle {
  /** Wo die Fragen stehen, und wann. null: unter „ausschluss“, immer */
  wo: string | null;
  fragen: Fragen;
}

const immer = (fragen: Fragen): Fragentabelle => ({ wo: null, fragen });
const nur = (wo: string, fragen: Fragen): Fragentabelle => ({ wo, fragen });

/** Name der Seite in docs, ohne „.md“ */
export const AUSSCHLUSSFRAGEN: Readonly<Record<string, readonly Fragentabelle[]>> = {
  abschlussdatei: [immer(GMBH_AUSSCHLUESSE)],
  aktendatei: [immer(AKTE_AUSSCHLUESSE)],
  aktienvergleichsdatei: [
    immer(AKTIEN_IMMER_AUSSCHLUESSE), nur("Dazu bei `aktien`, also bei deutschen Aktien", AKTIEN_DEUTSCH_AUSSCHLUESSE), nur("Dazu bei `auslaendische-aktien`", ANLAGE_AUSSCHLUESSE["auslaendische-aktien"]),
    nur("Dazu bei `aktienfonds` und `mischfonds`", ANLAGE_AUSSCHLUESSE.aktienfonds), nur("Dazu bei `bitcoin`", ANLAGE_AUSSCHLUESSE.bitcoin),
  ],
  altersvorsorgedatei: [immer(ALTERSVORSORGE_AUSSCHLUESSE)],
  "anlage-av-datei": [immer(ANLAGE_AV_AUSSCHLUESSE)],
  "anlage-kap-datei": [immer(ANLAGE_KAP_AUSSCHLUESSE), nur("Unter `fondsAusschluss`, nur bei Fonds im ausländischen Depot", ANLAGE_KAP_INV_AUSSCHLUESSE)],
  "anlage-n-datei": [immer(ANLAGE_N_AUSSCHLUESSE)],
  "anlage-r-datei": [immer(ANLAGE_R_AUSSCHLUESSE)],
  anmeldungsdatei: [immer(ANMELDUNG_AUSSCHLUESSE)],
  anteilstauschdatei: [immer(TAUSCH_AUSSCHLUESSE)],
  aufgabedatei: [immer(AUFGABE_AUSSCHLUESSE)],
  auskunftsdatei: [immer(AUSKUNFT_AUSSCHLUESSE)],
  auslandsdatei: [immer(AUSLAND_AUSSCHLUESSE)],
  ausschuettungsdatei: [immer(AUSSCHUETTUNG_AUSSCHLUESSE)],
  auszahlungsvergleichsdatei: [immer(AUSZAHLUNG_AUSSCHLUESSE)],
  beteiligungsdatei: [immer(WECHSEL_AUSSCHLUESSE)],
  buchungsdatei: [nur("Unter `trifftZu`, für die Umsatzsteuer-Jahreserklärung", JAHR_AUSSCHLUESSE), nur("Je Firmenwagen unter `ueberlassung`, im Abschnitt `ausschluss`", UEBERLASSUNG_AUSSCHLUESSE), nur("Unter `arbeitszimmer`, im Abschnitt `ausschluss`", ARBEITSZIMMER_AUSSCHLUESSE), nur("Dazu unter `arbeitszimmer` bei `kosten`", ARBEITSZIMMER_KOSTEN_AUSSCHLUESSE)],
  darlehensdatei: [immer(DARLEHENSVERTRAG_AUSSCHLUESSE)],
  einbringungsdatei: [immer(EINBRINGUNG_AUSSCHLUESSE)],
  darlehenskrisedatei: [immer(DARLEHENSKRISE_AUSSCHLUESSE)],
  wandeldarlehensdatei: [immer(WANDELDARLEHEN_AUSSCHLUESSE)],
  einkommensteuerdatei: [immer(EST_AUSSCHLUESSE), nur("Im Abschnitt `parteispenden`, nur bei Zahlungen an Parteien oder Wählervereinigungen", PARTEISPENDEN_AUSSCHLUESSE), nur("Je Haus unter `denkmal`", EIGENHEIM_AUSSCHLUESSE)],
  erbfalldatei: [immer(ERBFALL_AUSSCHLUESSE)],
  ferienwohnungsvergleichsdatei: [immer(FEWO_VERGLEICH_AUSSCHLUESSE), nur("Unter `kuerzung`. Ein `true` bricht hier nicht ab, es heißt: keine erweiterte Kürzung", KUERZUNG_FRAGEN)],
  feststellungsdatei: [
    immer(FESTSTELLUNG_AUSSCHLUESSE.immer), nur("Dazu bei `freiberuflich` und `gewerblich`", FESTSTELLUNG_AUSSCHLUESSE.betrieb),
    nur("Dazu bei `freiberuflich`", FESTSTELLUNG_AUSSCHLUESSE.freiberuflich), nur("Dazu bei `vermietung`", FESTSTELLUNG_AUSSCHLUESSE.vermietung),
  ],
  finanzierungsvergleichsdatei: [immer(FINANZIERUNG_AUSSCHLUESSE)],
  hausuebertragungsdatei: [immer(HAUS_AUSSCHLUESSE)],
  gewerbesteuerdatei: [immer(GEWST_AUSSCHLUESSE)],
  holdingdatei: [immer(AUSSCHLUESSE), nur("Unter `angaben` im `depot`", DEPOT_AUSSCHLUESSE)],
  immobilienkaufdatei: [immer(IMMOBILIENKAUF_AUSSCHLUESSE), nur("Bei der Vermietung", VERMIETUNG_BEIM_KAUF_AUSSCHLUESSE)],
  projektvergleichsdatei: [immer(PROJEKT_AUSSCHLUESSE), nur("Dazu unter `vorhandeneGmbh`", VORHANDENE_AUSSCHLUESSE)],
  immobilienvergleichsdatei: [immer(IMMOBILIEN_AUSSCHLUESSE), nur("Unter `kuerzung` in `holding` und `eigeneGmbh`. Ein `true` bricht hier nicht ab, es heißt: keine erweiterte Kürzung", KUERZUNG_FRAGEN)],
  immobilienverkaufsdatei: [immer(IMMOBILIENVERKAUF_AUSSCHLUESSE)],
  kryptodatei: [immer(KRYPTO_AUSSCHLUESSE)],
  liquidationsdatei: [immer(LIQUIDATION_AUSSCHLUESSE)],
  lohndatei: [immer(LOHN_AUSSCHLUESSE), nur("Dazu bei `angestellt` und `geschaeftsfuehrung`", KEIN_MINIJOB_AUSSCHLUESSE), nur("Dazu bei `geschaeftsfuehrung`", GEHALT_AUSSCHLUESSE)],
  lohnsteuerdatei: [immer(LOHNSTEUER_AUSSCHLUESSE)],
  offenlegungsdatei: [immer(OFFENLEGUNG_AUSSCHLUESSE)],
  pruefungsdatei: [
    nur("Im Kopf", PRUEFUNG_AUSSCHLUESSE), nur("Unter `aussenpruefung`", AUSSENPRUEFUNG_AUSSCHLUESSE),
    nur("Unter `berichtigung`", BERICHTIGUNG_AUSSCHLUESSE), nur("Unter `verfahren`", VERFAHREN_AUSSCHLUESSE),
  ],
  schenkungsdatei: [immer(SCHENKUNG_AUSSCHLUESSE), nur("Unter `firmenanteil`", FIRMENANTEIL_AUSSCHLUESSE)],
  verkaufsdatei: [immer(VERKAUF_AUSSCHLUESSE), nur("Dazu bei `privat`", VERKAUF_AUSSCHLUESSE_PRIVAT), nur("Dazu bei `holding`", VERKAUF_AUSSCHLUESSE_HOLDING)],
  verlustedatei: [immer(VERLUSTE_AUSSCHLUESSE), nur("Dazu bei `person`", VERLUSTE_AUSSCHLUESSE_PERSON), nur("Dazu bei `gesellschaft`", VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT)],
  vermietungsdatei: [immer(VERMIETUNG_AUSSCHLUESSE), nur("Unter `ferienwohnung`, im Abschnitt `ausschluss`", FERIENWOHNUNG_AUSSCHLUESSE), nur("Unter `zimmer`, im Abschnitt `ausschluss`. Steht `ferienwohnung` in der Datei, entfallen die letzten drei", ZIMMER_AUSSCHLUESSE), nur("Unter `paar`, nur bei zwei Namen", PAAR_AUSSCHLUESSE), nur("Je Eintrag unter `darlehen`", DARLEHEN_AUSSCHLUESSE)],
  verspaetungsdatei: [immer(VERSPAETUNG_AUSSCHLUESSE)],
  vorauszahlungsdatei: [immer(VORAUS_AUSSCHLUESSE)],
  vorjahrdatei: [nur("Bei `abschluss`", ABSCHLUSS_AUSSCHLUESSE), nur("Bei `erklaerung`", ERKLAERUNG_AUSSCHLUESSE)],
  wegzugsdatei: [immer(WEGZUG_AUSSCHLUESSE)],
  zugewinndatei: [
    immer(ZUGEWINN_AUSSCHLUESSE), nur("Bei Zahlung mit Immobilie oder Anteilen", ZUGEWINN_SACHE_AUSSCHLUESSE),
    nur("Dazu bei `immobilie`", ZUGEWINN_IMMOBILIE_AUSSCHLUESSE), nur("Dazu bei `gmbh-anteil`", ZUGEWINN_ANTEILE_AUSSCHLUESSE),
  ],
};
