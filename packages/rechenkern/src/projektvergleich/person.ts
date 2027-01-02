/** Einkommensteuer und Soli einer Person oder eines Paares für ein Jahr, mit allem, was ein Projekt dazubringt. */
import { familienausgleich, kinderfreibetrag, kindergeld } from "../einkommensteuer/abzuege.ts";
import { freibetragAnteile } from "../einkommensteuer/freibetrag.ts";
import { ab, auf, einkunft } from "../einkommensteuer/runden.ts";
import { solidaritaetszuschlag, tariflicheEinkommensteuer } from "../einkommensteuer/tarif.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { type Cent, anteil, summe } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { abgerundet, gewerbesteuer, vomHundert } from "../holding/steuern.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";
import type { Projektvergleichsdatei } from "./format.ts";

export interface Privatjahr {
  /** Laufender Gewinn oder Verlust als Selbstständiger */
  betrieb: Cent;
  /** Gewinn aus dem Verkauf des Betriebs (§ 16, § 18 Abs. 3 EStG) */
  betriebsverkauf: Cent;
  gehalt: Cent;
  ausschuettung: Cent;
  /** Gewinn aus dem Verkauf von 100 % der Anteile (§ 17 EStG), vor dem Teileinkünfteverfahren. Negativ: Verlust beim Verkauf oder bei der Auflösung (§ 17 Abs. 4 EStG) */
  anteilsverkauf: Cent;
  /** Verlustvortrag vom Ende des Vorjahres (§ 10d Abs. 4 EStG) */
  verlustvortrag: Cent;
  /** So viel Gewerbesteuer ist höchstens anrechenbar, für alle Betriebe zusammen. null: nur die aus dem Betrieb, den es schon gibt */
  anrechenbar: Cent | null;
}
export const NICHTS: Privatjahr = { betrieb: 0, betriebsverkauf: 0, gehalt: 0, ausschuettung: 0, anteilsverkauf: 0, verlustvortrag: 0, anrechenbar: null };

export interface Privatsteuer {
  steuerCent: Cent;
  /** Beiträge zur Kranken- und Pflegeversicherung, die dazukommen, geschätzt */
  krankenkasseCent: Cent;
  verlustvortrag: Cent;
}

/** § 35 Abs. 1 EStG: Vielfaches des Messbetrags, höchstens die Gewerbesteuer, für jeden Betrieb einzeln (BMF zu § 35 EStG, Rn. 9) */
export function anrechenbar(g: { messbetrag: Cent; gewerbesteuer: Cent }, startjahr: number): Cent {
  const faktor = ladeWissen("einkommensteuer", ladeWissen("vorauszahlungen", startjahr).wert("tarifjahr")).wert("gewerbesteuerFaktor");
  return Math.min(auf(g.messbetrag * faktor), auf(g.gewerbesteuer));
}

const KEINE = { messbetrag: 0, gewerbesteuer: 0, vortrag: 0 };
/** Gewerbesteuer des Betriebs, den es schon gibt, ohne das Projekt */
export function gewerbesteuerVorhanden(d: Projektvergleichsdatei): typeof KEINE {
  const b = d.vorhandenerBetrieb;
  return b && b.hebesatz !== null ? gewerbesteuerPerson(b.gewinn, 0, b.hebesatz, d.startjahr) : KEINE;
}

export class Person {
  private readonly d: Projektvergleichsdatei;
  private readonly tarifjahr: number;
  private readonly kinder: { freibetragCent: Cent; kindergeldCent: Cent }[];
  private readonly anrechenbarVorhanden: Cent;
  private readonly ohneProjekt: Cent;

  constructor(d: Projektvergleichsdatei) {
    this.d = d;
    this.tarifjahr = ladeWissen("vorauszahlungen", d.startjahr).wert("tarifjahr");
    const w = ladeWissen("einkommensteuer", this.tarifjahr);
    this.kinder = d.person.kinder.map((k) => ({ freibetragCent: kinderfreibetrag({ ...k, monate: 12 }, w), kindergeldCent: kindergeld({ ...k, monate: 12 }, w) }));
    this.anrechenbarVorhanden = anrechenbar(gewerbesteuerVorhanden(d), d.startjahr);
    this.ohneProjekt = this.rechne(NICHTS, d.startjahr).steuerCent;
  }

  /** Steuer, die das Projekt in diesem Jahr dazubringt. Negativ: So viel spart sein Verlust. */
  mehrsteuer(x: Privatjahr, jahr: number): Privatsteuer {
    const s = this.rechne(x, jahr);
    return { ...s, steuerCent: s.steuerCent - this.ohneProjekt };
  }

  /** Was das Projekt an Beiträgen dazubringt (§ 240 SGB V, § 3 der Grundsätze für Selbstzahler). Bis zum Mindestbetrag und über der Grenze ändert sich nichts. */
  private beitraege(x: Privatjahr): { dazuCent: Cent; abziehbarCent: Cent } {
    const { krankenkasse: k, startjahr } = this.d;
    if (!k) return { dazuCent: 0, abziehbarCent: 0 };
    const w = ladeWissen("projektvergleich", startjahr);
    // Ein Verlust mindert nur anderes Einkommen aus selbstständiger Arbeit, nicht z. B. Lohn.
    const vorher = this.d.vorhandenerBetrieb?.gewinn ?? 0;
    const selbststaendig = Math.max(vorher + x.betrieb + x.betriebsverkauf, 0) - vorher;
    const kapital = k.ausschuettungenZaehlen ? Math.max(x.ausschuettung - w.wert("beitragKapitalKosten"), 0) : 0;
    const zaehlt = (cent: Cent): Cent => Math.min(Math.max(cent, w.wert("beitragMindestens")), k.grenze);
    const [mit, ohne] = [zaehlt(k.einnahmenOhneProjekt + selbststaendig + x.gehalt + kapital + Math.max(x.anteilsverkauf, 0)), zaehlt(k.einnahmenOhneProjekt)];
    const [kranken, pflege] = [k.beitragssatzKranken, k.beitragssatzPflege].map((satz) => anteil(mit, satz, 100 * EIN_PROZENT) - anteil(ohne, satz, 100 * EIN_PROZENT)) as [Cent, Cent];
    // Mit Krankengeld zählt ein Teil nicht als Sonderausgabe, der Rest ganz (§ 10 Abs. 1 Nr. 3 und Abs. 4 Satz 4 EStG).
    const ohneKrankengeld = k.mitKrankengeld ? kranken - anteil(kranken, ladeWissen("auszahlungsvergleich", startjahr).wert("krankengeldKuerzung"), 100) : kranken;
    return { dazuCent: kranken + pflege, abziehbarCent: ohneKrankengeld + pflege };
  }

  private rechne(x: Privatjahr, jahr: number): Privatsteuer {
    const { person: p, startjahr } = this.d;
    const wa = ladeWissen("ausschuettung", startjahr);
    const ausKapital = Math.max(x.ausschuettung - p.freierPauschbetrag, 0);
    if (p.teileinkuenfte) return this.tarif(x, x.ausschuettung - anteil(x.ausschuettung, wa.wert("teileinkuenfteSteuerfrei"), 100), jahr);
    const est = vomHundert(ausKapital, wa.wert("kapitalertragsteuer"));
    const ohne = this.tarif(x, 0, jahr);
    const abgeltung = { ...ohne, steuerCent: ohne.steuerCent + est + abgerundet(est, wa.wert("soliSatz"), 1) };
    // Günstigerprüfung (§ 32d Abs. 6 EStG)
    const imTarif = ausKapital > 0 ? this.tarif(x, ausKapital, jahr) : abgeltung;
    return imTarif.steuerCent < abgeltung.steuerCent ? imTarif : abgeltung;
  }

  private tarif(x: Privatjahr, kapital: Cent, jahr: number): Privatsteuer {
    const { person: p, startjahr } = this.d;
    const wp = ladeWissen("projektvergleich", startjahr);
    const beitraege = this.beitraege(x);
    const splitting = p.zusammenveranlagung;
    const betrieb = einkunft(x.betrieb);
    const betriebsverkauf = einkunft(x.betriebsverkauf);
    const lohn = einkunft(Math.max(x.gehalt - (p.eigenerLohn ? 0 : ladeWissen("auszahlungsvergleich", startjahr).wert("arbeitnehmerPauschbetrag")), 0));
    const teil = vomHundert(Math.max(x.anteilsverkauf, 0), ladeWissen("firmenverkauf", startjahr).wert("steuerpflichtigerTeil"));
    const anteilsverkauf = x.anteilsverkauf < 0 ? einkunft(0 - vomHundert(-x.anteilsverkauf, wp.wert("anteilsverlustTeil"))) : einkunft(teil - freibetragAnteile(teil, { teil: 1, ganzes: 1 }, startjahr).bleibt);
    const einkuenfte = [p.einkuenfte, betrieb, betriebsverkauf, lohn, ab(kapital), anteilsverkauf];

    // Erst gleicht sich alles im Jahr aus, der Rest geht in die nächsten Jahre (§ 2 Abs. 3, § 10d Abs. 2 EStG).
    const gesamt = summe(einkuenfte);
    const verlust = verlustabzug("einkommensteuer", gesamt, x.verlustvortrag, jahr, splitting, startjahr);
    const einkommen = Math.max(gesamt, 0) - verlust.abzug - p.abzuege - beitraege.abziehbarCent;

    // Fünftelregelung (§ 34 Abs. 1 EStG). Was Verluste und Abzüge mindern, trifft zuerst die laufenden Einkünfte.
    const nachTarif = (cent: Cent): Cent => tariflicheEinkommensteuer(ab(Math.max(cent, 0)), this.tarifjahr, splitting);
    const steuer = (cent: Cent): Cent => {
      const zuVersteuern = ab(Math.max(cent, 0));
      if (betriebsverkauf <= 0) return nachTarif(zuVersteuern);
      const teiler = wp.wert("fuenftel");
      const rest = zuVersteuern - betriebsverkauf;
      if (rest < 0) return teiler * nachTarif(Math.floor(zuVersteuern / teiler));
      return nachTarif(rest) + teiler * (nachTarif(rest + Math.floor(betriebsverkauf / teiler)) - nachTarif(rest));
    };
    // § 35 EStG: höchstens der Teil der Steuer, der auf laufende Gewerbe fällt. Gewinn und Verlust mehrerer Gewerbe gleichen sich dafür aus (BMF zu § 35 EStG, Rn. 16).
    const vorhandenesGewerbe = this.d.vorhandenerBetrieb?.art === "gewerbe" ? ab(this.d.vorhandenerBetrieb.gewinn) : 0;
    const projektIstGewerbe = this.d.projekt.art === "gewerbe";
    const gewerblich = Math.max(vorhandenesGewerbe + (projektIstGewerbe ? betrieb : 0), 0);
    const positive = summe([p.einkuenfte - vorhandenesGewerbe, gewerblich, projektIstGewerbe ? 0 : betrieb, betriebsverkauf, lohn, ab(kapital), anteilsverkauf].filter((e) => e > 0));
    const angerechnet = x.anrechenbar ?? this.anrechenbarVorhanden;
    const nachAnrechnung = (tariflich: Cent): Cent => (angerechnet === 0 || gewerblich === 0 ? tariflich : tariflich - Math.min(angerechnet, auf(anteil(tariflich, gewerblich, positive)), tariflich));

    const a = familienausgleich(this.kinder, einkommen, steuer);
    const zurueck = summe(a.kinder.map((k) => (k.freibetragBesser ? k.kindergeldCent : 0)));
    // Für den Soli zählen die Freibeträge immer (§ 3 Abs. 2 SolzG).
    const fuerSoli = nachAnrechnung(steuer(einkommen - summe(this.kinder.map((k) => k.freibetragCent))));
    return { steuerCent: nachAnrechnung(steuer(a.rest)) + zurueck + solidaritaetszuschlag(fuerSoli, this.tarifjahr, splitting), krankenkasseCent: beitraege.dazuCent, verlustvortrag: verlust.rest };
  }
}

/** Gewerbesteuer eines Einzelunternehmens mit Freibetrag. Der alte Verlust geht vor dem Freibetrag ab (§ 10a Satz 1, § 11 Abs. 1 GewStG). */
export function gewerbesteuerPerson(gewinn: Cent, vortrag: Cent, hebesatz: number, startjahr: number): { messbetrag: Cent; gewerbesteuer: Cent; vortrag: Cent } {
  const ertrag = einkunft(gewinn);
  const v = verlustabzug("gewerbesteuer", ertrag, vortrag, startjahr);
  const gerundet = abgerundet(Math.max(ertrag - v.abzug, 0), 100, ladeWissen("gewerbesteuer", startjahr).wert("ertragAbrundung"));
  const freibetrag = ladeWissen("einkommensteuer", ladeWissen("vorauszahlungen", startjahr).wert("tarifjahr")).wert("gewerbesteuerFreibetrag");
  const s = gewerbesteuer(gerundet - freibetrag, hebesatz, startjahr);
  return { messbetrag: s.messbetrag, gewerbesteuer: s.gewerbesteuer, vortrag: v.rest };
}
