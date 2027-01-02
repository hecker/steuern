/** Bausteine für den Vergleich privat oder Firma. Der Vergleich für Wohnungen und der für Ferienwohnungen rechnen beide damit. */
import { koerperschaftsteuersatz } from "../aktienvergleich/aktienvergleich.ts";
import { spaetestesEnde } from "../beteiligungswechsel/beteiligungswechsel.ts";
import { type Tag, plusMonate, plusTage, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, anteil, summe } from "../gemeinsam/geld.ts";
import type { Wissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { abgerundet, gewerbesteuer, hinzurechnungFinanzierung } from "../holding/steuern.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";

/** Ob Mieten und Verkauf frei von Gewerbesteuer bleiben: immer, nur vor dem Jahr des Verkaufs, oder nie */
export type Kuerzung = "immer" | "ohne-verkaufsjahr" | "keine";
export const KUERZUNGEN: readonly Kuerzung[] = ["immer", "ohne-verkaufsjahr", "keine"];

/** Was die Immobilie der Firma in einem Jahr bringt */
export interface Firmenobjektjahr { jahr: number; mieteCent: Cent; kostenCent: Cent; grundsteuerCent: Cent; abschreibungCent: Cent }
export interface Kreditjahr { zinsenCent: Cent; tilgungCent: Cent; restschuldCent: Cent }
export interface Firmenjahr {
  zinsenCent: Cent; tilgungCent: Cent; firmenkostenCent: Cent;
  /** Gewinn für die Körperschaftsteuer vor Abzug alter Verluste, im letzten Jahr mit Verkauf */
  einkommenCent: Cent;
  koerperschaftsteuerCent: Cent; solidaritaetszuschlagCent: Cent; gewerbesteuerCent: Cent; nachgelegtCent: Cent; guthabenCent: Cent;
}

export const GEPLANTE_GESETZE: readonly string[] = [
  "Einkommensteuerreformgesetz 2027: Der Entwurf der Bundesregierung sieht 45 % ab 250.000 € und 47 % ab 280.000 € Einkommen vor, schon ab 2027. Am 01.01.2027 nicht beschlossen, nicht eingerechnet.",
  "Gesetz zur Weiterentwicklung der Grunderwerbsteuer: Ein Entwurf des Bundesfinanzministeriums vom 23.11.2026 will ab 01.07.2027 mehr Fälle mit Anteilen besteuern und Umbauten in Konzernen breiter befreien. Nicht beschlossen, nicht eingerechnet.",
];

export const vomSatz = (betrag: Cent, satz: number): Cent => anteil(betrag, satz, 100 * EIN_PROZENT);
export const wachse = (betrag: Cent, satz: number): Cent => vomSatz(betrag, 100 * EIN_PROZENT + satz);

export function kreditplan(betrag: Cent, zins: Prozent, tilgung: Prozent, jahre: number): Kreditjahr[] {
  const rate = vomSatz(betrag, zins + tilgung);
  let rest = betrag;
  return Array.from({ length: jahre }, () => {
    const zinsen = vomSatz(rest, zins);
    const getilgt = Math.min(Math.max(rate - zinsen, 0), rest);
    rest -= getilgt;
    return { zinsenCent: zinsen, tilgungCent: getilgt, restschuldCent: rest };
  });
}

/** Geld auf dem Konto eines Weges. Fehlt etwas, legt der Mensch es aus eigenem Geld nach. */
export class Konto {
  stand = 0;
  eingezahlt: Cent;
  constructor(anfangs: Cent) { this.eingezahlt = anfangs; }
  buche(zufluss: Cent): Cent {
    const neu = this.stand + zufluss;
    const nachgelegt = Math.max(-neu, 0);
    this.stand = neu + nachgelegt;
    this.eingezahlt += nachgelegt;
    return nachgelegt;
  }
}

/** Einkommensteuer mit dem eigenen Satz und Solidaritätszuschlag. Ein Minus ist eine Ersparnis bei anderen Einkünften. */
export function persoenlicheSteuer(betrag: Cent, satz: Prozent, soli: boolean, saetze: Wissen): Cent {
  const steuer = vomSatz(Math.abs(betrag), satz);
  const gesamt = steuer + (soli ? abgerundet(steuer, saetze.wert("soli"), 1) : 0);
  return betrag < 0 && gesamt > 0 ? -gesamt : gesamt;
}

/** Auf Antrag statt 25 %: Ein Teil der Ausschüttung bleibt frei, der Rest zählt mit dem eigenen Satz. Der Sparer-Pauschbetrag gilt dann nicht (§ 32d Abs. 2 Nr. 3 Satz 2 EStG). */
export const teileinkuenftesteuer = (ausschuettung: Cent, satz: Prozent, soli: boolean, saetze: Wissen, wissen: Wissen): Cent =>
  persoenlicheSteuer(ausschuettung - anteil(ausschuettung, wissen.wert("teileinkuenfteSteuerfrei"), 100), satz, soli, saetze);

/** Liegt ein privater Verkauf noch in den zehn Jahren seit dem Kauf (§ 23 Abs. 1 Satz 1 Nr. 1 EStG)? Es zählen die Verträge. */
export function zehnjahresfrist(anschaffung: Tag, verkauf: Tag, haltefristJahre: number): { steuerpflichtig: boolean; steuerfreiAb: Tag } {
  const fristende = plusMonate(anschaffung, 12 * haltefristJahre);
  const sicher = spaetestesEnde(fristende);
  if (verkauf > fristende && verkauf <= sicher) {
    throw new SteuernFehler(`Die zehn Jahre seit dem Kaufvertrag enden am ${tagAlsText(fristende)}, an einem Wochenende oder Feiertag, vielleicht nur in manchen Bundesländern. Ob sich das Ende verschiebt (§ 108 Abs. 3 AO), ist hier nicht eindeutig. Sicher ist ein Verkaufsvertrag ab dem ${tagAlsText(plusTage(sicher, 1))}.`);
  }
  return { steuerpflichtig: verkauf <= fristende, steuerfreiAb: plusTage(sicher, 1) };
}

export function mitVerlusten(steuer: "koerperschaftsteuer" | "gewerbesteuer", gewinn: Cent, vortrag: Cent, jahr: number, startjahr: number): { rest: Cent; zuVersteuern: Cent } {
  const { abzug, rest } = verlustabzug(steuer, gewinn, vortrag, jahr, false, startjahr);
  return { rest, zuVersteuern: Math.max(gewinn, 0) - abzug };
}

export function firmensteuer(zuVersteuern: Cent, jahr: number, saetze: Wissen): { kst: Cent; soli: Cent } {
  const kst = abgerundet(zuVersteuern, koerperschaftsteuersatz(jahr, saetze), saetze.wert("rundungKoerperschaftsteuer"));
  return { kst, soli: abgerundet(kst, saetze.wert("soli"), 1) };
}

export interface Vermieterangaben {
  startjahr: number; saetze: Wissen; objekt: readonly Firmenobjektjahr[];
  kredit: { betrag: Cent; zinssatz: Prozent; tilgung: Prozent };
  /** je Jahr */
  firmenkosten: readonly Cent[];
  hebesatz: number; kuerzung: Kuerzung;
  /** Geld, das zu Beginn in die Firma kommt */
  anfangsCent: Cent;
  verkauf: { preisCent: Cent; kostenCent: Cent; buchwertCent: Cent };
  /** Gewinn ohne Geldeingang, je Jahr: verdeckte Gewinnausschüttung (§ 8 Abs. 3 Satz 2 KStG) */
  verdecktCent?: readonly Cent[];
  /** Was nach einem Jahr vor dem Verkaufsjahr ausgezahlt wird */
  ausschuettung?: (jahresueberschussCent: Cent, guthabenCent: Cent) => Cent;
}

/** Die Firma, der die Immobilie gehört, bis nach dem Verkauf */
export function rechneVermieter(a: Vermieterangaben): { jahre: Firmenjahr[]; konto: Konto } {
  const { objekt, firmenkosten, kuerzung, startjahr, saetze, verkauf: v } = a;
  const kredit = kreditplan(a.kredit.betrag, a.kredit.zinssatz, a.kredit.tilgung, objekt.length);
  const konto = new Konto(a.anfangsCent);
  let vortrag = 0;
  let vortragGewerbe = 0;
  const jahre = objekt.map((o, i): Firmenjahr => {
    const k = kredit[i]!;
    const letztes = i === objekt.length - 1;
    const verdeckt = a.verdecktCent?.[i] ?? 0;
    const verkaufsgewinn = letztes ? summe([v.preisCent, -v.kostenCent, -v.buchwertCent]) : 0;
    const einkommen = summe([o.mieteCent, -o.kostenCent, -firmenkosten[i]!, -k.zinsenCent, -o.abschreibungCent, verkaufsgewinn, verdeckt]);
    const verrechnet = mitVerlusten("koerperschaftsteuer", einkommen, vortrag, o.jahr, startjahr);
    vortrag = verrechnet.rest;
    const { kst, soli } = firmensteuer(verrechnet.zuVersteuern, o.jahr, saetze);

    // Gewinn, ein Viertel der Zinsen über dem Freibetrag, minus Grundsteuer (§ 9 Nr. 1 Satz 1 GewStG).
    const gewerbeertrag = summe([einkommen, hinzurechnungFinanzierung(k.zinsenCent, startjahr), -o.grundsteuerCent]);
    let gewst = 0;
    // Die erweiterte Kürzung gibt es nur auf Antrag. In einem Verlustjahr bringt sie nichts, der Verlust bleibt dann für später.
    if (gewerbeertrag <= 0 || kuerzung === "keine" || (letztes && kuerzung === "ohne-verkaufsjahr")) {
      const gewerbe = mitVerlusten("gewerbesteuer", gewerbeertrag, vortragGewerbe, o.jahr, startjahr);
      vortragGewerbe = gewerbe.rest;
      gewst = gewerbesteuer(gewerbe.zuVersteuern, a.hebesatz, startjahr).gewerbesteuer;
    }
    const verkauf = letztes ? summe([v.preisCent, -v.kostenCent, -k.restschuldCent]) : 0;
    const nachgelegt = konto.buche(summe([o.mieteCent, -o.kostenCent, -firmenkosten[i]!, -k.zinsenCent, -k.tilgungCent, -kst, -soli, -gewst, verkauf]));
    if (!letztes && a.ausschuettung) konto.buche(-a.ausschuettung(summe([einkommen, -verdeckt, -kst, -soli, -gewst]), konto.stand));
    return {
      zinsenCent: k.zinsenCent, tilgungCent: k.tilgungCent, firmenkostenCent: firmenkosten[i]!, einkommenCent: einkommen, koerperschaftsteuerCent: kst, solidaritaetszuschlagCent: soli, gewerbesteuerCent: gewst,
      nachgelegtCent: nachgelegt, guthabenCent: konto.stand,
    };
  });
  return { jahre, konto };
}
