/** Steuern, Verluste und Gewinn einer GmbH oder UG über mehrere Jahre */
import { koerperschaftsteuersatz } from "../aktienvergleich/wege.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { abgerundet, gewerbesteuer, ugRegelnGelten, ugRuecklage } from "../holding/steuern.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";
import type { Projektfirmenangaben } from "./format.ts";

export interface Firmenstand {
  verlustKoerperschaftsteuer: Cent;
  verlustGewerbesteuer: Cent;
  /** Gewinne minus Verluste minus Ausschüttungen seit dem Start. Unter null: Verlust in der Bilanz */
  gewinnvortrag: Cent;
  /** Gesetzliche Rücklage der UG, ein Teil von `gewinnvortrag` */
  ruecklage: Cent;
}
export const NEU: Firmenstand = { verlustKoerperschaftsteuer: 0, verlustGewerbesteuer: 0, gewinnvortrag: 0, ruecklage: 0 };

export interface Firmenergebnis {
  /** `gewinnvortrag` vor einer Ausschüttung dieses Jahres */
  stand: Firmenstand;
  steuerCent: Cent;
  jahresueberschussCent: Cent;
  /** Höchstens so viel darf sie ausschütten */
  ausschuettbarCent: Cent;
}

/** `einkommen` und `gewerbeertrag` weichen nur bei Dividenden und Anteilsverkäufen vom Gewinn ab. */
export function firmenjahr(f: Projektfirmenangaben, vorher: Firmenstand, gewinn: Cent, jahr: number, startjahr: number, einkommen: Cent = gewinn, gewerbeertrag: Cent = einkommen): Firmenergebnis {
  const w = ladeWissen("aktienvergleich", startjahr);
  const k = verlustabzug("koerperschaftsteuer", einkommen, vorher.verlustKoerperschaftsteuer, jahr, false, startjahr);
  const g = verlustabzug("gewerbesteuer", gewerbeertrag, vorher.verlustGewerbesteuer, startjahr);
  const kst = abgerundet(Math.max(einkommen, 0) - k.abzug, koerperschaftsteuersatz(jahr, w), w.wert("rundungKoerperschaftsteuer"));
  const steuerCent = kst + abgerundet(kst, w.wert("soli"), 1) + gewerbesteuer(gewerbeertrag - g.abzug, f.hebesatz, startjahr).gewerbesteuer;
  const jahresueberschussCent = gewinn - steuerCent;
  const ruecklage = vorher.ruecklage + (ugRegelnGelten(f.rechtsform, f.stammkapital, startjahr) ? ugRuecklage(jahresueberschussCent, Math.max(vorher.ruecklage - vorher.gewinnvortrag, 0), startjahr) : 0);
  const gewinnvortrag = vorher.gewinnvortrag + jahresueberschussCent;
  return { stand: { verlustKoerperschaftsteuer: k.rest, verlustGewerbesteuer: g.rest, gewinnvortrag, ruecklage }, steuerCent, jahresueberschussCent, ausschuettbarCent: Math.max(gewinnvortrag - ruecklage, 0) };
}

export const schuetteAus = (stand: Firmenstand, betrag: Cent): Firmenstand => ({ ...stand, gewinnvortrag: stand.gewinnvortrag - betrag });
