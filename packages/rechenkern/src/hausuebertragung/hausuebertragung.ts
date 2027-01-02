import { abgeltungsteuer } from "../aktienvergleich/aktienvergleich.ts";
import { type Tag, jahrVon, plusMonate, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsEingabe, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { prozentText } from "../holding/abschluss.ts";
import { abgerundet, gewerbesteuer } from "../holding/steuern.ts";
import { BUNDESLAENDER } from "../immobilienkauf/format.ts";
import { firmensteuer, persoenlicheSteuer, vomSatz, zehnjahresfrist as pruefeFrist } from "../immobilienvergleich/bausteine.ts";
import { pruefeNutzung, zehnjahresfrist } from "../immobilienverkauf/nutzung.ts";
import { SCHENKUNG_AUSSCHLUESSE, SCHENKUNG_FORMAT, type Verhaeltnis } from "../schenkung/format.ts";
import { fruehesEnde } from "../schenkung/immobilie.ts";
import { type Schenkungsergebnis, berechneSchenkung } from "../schenkung/schenkung.ts";
import { jahresabschreibung, linearerSatz } from "../vermietung/anlagev.ts";
import { HAUS_NICHT_UNTERSTUETZT, type Hauselternteil, type Hausuebertragungsdatei } from "./format.ts";
import { leseHausuebertragung } from "./lesen.ts";

export const HAUSWEGE = { schenkung: "Schenkung an das Kind", niessbrauch: "Schenkung mit Nießbrauch", verkauf: "Verkauf an das Kind", firma: "An die Firma, ohne Preis", "firma-preis": "An die Firma, mit Preis" } as const;
export type Hauswegart = keyof typeof HAUSWEGE;

export interface Hausgeschenk {
  von: string;
  an: string;
  /** Wert nach allen Abzügen, vor dem Freibetrag */
  wertCent: Cent;
  steuerCent: Cent;
  freibetragRestCent: Cent;
  anzeigeBis: Tag | null;
  anzeigeText: string;
  /** Ab diesem Tag zählt die Schenkung bei neuen nicht mehr mit */
  zaehltNichtMehrAb: Tag;
  rechnung: Schenkungsergebnis["rechnung"];
  hinweise: string[];
}

export interface Hausjahr {
  jahr: number;
  /** Wer die Miete versteuert */
  wer: string;
  abschreibungCent: Cent;
  gewinnCent: Cent;
  /** Ein Minus ist eine Ersparnis bei anderen Einkünften */
  einkommensteuerCent: Cent;
  koerperschaftsteuerCent: Cent;
  solidaritaetszuschlagCent: Cent;
  gewerbesteuerCent: Cent;
  /** Gewerbesteuer, wenn die Firma die erweiterte Kürzung nicht bekommt */
  gewerbesteuerOhneKuerzungCent: Cent;
  steuerCent: Cent;
  /** Dazu beim Kind, wenn die Firma den ganzen Gewinn nach Steuern ausschüttet */
  ausschuettungsteuerCent: Cent;
}

export interface Rueckkauf {
  am: Tag;
  preisCent: Cent;
  buchwertCent: Cent;
  gewinnCent: Cent;
  koerperschaftsteuerCent: Cent;
  solidaritaetszuschlagCent: Cent;
  gewerbesteuerCent: Cent;
  gewerbesteuerOhneKuerzungCent: Cent;
  grunderwerbsteuerCent: Cent;
  steuerCent: Cent;
  ausschuettungsteuerCent: Cent;
}

export interface Hausweg {
  art: Hauswegart;
  titel: string;
  kaufpreisCent: Cent;
  /** Ohne Spielraum sind beide Werte gleich. Die Geschenke unten gehören zu `bisCent` */
  schenkungsteuer: { vonCent: Cent; bisCent: Cent };
  geschenke: Hausgeschenk[];
  grunderwerbsteuerCent: Cent;
  /** Wenn die Eltern den ganzen Gewinn versteuern */
  einkommensteuer: { name: string; gewinnCent: Cent; steuerCent: Cent }[];
  /** `elternCent`: Die Eltern zahlen alles. `kindCent`: Das Kind zahlt den geschenkten Teil, null ohne geschenkten Teil in der Firma. Wer zahlt, ist offen */
  einkommensteuerSpanne: { vonCent: Cent; bisCent: Cent; elternCent: Cent; kindCent: Cent | null };
  /** Steuern durch die Übertragung selbst, jeweils mit dem höheren Betrag, wenn das Kind als beschenkt gilt */
  sofortCent: Cent;
  jahr: Hausjahr;
  rueckkauf: Rueckkauf | null;
  /** Andere Einordnung: Die Firma selbst gilt als beschenkt (R E 7.5 Abs. 10 Satz 5). null beim Weg an das Kind */
  firmaBeschenkt: {
    schenkungsteuerCent: Cent; grunderwerbsteuerCent: Cent;
    /** Körperschaftsteuer mit Soli und Gewerbesteuer auf das Geschenk, wenn es auch keine Einlage ist (BFH, I R 50/16) */
    koerperschaftsteuerMitSoliCent: Cent; gewerbesteuerCent: Cent;
  } | null;
  rechenweg: string[];
  gehtVerloren: string[];
  risiken: string[];
  offen: string[];
}

/** `senkt`: Ist die Schenkungsteuer über die Firma niedriger als auf demselben Weg an das Kind? */
export interface Hausantwort { senkt: "ja" | "nein" | "unklar"; text: string; anDererStelle: string }

export interface Hausuebertragungsvergleich {
  art: "hausuebertragung";
  name: string;
  haus: string;
  uebertragungAm: Tag;
  bundesland: string;
  marktwertCent: Cent;
  grundbesitzwertCent: Cent;
  kaufpreisCent: Cent;
  eltern: string[];
  kind: string;
  firma: string;
  /** Wann die Antworten gelten */
  antwortGilt: string;
  /** Zuerst ohne, dann mit Kaufpreis */
  antworten: Hausantwort[];
  /** Warum auf den Verkauf durch die Eltern Einkommensteuer fällt oder nicht */
  verkaufsfrist: { steuerpflichtig: boolean; grund: string };
  wege: Hausweg[];
  termine: { am: Tag; was: string }[];
  annahmen: string[];
  hinweise: string[];
  nichtUnterstuetzt: readonly string[];
  quellen: Quelle[];
}

const euro = alsText;
const mitKomma = (n: number): string => String(n).replace(".", ",");

/** Teile auf die Eltern. Der letzte bekommt den Rest, damit kein Cent fehlt. */
function verteile(betrag: Cent, eltern: readonly Hauselternteil[]): Cent[] {
  const teile = eltern.slice(0, -1).map((e) => anteil(betrag, e.anteil.zaehler, e.anteil.nenner));
  return [...teile, betrag - summe(teile)];
}

interface Schenkungsangaben { e: Hauselternteil; an: string; verhaeltnis: Verhaeltnis; notar: boolean; positionen: unknown[]; immobilien: unknown[] }

function schenke(a: Schenkungsangaben, am: Tag, heute: Tag): Hausgeschenk {
  const s = (() => {
    try {
      return berechneSchenkung(JSON.stringify({
        format: SCHENKUNG_FORMAT, art: "schenkung", von: a.e.name, an: a.an, am, verhaeltnis: a.verhaeltnis, urkunde: a.notar ? "deutscher-notar" : "keine", auslandsvermoegen: false,
        positionen: a.positionen, ...(a.immobilien.length > 0 ? { immobilien: a.immobilien } : {}), abzuege: [], fruehere: a.verhaeltnis === "kind" ? a.e.fruehere : [],
        ausschluss: Object.fromEntries(Object.keys(SCHENKUNG_AUSSCHLUESSE).map((k) => [k, false])),
      }), heute);
    } catch (f) {
      if (f instanceof SteuernFehler) throw new SteuernFehler(f.meldungen.map((m) => `Schenkung von ${a.e.name}: ${m}`));
      throw f;
    }
  })();
  return {
    von: a.e.name, an: a.an, wertCent: s.wertCent, steuerCent: s.steuerCent, freibetragRestCent: s.freibetragRestCent,
    anzeigeBis: s.anzeige.frist, anzeigeText: s.anzeige.fristText ?? s.anzeige.grund, zaehltNichtMehrAb: s.zaehltNichtMehr.at(-1)!.ab, rechnung: s.rechnung, hinweise: s.hinweise,
  };
}

const steuern = (liste: readonly { steuerCent: Cent }[]): Cent => summe(liste.map((x) => x.steuerCent));

/** Das Haus selbst als Geschenk, mit dem Wert für das Finanzamt. Ein Preis bis zu diesem Wert lässt nichts zu versteuern übrig. */
function hausGeschenke(d: Hausuebertragungsdatei, heute: Tag, an: string, verhaeltnis: Verhaeltnis, kaufpreis: Cent, niessbrauch: boolean): Hausgeschenk[] {
  if (kaufpreis >= d.haus.grundbesitzwert) return [];
  const preise = verteile(kaufpreis, d.eltern);
  return d.eltern.map((e, i) => schenke({
    e, an, verhaeltnis, notar: true, positionen: [],
    immobilien: [{
      was: d.haus.was, wert: alsEingabe(d.haus.grundbesitzwert), wertLaut: d.haus.grundbesitzwertLaut, anteil: `${e.anteil.zaehler}/${e.anteil.nenner}`,
      // Nur das Verhältnis zählt: Das Haus ist ganz oder gar nicht vermietet.
      flaechen: { gesamt: "100,00", vermietet: d.vermietet ? "100,00" : "0,00" }, familienheim: null,
      schulden: kaufpreis > 0 ? [{ was: "Kaufpreis", betrag: alsEingabe(preise[i]!) }] : [],
      nutzungsrecht: niessbrauch ? {
        art: "niessbrauch", jahresertrag: alsEingabe(d.danach.miete), jahreskosten: alsEingabe(d.danach.kosten), lebenslang: true, zahltSchuldzinsen: false,
        berechtigte: [{ geburtstag: e.geburtstag, geschlecht: e.geschlecht }], imWertEnthalten: false,
      } : null,
      gekauftAm: d.kauf.vertragAm, weitergabe: false,
    }],
  }, d.uebertragungAm, heute));
}

/** Der höhere Wert der Anteile als Geschenk an das Kind (§ 7 Abs. 8 Satz 1 ErbStG) */
function anteilsGeschenke(d: Hausuebertragungsdatei, heute: Tag, wert: Cent): Hausgeschenk[] {
  if (wert <= 0) return [];
  const teile = verteile(wert, d.eltern);
  return d.eltern.map((e, i) => schenke({ e, an: d.kind.name, verhaeltnis: "kind", notar: false, positionen: [{ was: `Höherer Wert der Anteile an ${d.firma.name}`, betrag: alsEingabe(teile[i]!) }], immobilien: [] }, d.uebertragungAm, heute));
}

export function berechneHausuebertragung(inhalt: string, heute: Tag): Hausuebertragungsvergleich {
  const d = leseHausuebertragung(inhalt);
  const { haus, kauf, kaufpreis, danach, firma } = d;
  const regeljahr = jahrVon(d.uebertragungAm);
  const w = ladeWissen("hausuebertragung", regeljahr);
  const verkaufswissen = ladeWissen("immobilienverkauf", regeljahr);
  const saetze = ladeWissen("aktienvergleich", regeljahr);
  const grestSatz = ladeWissen("immobilienkauf", regeljahr).wert(`grunderwerbsteuer${d.bundesland}`);
  const grestGrenze = ladeWissen("immobilienkauf", regeljahr).wert("freigrenze");
  const afaSatz = linearerSatz(ladeWissen("vermietung", w.wert("afajahr")), haus.fertig);
  const markt = haus.marktwert;

  const urteil = pruefeNutzung(d.nutzung, d.uebertragungAm, d.uebertragungAm, null);
  const fristJahre = verkaufswissen.wert("frist");
  const verkaufsfrist = ((): Hausuebertragungsvergleich["verkaufsfrist"] => {
    if (urteil === "immer-selbst") return { steuerpflichtig: false, grund: "Das Haus war immer selbst bewohnt (§ 23 Abs. 1 Satz 1 Nr. 1 Satz 3 EStG)." };
    if (urteil === "drei-jahre") return { steuerpflichtig: false, grund: "Das Haus war im Jahr der Übertragung und in den beiden Jahren davor selbst bewohnt (§ 23 Abs. 1 Satz 1 Nr. 1 Satz 3 EStG)." };
    const f = pruefeFrist(kauf.vertragAm, d.uebertragungAm, fristJahre);
    return f.steuerpflichtig
      ? { steuerpflichtig: true, grund: `Der Kaufvertrag vom ${tagAlsText(kauf.vertragAm)} ist noch keine ${fristJahre} Jahre her. Ab dem ${tagAlsText(f.steuerfreiAb)} ist ein Verkauf sicher frei (§ 23 Abs. 1 Satz 1 Nr. 1 EStG).` }
      : { steuerpflichtig: false, grund: `Der Kaufvertrag vom ${tagAlsText(kauf.vertragAm)} ist mehr als ${fristJahre} Jahre her (§ 23 Abs. 1 Satz 1 Nr. 1 EStG).` };
  })();

  const buchwertEltern = kauf.kosten - kauf.abgeschrieben;
  /** Gewinn der Eltern, wenn sie für `preis` verkaufen. Der verschenkte Teil zählt nicht mit (BFH, IX R 17/24). */
  const elternsteuer = (preis: Cent): { zeilen: Hausweg["einkommensteuer"]; text: string } => {
    const gewinne = verteile(preis - anteil(buchwertEltern, preis, markt), d.eltern);
    const zeilen = d.eltern.map((e, i) => {
      const gewinnCent = gewinne[i]!;
      const frei = !verkaufsfrist.steuerpflichtig || gewinnCent < verkaufswissen.wert("freigrenze");
      return { name: e.name, gewinnCent, steuerCent: frei ? 0 : persoenlicheSteuer(gewinnCent, e.steuersatz, false, saetze) };
    });
    const kosten = preis === markt ? euro(buchwertEltern) : `${euro(anteil(buchwertEltern, preis, markt))} (Anteil ${euro(preis)} von ${euro(markt)})`;
    const gewinn = `Gewinn der Eltern: ${euro(preis)} − Kosten nach Abschreibung ${kosten} = ${euro(summe(gewinne))}`;
    return { zeilen, text: verkaufsfrist.steuerpflichtig ? `${gewinn}. ${d.eltern.map((e, i) => `${e.name}: ${euro(gewinne[i]!)}, Steuer bei ${prozentText(e.steuersatz)}: ${euro(zeilen[i]!.steuerCent)}`).join("; ")}` : `${gewinn}, steuerfrei. ${verkaufsfrist.grund}` };
  };

  /** Beim geschenkten Teil legt vielleicht das Kind ein, das ihn in derselben Sekunde von den Eltern bekommt (BFH, VIII R 62/93, Rn. 19 und 20). Kauf und eigene Nutzung der Eltern zählen dann mit. */
  const kindersteuer = (preis: Cent): Cent | null => {
    if (preis === markt) return null;
    const verkauft = preis > 0 ? elternsteuer(preis).zeilen : [];
    const gewinn = markt - buchwertEltern - summe(verkauft.map((z) => z.gewinnCent));
    const frei = !verkaufsfrist.steuerpflichtig || gewinn < verkaufswissen.wert("freigrenze");
    return steuern(verkauft) + (frei ? 0 : persoenlicheSteuer(gewinn, d.kind.steuersatz, false, saetze));
  };

  const grest = (bemessung: Cent): Cent => (bemessung <= grestGrenze ? 0 : abgerundet(bemessung, grestSatz, 100));
  const grestText = (bemessung: Cent, was: string): string => `Grunderwerbsteuer: ${mitKomma(grestSatz)} % von ${euro(bemessung)} (${was}) = ${euro(grest(bemessung))}`;

  // Abschreibung im Jahr: Für den verschenkten Teil läuft die der Eltern weiter, für den gekauften zählt der Preis.
  const gebaeude = (betrag: Cent): Cent => vomSatz(betrag, haus.gebaeudeanteil);
  const restEltern = Math.max(gebaeude(kauf.kosten) - kauf.abgeschrieben, 0);
  const afaEltern = jahresabschreibung(gebaeude(kauf.kosten), restEltern, afaSatz, 12);
  const afaKind = (preis: Cent): Cent => anteil(afaEltern, markt - preis, markt) + jahresabschreibung(gebaeude(preis), gebaeude(preis), afaSatz, 12);
  /** § 7 Abs. 1 Satz 5 EStG: Einlagewert minus alte Abschreibung, aber nicht unter die restlichen Kosten der Eltern */
  const afaBasisFirma = (preis: Cent): Cent => {
    const einlage = gebaeude(markt - preis);
    const rest = anteil(restEltern, markt - preis, markt);
    const basis = einlage <= rest ? einlage : Math.max(einlage - anteil(kauf.abgeschrieben, markt - preis, markt), rest);
    return basis + gebaeude(preis);
  };

  const folgejahr = regeljahr + 1;
  const ueberschuss = danach.miete - danach.kosten;
  const ohneMiete = (wer: string): Hausjahr => ({
    jahr: folgejahr, wer, abschreibungCent: 0, gewinnCent: 0, einkommensteuerCent: 0, koerperschaftsteuerCent: 0, solidaritaetszuschlagCent: 0, gewerbesteuerCent: 0, gewerbesteuerOhneKuerzungCent: 0, steuerCent: 0, ausschuettungsteuerCent: 0,
  });
  const privat = (wer: string, afa: Cent, steuer: (gewinn: Cent) => Cent): Hausjahr => {
    if (danach.nutzung !== "vermietet") return ohneMiete(wer);
    const gewinnCent = ueberschuss - afa;
    const steuerCent = steuer(gewinnCent);
    return { ...ohneMiete(wer), abschreibungCent: afa, gewinnCent, einkommensteuerCent: steuerCent, steuerCent };
  };
  const beimKind = (preis: Cent): Hausjahr => privat(d.kind.name, afaKind(preis), (g) => persoenlicheSteuer(g, d.kind.steuersatz, false, saetze));
  const beiEltern = (): Hausjahr => privat("Eltern", afaEltern, (g) => summe(verteile(g, d.eltern).map((teil, i) => persoenlicheSteuer(teil, d.eltern[i]!.steuersatz, false, saetze))));
  const firmengewinn = (gewinn: Cent, jahr: number) => {
    const { kst, soli } = firmensteuer(Math.max(gewinn, 0), jahr, saetze);
    const ohneKuerzung = gewerbesteuer(gewinn, firma.hebesatz, regeljahr).gewerbesteuer;
    const gewst = firma.erweiterteKuerzung ? 0 : ohneKuerzung;
    return {
      gewinnCent: gewinn, koerperschaftsteuerCent: kst, solidaritaetszuschlagCent: soli, gewerbesteuerCent: gewst, gewerbesteuerOhneKuerzungCent: ohneKuerzung,
      ausschuettungsteuerCent: abgeltungsteuer(Math.max(gewinn - kst - soli - gewst, 0), 0, saetze),
    };
  };
  /** Ob die erweiterte Kürzung auch für ein Geschenk gilt, ist nicht geklärt. Deshalb steht die Gewerbesteuer immer da. */
  const geschenksteuer = (geschenk: Cent) => {
    const { kst, soli } = firmensteuer(geschenk, regeljahr, saetze);
    return { koerperschaftsteuerMitSoliCent: kst + soli, gewerbesteuerCent: gewerbesteuer(geschenk, firma.hebesatz, regeljahr).gewerbesteuer };
  };
  const inFirma = (preis: Cent): Hausjahr => {
    const basis = afaBasisFirma(preis);
    const afa = jahresabschreibung(basis, basis, afaSatz, 12);
    const f = firmengewinn(ueberschuss - firma.laufendeKosten - afa, folgejahr);
    return { ...ohneMiete(firma.name), ...f, abschreibungCent: afa, steuerCent: f.koerperschaftsteuerCent + f.solidaritaetszuschlagCent + f.gewerbesteuerCent };
  };
  const rueckkauf = (preis: Cent): Rueckkauf | null => {
    if (!d.rueckkauf) return null;
    const { nachJahren, marktwert } = d.rueckkauf;
    const basis = afaBasisFirma(preis);
    const buchwertCent = markt - Math.min(nachJahren * jahresabschreibung(basis, basis, afaSatz, 12), basis);
    const am = plusMonate(d.uebertragungAm, 12 * nachJahren);
    const f = firmengewinn(marktwert - buchwertCent, jahrVon(am));
    const grunderwerbsteuerCent = grest(marktwert);
    return { am, preisCent: marktwert, buchwertCent, ...f, grunderwerbsteuerCent, steuerCent: f.koerperschaftsteuerCent + f.solidaritaetszuschlagCent + f.gewerbesteuerCent + grunderwerbsteuerCent };
  };

  const selbstBewohnt = ["eigen", "leer-nach-auszug"].includes(d.nutzung.at(-1)!.art);
  const familienheim = selbstBewohnt
    ? [`Erbt das Kind später das Haus, in dem die Eltern bis zuletzt gewohnt haben, und wohnt selbst zehn Jahre dort, kann es bis ${w.wert("familienheimFlaeche")} m² steuerfrei sein (§ 13 Abs. 1 Nr. 4c ErbStG). Bei einer Übertragung zu Lebzeiten gibt es das für Kinder nicht.`] : [];
  const freiAbGeschenk = zehnjahresfrist(kauf.vertragAm, fristJahre).sicherAb;
  const freiAbKauf = zehnjahresfrist(d.uebertragungAm, fristJahre).sicherAb;
  const spaeterFrei = freiAbGeschenk <= d.uebertragungAm ? "schon jetzt" : `ab dem ${tagAlsText(freiAbGeschenk)}`;
  const preisHinweis = kaufpreis < markt ? [] : ["Der Preis ist der Marktwert. Geschenkt ist nichts, solange er auch wirklich gezahlt wird."];

  interface Grundlage { art: Hauswegart; preis: Cent; geschenke: Hausgeschenk[]; vonCent?: Cent; grest: Cent; esteuer: ReturnType<typeof elternsteuer> | null; kindersteuer?: Cent | null; jahr: Hausjahr; rueckkauf: Rueckkauf | null; firmaBeschenkt: Hausweg["firmaBeschenkt"] }
  const weg = (g: Grundlage, texte: Pick<Hausweg, "rechenweg" | "gehtVerloren" | "risiken" | "offen">): Hausweg => {
    const bisCent = steuern(g.geschenke);
    const einkommensteuer = g.esteuer?.zeilen ?? [];
    const elternCent = steuern(einkommensteuer);
    const kindCent = g.kindersteuer ?? null;
    const einkommensteuerSpanne = { vonCent: Math.min(elternCent, kindCent ?? elternCent), bisCent: Math.max(elternCent, kindCent ?? elternCent), elternCent, kindCent };
    return {
      art: g.art, titel: HAUSWEGE[g.art], kaufpreisCent: g.preis, schenkungsteuer: { vonCent: g.vonCent ?? bisCent, bisCent }, geschenke: g.geschenke, grunderwerbsteuerCent: g.grest, einkommensteuer, einkommensteuerSpanne,
      sofortCent: bisCent + g.grest + einkommensteuerSpanne.bisCent, jahr: g.jahr, rueckkauf: g.rueckkauf, firmaBeschenkt: g.firmaBeschenkt, ...texte,
    };
  };
  const kindGrest = "Grunderwerbsteuer: keine. Übertragungen zwischen Eltern und Kind sind befreit, auch ein Verkauf (§ 3 Nr. 6 GrEStG)";
  const afaText = (j: Hausjahr): string[] => (j.abschreibungCent > 0 ? [`Miete ${folgejahr}: ${euro(danach.miete)} − Kosten ${euro(danach.kosten)}${j.wer === firma.name && firma.laufendeKosten > 0 ? ` − Kosten der Firma ${euro(firma.laufendeKosten)}` : ""} − Abschreibung ${euro(j.abschreibungCent)} = ${euro(j.gewinnCent)}`] : []);

  const anKind = (art: "schenkung" | "niessbrauch" | "verkauf"): Hausweg => {
    const preis = art === "verkauf" ? kaufpreis : 0;
    const esteuer = preis > 0 ? elternsteuer(preis) : null;
    const jahr = art === "niessbrauch" ? beiEltern() : beimKind(preis);
    return weg({ art, preis, geschenke: hausGeschenke(d, heute, d.kind.name, "kind", preis, art === "niessbrauch"), grest: 0, esteuer, jahr, rueckkauf: null, firmaBeschenkt: null }, {
      rechenweg: [...(esteuer ? [esteuer.text] : ["Einkommensteuer der Eltern: keine, weil das Kind nichts zahlt"]), kindGrest, ...afaText(jahr)],
      gehtVerloren: [
        ...familienheim,
        ...(art === "verkauf" ? [`Für den gekauften Teil beginnen die zehn Jahre neu. Vermietet das Kind das Haus, ist ein Verkauf für diesen Teil erst ab dem ${tagAlsText(freiAbKauf)} sicher steuerfrei${kaufpreis < markt ? `, für den geschenkten Teil ${spaeterFrei}` : ""}.`] : []),
      ],
      risiken: [
        ...(art === "verkauf" ? [...preisHinweis, ...(kaufpreis < markt && kaufpreis >= haus.grundbesitzwert ? ["Der Preis ist mindestens so hoch wie der Wert für das Finanzamt. Deshalb fällt keine Schenkungsteuer an, auch wenn der Marktwert höher ist (R E 7.4 Abs. 1 ErbStR)."] : [])] : [`Verkauft das Kind das Haus später, zählt der Kauf der Eltern weiter: steuerfrei ${spaeterFrei}${freiAbGeschenk > d.uebertragungAm ? ", vorher nur nach eigener Nutzung" : ""} (§ 23 Abs. 1 Satz 3 EStG).`]),
        ...(art === "niessbrauch" ? ["Die Eltern behalten die Miete oder wohnen weiter dort. Das Kind ist Eigentümer, kann aber erst nach ihrem Tod frei über das Haus bestimmen.", ...(danach.nutzung === "kind-wohnt" ? ["Das Kind darf dann nur im Haus wohnen, wenn die Eltern es erlauben. Hier ist gerechnet, dass es ihnen nichts zahlt."] : [])] : []),
      ],
      offen: [],
    });
  };

  const firmenfaelle = [0, kaufpreis].map((preis) => {
    // Höchstens der Marktwert der Leistung (R E 7.5 Abs. 12 Satz 7)
    const oben = markt - preis;
    return {
      was: preis > 0 ? "mit Preis" : "ohne Preis", preis, oben, jahr: inFirma(preis), zurueck: rueckkauf(preis),
      beschenkt: { schenkungsteuerCent: steuern(hausGeschenke(d, heute, firma.name, "sonstige", preis, false)), grunderwerbsteuerCent: preis > 0 ? grest(preis) : 0, ...geschenksteuer(oben) },
    };
  });
  type Firmenfall = (typeof firmenfaelle)[number];
  /** Beide Wege in die Firma teilen sich einen Satz, nur die Beträge sind verschieden. */
  const jeFall = (faelle: readonly Firmenfall[], betrag: (f: Firmenfall) => string): string => faelle.map((f) => `${betrag(f)} ${f.was}`).join(" und ");
  const ohneKuerzung = (f: Firmenfall): string[] => (firma.erweiterteKuerzung ? [
    ...(f.jahr.gewerbesteuerOhneKuerzungCent > 0 ? [`${euro(f.jahr.gewerbesteuerOhneKuerzungCent)} im Jahr`] : []),
    ...(f.zurueck && f.zurueck.gewerbesteuerOhneKuerzungCent > 0 ? [`${euro(f.zurueck.gewerbesteuerOhneKuerzungCent)} beim Rückkauf`] : []),
  ] : []);
  const gewerbesteuerHinweis = ((): string => {
    const text = firmenfaelle.filter((f) => ohneKuerzung(f).length > 0).map((f) => `${f.was} ${ohneKuerzung(f).join(" und ")}`).join(", ");
    return `Bekommt die Firma die erweiterte Kürzung nicht, kommt Gewerbesteuer dazu: ${text}.${text.includes("beim Rückkauf") ? " Beim Rückkauf droht das, wenn sie ihr einziges Haus vor dem letzten Tag des Jahres verkauft." : ""}`;
  })();
  const firmaReicher = ((): string => {
    const faelle = firmenfaelle.filter((f) => f.oben > 0);
    return `Soll das Haus die Firma selbst reicher machen, ist sie beschenkt (R E 7.5 Abs. 10 Satz 5). Schenkungsteuer in Steuerklasse III: ${jeFall(faelle, (f) => euro(f.beschenkt.schenkungsteuerCent))}. Die Grunderwerbsteuer entfällt dann ohne Preis. Ist das Geschenk auch keine Einlage, zahlt die Firma dazu Körperschaftsteuer mit Soli, ${jeFall(faelle, (f) => euro(f.beschenkt.koerperschaftsteuerMitSoliCent))}, und Gewerbesteuer, bis zu ${jeFall(faelle, (f) => euro(f.beschenkt.gewerbesteuerCent))}. Dafür entfällt die Einkommensteuer auf den geschenkten Teil (BFH, I R 50/16, zu einer Erbschaft, für die Familie offen).`;
  })();

  const anFirma = (art: "firma" | "firma-preis"): Hausweg => {
    const fall = firmenfaelle[art === "firma" ? 0 : 1]!;
    const { preis, oben, jahr, zurueck, beschenkt } = fall;
    const bemessung = preis > 0 ? preis : haus.grundbesitzwert;
    // Substanzwert: Haus mit dem Wert für das Finanzamt minus Schulden, also auch minus Grunderwerbsteuer (§ 11 Abs. 2 Satz 3 BewG, R B 11.5 Abs. 5).
    const unten = Math.max(Math.min(haus.grundbesitzwert, markt) - preis - grest(bemessung), 0);
    const geschenke = anteilsGeschenke(d, heute, oben);
    const vonCent = steuern(anteilsGeschenke(d, heute, unten));
    const esteuer = elternsteuer(markt);
    const kindCent = kindersteuer(preis);
    const elternCent = steuern(esteuer.zeilen);
    return weg({ art, preis, geschenke, vonCent, grest: grest(bemessung), esteuer, kindersteuer: kindCent, jahr, rueckkauf: zurueck, firmaBeschenkt: beschenkt }, {
      rechenweg: [
        `Die Anteile des Kindes werden mehr wert: nach dem Vermögen der Firma mindestens ${euro(unten)} (Wert für das Finanzamt minus ${preis > 0 ? "Preis und " : ""}Grunderwerbsteuer), höchstens ${euro(oben)} (Marktwert${preis > 0 ? " minus Preis" : ""})`,
        esteuer.text, ...(kindCent !== null && verkaufsfrist.steuerpflichtig ? [`Zahlt das Kind den geschenkten Teil mit ${prozentText(d.kind.steuersatz)}${preis > 0 ? ", die Eltern den verkauften" : ""}: zusammen ${euro(kindCent)}`] : []),
        grestText(bemessung, preis > 0 ? "Kaufpreis" : "Wert für das Finanzamt, weil es keinen Preis gibt"), ...afaText(jahr),
        ...(zurueck ? [`Rückkauf: Preis ${euro(zurueck.preisCent)} − Buchwert ${euro(zurueck.buchwertCent)} = Gewinn der Firma ${euro(zurueck.gewinnCent)}`, grestText(zurueck.preisCent, "Preis beim Rückkauf")] : []),
      ],
      gehtVerloren: [
        ...familienheim,
        ...(d.vermietet ? [`Der Abschlag von ${w.wert("vermietetAbschlag")} % für vermietete Wohnungen (§ 13d ErbStG). Er gilt für ein geschenktes Haus, nicht für Anteile, die mehr wert werden.`] : []),
        "Die Befreiung von der Grunderwerbsteuer in der Familie (§ 3 Nr. 6 GrEStG). Sie gilt für Menschen, nicht für eine Firma.",
        `Der steuerfreie Verkauf nach ${fristJahre} Jahren und nach eigener Nutzung (§ 23 EStG). Eine GmbH oder UG versteuert den Gewinn aus einem Verkauf immer.`,
      ],
      risiken: [
        ...(preis > 0 ? preisHinweis : []),
        ...(danach.nutzung === "kind-wohnt" ? [
          `Wohnt das Kind im Haus der Firma, muss es ihr Miete zahlen, hier ${euro(danach.miete)} im Jahr. Die Miete muss üblich sein und die Kosten der Firma decken. Sonst gilt der fehlende Teil als verdeckte Gewinnausschüttung: Firma und Kind zahlen Steuern auf Geld, das nie geflossen ist.`,
          ...(jahr.gewinnCent < 0 ? [`Mit deinen Angaben deckt die Miete die Kosten der Firma nicht, es fehlen ${euro(-jahr.gewinnCent)} im Jahr. Dann ist eine verdeckte Gewinnausschüttung wahrscheinlich. Sie ist hier nicht gerechnet.`] : []),
        ] : jahr.gewinnCent < 0 ? ["Die Firma macht im Jahr Verlust. Er bleibt in der Firma und mindert die Steuer des Kindes nicht."] : []),
        ...(ohneKuerzung(fall).length > 0 ? [gewerbesteuerHinweis] : []),
        "Das Haus haftet in der Firma für deren Schulden.",
      ],
      offen: [
        ...(oben > 0 ? [firmaReicher] : []),
        ...(preis > 0 ? ["Ein sehr niedriger Preis zählt für die Grunderwerbsteuer vielleicht nicht. Dann gilt der Wert für das Finanzamt. Das prüft das Programm nicht."]
          : ["Ob die Grunderwerbsteuer ohne Kaufpreis entfällt, weil das Haus geschenkt ist (§ 3 Nr. 2 GrEStG). Der BFH hat das nur für Gesellschafter abgelehnt (II R 63/05). Gerechnet ist mit Grunderwerbsteuer."]),
        ...(verkaufsfrist.steuerpflichtig && preis < markt ? [`Wer die Einkommensteuer auf den geschenkten Teil zahlt (§ 23 Abs. 1 Satz 5 Nr. 2 EStG): ${kindCent === elternCent ? "Der Betrag ist hier gleich" : `Der ${(kindCent ?? elternCent) > elternCent ? "höhere" : "niedrigere"} Betrag gilt, wenn es das Kind ist, der andere bei den Eltern`}. Für das Kind spricht BFH, VIII R 62/93, zu einem Darlehen.`] : []),
        ...(kauf.abgeschrieben > 0 && preis < markt ? ["Aus welchem Wert die Firma den geschenkten Teil abschreibt. Gerechnet ist vorsichtig: Die Abschreibung der Eltern geht vom heutigen Wert ab (§ 7 Abs. 1 Satz 5 EStG)."] : []),
      ],
    });
  };

  const wege = [anKind("schenkung"), anKind("niessbrauch"), anKind("verkauf"), anFirma("firma"), anFirma("firma-preis")];
  const finde = (art: Hauswegart): Hausweg => wege.find((x) => x.art === art)!;
  const spanne = (s: Hausweg["schenkungsteuer"]): string => (s.vonCent === s.bisCent ? euro(s.bisCent) : `${euro(s.vonCent)} bis ${euro(s.bisCent)}`);
  const werZahlt = " (offen, ob Eltern oder Kind sie zahlen)";
  const statt = (direkt: Cent): string => (direkt > 0 ? ` statt ${euro(direkt)}` : "");
  const antwort = (kindweg: Hausweg, firmenweg: Hausweg): Hausantwort => {
    const direkt = kindweg.schenkungsteuer.bisCent;
    const { vonCent, bisCent } = firmenweg.schenkungsteuer;
    const fall = firmenweg.kaufpreisCent > 0 ? `Mit einem Kaufpreis von ${euro(kaufpreis)}` : "Ohne Kaufpreis";
    const [weniger, teurer] = [direkt - vonCent, bisCent - direkt];
    const zahlen = `${spanne(firmenweg.schenkungsteuer)} über die Firma, ${euro(direkt)} direkt an das Kind`;
    const [senkt, text] = ((): [Hausantwort["senkt"], string] => {
      if (direkt === 0 && bisCent === 0) return ["nein", `${fall}: Nein. Auf beiden Wegen fällt keine Schenkungsteuer an.`];
      if (vonCent >= direkt) return ["nein", `${fall}: Nein, der Weg über die Firma senkt die Schenkungsteuer hier nicht. ${zahlen}.`];
      if (bisCent < direkt) return ["ja", `${fall}: Ja, der Weg über die Firma senkt die Schenkungsteuer hier. ${zahlen}.`];
      return ["unklar", `${fall}: Nicht sicher. Es können bis zu ${euro(weniger)} weniger${teurer > 0 ? ` oder bis zu ${euro(teurer)} mehr` : ""} sein, je nach Wert, den das Finanzamt für die Firma ansetzt. ${zahlen}.`];
    })();
    const mehr = [
      `Grunderwerbsteuer ${euro(firmenweg.grunderwerbsteuerCent)}${statt(kindweg.grunderwerbsteuerCent)}`,
      ...(firmenweg.einkommensteuerSpanne.bisCent + kindweg.einkommensteuerSpanne.bisCent > 0 ? [`Einkommensteuer ${spanne(firmenweg.einkommensteuerSpanne)}${statt(kindweg.einkommensteuerSpanne.bisCent)}${firmenweg.einkommensteuerSpanne.kindCent === null ? "" : werZahlt}`] : []),
      ...(firmenweg.rueckkauf ? [`später ${euro(firmenweg.rueckkauf.steuerCent)}, wenn das Kind das Haus nach ${d.rueckkauf!.nachJahren} ${d.rueckkauf!.nachJahren === 1 ? "Jahr" : "Jahren"} privat zurückkauft`] : []),
    ];
    return { senkt, text, anDererStelle: `An anderer Stelle: ${mehr.join(", ")}.` };
  };
  const antworten = [antwort(finde("schenkung"), finde("firma")), antwort(finde("verkauf"), finde("firma-preis"))];
  // Der Zusatz steht nur bei der ersten Antwort, die ihn braucht.
  if (antworten[0]!.anDererStelle.includes(werZahlt)) antworten[1]!.anDererStelle = antworten[1]!.anDererStelle.replace(werZahlt, "");

  const termine = new Map<string, Tag>();
  const firmaGeschenk = finde("firma").geschenke[0];
  if (firmaGeschenk?.anzeigeBis) termine.set("Weg in die Firma: Kind und Eltern zeigen die Schenkung beim Finanzamt für Schenkungsteuer an (§ 30 Abs. 1 und 2 ErbStG). Ob die Meldung des Notars dafür reicht, ist nicht geklärt", firmaGeschenk.anzeigeBis);
  for (const [i, e] of d.eltern.entries()) {
    // Ohne Nießbrauch ist die Steuer am höchsten. Fällt schon dann nicht mehr an, kann auch nichts nachkommen.
    if ((finde("schenkung").geschenke[i]?.steuerCent ?? 0) <= (finde("niessbrauch").geschenke[i]?.steuerCent ?? 0)) continue;
    termine.set(`Nießbrauch: Stirbt ${e.name} bis dahin, wird die Schenkungsteuer neu und höher gerechnet (§ 14 Abs. 2 BewG)`, fruehesEnde(e, d.uebertragungAm, ladeWissen("schenkung-immobilie", regeljahr)));
  }
  const naechste = finde("schenkung").geschenke[0]?.zaehltNichtMehrAb;
  if (naechste) termine.set("Ab diesem Tag zählt die Schenkung bei neuen Schenkungen desselben Elternteils nicht mehr mit (§ 14 ErbStG)", naechste);
  if (freiAbGeschenk > d.uebertragungAm) termine.set("Ab diesem Tag ist ein Verkauf durch die Eltern oder durch das beschenkte Kind sicher frei von Einkommensteuer (§ 23 EStG)", freiAbGeschenk);

  const feiertage = wege.flatMap((x) => x.geschenke.flatMap((g) => g.hinweise)).filter((h) => h.includes("ein Feiertag"));
  return {
    art: "hausuebertragung", name: d.name, haus: haus.was, uebertragungAm: d.uebertragungAm, bundesland: BUNDESLAENDER[d.bundesland], marktwertCent: markt, grundbesitzwertCent: haus.grundbesitzwert, kaufpreisCent: kaufpreis,
    eltern: d.eltern.map((e) => e.name), kind: d.kind.name, firma: firma.name, antwortGilt: "Das gilt, wenn das Kind beschenkt ist, nicht die Firma selbst (siehe „Offen“).", antworten, verkaufsfrist, wege,
    termine: [...termine].map(([was, am]) => ({ am, was })).sort((a, b) => (a.am < b.am ? -1 : a.am > b.am ? 1 : 0)),
    annahmen: [
      "Vertrag, Übergang und Zahlung sind am selben Tag. Der Kaufpreis wird ganz gezahlt. Zinsen und entgangene Erträge fehlen.",
      `Das Jahr ${folgejahr} ist ein volles Jahr mit deiner Miete und deinen Kosten. Abgeschrieben wird gleichbleibend mit ${mitKomma(afaSatz)} % und ${prozentText(haus.gebaeudeanteil)} Gebäudeanteil.`,
      "Steuersätze sind deine Annahmen, mit Soli und ohne Kirchensteuer.",
      firma.erweiterteKuerzung ? "Die Firma bekommt die erweiterte Kürzung und zahlt keine Gewerbesteuer auf das Haus (§ 9 Nr. 1 Satz 2 GewStG). Das hast du so angegeben." : "Die Firma bekommt die erweiterte Kürzung nicht. Die kleine Kürzung für die Grundsteuer ist nicht gerechnet.",
      "Der Gewinn aus dem Haus ist der einzige der Firma. Die Grunderwerbsteuer mindert den Gewinn hier nicht, auch nicht später beim Verkauf.",
      ...(d.rueckkauf ? ["Beim Rückkauf zählen volle Jahre Abschreibung. Die Sätze der Körperschaftsteuer sinken nach geltendem Gesetz bis 2032."] : []),
    ],
    hinweise: [
      ...(d.eltern.length > 1 ? ["Schenken beide Eltern, zählt jeder Teil als eigene Schenkung mit eigenem Freibetrag."] : []),
      ...(haus.grundbesitzwert > markt ? ["Der Wert für das Finanzamt ist höher als der Marktwert. Mit einem Gutachten oder einem Kaufpreis aus dem Jahr davor oder danach zählt der niedrigere (§ 198 BewG). Das kann das Ergebnis ändern."] : []),
      ...(haus.grundbesitzwertLaut === "bescheid" ? [] : ["Den Wert für die Steuer legt das Finanzamt erst nach der Übertragung in einem eigenen Bescheid fest."]),
      "Der Weg, der heute am wenigsten Steuer kostet, ist nicht immer der passende: Wer das Haus hat, darf darüber bestimmen. Verarmt ein Schenker innerhalb von zehn Jahren, kann er es zurückfordern (§§ 528, 529 BGB).",
      "Vor dem Notartermin gehört der Fall zu einer Steuerberatung. Wird es später teurer als gedacht, lässt sich eine Übertragung meist nicht ohne neue Steuern zurückdrehen.",
      ...new Set(feiertage),
    ],
    nichtUnterstuetzt: HAUS_NICHT_UNTERSTUETZT,
    quellen: quellen(w, d, regeljahr),
  };
}

function quellen(w: Wissen, d: Hausuebertragungsdatei, jahr: number): Quelle[] {
  const aus = (thema: string, ids: readonly string[]): Quelle[] => ids.map((id) => ladeWissen(thema, jahr).datei.quellen[id]!);
  return [
    ...Object.values(w.datei.quellen), ...aus("immobilienverkauf", ["bmf"]), ...aus("immobilienkauf", [`land${d.bundesland}`]),
    ...aus("schenkung-immobilie", ["erbstg10", "bewg14", "bewg16", "niessbrauch"]), ...Object.values(ladeWissen("vervielfaeltiger", jahr).datei.quellen), ...Object.values(ladeWissen("schenkung", jahr).datei.quellen),
  ].filter((q, i, alle) => alle.findIndex((x) => x.url === q.url) === i);
}
