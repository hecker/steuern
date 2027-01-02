import { type Tag, monatsende, tag } from "../gemeinsam/datum.ts";
import { jahresabgabefrist } from "../gemeinsam/erklaerungsfrist.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsEingabe, alsText, summe } from "../gemeinsam/geld.ts";
import { textpruefungHinweis } from "../gemeinsam/nebenleistungen.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { type Eintragung, ausfuellhilfe } from "./ausfuellhilfe.ts";
import { type Abgrenzung, Buchhalter, type Merkposten } from "./buchen.ts";
import { depotbewertung } from "./depot/format.ts";
import { DEPOT_GUV } from "./depot/konten.ts";
import { type Depotergebnis, auslandsanrechnung } from "./depot/rechnen.ts";
import { EIN_PROZENT, type Holding } from "./format.ts";
import { NICHT_EINGEFORDERT, einlagenhinweise, einlagenstand, pruefeDeckung, pruefeStand } from "./einlagen.ts";
import { type Gruendungsergebnis, eroeffnungsbilanz, gewerbesteuerBeginn, gruendungshinweise, pruefeFreibetrag, pruefeGruendungskosten } from "./gruendung.ts";
import { AKTIVA, type Buchungssatz, GESELLSCHAFTERZINSEN, GUV, type Journal, NICHT_ABZIEHBARE_ABSCHREIBUNG, PASSIVA } from "./konten.ts";
import { type Offenlegung, pruefeOffenlegung } from "./offenlegung.ts";
import { type Dividendensteuer, dividendensteuer, gewerbesteuer, hinzurechnungFinanzierung, koerperschaftsteuer, ugRegelnGelten, ugRuecklage, vomHundert } from "./steuern.ts";
import { VERLUSTJAHR, verlustbescheidHinweise } from "../verluste/bescheid.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";
import { type Holdingumsatzsteuer, offeneAuslandsrechnungen, umsatzsteuerHinweise, umsatzsteuerJahr } from "./umsatzsteuer.ts";

export interface Posten {
  /** Nummer nach § 266 oder § 275 Abs. 2 HGB */
  posten: string;
  text: string;
  betragCent: Cent;
}

export interface Bilanz {
  aktiva: Posten[];
  passiva: Posten[];
  summeCent: Cent;
  /** Beides steht offen neben dem Posten „Eingefordertes Kapital“, wenn etwas nicht eingefordert ist (§ 272 Abs. 1 HGB). */
  gezeichnetesKapitalCent: Cent;
  nichtEingefordertCent: Cent;
  davonForderungenGegenGesellschafterCent: Cent;
  davonVerbindlichkeitenGegenueberGesellschafterCent: Cent;
  /** Nur wenn die Bilanz einen Bilanzgewinn zeigt (UG mit Rücklage) */
  davonVortragCent: Cent | null;
}

export interface Koerperschaftsteuer {
  ergebnisVorSteuern: Cent;
  steuerfreieDividenden: Cent;
  nichtAbziehbarDividenden: Cent;
  steuerfreierVerkaufsgewinn: Cent;
  nichtAbziehbarVerkaufsgewinn: Cent;
  nichtAbziehbarerVerkaufsverlust: Cent;
  nichtAbziehbareAbschreibung: Cent;
  nichtAbziehbareKosten: Cent;
  /** Abgrenzung nur in der Handelsbilanz: neu sofort abgezogen (minus), früher abgezogen (plus) */
  andereAbgrenzung: Cent;
  /** Nur mit Depot: Summe der Korrekturen, einzeln unter `depot` im Abschluss */
  korrekturDepot?: Cent;
  einkommenVorVerlustabzug: Cent;
  verlustabzug: Cent;
  zuVersteuerndesEinkommen: Cent;
  /** Nur mit Depot: ausländische Steuer, die schon von der Körperschaftsteuer abgezogen ist */
  anrechnungAusland?: Cent;
  /** Festgesetzte Steuer, nach der Anrechnung ausländischer Steuer */
  koerperschaftsteuer: Cent;
  solidaritaetszuschlag: Cent;
  anrechenbareKapitalertragsteuer: Cent;
  anrechenbarerSolidaritaetszuschlag: Cent;
  vorauszahlungenKoerperschaftsteuer: Cent;
  vorauszahlungenSolidaritaetszuschlag: Cent;
  /** Negativ: Nachzahlung */
  erstattungKoerperschaftsteuer: Cent;
  erstattungSolidaritaetszuschlag: Cent;
  verlustvortragJahresende: Cent;
}

export interface Gewerbesteuer {
  gewinn: Cent;
  /** Nur im Gründungsjahr: Kosten aus der Zeit vor der Gewerbesteuer */
  kostenVorBeginn: Cent;
  hinzurechnungFinanzierung: Cent;
  hinzurechnungDividenden: Cent;
  /** Nur mit Depot: halbe Teilfreistellung der Fonds (§ 20 Abs. 5 InvStG), bei Verlusten negativ */
  teilfreistellungFonds?: Cent;
  kuerzungen: Cent;
  ertragVorVerlustabzug: Cent;
  verlustabzug: Cent;
  gewerbeertragAbgerundet: Cent;
  messbetrag: Cent;
  hebesatzProzent: number;
  gewerbesteuer: Cent;
  vorauszahlungen: Cent;
  /** Positiv: noch zu zahlen */
  nachzahlung: Cent;
  verlustvortragJahresende: Cent;
}

/** Diese Steuern mindern das Jahresergebnis, aber nicht das Einkommen (§ 10 Nr. 2 KStG, § 4 Abs. 5b EStG). */
export interface Steueraufwand {
  laufendesJahr: Cent;
  /** Aus Bescheiden für frühere Jahre, negativ bei Erstattung */
  vorjahre: { koerperschaftsteuer: Cent; solidaritaetszuschlag: Cent; gewerbesteuer: Cent };
  /** Nur mit Depot: ausländische Quellensteuer (§ 10 Nr. 2 KStG) */
  ausland?: Cent;
  /** So viel wird dem Jahresergebnis wieder hinzugerechnet */
  hinzurechnung: Cent;
}

export interface AusstehendeEinlage {
  beteiligung: string;
  offenCent: Cent;
  /** Steht als Schuld und im Buchwert der Beteiligung */
  eingefordertCent: Cent;
  /** Steht nicht in der Bilanz */
  nichtEingefordertCent: Cent;
}

/** Depot ohne die Teile, die an anderer Stelle im Abschluss stehen */
export type Depotabschluss = Pick<Depotergebnis, "positionen" | "wertpapiere" | "summe" | "endbestand" | "vorabpauschalen" | "korrekturen" | "ueberleitung" | "anlagen"> & { ausland: Depotergebnis["angerechnet"] };

/** Unterschied zwischen Handelsbilanz und Steuer bei der Abgrenzung (§ 5 Abs. 5 Satz 2 EStG) */
export interface Steuerbilanz {
  wahl: Holding["wahlrechte"]["kleineAbgrenzung"];
  abgrenzungHandelsbilanzCent: Cent;
  abgrenzungSteuerbilanzCent: Cent;
  /** So viel ändert der Unterschied am steuerlichen Ergebnis dieses Jahres */
  ergebnisCent: Cent;
  rechnungen: Abgrenzung[];
}

export interface Annahme {
  thema: string;
  gewaehlt: string;
  text: string;
}

export interface Saldo {
  konto: string;
  name: string;
  /** Soll positiv, Haben negativ */
  saldoCent: Cent;
}

export interface Termin {
  was: string;
  bis: Tag;
}

export interface Holdingabschluss {
  art: "holding";
  jahr: number;
  firma: string;
  /** Nur im Gründungsjahr */
  gruendung: Gruendungsergebnis | null;
  annahmen: Annahme[];
  bilanz: Bilanz;
  guv: Posten[];
  ergebnisVorSteuernCent: Cent;
  jahresergebnisCent: Cent;
  /** Nur UG */
  einstellungRuecklageCent: Cent;
  koerperschaftsteuer: Koerperschaftsteuer;
  gewerbesteuer: Gewerbesteuer;
  steueraufwand: Steueraufwand;
  steuerbilanz: Steuerbilanz;
  depot: Depotabschluss | null;
  umsatzsteuer: Holdingumsatzsteuer;
  ausstehendeEinlagen: AusstehendeEinlage[];
  steuerlichesEinlagekontoCent: Cent;
  ausschuettbarerGewinnFolgejahrCent: Cent;
  offenlegung: Offenlegung;
  anhang: string[];
  fristen: Termin[];
  ausfuellhilfe: Eintragung[];
  saldenliste: Saldo[];
  buchungen: Buchungssatz[];
  /** Der Abschnitt „vorjahr“ und die offenen Zinsen je Darlehen für die Datei des nächsten Jahres, Beträge schon als Text */
  folgejahr: { vorjahr: Record<string, unknown>; zinsenJahresbeginn: Record<string, string>; depot?: Record<string, unknown> };
  /** Hält die Abgabe auf. Dieselben Texte stehen auch unter `hinweise`. */
  offen: string[];
  hinweise: string[];
  nichtUnterstuetzt: readonly string[];
}

/** Einen Rücktrag gibt es im ersten Jahr nicht. */
export const VERLUST_GRUENDUNG = "Der Verlust wird in die nächsten Jahre vorgetragen. Gib dafür auch ohne Gewinn eine Steuererklärung ab, damit das Finanzamt ihn feststellt.";

const DEPOT_NICHT_UNTERSTUETZT: readonly string[] = [
  "Depot: Optionen, Futures, CFDs, Zertifikate, Leerverkäufe, Kredite auf das Depot, Fremdwährungskonten, REITs, Spezialfonds, Kapitalmaßnahmen wie Aktiensplit oder Bezugsrechte",
  "Depot: Staking, Lending und Tausch von Kryptowerten, Anteile ab 10 % an einer Aktiengesellschaft, Tätigkeit als Finanzunternehmen (§ 8b Abs. 7 KStG)",
  "Depot: steuerliche Abschreibung auf Anleihen, Kryptowerte und Fonds im Umlaufvermögen, Abzug statt Anrechnung ausländischer Steuer, Käufe und Verkäufe, deren Geld erst im nächsten Jahr fließt",
  "Depot: Umsatzlisten der Bank einlesen",
];

const OHNE_DEPOT_NICHT_UNTERSTUETZT: readonly string[] = [
  "Gründungsjahr mit Sacheinlage, mit offenen Einlagen und Aufgeld zugleich, mit Kosten aus der Zeit vor dem Notartermin oder mit höheren Gründungskosten als im Gesellschaftsvertrag",
  "Dividenden aus einer Beteiligung ab 10 % im Gründungsjahr",
  "Erhöhung des eigenen Stammkapitals. Ausschüttungen mit nicht eingefordertem Stammkapital, wenn danach Rücklagen und Gewinnvortrag kleiner sind als der Teil, der am 1. Januar nicht eingefordert war",
  "Steuern, Zinsen und Zuschläge des Finanzamts und Bußgelder unter den Kosten, wenn der Text sie nicht nennt",
  "Beschlossene, aber noch nicht ausgezahlte Dividenden und Ausschüttungen",
  "Vorabausschüttungen und Ausschüttungen aus Rücklagen",
  "Mehrere Gesellschafter: eine GmbH oder andere Gesellschaft als Gesellschafter, Ausschüttungen oder Zuzahlungen, die nicht den Anteilen folgen, und eigene Anteile der Gesellschaft",
  "Zinseszins. Rangrücktritt oder Verzicht bei einem Darlehen, das die Holding selbst schuldet. Verzicht auf Zinsen, teilweise gefährdete Darlehen, Verzicht und Ausfall bei Wandeldarlehen und SAFE",
  "Anteilskäufe mit später fälligem Kaufpreis",
  "Hinzurechnung von Mieten, Leasing und Lizenzen bei der Gewerbesteuer",
  "Zinsschranke bei sehr hohen Zinsen, Erstattung aus einem Verlustrücktrag in der Bilanz. Den Rücktrag rechnet der Befehl „verluste“",
  "Zuschreibungen auf Beteiligungen, Sachanlagen, Bestände in Fremdwährung",
  "Umsatzsteuer aus der Holdingdatei: Jahreserklärung, Dauerfristverlängerung, anteiliger Vorsteuerabzug, Vorsteuer aus Abschluss- und Verkaufskosten",
  "E-Bilanz-Datei: Überleitung, wenn Handelsbilanz und Steuer bei der Abgrenzung abweichen, Berichtigungen, mehrere Bankkonten einzeln, Teilverkauf einer Beteiligung nach früherer Abschreibung",
];

export const HOLDING_NICHT_UNTERSTUETZT: readonly string[] = [...OHNE_DEPOT_NICHT_UNTERSTUETZT, ...DEPOT_NICHT_UNTERSTUETZT];

function berechneKst(h: Holding, j: Journal, merk: Merkposten, ergebnisVorSteuern: Cent, dividenden: readonly Dividendensteuer[]): Koerperschaftsteuer {
  const w = ladeWissen("koerperschaftsteuer", h.jahr);
  const verkaeufe = merk.verkaeufe.map((v) => v.ergebnis - v.kosten);
  const gewinn = summe(verkaeufe.filter((v) => v > 0));
  const verlust = summe(verkaeufe.filter((v) => v < 0));
  const kette = {
    steuerfreieDividenden: 0 - summe(dividenden.map((d) => d.steuerfrei)),
    nichtAbziehbarDividenden: summe(dividenden.map((d) => d.nichtAbziehbar)),
    steuerfreierVerkaufsgewinn: 0 - gewinn,
    nichtAbziehbarVerkaufsgewinn: vomHundert(gewinn, w.wert("nichtAbziehbarVerkauf")),
    nichtAbziehbarerVerkaufsverlust: 0 - verlust,
    nichtAbziehbareAbschreibung: summe(NICHT_ABZIEHBARE_ABSCHREIBUNG.map((k) => j.saldo(k))),
    nichtAbziehbareKosten: summe(["4190", "4315", "4325", "4335"].map((k) => j.saldo(k))),
    andereAbgrenzung: h.vorjahr.abgrenzungNurHandelsbilanz - merk.abgrenzungNurHandelsbilanz,
  };
  const { depot } = merk;
  const korrekturDepot = summe(Object.values(depot?.korrekturen ?? {}));
  const einkommen = summe([ergebnisVorSteuern, ...Object.values(kette), korrekturDepot]);
  const verrechnet = verlustabzug("koerperschaftsteuer", einkommen, h.vorjahr.verlustvortragKoerperschaftsteuer, h.jahr);
  const steuer = koerperschaftsteuer(einkommen - verrechnet.abzug, h.jahr, (tariflich) => {
    if (!depot) return 0;
    depot.angerechnet = auslandsanrechnung(depot.ausland, tariflich, einkommen);
    return summe(depot.angerechnet.map((a) => a.angerechnetCent));
  });
  const { koerperschaftsteuer: kst, solidaritaetszuschlag: soli } = merk.guthaben;
  return {
    ergebnisVorSteuern,
    ...kette,
    ...(depot ? { korrekturDepot, anrechnungAusland: summe(depot.angerechnet.map((a) => a.angerechnetCent)) } : {}),
    einkommenVorVerlustabzug: einkommen,
    verlustabzug: 0 - verrechnet.abzug,
    zuVersteuerndesEinkommen: einkommen - verrechnet.abzug,
    ...steuer,
    anrechenbareKapitalertragsteuer: kst.einbehalten,
    anrechenbarerSolidaritaetszuschlag: soli.einbehalten,
    vorauszahlungenKoerperschaftsteuer: kst.vorausgezahlt,
    vorauszahlungenSolidaritaetszuschlag: soli.vorausgezahlt,
    erstattungKoerperschaftsteuer: kst.einbehalten + kst.vorausgezahlt - steuer.koerperschaftsteuer,
    erstattungSolidaritaetszuschlag: soli.einbehalten + soli.vorausgezahlt - steuer.solidaritaetszuschlag,
    verlustvortragJahresende: verrechnet.rest,
  };
}

/** Beginnt die Gewerbesteuer erst nach dem 31.12., zählt das ganze Jahr nicht. */
export function vorBeginn(beginn: Tag, jahr: number, gewinn: Cent, kosten: Cent): Cent {
  if (beginn <= tag(jahr, 12, 31)) return kosten;
  if (gewinn > 0) throw new SteuernFehler(`Es gibt Gewinn, aber die Gewerbesteuer beginnt laut Datei erst nach ${jahr}. Das passt nicht zusammen. Bitte „geschaeftsbeginn“ in „gruendung“ prüfen.`);
  return 0 - gewinn;
}

function berechneGewSt(h: Holding, j: Journal, merk: Merkposten, gewinn: Cent, dividenden: readonly Dividendensteuer[]): Gewerbesteuer {
  const zinsen = summe(GESELLSCHAFTERZINSEN.map((k) => j.saldo(k)));
  const finanzierung = hinzurechnungFinanzierung(zinsen, h.jahr);
  const ausDividenden = summe(dividenden.map((d) => d.hinzurechnungGewerbesteuer));
  const { gruendung: g } = h;
  if (g) pruefeFreibetrag(g, zinsen - merk.zinsenVorGewerbesteuer);
  const kostenVorBeginn = g ? vorBeginn(gewerbesteuerBeginn(g), h.jahr, gewinn, merk.kostenVorGewerbesteuer) : 0;
  const ausFonds = merk.depot?.teilfreistellungGewerbesteuerCent ?? 0;
  const ertrag = summe([gewinn, kostenVorBeginn, finanzierung, ausDividenden, ausFonds]);
  const verrechnet = verlustabzug("gewerbesteuer", ertrag, h.vorjahr.verlustvortragGewerbesteuer, h.jahr);
  const steuer = gewerbesteuer(ertrag - verrechnet.abzug, h.gesellschaft.hebesatz, h.jahr);
  const vorauszahlungen = merk.guthaben.gewerbesteuer.vorausgezahlt;
  return {
    gewinn,
    kostenVorBeginn,
    hinzurechnungFinanzierung: finanzierung,
    hinzurechnungDividenden: ausDividenden,
    ...(merk.depot ? { teilfreistellungFonds: ausFonds } : {}),
    kuerzungen: 0,
    ertragVorVerlustabzug: ertrag,
    verlustabzug: 0 - verrechnet.abzug,
    gewerbeertragAbgerundet: steuer.gewerbeertragAbgerundet,
    messbetrag: steuer.messbetrag,
    hebesatzProzent: h.gesellschaft.hebesatz,
    gewerbesteuer: steuer.gewerbesteuer,
    vorauszahlungen,
    nachzahlung: steuer.gewerbesteuer - vorauszahlungen,
    verlustvortragJahresende: verrechnet.rest,
  };
}

export function erstelleGuv(j: Journal, gliederung: Readonly<Record<string, string>> = GUV): Posten[] {
  return Object.entries(gliederung)
    .map(([posten, text]) => ({ posten, text, betragCent: j.posten(["ertrag"], posten) - j.posten(["aufwand"], posten) }))
    .sort((a, b) => a.posten.localeCompare(b.posten, "de", { numeric: true }));
}

interface Gliederung {
  aktiva: Readonly<Record<string, string>>;
  passiva: Readonly<Record<string, string>>;
}

/** Posten ohne Nullen. Bricht ab, wenn Vermögen und Kapital nicht gleich sind. */
export function bilanzposten(j: Journal, gliederung: Gliederung, ergebnis: Cent, ruecklage: Cent): Pick<Bilanz, "aktiva" | "passiva" | "summeCent" | "gezeichnetesKapitalCent" | "nichtEingefordertCent" | "davonVortragCent"> {
  const aktiva = Object.entries(gliederung.aktiva).map(([posten, text]) => ({ posten, text, betragCent: j.posten(["aktiv"], posten) }));
  const vortrag = j.saldo("2020");
  const nichtEingefordert = 0 - j.saldo(NICHT_EINGEFORDERT);
  const passiva = Object.entries(gliederung.passiva).flatMap(([posten, text]): Posten[] => {
    // Mit Rücklage zeigt die Bilanz statt Vortrag und Jahresergebnis den Bilanzgewinn (§ 268 Abs. 1 HGB).
    if (posten === "A.IV") {
      return ruecklage > 0
        ? [{ posten, text: "Bilanzgewinn", betragCent: vortrag + ergebnis - ruecklage }]
        : [{ posten, text: vortrag < 0 ? "Verlustvortrag" : text, betragCent: vortrag }];
    }
    if (posten === "A.V") return ruecklage > 0 ? [] : [{ posten, text: ergebnis < 0 ? "Jahresfehlbetrag" : text, betragCent: ergebnis }];
    return [{ posten, text: posten === "A.I" && nichtEingefordert !== 0 ? "Eingefordertes Kapital" : text, betragCent: j.posten(["passiv"], posten) }];
  });
  const summeAktiva = summe(aktiva.map((p) => p.betragCent));
  if (summeAktiva !== summe(passiva.map((p) => p.betragCent))) throw new SteuernFehler("Interner Fehler: Die Bilanz geht nicht auf.");
  return {
    aktiva: aktiva.filter((p) => p.betragCent !== 0),
    passiva: passiva.filter((p) => p.betragCent !== 0),
    summeCent: summeAktiva,
    gezeichnetesKapitalCent: j.saldo("2000"),
    nichtEingefordertCent: nichtEingefordert,
    davonVortragCent: ruecklage > 0 ? vortrag : null,
  };
}

function erstelleBilanz(h: Holding, j: Journal, ergebnis: Cent, ruecklage: Cent): Bilanz {
  const vonArt = (art: string, zinskonto: string): Cent => summe([...h.darlehen.filter((d) => d.art === art).map((d) => j.saldo(d.konto)), j.saldo(zinskonto)]);
  return {
    ...bilanzposten(j, { aktiva: AKTIVA, passiva: PASSIVA }, ergebnis, ruecklage),
    davonForderungenGegenGesellschafterCent: vonArt("an-gesellschafter", "1310"),
    davonVerbindlichkeitenGegenueberGesellschafterCent: vonArt("vom-gesellschafter", "2310"),
  };
}

/** Prüft Stammkapital und Eigenkapital. Bei Überschuldung gibt es kein Ergebnis, ebenso bei halbem Verlust des Stammkapitals, wenn § 49 Abs. 3 GmbHG gilt. */
export function pruefeKapital({ jahr, rechtsform, eigenkapital, stammkapital, nichtEingefordert, ruecklage }: { jahr: number; rechtsform: string; eigenkapital: Cent; stammkapital: Cent; nichtEingefordert: Cent; ruecklage: Cent }): string[] {
  const mindestens = ladeWissen("jahresabschluss", jahr).wert("mindeststammkapital");
  if (rechtsform === "gmbh" && stammkapital < mindestens) {
    throw new SteuernFehler(`Das Stammkapital beträgt ${alsText(stammkapital)}, bei einer GmbH sind es mindestens ${alsText(mindestens)} (§ 5 Abs. 1 GmbHG). Auf Konto 2000 gehört das ganze Stammkapital laut Gesellschaftsvertrag, nicht der eingezahlte Teil (§ 272 Abs. 1 HGB). Ist ein Teil noch offen, steht er auf Konto 1350 oder 2005. Ändere dann nicht die Rechtsform, sonst entsteht eine falsche Rücklage. Nur wenn im Vertrag weniger als ${alsText(mindestens)} stehen, ist es eine UG: "rechtsform": "ug".`);
  }
  if (eigenkapital < 0) {
    throw new SteuernFehler(`Die Schulden sind höher als das Vermögen (bilanzielle Überschuldung). ${nichtEingefordert > 0 ? `${alsText(nichtEingefordert)} nicht eingefordertes Stammkapital sind dabei nicht mitgezählt. ` : ""}Bitte sofort rechtlich beraten lassen: Für einen Insolvenzantrag laufen kurze Fristen (§ 15a InsO).`);
  }
  const ug = ugRegelnGelten(rechtsform, stammkapital, jahr);
  const grenze = ladeWissen("jahresabschluss", jahr).wert("kapitalverlustVersammlung");
  // Was nicht eingefordert ist, schulden die Gesellschafter noch. Es ist nicht verloren.
  if ((eigenkapital + nichtEingefordert) * 100 <= stammkapital * (100 - grenze)) {
    if (ug) return ["Mindestens die Hälfte des Stammkapitals ist verloren. Bei einer UG muss die Geschäftsführung die Gesellschafter deshalb noch nicht einberufen, wohl aber unverzüglich, sobald Zahlungsunfähigkeit droht (§ 5a Abs. 4 GmbHG). Behaltet das Geld im Blick und holt bei Zweifeln sofort Rechtsberatung."];
    throw new SteuernFehler("Mindestens die Hälfte des Stammkapitals ist verloren. Die Geschäftsführung muss unverzüglich eine Gesellschafterversammlung einberufen (§ 49 Abs. 3 GmbHG). Bitte an eine Steuerberatung wenden.");
  }
  if (!ug && eigenkapital + nichtEingefordert < stammkapital && eigenkapital * 100 <= stammkapital * (100 - grenze)) {
    const verlust = stammkapital - nichtEingefordert - eigenkapital;
    const lage = `Vom Stammkapital sind ${alsText(nichtEingefordert)} nicht eingefordert und ${alsText(verlust)} durch Verluste verloren. In der Bilanz bleiben ${alsText(eigenkapital)}, höchstens die Hälfte.`;
    // Ab welchem Verlust die Warnung dringend klingt, haben wir gewählt: ein Viertel, die halbe Strecke bis zur Pflicht nach § 49 Abs. 3 GmbHG.
    if (verlust * 4 < stammkapital) {
      return [`${lage} Ist die Hälfte des Stammkapitals verloren, muss die Geschäftsführung unverzüglich die Gesellschafter einberufen (§ 49 Abs. 3 GmbHG). Ob der nicht eingeforderte Teil dabei mitzählt, haben wir nicht amtlich belegt. Sagt den Gesellschaftern von dem Verlust und lasst die Frage im Zweifel klären.`];
    }
    return [`${lage} Zählt man den nicht eingeforderten Teil mit, ist weniger als die Hälfte verloren. Ob man das darf, haben wir nicht amtlich belegt. Ruft zur Sicherheit sofort die Gesellschafter zusammen und zeigt ihnen den Verlust an (§ 49 Abs. 3 GmbHG). Wer das als Geschäftsführung versäumt, kann sich strafbar machen (§ 84 GmbHG).`];
  }
  if (rechtsform === "ug" && !ug) {
    return [`Ab ${alsText(mindestens)} Stammkapital muss eine UG nichts mehr in die gesetzliche Rücklage einstellen (§ 5a Abs. 5 GmbHG).${ruecklage > 0 ? " Die bisherige Rücklage bleibt unverändert stehen." : ""}`];
  }
  return [];
}

/** Was anders wäre, wenn die Wandlung ein Tausch ist (§ 6 Abs. 6 EStG) */
function andereAnsicht({ darlehen, safe, kosten, wert }: Merkposten["wandlungen"][number]): string {
  if (wert === null) return `„${darlehen}“: Wie viel Gewinn das wäre, steht hier nicht, weil „wertDerForderung“ fehlt.`;
  const gewinn = wert - kosten;
  if (gewinn === 0) return `„${darlehen}“: Die Forderung war genauso viel wert wie gebucht. Dann entsteht auch danach kein Gewinn.`;
  if (gewinn < 0) return `„${darlehen}“: Das wären ${alsText(-gewinn)} Verlust. Ob er die Steuer mindert, ist offen.`;
  const steuer = safe ? "Ist der SAFE eine Forderung, wäre er voll zu versteuern, ist er wie ein Anteil, blieben 95 % frei (§ 8b Abs. 2 und 3 KStG)." : "Er wäre voll zu versteuern, weil § 8b Abs. 2 KStG nur Gewinne aus Anteilen freistellt.";
  return `„${darlehen}“: Das wären ${alsText(gewinn)} mehr Gewinn in diesem Jahr. ${steuer} Die Anteile kosten steuerlich dann ${alsText(wert)} statt ${alsText(kosten)}, und ein späterer Verkaufsgewinn ist um ${alsText(gewinn)} kleiner.`;
}

function erklaereAnnahmen(h: Holding, wandlungen: Merkposten["wandlungen"]): Annahme[] {
  const annahmen: Annahme[] = [];
  if (wandlungen.length > 0) {
    const abschlag = h.vorgaenge.some((v) => v.art === "wandlung" && v.mitAbschlag) ? " Gewandelt wurde mit Abschlag. Dieser Vorteil gehört nach der anderen Ansicht zum Gewinn." : "";
    annahmen.push({
      thema: "Wandlung", gewaehlt: "ohne-gewinn",
      text: `Darlehen und gewandelte Zinsen werden zu Anschaffungskosten der Anteile, ohne Gewinn (§ 255 Abs. 1 HGB). Ob das auch für die Steuer gilt, ist amtlich nicht geklärt. Die andere Ansicht: Die Wandlung ist ein Tausch, und es zählt der Wert der Forderung an diesem Tag (§ 6 Abs. 6 EStG). ${wandlungen.map(andereAnsicht).join(" ")}${abschlag} Bitte vor der Abgabe klären.`,
    });
  }
  if (h.annahmen.safe !== null && h.darlehen.some((d) => d.art === "safe")) {
    annahmen.push({
      thema: "SAFE", gewaehlt: h.annahmen.safe,
      text: h.annahmen.safe === "wie-forderung"
        ? "Der SAFE steht mit dem gezahlten Betrag bei den sonstigen Ausleihungen. Ein späterer Gewinn vor der Wandlung wäre voll steuerpflichtig, ein Verlust eher abziehbar. Amtlich geklärt ist das nicht. Auf dieses Jahr hat die Wahl keinen Einfluss."
        : "Der SAFE steht mit dem gezahlten Betrag bei den sonstigen Ausleihungen, steuerlich wird er wie ein Anteil gesehen (§ 8b KStG): Ein späterer Gewinn wäre zu 95 % frei, ein Verlust nicht abziehbar. Amtlich geklärt ist das nicht. Auf dieses Jahr hat die Wahl keinen Einfluss.",
    });
  }
  return annahmen;
}

const ausstehendeEinlagen = (h: Holding): AusstehendeEinlage[] =>
  h.beteiligungen.filter((b) => b.ausstehendeEinlage > 0).map((b) => ({
    beteiligung: b.name, offenCent: b.ausstehendeEinlage, eingefordertCent: b.eingefordert, nichtEingefordertCent: b.ausstehendeEinlage - b.eingefordert,
  }));

/** Nur Hinweise. Ob abzuschreiben ist, entscheidet das Programm nicht. */
function werthaltigkeit(h: Holding, j: Journal, eigenkapital: Cent): string[] {
  return h.beteiligungen.flatMap((b) => {
    const buchwert = j.saldo(b.konto);
    if (!b.anzeichenWertminderung || buchwert === 0) return [];
    const abgeschrieben = h.jahresende.wertminderungen.some((w) => w.beteiligung === b.name);
    const zuKlein = eigenkapital < buchwert;
    if (abgeschrieben && !zuKlein) return [];
    return [[
      `„${b.name}“ steht mit ${alsText(buchwert)} in der Bilanz, es gibt aber Anzeichen für einen niedrigeren Wert. Bitte prüfen, ob dieser Wert noch stimmt, und das Ergebnis aufschreiben (§ 253 Abs. 3 HGB).`,
      ...(zuKlein ? [`Das Eigenkapital der Holding (${alsText(eigenkapital)}) ist kleiner als dieser Buchwert. Eine Abschreibung könnte also mehr als das Eigenkapital aufbrauchen. Bitte die Folgen vor dem Abschluss mit Fachleuten klären.`] : []),
    ].join(" ")];
  });
}

function anhangspunkte(h: Holding, j: Journal, b: Bilanz): string[] {
  const betrag = (cent: Cent): string => alsText(cent);
  const mehrere = h.gesellschaft.gesellschafter.length > 1;
  return [
    `Firma, Sitz (${h.gesellschaft.sitz}), Registergericht und Registernummer`,
    "Bewertungsmethoden: Beteiligungen und Ausleihungen zu Anschaffungskosten, bei dauerhafter Wertminderung niedriger",
    ...(h.depot ? depotbewertung(h.depot) : []),
    ...h.jahresende.wertminderungen.map((w) => `Abschreibung auf ${w.beteiligung}: neuer Wert ${betrag(w.wert)}. Grund: ${w.nachweis}`),
    ...h.vorgaenge.flatMap((v) => (v.art === "darlehen-verlust" ? [`${v.anlass === "verzicht" ? "Verzicht auf" : "Ausfall von"} „${v.darlehen}“: ${betrag(v.betrag - v.werthaltig)} Verlust${v.werthaltig > 0 ? `, ${betrag(v.werthaltig)} erhöhen die Beteiligung ${v.beteiligung}` : ""}`] : [])),
    ...ausstehendeEinlagen(h).flatMap((e) => [
      ...(e.eingefordertCent > 0 ? [`Eingeforderte, noch nicht gezahlte Einlage bei ${e.beteiligung}: ${betrag(e.eingefordertCent)}, steht als Schuld in der Bilanz`] : []),
      ...(e.nichtEingefordertCent > 0 ? [`Noch nicht eingeforderte Einlage bei ${e.beteiligung}: ${betrag(e.nichtEingefordertCent)}, steht nicht in der Bilanz. Als sonstige finanzielle Verpflichtung nennen, wenn sie für die Finanzlage wichtig ist, bei verbundenen Unternehmen gesondert (§ 285 Nr. 3a HGB)`] : []),
    ]),
    ...h.darlehen.filter((d) => d.art === "an-gesellschafter" && j.saldo(d.konto) !== 0).map((d) =>
      `Kredit an ${d.gesellschafter}: „${d.name}“, ${betrag(j.saldo(d.konto))}, Zinssatz ${prozentText(d.zinssatz)}, Bedingungen und zurückgezahlte Beträge. Pflicht, wenn ${mehrere ? "diese Person" : "der Gesellschafter"} Geschäftsführer ist`),
    ...(b.davonVerbindlichkeitenGegenueberGesellschafterCent !== 0
      ? [`Verbindlichkeiten gegenüber ${mehrere ? "Gesellschaftern" : "dem Gesellschafter"}: ${betrag(b.davonVerbindlichkeitenGegenueberGesellschafterCent)}, dazu Schulden mit mehr als fünf Jahren Restlaufzeit`]
      : []),
    ...(b.davonForderungenGegenGesellschafterCent !== 0 ? [`Forderungen gegen ${mehrere ? "Gesellschafter" : "den Gesellschafter"}: ${betrag(b.davonForderungenGegenGesellschafterCent)}`] : []),
    "Durchschnittliche Zahl der Arbeitnehmer: 0",
    "Bürgschaften und andere Haftungen, falls vorhanden",
    "Ungewöhnlich hohe oder seltene Erträge und Aufwendungen, z. B. aus Anteilsverkäufen",
  ];
}

export const prozentText = (p: number): string => `${String(p / EIN_PROZENT).replace(".", ",")} %`;

export function berechneFristen(jahr: number, umsatzsteuer: boolean): Termin[] {
  const w = ladeWissen("jahresabschluss", jahr);
  const stichtag = tag(jahr, 12, 31);
  return [
    { was: "Jahresabschluss aufstellen", bis: monatsende(stichtag, w.wert("aufstellungKlein")) },
    { was: "Körperschaft- und Gewerbesteuererklärung und E-Bilanz (ohne Steuerberatung)", bis: jahresabgabefrist(jahr, false).bis },
    ...(umsatzsteuer ? [{ was: "Umsatzsteuererklärung für das Jahr (ohne Steuerberatung)", bis: jahresabgabefrist(jahr, false).bis }] : []),
    { was: "Abschluss feststellen und über den Gewinn beschließen", bis: monatsende(stichtag, w.wert("feststellungKlein")) },
    { was: "Abschluss beim Unternehmensregister einreichen", bis: monatsende(stichtag, w.wert("offenlegung")) },
  ];
}

function sammleHinweise(h: Holding, a: { kst: Koerperschaftsteuer; gewst: Gewerbesteuer; bilanz: Bilanz; merk: Merkposten; freiesKapital: Cent; ergebnis: Cent; ruecklage: Cent }): string[] {
  const hinweise = [...a.merk.hinweise];
  const mehrere = h.gesellschaft.gesellschafter.length > 1;
  const aufrundung = ladeWissen("koerperschaftsteuer", h.jahr).wert("anrechnungAufrundung");
  const cent = a.kst.anrechenbareKapitalertragsteuer % aufrundung;
  if (cent !== 0) hinweise.push(`Das Finanzamt rundet die anzurechnende Kapitalertragsteuer auf volle Euro auf (§ 36 Abs. 3 EStG). Der Bescheid kann deshalb um ${alsText(aufrundung - cent)} günstiger sein.`);
  hinweise.push(...verlustbescheidHinweise(h.vorjahr, h.jahr));
  if (a.kst.einkommenVorVerlustabzug < 0) hinweise.push(h.gruendung ? VERLUST_GRUENDUNG : VERLUSTJAHR);
  if (a.kst.koerperschaftsteuer > 0 || a.gewst.gewerbesteuer > 0) hinweise.push("Das Finanzamt und die Gemeinde können Vorauszahlungen für die Folgejahre festsetzen.");
  if (a.bilanz.davonForderungenGegenGesellschafterCent > Math.max(a.freiesKapital, 0)) {
    hinweise.push("Forderungen gegen Gesellschafter sind höher als das Eigenkapital über dem Stammkapital. Führt die Person mit dem Darlehen die Geschäfte, kann es sofort zurückzuzahlen sein (§ 43a GmbHG). Bitte beraten lassen.");
  }
  if (a.merk.ausEinlagekonto > 0) hinweise.push(`${alsText(a.merk.ausEinlagekonto)} der Ausschüttung kommen aus dem steuerlichen Einlagekonto. Das muss ${mehrere ? "jedem Gesellschafter für seinen Teil" : "dem Gesellschafter"} bescheinigt werden, sonst gilt der Betrag als normale Ausschüttung (§ 27 KStG).`);
  if (h.gesellschaft.rechtsform === "ug" && a.ergebnis < 0 && (h.vorjahr.salden.get("2015") ?? 0) > 0) hinweise.push("Die gesetzliche Rücklage darf Verluste ausgleichen. Das rechnet dieses Programm nicht.");
  if (a.merk.abgrenzungNurHandelsbilanz > 0 || a.kst.andereAbgrenzung !== 0) {
    hinweise.push("Handelsbilanz und Steuer weichen bei der Abgrenzung voneinander ab. Der Unterschied gehört in die Überleitungsrechnung zur E-Bilanz oder in eine eigene Steuerbilanz (§ 60 Abs. 2 EStDV). Latente Steuern nach § 274 HGB muss eine kleine Gesellschaft dafür nicht ansetzen (§ 274a Nr. 4 HGB).");
  }
  const pausen = h.vorgaenge.filter((v) => v.art === "zinspause").filter((v) => v.bis === null || v.bis > tag(h.jahr, 12, 31));
  if (pausen.length > 0) hinweise.push(`Der Verzicht auf künftige Zinsen für ${pausen.map((v) => `„${v.darlehen}“`).join(", ")} gilt über das Jahresende hinaus. Trag ihn ${h.jahr + 1} wieder als „zinspause“ ab dem 1. Januar ein, sonst rechnet das Programm dort wieder Zinsen.`);
  if (h.vorgaenge.some((v) => v.art === "darlehen-verlust")) hinweise.push("Darlehensverlust: Über 25 % Beteiligung, auch früher, mindert er die Steuer nur, wenn du nachweist, dass ein Fremder das Darlehen auch so gegeben oder noch nicht zurückverlangt hätte (§ 8b Abs. 3 Satz 4 bis 7 KStG). Prüf auch, ob die Beteiligung selbst noch so viel wert ist.");
  hinweise.push("Zieht ein Gesellschafter oder die Geschäftsführung ins Ausland? Prüf die Steuer vor dem Umzug mit dem Befehl „wegzug“ (§ 6 AStG, § 12 KStG).");
  if (mehrere) {
    hinweise.push("Über Abschluss und Gewinn beschließen alle Gesellschafter zusammen. Nach dem Gesetz zählt die Mehrheit, jeder Euro Anteil ist eine Stimme (§§ 46, 47 GmbHG). Ausgeschüttet wird nach Anteilen (§ 29 Abs. 3 GmbHG). Der Gesellschaftsvertrag kann anderes bestimmen.");
    const zinslos = h.darlehen.filter((d) => d.art === "vom-gesellschafter" && d.zinssatz === 0);
    if (zinslos.length > 0) hinweise.push(`Offen: Zinsloses Darlehen ${zinslos.map((d) => `„${d.name}“ von ${d.gesellschafter}`).join(", ")}. Davon haben auch die anderen Gesellschafter etwas. Ob das eine Schenkung an sie ist (§ 7 Abs. 8 ErbStG), bitte klären.`);
  }
  if (a.ruecklage > 0) hinweise.push("Die Einstellung in die gesetzliche Rücklage (Konto 2040) ist kein Aufwand. Im E-Bilanz-Programm gehört sie zur Ergebnisverwendung.");
  return hinweise;
}

/** Jahresabschluss und Steuern einer kleinen Holding */
export function berechneHolding(h: Holding): Holdingabschluss {
  const buchhalter = new Buchhalter(h);
  const { journal: j, merk } = buchhalter;
  const { gruendung: g } = h;
  const gruendungskosten = g && pruefeGruendungskosten(
    g, h.vorgaenge.flatMap((v) => (v.art === "kosten" ? [{ name: `Vorgang vom ${v.datum}`, text: v.text, bruttoCent: v.betrag, gruendungskosten: v.gruendungskosten }] : [])),
    "ergänz bei diesem Vorgang \"gruendungskosten\": true",
  );

  const gliederung = h.depot ? { ...GUV, ...DEPOT_GUV } : GUV;
  const vorSteuern = summe(erstelleGuv(j, gliederung).filter((p) => p.posten !== "14").map((p) => p.betragCent));
  // Je Beteiligung gerechnet, damit die Prozentgrenzen einzeln zählen
  const dividenden = h.beteiligungen.flatMap((b) => {
    const eigene = merk.dividenden.filter((d) => d.beteiligung === b.name);
    return eigene.length === 0 ? [] : [dividendensteuer(summe(eigene.map((d) => d.betrag)), eigene.every((d) => d.steuerfrei), b.anteilJahresbeginn, h.jahr)];
  });
  const kst = berechneKst(h, j, merk, vorSteuern, dividenden);
  const gewst = berechneGewSt(h, j, merk, kst.einkommenVorVerlustabzug, dividenden);
  buchhalter.bucheSteuer("koerperschaftsteuer", kst.koerperschaftsteuer);
  buchhalter.bucheSteuer("solidaritaetszuschlag", kst.solidaritaetszuschlag);
  buchhalter.bucheSteuer("gewerbesteuer", gewst.gewerbesteuer);

  const guv = erstelleGuv(j, gliederung);
  const ergebnis = summe(guv.map((p) => p.betragCent));
  const steueraufwand: Steueraufwand = {
    laufendesJahr: kst.koerperschaftsteuer + kst.solidaritaetszuschlag + gewst.gewerbesteuer,
    vorjahre: merk.steuernVorjahre,
    ...(merk.depot ? { ausland: merk.depot.auslaendischeSteuerCent } : {}),
    hinzurechnung: vorSteuern - ergebnis,
  };
  if (steueraufwand.laufendesJahr + summe(Object.values(steueraufwand.vorjahre)) + (steueraufwand.ausland ?? 0) !== steueraufwand.hinzurechnung) throw new SteuernFehler("Interner Fehler: Der Steueraufwand geht nicht auf.");
  const umsatzsteuer = umsatzsteuerJahr(h, merk.umsatzsteuer);
  const vortrag = j.saldo("2020");
  const stammkapital = j.saldo("2000");
  const stand = einlagenstand((k) => j.saldo(k));
  const eigenkapital = summe([stammkapital, 0 - stand.nichtEingefordert, j.saldo("2010"), j.saldo("2015"), vortrag, ergebnis]);
  const { rechtsform } = h.gesellschaft;
  if (h.einlagen) {
    const fehler = pruefeStand(stand, rechtsform, h.jahr, true);
    if (fehler.length > 0) throw new SteuernFehler(fehler);
  }
  const ungedeckt = h.vorgaenge.some((v) => v.art === "ausschuettung") ? pruefeDeckung(eigenkapital - stammkapital + stand.nichtEingefordert, 0 - (h.vorjahr.salden.get(NICHT_EINGEFORDERT) ?? 0), true) : null;
  if (ungedeckt) throw new SteuernFehler(`Ausschüttung: ${ungedeckt}`);
  const kapitalhinweise = pruefeKapital({ jahr: h.jahr, rechtsform, eigenkapital, stammkapital, nichtEingefordert: stand.nichtEingefordert, ruecklage: j.saldo("2015") });
  const ruecklage = ugRegelnGelten(rechtsform, stammkapital, h.jahr) ? ugRuecklage(ergebnis, Math.max(-vortrag, 0), h.jahr) : 0;
  j.schliesse(tag(h.jahr, 12, 31), "2040", "2015", ruecklage, "Einstellung in die gesetzliche Rücklage der UG");
  const bilanz = erstelleBilanz(h, j, ergebnis, ruecklage);

  const { salden } = h.vorjahr;
  const plan = [...j.konten.values()];
  const offenlegung = pruefeOffenlegung(
    h,
    { bilanzsummeCent: bilanz.summeCent, umsatzCent: 0, arbeitnehmer: 0 },
    g ? { bilanzsummeCent: bilanz.summeCent, umsatzCent: 0, arbeitnehmer: 0 } : {
      bilanzsummeCent: summe(plan.filter((k) => k.art === "aktiv").map((k) => salden.get(k.nummer) ?? 0)),
      umsatzCent: h.vorjahr.umsatz,
      arbeitnehmer: h.vorjahr.arbeitnehmer,
    },
    g !== null,
  );
  const schlusssalden = plan
    .filter((k) => (k.art === "aktiv" || k.art === "passiv") && k.nummer !== "2040")
    .map((k): [string, Cent] => [k.nummer, k.nummer === "2030" ? ergebnis - ruecklage : j.saldo(k.nummer)]);

  const abschluss = {
    jahr: h.jahr, bilanz, guv, ergebnisVorSteuernCent: vorSteuern, jahresergebnisCent: ergebnis, koerperschaftsteuer: kst, gewerbesteuer: gewst, steueraufwand,
    steuerlichesEinlagekontoCent: merk.einlagekonto,
    depot: merk.depot && {
      positionen: merk.depot.positionen, wertpapiere: merk.depot.wertpapiere, summe: merk.depot.summe, endbestand: merk.depot.endbestand, vorabpauschalen: merk.depot.vorabpauschalen, korrekturen: merk.depot.korrekturen, ueberleitung: merk.depot.ueberleitung, anlagen: merk.depot.anlagen, ausland: merk.depot.angerechnet,
    },
  };
  return {
    art: "holding",
    firma: h.gesellschaft.name,
    gruendung: g && { beginn: g.vertrag, eintragung: g.eintragung, gewerbesteuerBeginn: gewerbesteuerBeginn(g), eroeffnungsbilanz: eroeffnungsbilanz(g), gruendungskostenCent: gruendungskosten?.summeCent ?? 0 },
    annahmen: erklaereAnnahmen(h, merk.wandlungen),
    ...abschluss,
    guv: guv.filter((p) => p.betragCent !== 0),
    einstellungRuecklageCent: ruecklage,
    steuerbilanz: {
      wahl: h.wahlrechte.kleineAbgrenzung,
      abgrenzungHandelsbilanzCent: j.saldo("1600"),
      abgrenzungSteuerbilanzCent: j.saldo("1600") - merk.abgrenzungNurHandelsbilanz,
      ergebnisCent: kst.andereAbgrenzung,
      rechnungen: merk.abgrenzungen,
    },
    umsatzsteuer,
    ausstehendeEinlagen: ausstehendeEinlagen(h),
    ausschuettbarerGewinnFolgejahrCent: Math.max(vortrag + ergebnis - ruecklage, 0),
    offenlegung,
    anhang: anhangspunkte(h, j, bilanz),
    fristen: berechneFristen(h.jahr, umsatzsteuer.jahreserklaerungNoetig),
    ausfuellhilfe: ausfuellhilfe(abschluss),
    saldenliste: plan.map((k) => ({ konto: k.nummer, name: k.name, saldoCent: j.sollsaldo(k.nummer) })).filter((s) => s.saldoCent !== 0),
    buchungen: j.saetze,
    folgejahr: {
      vorjahr: {
        salden: Object.fromEntries(schlusssalden.filter(([, cent]) => cent !== 0).map(([konto, cent]) => [konto, alsEingabe(cent)])),
        stammkapitalLautVertrag: alsEingabe(stammkapital),
        verlustvortragKoerperschaftsteuer: alsEingabe(kst.verlustvortragJahresende),
        verlustvortragGewerbesteuer: alsEingabe(gewst.verlustvortragJahresende),
        einlagekonto: alsEingabe(merk.einlagekonto),
        feststellung: null,
        umsatz: "0,00",
        arbeitnehmer: 0,
        abgrenzungNurHandelsbilanz: alsEingabe(merk.abgrenzungNurHandelsbilanz),
      },
      zinsenJahresbeginn: Object.fromEntries([...buchhalter.offeneZinsen()].map(([name, cent]) => [name, alsEingabe(cent)])),
      ...(merk.depot ? { depot: merk.depot.folgejahr } : {}),
    },
    offen: offeneAuslandsrechnungen(umsatzsteuer),
    hinweise: [
      ...(g ? gruendungshinweise(g, gewst.kostenVorBeginn, merk.ganzVorGewerbesteuer, merk.kostenAbGewerbesteuer, rechtsform, "beim Vorgang als „zeitraum“") : []),
      ...(gruendungskosten?.hinweise ?? []),
      ...einlagenhinweise(stand, g ?? h.einlagen, true, h.gesellschaft.gesellschafter.length === 1),
      ...kapitalhinweise,
      ...(h.vorgaenge.some((v) => v.art === "kosten") ? [textpruefungHinweis("als „nebenleistung“ an den Vorgang", "zu „steuerzahlung“", "nicht-abziehbar")] : []),
      ...umsatzsteuerHinweise(h, umsatzsteuer, merk.umsatzsteuer),
      ...werthaltigkeit(h, j, eigenkapital),
      ...sammleHinweise(h, { kst, gewst, bilanz, merk, freiesKapital: eigenkapital - stammkapital, ergebnis, ruecklage }),
    ],
    nichtUnterstuetzt: merk.depot ? HOLDING_NICHT_UNTERSTUETZT : OHNE_DEPOT_NICHT_UNTERSTUETZT,
  };
}

/** Saldenliste für ein E-Bilanz-Programm: Konto;Saldo;Name, Soll positiv, ohne Kopfzeile. */
export function saldenlisteCsv(salden: readonly Saldo[]): string {
  // Trennzeichen und Sonderzeichen in Namen würden die Spalten verschieben oder den Import stören.
  const sauber = (name: string): string => name.replace(/[^\p{L}\p{N} .,&%()/+-]/gu, " ").replace(/\s+/g, " ").trim();
  return salden.map((s) => `${s.konto};${alsEingabe(s.saldoCent)};${sauber(s.name)}\n`).join("");
}
