/** Die vier Wege, je für sich und unabhängig voneinander. Alles in Cent, für alle Personen zusammen. */
import { abgeltungsteuer } from "../aktienvergleich/aktienvergleich.ts";
import { type Tag } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { anteilsverlust } from "../holding/anteilsverlust.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { abgerundet, gewerbesteuer, hinzurechnungFinanzierung, ugRuecklage } from "../holding/steuern.ts";
import { type Firmenjahr, type Kuerzung, Konto, kreditplan, mitVerlusten, persoenlicheSteuer, rechneVermieter, teileinkuenftesteuer, vomSatz, wachse, zehnjahresfrist } from "../immobilienvergleich/bausteine.ts";
import { linearerSatz } from "../vermietung/anlagev.ts";
import { type Ferienwohnungsvergleichsdatei, type Fewoweg, type NettoUndSteuer, type Umsatzsteuerart, type Vergleichsperson } from "./format.ts";
import { VERMIETUNG_STAND } from "./lesen.ts";

type Datei = Ferienwohnungsvergleichsdatei;
const GANZ = 100 * EIN_PROZENT;

/** Was vom gemeinsamen Ertrag abgeht. Die Summe erklärt den ganzen Unterschied zwischen zwei Wegen. */
export const ABZUEGE = {
  uebergang: "Grunderwerbsteuer, Notar und Kosten beim Kauf oder Wechsel",
  steuerWechsel: "Einkommensteuer auf den Wechsel in die Firma",
  zinsen: "Zinsen",
  umsatzsteuer: "Umsatzsteuer und nicht abziehbare Vorsteuer",
  verwaltung: "Kosten der GbR oder Firma",
  steuernLaufend: "Steuern vor dem Verkaufsjahr",
  steuernVerkaufsjahr: "Steuern im Verkaufsjahr",
  steuerAuszahlung: "Einkommensteuer auf die Auszahlung an euch",
  verlustAnteile: "Einkommensteuer auf den Verlust eurer Anteile (Minus: gespart)",
} as const;
export type Abzug = keyof typeof ABZUEGE;

export interface Wegzahlen {
  /** Eigenes Geld und Wert der Wohnung abzüglich Kredit, mit allem, was später nachgelegt wird */
  eingezahltCent: Cent;
  /** Davon erst während der Jahre, weil das Geld nicht reichte */
  nachgelegtCent: Cent;
  /** Privat gezahlt, ohne dass es in die Wohnung oder Firma fließt: Steuer auf den Wechsel, Kosten des alten Kredits und Miete an die eigene Firma */
  privatGezahltCent: Cent;
  amEndeCent: Cent;
  /** Am Ende minus alles, was ihr gezahlt habt */
  plusCent: Cent;
  abzuege: Record<Abzug, Cent>;
  grunderwerbsteuerCent: Cent;
  abschreibungssatz: number;
  verkaufsgewinnCent: Cent;
  /** Nur privat und GbR: Liegt der Verkauf in den zehn Jahren, und ab wann sicher nicht mehr? null: Es gibt keine Frist */
  verkauf: { steuerpflichtig: boolean; steuerfreiAb: Tag | null };
  gewerbesteuerCent: Cent;
  /** Nur UG und GmbH: Wer fährt mit dem Antrag auf das Teileinkünfteverfahren besser? */
  antrag: { name: string; mitAntrag: boolean | null }[];
  /**
   * Nur UG und GmbH, wenn am Ende weniger zurückkommt als eingezahlt: Verlust nach § 17 Abs. 4 EStG, sonst null.
   * `nichtGerechnetCent` ist der Teil des Verlusts, dessen Steuerersparnis fehlt.
   */
  anteilsverlust: { verlustCent: Cent; gespartCent: Cent; nichtGerechnetCent: Cent } | null;
  /** Überschuss oder Gewinn im ersten Jahr vor Steuern */
  gewinnErstesJahrCent: Cent;
}
export type Wegergebnis = { zahlen: Wegzahlen; gehtNicht: null } | { zahlen: null; gehtNicht: string };

export interface Grundlagen { w: Wissen; saetze: Wissen; ust: Wissen; ausschuettung: Wissen; vermietung: Wissen }
export const ladeGrundlagen = (jahr: number): Grundlagen => ({
  w: ladeWissen("ferienwohnungsvergleich", jahr), saetze: ladeWissen("aktienvergleich", jahr), ust: ladeWissen("umsatzsteuer", jahr), ausschuettung: ladeWissen("ausschuettung", jahr), vermietung: ladeWissen("vermietung", VERMIETUNG_STAND),
});

/** Auf Personen verteilt, der Rest vom Runden bei der letzten mit Anteil. Zusammen immer der ganze Betrag */
function verteile(betrag: Cent, anteile: readonly Prozent[]): Cent[] {
  const teile = anteile.map((a) => anteil(betrag, a, GANZ));
  const letzte = anteile.findLastIndex((a) => a > 0);
  return teile.map((t, i) => (i === letzte ? t + betrag - summe(teile) : t));
}

/** Reihe über alle Jahre, jedes Jahr um denselben Satz verändert */
function reihe(erster: Cent, entwicklung: number, jahre: number): Cent[] {
  const r = [erster];
  while (r.length < jahre) r.push(wachse(r.at(-1)!, entwicklung));
  return r;
}

const brutto = (x: NettoUndSteuer): Cent => x.netto + x.umsatzsteuer;

interface Betrieb {
  /** Was nach der Umsatzsteuer an Einnahmen und Kosten bleibt */
  einnahmen: Cent[]; kostenGaeste: Cent[]; kostenWohnung: Cent[]; grundsteuer: Cent[];
  moebel: { kosten: Cent; abschreibung: Cent[]; restwert: Cent };
  /** Umsatzsteuer, die an das Finanzamt geht oder in den Kosten hängen bleibt */
  umsatzsteuerCent: Cent;
}

function rechneBetrieb(d: Datei, art: Umsatzsteuerart, weitererUmsatz: readonly Cent[], g: Grundlagen): Betrieb {
  const { jahre } = d;
  if (d.lage.art === "bestand" && d.umsatzsteuer.privat === "regelbesteuert" && art === "kleinunternehmer") {
    throw new SteuernFehler(`Heute rechnet ihr mit normaler Umsatzsteuer, auf diesem Weg als Kleinunternehmer. Dabei kann Vorsteuer zurückzuzahlen sein (§ 15a UStG). Das wird nicht unterstützt.`);
  }
  const klein = art === "kleinunternehmer";
  const r = (c: Cent, satz: number): Cent[] => reihe(c, satz, jahre);
  const [gaeste, davon19] = [r(d.einnahmen.gaeste, d.einnahmen.entwicklung), r(d.einnahmen.davon19, d.einnahmen.entwicklung)];
  const [regel, ermaessigt] = [g.ust.wert("steuersatzRegel"), g.ust.wert("steuersatzErmaessigt")];
  if (klein) {
    const [vorjahr, laufend] = [g.ust.wert("kleinunternehmerVorjahr"), g.ust.wert("kleinunternehmerLaufend")];
    gaeste.forEach((x, i) => {
      const umsatz = x + weitererUmsatz[i]!;
      // Im ersten Jahr gilt die niedrige Grenze schon im laufenden Jahr, danach sperrt ein Jahr darüber das nächste.
      const grenze = i === 0 || i < jahre - 1 ? vorjahr : laufend;
      if (umsatz > grenze) throw new SteuernFehler(`Mit ${alsText(umsatz)} Umsatz im Jahr ${d.startjahr + i} liegt ihr über der Grenze für Kleinunternehmer von ${alsText(grenze)} (§ 19 Abs. 1 UStG). ${d.nutzung.selbstnutzung === "keine" ? "Ein Wechsel mitten in der Rechnung wird nicht unterstützt. Trag unter „umsatzsteuer“ für diesen Weg „regelbesteuert“ ein." : "Normale Umsatzsteuer zusammen mit eigener Nutzung rechnet das Programm auch nicht."}`);
    });
  } else if (d.nutzung.selbstnutzung !== "keine") {
    throw new SteuernFehler(`Eigene Nutzung zusammen mit normaler Umsatzsteuer wird nicht unterstützt. Vorsteuer und Miete müssten dann geteilt und geprüft werden (§ 15 Abs. 1b und § 10 Abs. 5 UStG).`);
  }
  const ust = gaeste.map((x, i) => (klein ? 0 : anteil(davon19[i]!, regel, 100 + regel) + anteil(x - davon19[i]!, ermaessigt, 100 + ermaessigt)));
  const kosten = (x: NettoUndSteuer): { netto: Cent[]; bleibt: Cent[] } => {
    const netto = r(x.netto, d.kosten.entwicklung);
    return { netto, bleibt: klein ? r(brutto(x), d.kosten.entwicklung) : netto };
  };
  const [kg, kw] = [kosten(d.kosten.gaeste), kosten(d.kosten.wohnung)];
  const abgenutzt = (ak: Cent): Cent[] => {
    let rest = ak;
    return Array.from({ length: jahre }, (_, i) => {
      const afa = i >= d.moebel.jahre ? 0 : i === d.moebel.jahre - 1 ? rest : Math.min(anteil(ak, 1, d.moebel.jahre), rest);
      rest -= afa;
      return afa;
    });
  };
  const ak = klein ? brutto(d.moebel) : d.moebel.netto;
  const [abschreibung, nurNetto] = [abgenutzt(ak), abgenutzt(d.moebel.netto)];
  return {
    einnahmen: gaeste.map((x, i) => x - ust[i]!), kostenGaeste: kg.bleibt, kostenWohnung: kw.bleibt, grundsteuer: r(d.kosten.davonGrundsteuer, d.kosten.entwicklung),
    moebel: { kosten: ak, abschreibung, restwert: ak - summe(abschreibung) },
    umsatzsteuerCent: summe([...ust, ...kg.bleibt, ...kw.bleibt, ...abschreibung]) - summe([...kg.netto, ...kw.netto, ...nurNetto]),
  };
}

interface Wertverlauf { preis: Cent; verkaufskosten: Cent; startwert: Cent }
export function werte(d: Datei): Wertverlauf {
  const startwert = d.lage.art === "kauf" ? d.lage.kaufpreis : d.lage.marktwert;
  let preis = startwert;
  for (let i = 0; i < d.jahre; i++) preis = wachse(preis, d.verkauf.wertentwicklung);
  return { startwert, preis, verkaufskosten: vomSatz(preis, d.verkauf.kosten) };
}

const grunderwerbsteuer = (betrag: Cent, satz: Prozent, w: Wissen): Cent => abgerundet(betrag, satz / EIN_PROZENT, w.wert("rundungGrunderwerbsteuer"));

function abschreibungen(bemessung: Cent, schon: Cent, satz: number, jahre: number): Cent[] {
  let rest = bemessung - schon;
  return Array.from({ length: jahre }, () => {
    const afa = Math.min(anteil(bemessung, Math.round(satz * 10), 1000), rest);
    rest -= afa;
    return afa;
  });
}

/** In einem Betriebsvermögen gilt der Satz für Gebäude, die nicht Wohnzwecken dienen (§ 7 Abs. 4 Satz 1 Nr. 1 EStG, R 7.2 Abs. 1 Satz 3 EStR). */
const gebaeudesatz = (d: Datei, betriebsvermoegen: boolean, g: Grundlagen): number =>
  (betriebsvermoegen && d.gebaeude.bauantragNachMaerz1985 ? g.w.wert("afaBetrieb") : linearerSatz(g.vermietung, d.gebaeude.fertigstellungsjahr));

/** Steuer auf einen Gewinn aus privaten Verkäufen, je Person mit eigener Freigrenze */
const verkaufssteuer = (gewinne: readonly Cent[], personen: readonly Vergleichsperson[], satz: (p: Vergleichsperson) => Prozent, g: Grundlagen): Cent =>
  summe(gewinne.map((x, i) => (x >= g.w.wert("freigrenzeVerkauf") ? persoenlicheSteuer(x, satz(personen[i]!), personen[i]!.solidaritaetszuschlag, g.saetze) : 0)));

/** Privat und GbR: Die Wohnung zählt anteilig zu den Personen, nur beim Gewerbe kommt Gewerbesteuer dazu. */
export function rechnePersonen(d: Datei, weg: "privat" | "gbr", g: Grundlagen): Wegzahlen {
  const { lage, personen, gewerbe, jahre, startjahr } = d;
  const gbr = weg === "gbr" ? d.gbr : null;
  if (weg === "gbr" && !gbr) throw new SteuernFehler("Nicht gerechnet: „gbr“ ist null. Eine GbR braucht mindestens zwei Personen.");
  const anteile = personen.map((p) => p.anteile[weg]);
  if (lage.art === "bestand" && weg === "gbr" && personen.some((p) => p.anteile.gbr !== p.anteile.privat)) {
    if (!gbr!.anteilGeschenkt) throw new SteuernFehler("In der GbR sind die Anteile anders als heute. Gerechnet wird das nur, wenn der Anteil an der Wohnung vorher verschenkt wird („anteilGeschenkt“: true). Ein Verkauf des Anteils wird nicht unterstützt.");
    if (d.kredit.betrag > 0) throw new SteuernFehler("Auf der Wohnung liegt noch ein Kredit. Geht ein Anteil mit Schulden über, ist das zum Teil ein Verkauf. Das wird nicht unterstützt.");
  }
  const b = rechneBetrieb(d, d.umsatzsteuer[weg], Array.from({ length: jahre }, () => (weg === "privat" ? d.umsatzsteuer.andererUmsatz : 0)), g);
  const w = werte(d);
  const steuerKauf = lage.art === "kauf" ? grunderwerbsteuer(lage.kaufpreis, lage.grunderwerbsteuersatz, g.w) : 0;
  const nebenkosten = lage.art === "kauf" ? lage.nebenkosten + steuerKauf : 0;
  const anschaffung = lage.art === "kauf" ? w.startwert + nebenkosten : lage.anschaffungskosten;
  const satz = gebaeudesatz(d, gewerbe !== null, g);
  const afa = lage.art === "kauf" ? abschreibungen(vomSatz(anschaffung, lage.gebaeudeanteil), 0, satz, jahre) : abschreibungen(lage.gebaeudekosten, lage.bisherAbgeschrieben, satz, jahre);
  const verwaltung = reihe(gbr?.laufendeKosten ?? 0, d.kosten.entwicklung, jahre);
  const kredit = kreditplan(d.kredit.betrag, d.kredit.zinssatzPrivat, d.kredit.tilgung, jahre);
  const gruendung = gbr?.gruendungskosten ?? 0;
  const anfang = w.startwert + nebenkosten + b.moebel.kosten + gruendung - d.kredit.betrag;
  const konto = new Konto(anfang);
  const { zaehler, nenner } = d.nutzung.zeitanteil;
  const vermietet = (c: Cent): Cent => anteil(c, zaehler, nenner);

  const gebaeudeAbgezogen = afa.map(vermietet);
  const verkaufsgewinn = summe([w.preis, -w.verkaufskosten, -anschaffung, lage.art === "bestand" ? lage.davonAbgezogen : 0, ...gebaeudeAbgezogen]);
  const frist = gewerbe ? null : zehnjahresfrist(lage.vertrag, d.verkauf.vertrag, g.w.wert("haltefristJahre"));
  const gewinnteile = verteile(verkaufsgewinn, anteile);
  const steuerVerkauf = frist
    ? (frist.steuerpflichtig ? verkaufssteuer(gewinnteile, personen, (p) => p.steuersatzVerkauf, g) : 0)
    : summe(gewinnteile.map((x, i) => persoenlicheSteuer(x, personen[i]!.steuersatzVerkauf, personen[i]!.solidaritaetszuschlag, g.saetze)));
  if (gewerbe && verkaufsgewinn < 0 && !d.verlusteVerrechenbar) throw new SteuernFehler(`Der Verkauf bringt einen Verlust von ${alsText(-verkaufsgewinn)}, und „verlusteVerrechenbar“ ist false. Wie ein Verlust in andere Jahre wandert, rechnet das Programm hier nicht.`);

  let vortrag = 0;
  let gewerbesteuern = 0;
  const gewinne = afa.map((_, i) => summe([b.einnahmen[i]!, -b.kostenGaeste[i]!, -vermietet(summe([b.kostenWohnung[i]!, verwaltung[i]!, kredit[i]!.zinsenCent, b.moebel.abschreibung[i]!])), -gebaeudeAbgezogen[i]!]));
  const steuern = gewinne.map((gewinn, i): Cent => {
    const jahr = startjahr + i;
    if (gewinn < 0 && !d.verlusteVerrechenbar) throw new SteuernFehler(`${jahr} entsteht ein Verlust von ${alsText(-gewinn)}. „verlusteVerrechenbar“ ist false. Wie ein Verlust in andere Jahre wandert, rechnet das Programm hier nicht.`);
    if (gewinn < 0 && d.nutzung.selbstnutzung !== "keine" && d.gewinnabsicht !== "positiv") throw new SteuernFehler(`${jahr} entsteht ein Verlust von ${alsText(-gewinn)}, und ihr nutzt die Wohnung auch selbst. Er zählt nur, wenn eine Prognose über 30 Jahre zusammen ein Plus ergibt (BMF-Schreiben vom 08.10.2004, Rn. 21 und 33 bis 40). Sie ist offen.`);
    const teile = verteile(gewinn, anteile);
    if (!gewerbe) return summe(teile.map((x, p) => persoenlicheSteuer(x, personen[p]!.steuersatz, personen[p]!.solidaritaetszuschlag, g.saetze)));
    const ertrag = summe([gewinn, hinzurechnungFinanzierung(kredit[i]!.zinsenCent, startjahr), -b.grundsteuer[i]!]);
    const verrechnet = mitVerlusten("gewerbesteuer", ertrag, vortrag, jahr, startjahr);
    vortrag = verrechnet.rest;
    // Erst auf volle 100 € abrunden, dann der Freibetrag. Er ist selbst ein Vielfaches davon.
    const s = gewerbesteuer(verrechnet.zuVersteuern - g.w.wert("gewerbesteuerFreibetrag"), gewerbe.hebesatz, startjahr);
    gewerbesteuern += s.gewerbesteuer;
    const [messbetraege, zahlungen] = [verteile(s.messbetrag, anteile), verteile(s.gewerbesteuer, anteile)];
    return s.gewerbesteuer + summe(teile.map((x, p) => {
      const person = personen[p]!;
      if (x <= 0) return persoenlicheSteuer(x, person.steuersatz, person.solidaritaetszuschlag, g.saetze);
      const steuer = vomSatz(x, person.steuersatz);
      const rest = steuer - Math.min(g.w.wert("gewerbesteuerFaktor") * messbetraege[p]!, zahlungen[p]!, steuer);
      return rest + (person.solidaritaetszuschlag ? abgerundet(rest, g.saetze.wert("soli"), 1) : 0);
    }));
  });
  steuern.forEach((steuer, i) => {
    const k = kredit[i]!;
    const verkauf = i === jahre - 1 ? summe([w.preis, b.moebel.restwert, -w.verkaufskosten, -k.restschuldCent, -steuerVerkauf]) : 0;
    konto.buche(summe([b.einnahmen[i]!, -b.kostenGaeste[i]!, -b.kostenWohnung[i]!, -verwaltung[i]!, -k.zinsenCent, -k.tilgungCent, -steuer, verkauf]));
  });
  return {
    eingezahltCent: konto.eingezahlt, nachgelegtCent: konto.eingezahlt - anfang, privatGezahltCent: 0, amEndeCent: konto.stand, plusCent: konto.stand - konto.eingezahlt,
    abzuege: {
      uebergang: nebenkosten, steuerWechsel: 0, zinsen: summe(kredit.map((k) => k.zinsenCent)), umsatzsteuer: b.umsatzsteuerCent, verwaltung: gruendung + summe(verwaltung),
      steuernLaufend: summe(steuern.slice(0, -1)), steuernVerkaufsjahr: steuern.at(-1)! + steuerVerkauf, steuerAuszahlung: 0, verlustAnteile: 0,
    },
    grunderwerbsteuerCent: steuerKauf, abschreibungssatz: satz, verkaufsgewinnCent: verkaufsgewinn, verkauf: { steuerpflichtig: frist?.steuerpflichtig ?? true, steuerfreiAb: frist?.steuerfreiAb ?? null },
    gewerbesteuerCent: gewerbesteuern, antrag: [], anteilsverlust: null, gewinnErstesJahrCent: gewinne[0]!,
  };
}

/** Steuer der Personen auf alles, was die Firma auszahlt. Je Person gilt über alle Jahre der Weg mit weniger Steuer. */
function auszahlungssteuer(laufend: readonly Cent[], schluss: Cent, d: Datei, g: Grundlagen): { steuerCent: Cent; antrag: Wegzahlen["antrag"] } {
  const anteile = d.personen.map((p) => p.anteile.firma);
  const [jahre, ende] = [laufend.map((x) => verteile(x, anteile)), verteile(schluss, anteile)];
  const jePerson = d.personen.map((p, i) => {
    const betraege = [...jahre.map((t) => t[i]!), ende[i]!];
    const ohne = summe(betraege.map((x) => abgeltungsteuer(x, p.freierPauschbetrag, g.saetze)));
    if (p.anteile.firma < g.ausschuettung.wert("teileinkuenfteBeteiligung") * EIN_PROZENT) return { steuer: ohne, antrag: { name: p.name, mitAntrag: null } };
    const mit = summe(betraege.map((x, j) => teileinkuenftesteuer(x, j === betraege.length - 1 ? p.steuersatzAusschuettung : p.steuersatz, p.solidaritaetszuschlag, g.saetze, g.ausschuettung)));
    return { steuer: Math.min(ohne, mit), antrag: { name: p.name, mitAntrag: mit < ohne } };
  });
  return { steuerCent: summe(jePerson.map((x) => x.steuer)), antrag: jePerson.filter((_, i) => anteile[i]! > 0).map((x) => x.antrag) };
}

/**
 * Bekommt ihr am Ende weniger zurück als eingezahlt, zählt der Verlust zum Teil mit dem eigenen Satz (§ 17 Abs. 4 und § 3c Abs. 2 EStG).
 * Die Sperre nach § 17 Abs. 2 Satz 6 EStG trifft hier nicht: Alle sind seit der Gründung mit gleichem Anteil dabei.
 */
function verlustDerAnteile(verlust: Cent, d: Datei, g: Grundlagen): Wegzahlen["anteilsverlust"] {
  if (verlust <= 0) return null;
  const teile = verteile(verlust, d.personen.map((p) => p.anteile.firma));
  const saetze = d.personen.map((p) => (d.verlusteVerrechenbar && p.anteile.firma >= g.saetze.wert("privatHoechstens") * EIN_PROZENT ? { steuersatz: p.steuersatzAusschuettung, solidaritaetszuschlag: p.solidaritaetszuschlag } : null));
  return {
    verlustCent: verlust,
    gespartCent: summe(teile.map((teil, i) => anteilsverlust(teil, saetze[i]!, g.saetze)?.gespartCent ?? 0)),
    nichtGerechnetCent: summe(teile.filter((_, i) => saetze[i] === null)),
  };
}

export function rechneFirma(d: Datei, weg: "ug" | "gmbh", kuerzung: Kuerzung, g: Grundlagen): Wegzahlen {
  const { lage, personen, jahre, startjahr } = d;
  const f = d[weg];
  const w = werte(d);
  let uebergang: Cent;
  let steuerWechsel = 0;
  let grunderwerb: Cent;
  let kreditkosten = 0;
  if (lage.art === "kauf") {
    grunderwerb = grunderwerbsteuer(lage.kaufpreis, lage.grunderwerbsteuersatz, g.w);
    uebergang = lage.nebenkosten + grunderwerb;
  } else {
    const u = lage.uebertragung;
    if (personen.some((p) => p.anteile.firma !== p.anteile.privat)) throw new SteuernFehler("In der Firma sind die Anteile anders als heute an der Wohnung. Das kann zusätzlich eine Schenkung sein (§ 7 Abs. 8 ErbStG) und wird nicht unterstützt.");
    if (u.art === "einbringung" && weg === "ug") throw new SteuernFehler("Eine UG darf kein Stammkapital in Sachen bekommen (§ 5a Abs. 2 Satz 2 GmbHG). In die UG geht die Wohnung nur durch Verkauf: „uebertragung“, „art“: \"verkauf\".");
    if (u.art === "einbringung" && d.kredit.betrag > 0) throw new SteuernFehler("Einbringung mit Kredit wird nicht unterstützt: Übernimmt die GmbH Schulden, bekommt ihr nicht nur neue Anteile dafür. Rechne mit „uebertragung“, „art“: \"verkauf\", oder frag eine Steuerberatung.");
    if (u.art === "einbringung" && lage.grundbesitzwert === null) throw new SteuernFehler("Für die Einbringung richtet sich die Grunderwerbsteuer nach dem amtlichen Wert (§ 8 Abs. 2 Satz 1 Nr. 2 GrEStG). „grundbesitzwert“ ist null. Frag das Finanzamt oder lass ihn schätzen.");
    grunderwerb = grunderwerbsteuer(u.art === "einbringung" ? lage.grundbesitzwert! : lage.marktwert, u.grunderwerbsteuersatz, g.w);
    uebergang = u.nebenkosten + grunderwerb;
    kreditkosten = u.kreditkosten;
    // Auch die Einbringung gegen neue Anteile ist ein Verkauf, nämlich ein Tausch. Der Preis ist hier immer der Marktwert.
    if (zehnjahresfrist(lage.vertrag, u.vertrag, g.w.wert("haltefristJahre")).steuerpflichtig) {
      steuerWechsel = verkaufssteuer(verteile(summe([lage.marktwert, -lage.anschaffungskosten, lage.davonAbgezogen]), personen.map((p) => p.anteile.privat)), personen, (p) => p.steuersatzWechsel!, g);
    }
  }
  const [angemessen, gezahlt] = [d.eigeneMiete?.angemessen ?? 0, d.eigeneMiete?.gezahlt ?? 0].map((x) => reihe(x, d.kosten.entwicklung, jahre)) as [Cent[], Cent[]];
  // Für die Grenze zählt mindestens die angemessene Miete.
  const b = rechneBetrieb(d, d.umsatzsteuer.firma, gezahlt.map((x, j) => Math.max(x, angemessen[j]!)), g);
  const anschaffung = w.startwert + uebergang;
  const satz = gebaeudesatz(d, true, g);
  const gebaeude = vomSatz(anschaffung, lage.gebaeudeanteil);
  const afa = abschreibungen(gebaeude, 0, satz, jahre);
  const verwaltung = reihe(f.laufendeKosten, d.kosten.entwicklung, jahre);
  const verdeckt = angemessen.map((x, i) => Math.max(x - gezahlt[i]!, 0));
  const ausgezahlt: Cent[] = Array.from({ length: jahre }, () => 0);
  // Die Gründung zahlt ihr als Einlage. Ausgeschüttet wird erst, wenn sie wieder verdient ist.
  let gewinnvortrag = -f.gruendungskosten;
  let i = 0;
  const ausschuettung = (ueberschuss: Cent, guthaben: Cent): Cent => {
    const ruecklage = weg === "ug" ? ugRuecklage(Math.max(ueberschuss, 0), Math.max(-gewinnvortrag, 0), startjahr) : 0;
    gewinnvortrag += ueberschuss - ruecklage;
    const betrag = Math.max(Math.min(gewinnvortrag, guthaben), 0);
    gewinnvortrag -= betrag;
    ausgezahlt[i++] = betrag;
    return betrag;
  };
  const anfang = anschaffung + b.moebel.kosten + f.gruendungskosten - d.kredit.betrag;
  const verkaufsgewinn = summe([w.preis, -w.verkaufskosten, -anschaffung, ...afa]);
  const { jahre: verlauf, konto } = rechneVermieter({
    startjahr, saetze: g.saetze, kuerzung, hebesatz: f.hebesatz, firmenkosten: verwaltung, anfangsCent: anfang,
    objekt: afa.map((a, j) => ({ jahr: startjahr + j, mieteCent: b.einnahmen[j]! + gezahlt[j]!, kostenCent: b.kostenGaeste[j]! + b.kostenWohnung[j]!, grundsteuerCent: b.grundsteuer[j]!, abschreibungCent: a + b.moebel.abschreibung[j]! })),
    kredit: { betrag: d.kredit.betrag, zinssatz: d.kredit.zinssatzFirma, tilgung: d.kredit.tilgung },
    verkauf: { preisCent: w.preis + b.moebel.restwert, kostenCent: w.verkaufskosten, buchwertCent: anschaffung - summe(afa) + b.moebel.restwert },
    verdecktCent: verdeckt, ...(d.auszahlung === "jaehrlich" ? { ausschuettung } : {}),
  });
  // Erst der Gewinn, dann die Einlagen (§ 27 Abs. 1 Satz 3 KStG).
  const schluss = Math.max(konto.stand - konto.eingezahlt, 0);
  const auszahlung = auszahlungssteuer(ausgezahlt.map((x, j) => x + verdeckt[j]!), schluss, d, g);
  const verlust = verlustDerAnteile(konto.eingezahlt - konto.stand, d, g);
  const amEnde = summe([konto.stand, ...ausgezahlt, -auszahlung.steuerCent, verlust?.gespartCent ?? 0]);
  const privatGezahlt = summe([steuerWechsel, kreditkosten, ...gezahlt]);
  const steuern = verlauf.map((j: Firmenjahr) => j.koerperschaftsteuerCent + j.solidaritaetszuschlagCent + j.gewerbesteuerCent);
  return {
    eingezahltCent: konto.eingezahlt, nachgelegtCent: konto.eingezahlt - anfang, privatGezahltCent: privatGezahlt, amEndeCent: amEnde, plusCent: amEnde - konto.eingezahlt - privatGezahlt,
    abzuege: {
      uebergang: uebergang + kreditkosten, steuerWechsel, zinsen: summe(verlauf.map((j) => j.zinsenCent)), umsatzsteuer: b.umsatzsteuerCent, verwaltung: f.gruendungskosten + summe(verwaltung),
      steuernLaufend: summe(steuern.slice(0, -1)), steuernVerkaufsjahr: steuern.at(-1)!, steuerAuszahlung: auszahlung.steuerCent, verlustAnteile: 0 - (verlust?.gespartCent ?? 0),
    },
    grunderwerbsteuerCent: grunderwerb, abschreibungssatz: satz, verkaufsgewinnCent: verkaufsgewinn, verkauf: { steuerpflichtig: true, steuerfreiAb: null },
    gewerbesteuerCent: summe(verlauf.map((j) => j.gewerbesteuerCent)), antrag: auszahlung.antrag, anteilsverlust: verlust, gewinnErstesJahrCent: verlauf[0]!.einkommenCent - (jahre === 1 ? verkaufsgewinn : 0),
  };
}

/** Was auf jedem Weg gleich ist: Einnahmen, Wertzuwachs und Kosten der Wohnung ohne Umsatzsteuer, Zinsen und Steuern */
export function gemeinsamerErtrag(d: Datei): Cent {
  const w = werte(d);
  const r = (c: Cent, satz: number): Cent => summe(reihe(c, satz, d.jahre));
  const moebel = d.jahre >= d.moebel.jahre ? d.moebel.netto : Math.min(d.jahre * anteil(d.moebel.netto, 1, d.moebel.jahre), d.moebel.netto);
  return summe([r(d.einnahmen.gaeste, d.einnahmen.entwicklung), w.preis, -w.startwert, -w.verkaufskosten, -moebel, -r(d.kosten.gaeste.netto, d.kosten.entwicklung), -r(d.kosten.wohnung.netto, d.kosten.entwicklung)]);
}

/** Ein Weg, der so nicht geht, hält die anderen nicht auf. */
export function versuche(rechne: () => Wegzahlen): Wegergebnis {
  try {
    return { zahlen: rechne(), gehtNicht: null };
  } catch (e) {
    if (!(e instanceof SteuernFehler) || e.message.startsWith("Interner Fehler")) throw e;
    return { zahlen: null, gehtNicht: e.meldungen.join(" ") };
  }
}

export const rechneWeg = (d: Datei, weg: Fewoweg, kuerzung: Kuerzung, g: Grundlagen): Wegergebnis =>
  versuche(() => (weg === "privat" || weg === "gbr" ? rechnePersonen(d, weg, g) : rechneFirma(d, weg, kuerzung, g)));
