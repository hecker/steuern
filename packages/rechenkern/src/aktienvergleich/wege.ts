import { type Cent, anteil, summe } from "../gemeinsam/geld.ts";
import { type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { auslandsanrechnung } from "../holding/depot/rechnen.ts";
import { vorabpauschaleMitZins } from "../holding/depot/vorabpauschale.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { abgerundet, vomHundert } from "../holding/steuern.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";
import type { Aktienvergleichsdatei } from "./format.ts";

export interface Privatjahr {
  dividendeCent: Cent;
  verkaufsgewinnCent: Cent;
  steuerCent: Cent;
  nachgelegtCent: Cent;
  wertEndeCent: Cent;
  /** Nur Fonds: Vorabpauschale für das Vorjahr */
  vorabpauschaleCent?: Cent;
  /** Nur ausländische Aktien: einbehalten und davon angerechnet */
  quellensteuerCent?: Cent;
  angerechnetCent?: Cent;
}

export interface Holdingjahr {
  dividendeCent: Cent;
  verkaufsgewinnCent: Cent;
  kostenCent: Cent;
  /** Gewinn für die Körperschaftsteuer vor Abzug alter Verluste */
  einkommenCent: Cent;
  koerperschaftsteuerCent: Cent;
  solidaritaetszuschlagCent: Cent;
  gewerbesteuerCent: Cent;
  nachgelegtCent: Cent;
  wertEndeCent: Cent;
  vorabpauschaleCent?: Cent;
  quellensteuerCent?: Cent;
  angerechnetCent?: Cent;
}

/** 25 % und Solidaritätszuschlag auf Kapitalerträge nach dem Pauschbetrag. Ausländische Steuer mindert die 25 % (§ 32d Abs. 1 Satz 4 und Abs. 5 EStG). */
export function abgeltungsteuer(ertraege: Cent, pauschbetrag: Cent, w: Wissen, auslaendisch: Cent = 0): Cent {
  const steuer = Math.max(vomHundert(Math.max(ertraege - pauschbetrag, 0), w.wert("abgeltungsteuer")) - auslaendisch, 0);
  return steuer + abgerundet(steuer, w.wert("soli"), 1);
}

export function koerperschaftsteuersatz(jahr: number, w: Wissen): number {
  return w.wert(`koerperschaftsteuer${Math.min(Math.max(jahr, 2027), 2032)}`);
}

const wachse = (wert: Cent, satz: number): Cent => anteil(wert, 100 * EIN_PROZENT + satz, 100 * EIN_PROZENT);
const vomWert = (wert: Cent, satz: number): Cent => anteil(wert, satz, 100 * EIN_PROZENT);
const alsPreis = (cent: Cent): bigint => BigInt(cent) * 10n ** 16n;

/** Was auf beiden Wegen gleich abläuft: Wert, Kaufkosten, Ausschüttung, Kurs und Vorabpauschale. */
abstract class Weg {
  wert: Cent;
  protected kaufkosten: Cent;
  /** Vorabpauschale des letzten Jahres, sie zählt erst im nächsten */
  private vorabOffen: Cent = 0;
  /** Schon versteuerte Vorabpauschalen. Sie mindern den Gewinn beim Verkauf in voller Höhe (§ 19 Abs. 1 Satz 3 und 4 InvStG). */
  private vorabSumme: Cent = 0;
  protected readonly d: Aktienvergleichsdatei;
  protected readonly w: Wissen;

  constructor(start: Cent, d: Aktienvergleichsdatei, w: Wissen) {
    this.wert = start;
    this.kaufkosten = start;
    this.d = d;
    this.w = w;
  }

  /** Ertrag und Kurs eines Jahres. Im letzten Jahr wird am Ende alles verkauft. */
  protected entwickle(letztes: boolean): { dividende: Cent; kurs: Cent; gewinn: Cent; steuergewinn: Cent; vorab: Cent; quellensteuer: Cent; anrechenbar: Cent } {
    const { anlage } = this.d;
    const dividende = vomWert(this.wert, this.d.dividende);
    const kurs = wachse(this.wert, this.d.kursentwicklung);
    const vorab = this.vorabOffen;
    this.vorabSumme += vorab;
    this.vorabOffen = 0;
    if (!letztes && (anlage.art === "aktienfonds" || anlage.art === "mischfonds")) {
      // Wiederangelegt wird erst am Jahresanfang. Deshalb zählt jeder Bestand für das ganze Jahr.
      const preise = { preisAnfang: alsPreis(this.wert), preisEnde: alsPreis(kurs), ausschuettung: alsPreis(dividende), zukaeufe: [] };
      this.vorabOffen = vorabpauschaleMitZins(10n ** 18n, preise, ladeWissen("wertpapiere", this.d.startjahr).wert("basisertragFaktor"), anlage.basiszins / EIN_PROZENT);
    }
    const gewinn = letztes ? kurs - this.kaufkosten : 0;
    const [quellensteuer, anrechenbar] = anlage.art === "auslaendische-aktien" ? [vomWert(dividende, anlage.quellensteuer), vomWert(dividende, anlage.anrechenbar)] : [0, 0];
    return { dividende, kurs, gewinn, steuergewinn: letztes ? gewinn - this.vorabSumme : 0, vorab, quellensteuer, anrechenbar };
  }

  /** Legt an, was übrig ist, und füllt einen Fehlbetrag auf. */
  protected lege(kurs: Cent, uebrig: Cent): void {
    this.wert = kurs + uebrig;
    this.kaufkosten += uebrig;
  }

  /** Eigenes Geld am Jahresende */
  legeNach(betrag: Cent): void {
    this.wert += betrag;
    this.kaufkosten += betrag;
  }

  /** Felder, die es nur bei dieser Anlage gibt */
  protected zusatz(vorab: Cent, quellensteuer: Cent, angerechnet: Cent): Pick<Privatjahr, "vorabpauschaleCent" | "quellensteuerCent" | "angerechnetCent"> {
    const { art } = this.d.anlage;
    if (art === "auslaendische-aktien") return { quellensteuerCent: quellensteuer, angerechnetCent: angerechnet };
    return art === "aktienfonds" || art === "mischfonds" ? { vorabpauschaleCent: vorab } : {};
  }
}

export class Privatweg extends Weg {
  verlust: Cent = 0;
  /** Steuer auf Bitcoin, wenn der Entwurf Gesetz würde */
  steuerNachEntwurf: Cent = 0;
  private zuletztNachgelegt: Cent = 0;

  override legeNach(betrag: Cent): void {
    super.legeNach(betrag);
    this.zuletztNachgelegt = betrag;
  }

  /** Liefert das Jahr ohne nachgelegtes Geld und was für Steuern fehlt. */
  rechne(letztes: boolean, pauschbetrag: Cent): { jahr: Privatjahr; fehlt: Cent } {
    const { anlage } = this.d;
    const e = this.entwickle(letztes);
    let steuer: Cent;
    let angerechnet = 0;
    if (anlage.art === "bitcoin") {
      steuer = letztes ? this.bitcoinsteuer(e.kurs, e.gewinn, anlage.steuersatz) : 0;
      if (letztes) this.steuerNachEntwurf = abgeltungsteuer(e.gewinn, pauschbetrag, this.w);
      this.verlust = Math.max(-e.gewinn, 0);
    } else if (anlage.art === "aktienfonds" || anlage.art === "mischfonds") {
      // Verluste mit Fonds mindern auch Ausschüttungen, aber nur mit demselben Teil wie Gewinne (§§ 20 und 21 InvStG).
      const ertrag = summe([e.dividende, e.vorab, e.steuergewinn]);
      const steuerbar = ertrag - vomHundert(ertrag, this.w.wert(anlage.art === "aktienfonds" ? "teilfreistellungAktienfonds" : "teilfreistellungMischfonds"));
      this.verlust = Math.max(-steuerbar, 0);
      steuer = abgeltungsteuer(steuerbar, pauschbetrag, this.w);
    } else {
      // Verluste aus Aktien mindern keine Dividenden (§ 20 Abs. 6 Satz 4 EStG).
      this.verlust = Math.max(-e.gewinn, 0);
      const ertraege = e.dividende + Math.max(e.gewinn, 0);
      const deutsche = vomHundert(Math.max(ertraege - pauschbetrag, 0), this.w.wert("abgeltungsteuer"));
      angerechnet = Math.min(e.anrechenbar, vomHundert(e.dividende, this.w.wert("auslaendischeSteuerHoechstens")), deutsche);
      steuer = abgeltungsteuer(ertraege, pauschbetrag, this.w, angerechnet);
    }
    const uebrig = summe([e.dividende, -e.quellensteuer, -steuer]);
    this.lege(e.kurs, uebrig);
    return {
      jahr: { dividendeCent: e.dividende, verkaufsgewinnCent: e.gewinn, steuerCent: steuer, nachgelegtCent: 0, wertEndeCent: this.wert, ...this.zusatz(e.vorab, e.quellensteuer, angerechnet) },
      fehlt: letztes ? 0 : Math.max(-uebrig, 0),
    };
  }

  /** Verkauft wird am 31.12. Was am 31.12. davor gekauft wurde, ist genau ein Jahr alt und damit noch nicht frei. Nach einem Jahr Laufzeit gilt das für alles. */
  private bitcoinsteuer(kurs: Cent, gewinn: Cent, steuersatz: number): Cent {
    const innerhalb = this.d.jahre <= this.w.wert("haltefristKrypto") ? gewinn : wachse(this.zuletztNachgelegt, this.d.kursentwicklung) - this.zuletztNachgelegt;
    if (kurs <= 0 || innerhalb < this.w.wert("freigrenzeKrypto")) return 0;
    return anteil(innerhalb, steuersatz, 100 * EIN_PROZENT);
  }
}

export class Holdingweg extends Weg {
  /** Geld des Gesellschafters in der Holding. Es kommt am Ende steuerfrei zurück. */
  einlagen: Cent;
  private verlustKoerperschaftsteuer: Cent = 0;
  private verlustGewerbesteuer: Cent = 0;

  constructor(start: Cent, einlagen: Cent, d: Aktienvergleichsdatei, w: Wissen) {
    super(start, d, w);
    this.einlagen = einlagen;
  }

  override legeNach(betrag: Cent): void {
    super.legeNach(betrag);
    this.einlagen += betrag;
  }

  rechne(jahr: number, letztes: boolean): { jahr: Holdingjahr; fehlt: Cent } {
    const { d, w } = this;
    const e = this.entwickle(letztes);
    const [einkommen, gewerbeertrag] = this.einkommen(e);
    const k = verlustabzug("koerperschaftsteuer", einkommen, this.verlustKoerperschaftsteuer, jahr, false, d.startjahr);
    const g = verlustabzug("gewerbesteuer", gewerbeertrag, this.verlustGewerbesteuer, d.startjahr);
    const zuVersteuern = Math.max(einkommen, 0) - k.abzug;
    const gewerbe = Math.max(gewerbeertrag, 0) - g.abzug;
    this.verlustKoerperschaftsteuer = k.rest;
    this.verlustGewerbesteuer = g.rest;

    const tariflich = abgerundet(zuVersteuern, koerperschaftsteuersatz(jahr, w), w.wert("rundungKoerperschaftsteuer"));
    // Zu den ausländischen Einkünften zählt die Dividende nach Abzug der Kosten (§ 26 Abs. 1 KStG mit § 34c Abs. 1 Satz 4 EStG).
    const ausland = e.anrechenbar > 0 ? [{ land: "", einkuenfteCent: Math.max(e.dividende - d.laufendeKosten, 0), einbehaltenCent: e.quellensteuer, anrechenbarCent: e.anrechenbar }] : [];
    const angerechnet = summe(auslandsanrechnung(ausland, tariflich, einkommen).map((a) => a.angerechnetCent));
    const kst = abgerundet(tariflich - angerechnet, 100, w.wert("rundungKoerperschaftsteuer"));
    const soli = abgerundet(kst, w.wert("soli"), 1);
    const messbetrag = abgerundet(abgerundet(gewerbe, 100, w.wert("rundungGewerbeertrag")), w.wert("messzahl"), w.wert("rundungMessbetrag"));
    const gewst = abgerundet(messbetrag, d.hebesatz, 1);
    const uebrig = summe([e.dividende, -e.quellensteuer, -d.laufendeKosten, -kst, -soli, -gewst]);
    this.lege(e.kurs, uebrig);
    return {
      jahr: {
        dividendeCent: e.dividende, verkaufsgewinnCent: e.gewinn, kostenCent: d.laufendeKosten, einkommenCent: einkommen, koerperschaftsteuerCent: kst,
        solidaritaetszuschlagCent: soli, gewerbesteuerCent: gewst, nachgelegtCent: 0, wertEndeCent: this.wert, ...this.zusatz(e.vorab, e.quellensteuer, angerechnet),
      },
      // Im letzten Jahr deckt der Verkauf einen Fehlbetrag.
      fehlt: letztes ? 0 : Math.max(-uebrig, 0),
    };
  }

  /** Gewinn für Körperschaftsteuer und Gewerbesteuer, vor alten Verlusten */
  private einkommen(e: { dividende: Cent; gewinn: Cent; steuergewinn: Cent; vorab: Cent }): [koerperschaftsteuer: Cent, gewerbesteuer: Cent] {
    const { anlage, laufendeKosten, davonFuerFonds } = this.d;
    if (anlage.art === "bitcoin") return [e.gewinn - laufendeKosten, e.gewinn - laufendeKosten];
    if (anlage.art === "aktienfonds" || anlage.art === "mischfonds") {
      const wertpapiere = ladeWissen("wertpapiere", this.d.startjahr);
      const ertrag = summe([e.dividende, e.vorab, e.steuergewinn, -davonFuerFonds]);
      const frei = vomHundert(ertrag, wertpapiere.wert(anlage.art === "aktienfonds" ? "teilfreistellungAktienfonds" : "teilfreistellungMischfonds"));
      const uebrigeKosten = laufendeKosten - davonFuerFonds;
      return [ertrag - frei - uebrigeKosten, ertrag - vomHundert(frei, wertpapiere.wert("teilfreistellungGewerbesteuer")) - uebrigeKosten];
    }
    // Unter 1 % ist die Dividende immer Streubesitz: voll steuerpflichtig, ohne weitere Hinzurechnung bei der Gewerbesteuer.
    // Ein Verlust aus dem Verkauf ist nicht abziehbar (§ 8b Abs. 3 Satz 3 KStG).
    const einkommen = summe([e.dividende, vomHundert(Math.max(e.gewinn, 0), this.w.wert("nichtAbziehbarVerkauf")), -laufendeKosten]);
    return [einkommen, einkommen];
  }
}
