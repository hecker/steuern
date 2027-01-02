import type { Cent } from "../gemeinsam/geld.ts";
import { summe } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { abgerundet } from "../holding/steuern.ts";

export type Verluststeuer = "einkommensteuer" | "koerperschaftsteuer" | "gewerbesteuer";

/** Wo Sockel und Prozentsatz des Vortrags stehen */
const VORTRAG = {
  einkommensteuer: ["verluste", "vortragSockel", "vortragDarueber"],
  koerperschaftsteuer: ["koerperschaftsteuer", "verlustvortragSockel", "verlustvortragDarueber"],
  gewerbesteuer: ["gewerbesteuer", "verlustSockel", "verlustDarueber"],
} as const;

const RUECKTRAG = {
  einkommensteuer: ["verluste", "ruecktragHoechst", "ruecktragJahre"],
  koerperschaftsteuer: ["koerperschaftsteuer", "verlustruecktragHoechst", "verlustruecktragJahre"],
} as const;

export interface Verlustverrechnung {
  abzug: Cent;
  /** Vortrag am Jahresende, neue Verluste eingerechnet */
  rest: Cent;
}

/** Mindestbesteuerung: bis zum Sockel voll, darüber nur zu einem Teil */
const begrenzt = (gewinn: Cent, sockel: Cent, darueber: number): Cent => (gewinn <= sockel ? gewinn : sockel + abgerundet(gewinn - sockel, darueber, 1));

/** Was vom Gewinn höchstens abgezogen werden darf, wenn genug Verlust da ist. `rechtsjahr`: so weit reicht das Wissen, `jahr` darf bei einer Vorschau später liegen. */
export function hoechsterAbzug(steuer: Verluststeuer, gewinn: Cent, jahr: number, zusammen = false, rechtsjahr = jahr): Cent {
  if (gewinn <= 0) return 0;
  const [thema, sockelname, anteil] = VORTRAG[steuer];
  const w = ladeWissen(thema, rechtsjahr);
  // Einkommensteuer und Körperschaftsteuer: 70 % gelten nur bis 2027. Bei der Gewerbesteuer sind es immer 60 %.
  const spaeter = steuer !== "gewerbesteuer" && jahr > rechtsjahr ? ladeWissen("verluste", rechtsjahr) : null;
  const darueber = spaeter && jahr >= spaeter.wert("vortragGrenzeWiederAb") ? spaeter.wert("vortragDarueberSpaeter") : w.wert(anteil);
  return begrenzt(gewinn, w.wert(sockelname) * (zusammen ? 2 : 1), darueber);
}

/**
 * Verlustvortrag (§ 10d Abs. 2 EStG, § 8 Abs. 1 KStG, § 10a GewStG). `gewinn` ist bei der Einkommensteuer der Gesamtbetrag der Einkünfte.
 * `zusammen`: Zusammenveranlagung, der Sockel gilt doppelt. Gibt es nur bei der Einkommensteuer. `rechtsjahr` wie bei `hoechsterAbzug`.
 */
export function verlustabzug(steuer: Verluststeuer, gewinn: Cent, vortrag: Cent, jahr: number, zusammen = false, rechtsjahr = jahr): Verlustverrechnung {
  if (gewinn <= 0) return { abzug: 0, rest: vortrag - gewinn };
  const abzug = Math.min(vortrag, hoechsterAbzug(steuer, gewinn, jahr, zusammen, rechtsjahr));
  return { abzug, rest: vortrag - abzug };
}

export interface Verlustruecktrag {
  /** Abzug je Vorjahr, in der Reihenfolge von `vorjahre` */
  abzuege: Cent[];
  /** Was für spätere Jahre bleibt */
  rest: Cent;
}

/**
 * Verlustrücktrag (§ 10d Abs. 1 EStG, § 8 Abs. 1 KStG). Bei der Gewerbesteuer gibt es keinen (§ 10a GewStG).
 * `vorjahre`: was dort noch abgezogen werden kann, zuerst das Jahr direkt vor dem Verlust, dann das davor.
 */
export function verlustruecktrag(steuer: keyof typeof RUECKTRAG, verlust: Cent, vorjahre: readonly Cent[], jahr: number, zusammen = false): Verlustruecktrag {
  const [thema, hoechst, jahre] = RUECKTRAG[steuer];
  const w = ladeWissen(thema, jahr);
  let frei = Math.min(verlust, w.wert(hoechst) * (zusammen ? 2 : 1));
  const abzuege = vorjahre.slice(0, w.wert(jahre)).map((gewinn) => {
    const abzug = Math.min(frei, Math.max(gewinn, 0));
    frei -= abzug;
    return abzug;
  });
  return { abzuege, rest: verlust - summe(abzuege) };
}
