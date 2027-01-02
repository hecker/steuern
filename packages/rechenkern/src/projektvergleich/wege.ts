/** Dasselbe Projekt auf vier Wegen, Jahr für Jahr. Alles ist der Unterschied zu einem Leben ohne das Projekt. */
import { type Cent, anteil, summe } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { dividendeSteuerfrei, dividendensteuer, vomHundert } from "../holding/steuern.ts";
import { type Firmenstand, NEU, firmenjahr, schuetteAus } from "./firma.ts";
import type { NeueFirma, Projektvergleichsdatei, VorhandeneGmbh } from "./format.ts";
import { NICHTS, Person, type Privatjahr, anrechenbar, gewerbesteuerPerson, gewerbesteuerVorhanden } from "./person.ts";

export const PROJEKTWEGE = {
  einzelunternehmen: "Selbstständig",
  "eigene-firma": "Eigene Firma",
  tochter: "Firma unter der Holding",
  "vorhandene-gmbh": "Vorhandene GmbH",
} as const;
export type Projektwegname = keyof typeof PROJEKTWEGE;

/** Projekt und Verkauf = Kosten + alle Steuern + Krankenkasse + Gläubiger + Teil der anderen + privat + eigenes Darlehen + was in Firma und Holding dazukommt */
export interface Projektzahlen {
  /** Ergebnis des Projekts und Verkaufspreis */
  projektCent: Cent;
  kostenCent: Cent;
  /** Gewerbesteuer, Körperschaftsteuer und Soli von Betrieb, Firma und Holding */
  betriebssteuernCent: Cent;
  /** Einkommensteuer und Soli, die dazukommen. Negativ: gespart */
  privateSteuerCent: Cent;
  /** Beiträge zur Kranken- und Pflegeversicherung, die dazukommen, geschätzt */
  krankenkasseCent: Cent;
  /** Nur vorhandene GmbH: Dieser Gewinn deckt Schulden bei anderen, für die das Geld sonst fehlt */
  glaeubigerCent: Cent;
  andereCent: Cent;
  privatCent: Cent;
  /** Nur vorhandene GmbH: So viel vom Darlehen der Person ist durch das Projekt wieder gedeckt. Negativ: nicht mehr gedeckt */
  darlehenCent: Cent;
  inFirmaCent: Cent;
  inHoldingCent: Cent;
}
export type Projektjahr = Projektzahlen & { jahr: number };

export interface Projektlauf {
  jahre: Projektjahr[];
  summe: Projektzahlen;
  /** Verluste, die am Ende noch für spätere Gewinne da sind */
  verlustEinkommenCent: Cent;
  verlustGewerbesteuerCent: Cent;
  /** Verlust einer neuen Firma über das Stammkapital hinaus. Dafür braucht sie eigenes Geld. */
  zuschussCent: Cent;
  /** Nur neue Firmen: So viel Verlust deckt am Ende kein Stammkapital. Gerechnet ist, dass jemand nachzahlt. */
  ungedecktCent: Cent;
  /** Verlust der Anteile beim Verkauf oder bei der Auflösung am Ende, und was er an Steuern spart (§ 17 EStG) */
  anteilsverlust: { verlustCent: Cent; gespartCent: Cent };
  /** Nur vorhandene GmbH: Verlustvorträge am Ende, wenn sie das Projekt nicht macht */
  ohneProjekt: { verlustEinkommenCent: Cent; verlustGewerbesteuerCent: Cent } | null;
  /** Nur vorhandene GmbH: So viel fehlt ihr ohne das Projekt höchstens für ihre Schulden und in welchem Jahr, dasselbe mit dem Projekt, und wie viel Verlust des Projekts weder Kapital noch das Darlehen der Person deckt: höchstens und am Ende */
  minus: { ohneProjektCent: Cent; jahr: number; mitProjektCent: Cent; jahrMitProjekt: number; ungedecktCent: Cent; ungedecktAmEndeCent: Cent } | null;
}

/** `allesPrivat`: Am Ende des letzten Jahres kommt alles, was noch in Firma und Holding liegt, bei der Person an. */
export interface Laufart { allesPrivat: boolean }

const KEIN_ANTEILSVERLUST = { verlustCent: 0, gespartCent: 0 };
/** Was der Verlust der Anteile in diesem Jahr spart */
function anteilsverlust(person: Person, x: Privatjahr, jahr: number): Projektlauf["anteilsverlust"] {
  if (x.anteilsverkauf >= 0) return KEIN_ANTEILSVERLUST;
  return { verlustCent: -x.anteilsverkauf, gespartCent: person.mehrsteuer({ ...x, anteilsverkauf: 0 }, jahr).steuerCent - person.mehrsteuer(x, jahr).steuerCent };
}

const GANZ = 100 * EIN_PROZENT;
const LEER: Projektzahlen = { projektCent: 0, kostenCent: 0, betriebssteuernCent: 0, privateSteuerCent: 0, krankenkasseCent: 0, glaeubigerCent: 0, andereCent: 0, privatCent: 0, darlehenCent: 0, inFirmaCent: 0, inHoldingCent: 0 };
const FELDER = Object.keys(LEER) as (keyof Projektzahlen)[];
/** Jahre tragen Veränderungen, auch bei dem, was in Firma und Holding liegt. */
const addiere = (jahre: readonly Projektjahr[]): Projektzahlen => Object.fromEntries(FELDER.map((f) => [f, summe(jahre.map((j) => j[f]))])) as unknown as Projektzahlen;

function alsEinzelunternehmen(d: Projektvergleichsdatei, person: Person): Projektlauf {
  let verlustvortrag = 0;
  let gewerbeverlust = 0;
  const { hebesatz, gewinne } = d.projekt;
  const schonDa = gewerbesteuerVorhanden(d);
  // Ein einziger Betrieb hat nur einen Freibetrag, zwei getrennte haben zwei (R 2.4 und R 11.1 GewStR).
  const zusammen = d.vorhandenerBetrieb?.mitProjektEinBetrieb ? d.vorhandenerBetrieb.gewinn : 0;
  const jahre = gewinne.map((g, i): Projektjahr => {
    const jahr = d.startjahr + i;
    const verkauf = i === gewinne.length - 1 ? d.projekt.verkaufspreis ?? 0 : 0;
    const betrieb = g - d.einzelunternehmen.laufendeKosten;
    // Der Verkauf des ganzen Betriebs gehört bei einer Person nicht zum Gewerbeertrag (R 7.1 Abs. 3 GewStR).
    const gewerbe = hebesatz === null ? { messbetrag: 0, gewerbesteuer: 0, vortrag: 0 } : gewerbesteuerPerson(zusammen + betrieb, gewerbeverlust, hebesatz, d.startjahr);
    const getrennt = !d.vorhandenerBetrieb?.mitProjektEinBetrieb;
    const gewerbesteuer = gewerbe.gewerbesteuer - (getrennt ? 0 : schonDa.gewerbesteuer);
    const s = person.mehrsteuer({ ...NICHTS, betrieb, betriebsverkauf: verkauf, verlustvortrag, anrechenbar: anrechenbar(gewerbe, d.startjahr) + (getrennt ? anrechenbar(schonDa, d.startjahr) : 0) }, jahr);
    gewerbeverlust = gewerbe.vortrag;
    verlustvortrag = s.verlustvortrag;
    return {
      ...LEER, jahr, projektCent: g + verkauf, kostenCent: d.einzelunternehmen.laufendeKosten, betriebssteuernCent: gewerbesteuer, privateSteuerCent: s.steuerCent, krankenkasseCent: s.krankenkasseCent,
      privatCent: betrieb + verkauf - gewerbesteuer - s.steuerCent - s.krankenkasseCent,
    };
  });
  return { jahre, summe: addiere(jahre), verlustEinkommenCent: verlustvortrag, verlustGewerbesteuerCent: gewerbeverlust, zuschussCent: 0, ungedecktCent: 0, anteilsverlust: KEIN_ANTEILSVERLUST, ohneProjekt: null, minus: null };
}

/** `anPerson` negativ: So viel Geld der Person ist bei der Auflösung verloren. */
interface Holdingjahr { steuerCent: Cent; anPerson: Cent; stand: Firmenstand }

/** Die Holding bekommt eine Ausschüttung und gibt weiter, was nach Kosten und Steuern davon bleibt. `kapital` ist Geld aus der Auflösung der Firma, das kein Gewinn ist, negativ: verloren. Für die Steuer zählt es nicht (§ 8b Abs. 3 Satz 3 KStG). */
function holdingjahr(d: Projektvergleichsdatei, vorher: Firmenstand, x: { jahr: number; ausschuettung: Cent; anteil: Prozent; kosten: Cent; verkaufsgewinn: Cent; kapital: Cent; alles: boolean }): Holdingjahr {
  const h = d.holding!;
  const s = dividendensteuer(x.ausschuettung, dividendeSteuerfrei(x.anteil, [], d.startjahr), x.anteil, d.startjahr);
  const einkommen = x.ausschuettung - s.steuerfrei + s.nichtAbziehbar - x.kosten;
  const ohneVerkauf = firmenjahr(h, vorher, x.ausschuettung - x.kosten + x.kapital, x.jahr, d.startjahr, einkommen, einkommen + s.hinzurechnungGewerbesteuer);
  // Vom Gewinn aus dem Verkauf der Anteile zählen 5 %, ein Verlust zählt nicht (§ 8b Abs. 2 und 3 KStG).
  const davon = vomHundert(Math.max(x.verkaufsgewinn, 0), ladeWissen("koerperschaftsteuer", d.startjahr).wert("nichtAbziehbarVerkauf"));
  const e = x.verkaufsgewinn === 0 ? ohneVerkauf
    : firmenjahr(h, vorher, x.ausschuettung - x.kosten + x.kapital + x.verkaufsgewinn, x.jahr, d.startjahr, einkommen + davon, einkommen + davon + s.hinzurechnungGewerbesteuer);
  const anPerson = x.alles ? e.stand.gewinnvortrag : Math.min(Math.max(ohneVerkauf.jahresueberschussCent, 0), x.ausschuettung, e.ausschuettbarCent);
  return { steuerCent: e.steuerCent, anPerson, stand: schuetteAus(e.stand, anPerson) };
}

const vomUeberschuss = (d: Projektvergleichsdatei, ueberschuss: Cent, hoechstens: Cent): Cent => Math.min(anteil(Math.max(ueberschuss, 0), d.privatAnteil, GANZ), hoechstens);

function alsNeueFirma(d: Projektvergleichsdatei, f: NeueFirma, unterHolding: boolean, person: Person, art: Laufart): Projektlauf {
  let firma = NEU;
  let holding = NEU;
  let tiefster = 0;
  let ungedeckt = 0;
  let verlust = KEIN_ANTEILSVERLUST;
  const { gewinne, verkaufspreis } = d.projekt;
  const jahre = gewinne.map((g, i): Projektjahr => {
    const jahr = d.startjahr + i;
    const letztes = i === gewinne.length - 1;
    const gehalt = d.gehaelter[i]!;
    const kosten = f.laufendeKosten + (i === 0 ? f.gruendungskosten : 0);
    const vorher = [firma.gewinnvortrag, holding.gewinnvortrag] as const;
    const e = firmenjahr(f, firma, g - kosten - gehalt, jahr, d.startjahr);
    tiefster = Math.min(tiefster, e.stand.gewinnvortrag);
    const verkauft = letztes && verkaufspreis !== null;
    // Beim Verkauf bezahlt der Käufer das Geld in der Firma mit. Eine Ausschüttung davor ist dann nicht mehr nötig.
    const alles = art.allesPrivat && letztes;
    const ausschuettung = alles && !verkauft ? Math.max(e.stand.gewinnvortrag, 0) : vomUeberschuss(d, e.jahresueberschussCent, e.ausschuettbarCent);
    firma = schuetteAus(e.stand, ausschuettung);
    // Bei der Auflösung mit Verlust ist das eingezahlte Geld in dieser Höhe weg (§ 17 Abs. 4 EStG).
    const verloren = alles && !verkauft ? Math.min(firma.gewinnvortrag, 0) : 0;
    firma = schuetteAus(firma, verloren);
    const verkaufsgewinn = verkauft ? verkaufspreis + firma.gewinnvortrag : 0;
    if (letztes) ungedeckt = Math.max(-(firma.gewinnvortrag + (verkaufspreis ?? 0)) - f.stammkapital, 0);
    if (verkauft) firma = NEU;

    let anPerson = ausschuettung;
    let holdingsteuer = 0;
    let holdingkosten = 0;
    let direkt = verkaufsgewinn + verloren;
    if (unterHolding) {
      holdingkosten = d.holding!.mehrkosten + (i === 0 ? d.holding!.gruendungskosten : 0);
      const h = holdingjahr(d, holding, { jahr, ausschuettung, anteil: GANZ, kosten: holdingkosten, verkaufsgewinn, kapital: verloren, alles });
      [holding, anPerson, holdingsteuer] = [h.stand, Math.max(h.anPerson, 0), h.steuerCent];
      direkt = Math.min(h.anPerson, 0);
    }
    const x: Privatjahr = { ...NICHTS, gehalt, ausschuettung: anPerson, anteilsverkauf: direkt };
    const s = person.mehrsteuer(x, jahr);
    if (direkt < 0) verlust = anteilsverlust(person, x, jahr);
    return {
      ...LEER, jahr, projektCent: g + (verkauft ? verkaufspreis : 0), kostenCent: kosten + holdingkosten, betriebssteuernCent: e.steuerCent + holdingsteuer, privateSteuerCent: s.steuerCent, krankenkasseCent: s.krankenkasseCent,
      privatCent: gehalt + anPerson + direkt - s.steuerCent - s.krankenkasseCent, inFirmaCent: firma.gewinnvortrag - vorher[0], inHoldingCent: holding.gewinnvortrag - vorher[1],
    };
  });
  // Eine neue Holding kann mit ihren eigenen Kosten mehr verlieren als ihr Stammkapital. Eine vorhandene hat anderes Geld.
  if (unterHolding && !d.holding!.gibtEsSchon) ungedeckt += Math.max(-holding.gewinnvortrag - d.holding!.stammkapital, 0);
  return {
    jahre, summe: addiere(jahre), verlustEinkommenCent: firma.verlustKoerperschaftsteuer, verlustGewerbesteuerCent: firma.verlustGewerbesteuer,
    zuschussCent: Math.max(-tiefster - f.stammkapital, 0), ungedecktCent: ungedeckt, anteilsverlust: verlust, ohneProjekt: null, minus: null,
  };
}

function inVorhandenerGmbh(d: Projektvergleichsdatei, v: VorhandeneGmbh, person: Person, art: Laufart): Projektlauf {
  const start: Firmenstand = { verlustKoerperschaftsteuer: v.verlustvortragKoerperschaftsteuer, verlustGewerbesteuer: v.verlustvortragGewerbesteuer, gewinnvortrag: 0 - v.verlustInBilanz, ruecklage: 0 };
  let mit = start;
  let ohne = start;
  let holding = NEU;
  let dazu = 0;
  let bisher = { glaeubiger: 0, darlehen: 0, meins: 0 };
  let verlust = KEIN_ANTEILSVERLUST;
  let minus = { ohneProjektCent: 0, jahr: d.startjahr, mitProjektCent: 0, jahrMitProjekt: d.startjahr, ungedecktCent: 0, ungedecktAmEndeCent: 0 };
  const { gewinne, verkaufspreis } = d.projekt;
  const jahre = gewinne.map((g, i): Projektjahr => {
    const jahr = d.startjahr + i;
    const letztes = i === gewinne.length - 1;
    const gehalt = d.gehaelter[i]!;
    const verkauf = letztes ? verkaufspreis ?? 0 : 0;
    const basis = v.gewinneOhneProjekt[i]!;
    const laufend = basis + g - v.mehrkosten - gehalt;
    const o = firmenjahr(v, ohne, basis, jahr, d.startjahr);
    const m = firmenjahr(v, mit, laufend, jahr, d.startjahr);
    // Der Verkauf des Projekts ist bei der GmbH ganz normaler Gewinn, auch bei der Gewerbesteuer.
    const e = verkauf > 0 ? firmenjahr(v, mit, laufend + verkauf, jahr, d.startjahr) : m;
    const mehr = e.jahresueberschussCent - o.jahresueberschussCent;
    const alles = art.allesPrivat && letztes;
    dazu += mehr;
    // Ist mehr verloren als das Stammkapital, füllt ein Gewinn zuerst dieses Loch: erst für andere Gläubiger, dann für das eigene Darlehen.
    // Ein Verlust geht den umgekehrten Weg: erst das Kapital aller, dann das eigene Darlehen. Was Gesellschafter schon ausgeschüttet bekamen, deckt nichts mehr.
    const [vortragMit, vortragOhne] = [e.stand.gewinnvortrag, o.stand.gewinnvortrag];
    const unterschied = vortragMit - vortragOhne;
    const kapitalOhne = vortragOhne + v.stammkapital;
    const loch = Math.max(-kapitalOhne, 0);
    const geliehen = v.eigenesDarlehen?.betrag ?? 0;
    const gefuellt = Math.min(Math.max(unterschied, 0), loch);
    const glaeubiger = Math.min(gefuellt, Math.max(loch - geliehen, 0));
    const ueberKapital = Math.max(-unterschied - Math.max(kapitalOhne, 0), 0);
    const entwertet = Math.min(ueberKapital, Math.max(geliehen - loch, 0));
    const darlehen = gefuellt - glaeubiger - entwertet;
    const lochMit = Math.max(-(vortragMit + v.stammkapital), 0);
    const ungedeckt = ueberKapital - entwertet;
    minus = {
      ...minus, ...(loch > minus.ohneProjektCent ? { ohneProjektCent: loch, jahr } : {}), ...(lochMit > minus.mitProjektCent ? { mitProjektCent: lochMit, jahrMitProjekt: jahr } : {}),
      ungedecktCent: Math.max(minus.ungedecktCent, ungedeckt), ungedecktAmEndeCent: ungedeckt,
    };
    // Alles andere gehört allen nach Anteilen, auch ein Verlust, den weder Kapital noch Darlehen deckt.
    const neu = { glaeubiger, darlehen, meins: anteil(dazu - glaeubiger - darlehen, v.anteil, GANZ) };
    const gesamt = alles ? Math.max(Math.max(vortragMit, 0) - Math.max(vortragOhne, 0), 0) : vomUeberschuss(d, m.jahresueberschussCent - o.jahresueberschussCent, e.ausschuettbarCent);
    // Was nur das Stammkapital wieder auffüllt, ist bei der Auflösung Rückzahlung und kein Gewinn. Negativ: Kapital, das durch das Projekt verloren ist.
    const kapital = alles ? Math.min(vortragMit, 0) - Math.min(vortragOhne, 0) - glaeubiger - darlehen : 0;
    mit = schuetteAus(e.stand, gesamt + kapital);
    ohne = o.stand;
    const ausschuettung = anteil(gesamt, v.anteil, GANZ);
    const meinKapital = anteil(kapital, v.anteil, GANZ);
    let anPerson = ausschuettung;
    let holdingsteuer = 0;
    const holdingVorher = holding.gewinnvortrag;
    // Auch ohne das Projekt wäre bei einer Auflösung ein Teil des Stammkapitals verloren. Gezeigt ist nur der Unterschied.
    let verlustOhne = alles ? anteil(Math.min(Math.max(-vortragOhne, 0), v.stammkapital), v.anteil, GANZ) : 0;
    let verlustMit = Math.max(verlustOhne - meinKapital, 0);
    let direkt = meinKapital;
    if (v.inhaber === "meine-holding") {
      const h = holdingjahr(d, holding, { jahr, ausschuettung, anteil: v.anteil, kosten: 0, verkaufsgewinn: 0, kapital: meinKapital, alles });
      [holding, anPerson, holdingsteuer] = [h.stand, Math.max(h.anPerson, 0), h.steuerCent];
      direkt = Math.min(h.anPerson, 0);
      [verlustOhne, verlustMit] = [0, -direkt];
    }
    const x: Privatjahr = { ...NICHTS, gehalt, ausschuettung: anPerson, anteilsverkauf: 0 - verlustMit };
    const s = person.mehrsteuer(x, jahr);
    const steuerCent = s.steuerCent - (verlustOhne > 0 ? person.mehrsteuer({ ...NICHTS, anteilsverkauf: -verlustOhne }, jahr).steuerCent : 0);
    if (verlustMit > verlustOhne) verlust = { verlustCent: verlustMit - verlustOhne, gespartCent: person.mehrsteuer({ ...x, anteilsverkauf: 0 - verlustOhne }, jahr).steuerCent - s.steuerCent };
    const [anGlaeubiger, anDarlehen, mein] = [neu.glaeubiger - bisher.glaeubiger, neu.darlehen - bisher.darlehen, neu.meins - bisher.meins];
    bisher = neu;
    return {
      jahr, projektCent: g + verkauf, kostenCent: v.mehrkosten, betriebssteuernCent: e.steuerCent - o.steuerCent + holdingsteuer, privateSteuerCent: steuerCent, krankenkasseCent: s.krankenkasseCent,
      glaeubigerCent: anGlaeubiger, andereCent: mehr - anGlaeubiger - anDarlehen - mein, privatCent: gehalt + anPerson + direkt - steuerCent - s.krankenkasseCent, darlehenCent: anDarlehen,
      inFirmaCent: mein - ausschuettung - meinKapital, inHoldingCent: holding.gewinnvortrag - holdingVorher,
    };
  });
  return {
    jahre, summe: addiere(jahre), verlustEinkommenCent: mit.verlustKoerperschaftsteuer, verlustGewerbesteuerCent: mit.verlustGewerbesteuer, zuschussCent: 0, ungedecktCent: 0, anteilsverlust: verlust,
    ohneProjekt: { verlustEinkommenCent: ohne.verlustKoerperschaftsteuer, verlustGewerbesteuerCent: ohne.verlustGewerbesteuer }, minus,
  };
}

/** null: Dieser Weg steht nicht in der Datei. */
export function laufe(d: Projektvergleichsdatei, weg: Projektwegname, person: Person, art: Laufart): Projektlauf | null {
  if (weg === "einzelunternehmen") return alsEinzelunternehmen(d, person);
  if (weg === "eigene-firma") return d.eigeneFirma && alsNeueFirma(d, d.eigeneFirma, false, person, art);
  if (weg === "tochter") return d.tochter && alsNeueFirma(d, d.tochter, true, person, art);
  return d.vorhandeneGmbh && inVorhandenerGmbh(d, d.vorhandeneGmbh, person, art);
}

/** Was am Ende da ist: privat und in den Firmen, soweit es der Person gehört */
export const bleibt = (z: Projektzahlen): Cent => z.privatCent + z.darlehenCent + z.inFirmaCent + z.inHoldingCent;
