import { abgeltungsteuer, koerperschaftsteuersatz } from "../aktienvergleich/aktienvergleich.ts";
import { HOECHSTE_ANLAGE } from "../aktienvergleich/lesen.ts";
import type { Tag } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { JAHRESBEREICH, type Kippsuche, type Kippwerte, betragsbereich, mitJahren, sucheKippgrenze, unabhaengigVon } from "../gemeinsam/kippgrenze.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { ANTEILSVERLUST_QUELLEN, type Anteilsverlust, SATZ_BEI_VERLUST, anteilsverlust } from "../holding/anteilsverlust.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { abgerundet, dividendensteuer, gewerbesteuer } from "../holding/steuern.ts";
import { linearerSatz } from "../vermietung/anlagev.ts";
import {
  type Firmenjahr, type Firmenobjektjahr, GEPLANTE_GESETZE, KUERZUNGEN, Konto, type Kuerzung, firmensteuer, kreditplan, mitVerlusten, persoenlicheSteuer, rechneVermieter, teileinkuenftesteuer, vomSatz, wachse, zehnjahresfrist,
} from "./bausteine.ts";
import { IMMOBILIEN_NICHT_UNTERSTUETZT, type Immobilienvergleichsdatei, KUERZUNG_FRAGEN, type Kuerzungsfrage, type Vermieterfirma } from "./format.ts";
import { leseImmobilienvergleich } from "./lesen.ts";

/** Das neueste Jahr im Wissen zur Anlage V. Die Sätze in § 7 Abs. 4 EStG hängen am Jahr der Fertigstellung, nicht am Steuerjahr. */
const AFA_STAND = 2026;

/** Offene Punkte, die nur zählen, wenn jemand in der Wohnung der Firma wohnt. „fristWochenende“ steht nie da, weil das Programm dann abbricht. */
const NUR_EIGENNUTZUNG: readonly string[] = ["verdeckteAusschuettungKuerzung", "angemesseneMiete"];

export { type Firmenjahr, KUERZUNGEN, type Kuerzung } from "./bausteine.ts";

/** Was die Immobilie in einem Jahr bringt, unabhängig vom Weg */
interface Objektjahr extends Firmenobjektjahr { wertEndeCent: Cent }

export interface Privatjahr { zinsenCent: Cent; tilgungCent: Cent; ueberschussCent: Cent; /** Minus: Die Steuer auf andere Einkünfte sinkt */ steuerCent: Cent; nachgelegtCent: Cent; guthabenCent: Cent }
export interface Vergleichsjahr extends Objektjahr { koerperschaftsteuersatz: number; privat: Privatjahr; holding: Firmenjahr; eigeneGmbh: Firmenjahr }

export interface Immobilienprivatweg {
  eingezahltCent: Cent; steuernLaufendCent: Cent; verkaufsgewinnCent: Cent; verkaufSteuerpflichtig: boolean;
  /** Erster Tag, an dem ein Verkaufsvertrag sicher außerhalb der zehn Jahre liegt */
  steuerfreiAb: Tag;
  steuerVerkaufCent: Cent; amEndePrivatCent: Cent; plusCent: Cent;
}
export interface Teileinkuenfte { steuerCent: Cent; amEndePrivatCent: Cent; plusCent: Cent }
export interface Immobilienfirmenweg {
  eingezahltCent: Cent; kuerzung: Kuerzung; kuerzungGruende: string[];
  /** Kosten aller Firmen auf diesem Weg */
  firmenkostenCent: Cent; verkaufsgewinnCent: Cent;
  /** Steuern der Firma, der die Immobilie gehört, ohne das Jahr des Verkaufs */
  steuernLaufendCent: Cent; steuernVerkaufsjahrCent: Cent;
  /** Nur bei der eigenen GmbH: Steuer der Holding auf die Ausschüttung der GmbH */
  steuerHoldingCent: Cent;
  bleibtInFirmaCent: Cent; ausschuettungCent: Cent; steuerAusschuettungCent: Cent; amEndePrivatCent: Cent; plusCent: Cent;
  /** Kommt weniger zurück als eingezahlt. Die Ersparnis steckt in „am Ende privat“, mit und ohne Antrag gleich */
  anteilsverlust: Anteilsverlust | null;
  /** Dieselbe Ausschüttung auf Antrag nach § 32d Abs. 2 Nr. 3 EStG: nur ein Teil zählt, aber mit dem eigenen Steuersatz */
  teileinkuenfte: Teileinkuenfte;
  /** Dasselbe Ergebnis je Fall bei der Gewerbesteuer */
  jeKuerzung: Record<Kuerzung, { gewerbesteuerCent: Cent; bleibtInFirmaCent: Cent; amEndePrivatCent: Cent; amEndePrivatTeileinkuenfteCent: Cent; anteilsverlust: Anteilsverlust | null }>;
}
export interface Uebertragung { fall: string; grunderwerbsteuerCent: Cent | null; grundlage: string }
export interface Eigennutzung {
  angemesseneMieteCent: Cent; gezahlteMieteCent: Cent; verdeckteAusschuettungCent: Cent; koerperschaftsteuerCent: Cent; solidaritaetszuschlagCent: Cent;
  /** null: offen, weil die erweiterte Kürzung im Spiel ist */
  gewerbesteuerCent: Cent | null;
  steuerPrivatCent: Cent; steuerPrivatTeileinkuenfteCent: Cent;
}
export interface Immobilienvergleich {
  art: "immobilienvergleich"; name: string; von: number; bis: number;
  kauf: { kaufpreisCent: Cent; nebenkostenCent: Cent; grunderwerbsteuerCent: Cent; anschaffungskostenCent: Cent; gebaeudeCent: Cent; abschreibungssatz: number; kreditCent: Cent; eigenesGeldCent: Cent };
  verkauf: { preisCent: Cent; kostenCent: Cent; buchwertCent: Cent };
  privat: Immobilienprivatweg; holding: Immobilienfirmenweg; eigeneGmbh: Immobilienfirmenweg;
  /** Am meisten Plus, bei den Firmen mit der niedrigeren Steuer auf die Ausschüttung */
  kippgrenzen: Kippsuche[];
  verlauf: Vergleichsjahr[]; uebertragungen: Uebertragung[]; eigennutzung: Eigennutzung | null;
  kuerzungBedingungen: string[]; annahmen: string[]; hinweise: string[]; geplant: string[]; offen: string[]; nichtUnterstuetzt: readonly string[]; quellen: Quelle[];
}

const satzText = (satz: Prozent): string => `${String(satz / EIN_PROZENT).replace(".", ",")} %`;

interface Kauf { steuer: Cent; kosten: Cent; gebaeude: Cent; afaSatz: number }
interface Grundlage { kauf: Kauf; d: Immobilienvergleichsdatei; w: Wissen; saetze: Wissen; ausschuettung: Wissen; objekt: Objektjahr[]; eigenesGeld: Cent; buchwert: Cent; preis: Cent; verkaufskosten: Cent; firmenkosten: (ersteJahreskosten: Cent) => Cent[] }

function rechnePrivat(g: Grundlage): { weg: Immobilienprivatweg; jahre: Privatjahr[] } {
  const { d, w, objekt } = g;
  const kredit = kreditplan(d.kredit.betrag, d.kredit.zinssatzPrivat, d.kredit.tilgung, d.jahre);
  const konto = new Konto(g.eigenesGeld);
  const { steuerpflichtig, steuerfreiAb } = zehnjahresfrist(d.kauf.vertrag, d.verkauf.vertrag, w.wert("haltefristJahre"));
  const gewinn = summe([g.preis, -g.verkaufskosten, -g.buchwert]);
  // Ein Verlust mindert nur andere private Verkäufe (§ 23 Abs. 3 Satz 7 EStG). Die Freigrenze gilt für „weniger als“ 1.000 €.
  const steuerVerkauf = steuerpflichtig && gewinn >= w.wert("freigrenzeVerkauf") ? persoenlicheSteuer(gewinn, d.privat.steuersatzVerkauf, d.privat.solidaritaetszuschlag, g.saetze) : 0;
  const jahre = objekt.map((o, i): Privatjahr => {
    const k = kredit[i]!;
    const ueberschuss = summe([o.mieteCent, -o.kostenCent, -k.zinsenCent, -o.abschreibungCent]);
    if (ueberschuss < 0 && !d.privat.verlusteVerrechenbar) {
      throw new SteuernFehler(`Privat entsteht ${o.jahr} ein Verlust aus der Vermietung von ${alsText(-ueberschuss)}. „verlusteVerrechenbar“ ist false. Wie ein Verlust in andere Jahre wandert, rechnet das Programm hier nicht.`);
    }
    const steuer = persoenlicheSteuer(ueberschuss, d.privat.steuersatz, d.privat.solidaritaetszuschlag, g.saetze);
    const letztes = i === objekt.length - 1;
    const verkauf = letztes ? summe([g.preis, -g.verkaufskosten, -k.restschuldCent, -steuerVerkauf]) : 0;
    const nachgelegt = konto.buche(summe([o.mieteCent, -o.kostenCent, -k.zinsenCent, -k.tilgungCent, -steuer, verkauf]));
    return { zinsenCent: k.zinsenCent, tilgungCent: k.tilgungCent, ueberschussCent: ueberschuss, steuerCent: steuer, nachgelegtCent: nachgelegt, guthabenCent: konto.stand };
  });
  return {
    jahre,
    weg: {
      eingezahltCent: konto.eingezahlt, steuernLaufendCent: summe(jahre.map((j) => j.steuerCent)), verkaufsgewinnCent: gewinn, verkaufSteuerpflichtig: steuerpflichtig, steuerfreiAb,
      steuerVerkaufCent: steuerVerkauf, amEndePrivatCent: konto.stand, plusCent: konto.stand - konto.eingezahlt,
    },
  };
}

interface Lauf { jahre: Firmenjahr[]; weg: Omit<Immobilienfirmenweg, "jeKuerzung" | "kuerzungGruende" | "kuerzung"> }

function rechneFirma(g: Grundlage, firma: Vermieterfirma, kuerzung: Kuerzung, darueber: Immobilienvergleichsdatei["eigeneGmbh"]["holding"] | null): Lauf {
  const { d, saetze } = g;
  const { jahre, konto } = rechneVermieter({
    startjahr: d.startjahr, saetze, objekt: g.objekt, kredit: { betrag: d.kredit.betrag, zinssatz: d.kredit.zinssatzFirma, tilgung: d.kredit.tilgung }, firmenkosten: g.firmenkosten(firma.laufendeKosten),
    hebesatz: firma.hebesatz, kuerzung, anfangsCent: g.eigenesGeld + firma.gruendungskosten, verkauf: { preisCent: g.preis, kostenCent: g.verkaufskosten, buchwertCent: g.buchwert },
  });
  let eingezahlt = konto.eingezahlt;
  let bleibt = konto.stand;
  let steuerHolding = 0;
  let firmenkosten = firma.gruendungskosten + summe(jahre.map((j) => j.firmenkostenCent));
  if (darueber) {
    const kosten = g.firmenkosten(darueber.laufendeKosten);
    const jahr = d.startjahr + d.jahre;
    // Nur der Gewinn der GmbH ist eine Dividende. Eingezahltes Geld kommt ohne Steuer zurück (§ 27 KStG).
    const dividende = Math.max(konto.stand - konto.eingezahlt, 0);
    const pflichtig = dividendensteuer(dividende, true, 100 * EIN_PROZENT, d.startjahr).nichtAbziehbar;
    const alteKosten = summe(kosten);
    const { kst, soli } = firmensteuer(mitVerlusten("koerperschaftsteuer", pflichtig, alteKosten, jahr, d.startjahr).zuVersteuern, jahr, saetze);
    const gewst = gewerbesteuer(mitVerlusten("gewerbesteuer", pflichtig, alteKosten, jahr, d.startjahr).zuVersteuern, d.holding.hebesatz, d.startjahr).gewerbesteuer;
    steuerHolding = kst + soli + gewst;
    bleibt -= steuerHolding;
    eingezahlt += darueber.gruendungskosten + alteKosten;
    firmenkosten += darueber.gruendungskosten + alteKosten;
  }
  // Erst der Gewinn, dann die Einlagen (§ 27 Abs. 1 Satz 3 KStG).
  const ausschuettung = Math.max(bleibt - eingezahlt, 0);
  const steuerAusschuettung = abgeltungsteuer(ausschuettung, d.privat.freierPauschbetrag, saetze);
  const steuerTeileinkuenfte = teileinkuenftesteuer(ausschuettung, d.privat.steuersatzAusschuettung, d.privat.solidaritaetszuschlag, saetze, g.ausschuettung);
  // Den Verlust hat die Person mit der Firma, in die sie eingezahlt hat. Verliert nur die GmbH unter der Holding, mindert das deren Steuer nicht (§ 8b Abs. 3 Satz 3 KStG).
  const { steuersatzAusschuettung: steuersatz, solidaritaetszuschlag, verlusteVerrechenbar } = d.privat;
  if (bleibt < eingezahlt && d.holdingAmEnde === null) {
    throw new SteuernFehler(`Aus der ${darueber ? "GmbH und ihrer Holding" : "Holding"} kommt am Ende weniger zurück, als du eingezahlt hast: ${alsText(eingezahlt - bleibt)} Verlust${kuerzung === "keine" ? " ohne erweiterte Kürzung" : ""}. Ob er deine Steuer senkt, hängt davon ab, was aus der Holding wird (§ 17 Abs. 4 EStG). Trag „holdingAmEnde“ ein: "aufgeloest", wenn du sie neu für diese Immobilie gründest und nach dem Verkauf auflöst, oder "bleibt", wenn sie bestehen bleibt.`);
  }
  const verlust = anteilsverlust(eingezahlt - bleibt, d.holdingAmEnde === "aufgeloest" && verlusteVerrechenbar ? { steuersatz, solidaritaetszuschlag } : null, saetze);
  const vorSteuer = bleibt + (verlust?.gespartCent ?? 0);
  const steuern = jahre.map((j) => j.koerperschaftsteuerCent + j.solidaritaetszuschlagCent + j.gewerbesteuerCent);
  return {
    jahre,
    weg: {
      eingezahltCent: eingezahlt, firmenkostenCent: firmenkosten, verkaufsgewinnCent: summe([g.preis, -g.verkaufskosten, -g.buchwert]),
      steuernLaufendCent: summe(steuern.slice(0, -1)), steuernVerkaufsjahrCent: steuern.at(-1)!, steuerHoldingCent: steuerHolding, bleibtInFirmaCent: bleibt,
      ausschuettungCent: ausschuettung, steuerAusschuettungCent: steuerAusschuettung, amEndePrivatCent: vorSteuer - steuerAusschuettung, plusCent: vorSteuer - steuerAusschuettung - eingezahlt,
      anteilsverlust: verlust,
      teileinkuenfte: { steuerCent: steuerTeileinkuenfte, amEndePrivatCent: vorSteuer - steuerTeileinkuenfte, plusCent: vorSteuer - steuerTeileinkuenfte - eingezahlt },
    },
  };
}

function kuerzungsfall(d: Immobilienvergleichsdatei, firma: Vermieterfirma): { kuerzung: Kuerzung; gruende: string[] } {
  const gruende = (Object.keys(KUERZUNG_FRAGEN) as Kuerzungsfrage[]).filter((f) => firma.kuerzung[f]).map((f) => KUERZUNG_FRAGEN[f]);
  return { gruende, kuerzung: gruende.length > 0 ? "keine" : d.verkauf.uebergangZumJahresende ? "immer" : "ohne-verkaufsjahr" };
}

function firmenweg(g: Grundlage, firma: Vermieterfirma, darueber: Immobilienvergleichsdatei["eigeneGmbh"]["holding"] | null): { weg: Immobilienfirmenweg; jahre: Firmenjahr[] } {
  const { gruende, kuerzung } = kuerzungsfall(g.d, firma);
  const laeufe = Object.fromEntries(KUERZUNGEN.map((k) => [k, rechneFirma(g, firma, k, darueber)])) as Record<Kuerzung, Lauf>;
  const jeKuerzung = Object.fromEntries(KUERZUNGEN.map((k) => {
    const { jahre, weg } = laeufe[k];
    return [k, { gewerbesteuerCent: summe(jahre.map((j) => j.gewerbesteuerCent)), bleibtInFirmaCent: weg.bleibtInFirmaCent, amEndePrivatCent: weg.amEndePrivatCent, amEndePrivatTeileinkuenfteCent: weg.teileinkuenfte.amEndePrivatCent, anteilsverlust: weg.anteilsverlust }];
  })) as Immobilienfirmenweg["jeKuerzung"];
  return { jahre: laeufe[kuerzung].jahre, weg: { ...laeufe[kuerzung].weg, kuerzung, kuerzungGruende: gruende, jeKuerzung } };
}

function rechneEigennutzung(e: NonNullable<Immobilienvergleichsdatei["eigennutzung"]>, weg: Immobilienfirmenweg, g: Grundlage): Eigennutzung {
  const verdeckt = Math.max(e.angemesseneMiete - e.gezahlteMiete, 0);
  const { kst, soli } = firmensteuer(verdeckt, g.d.startjahr, g.saetze);
  return {
    angemesseneMieteCent: e.angemesseneMiete, gezahlteMieteCent: e.gezahlteMiete, verdeckteAusschuettungCent: verdeckt, koerperschaftsteuerCent: kst, solidaritaetszuschlagCent: soli,
    gewerbesteuerCent: weg.kuerzung === "keine" ? gewerbesteuer(verdeckt, g.d.holding.hebesatz, g.d.startjahr).gewerbesteuer : null,
    steuerPrivatCent: abgeltungsteuer(verdeckt, 0, g.saetze), steuerPrivatTeileinkuenfteCent: teileinkuenftesteuer(verdeckt, g.d.privat.steuersatz, g.d.privat.solidaritaetszuschlag, g.saetze, g.ausschuettung),
  };
}

/** Ob und wie der Verlust mit der Holding in „Am Ende privat“ steckt */
function verlusttext(d: Immobilienvergleichsdatei, saetze: Wissen, verluste: readonly { name: string; gespartCent: Cent }[]): string {
  if (d.holdingAmEnde === "bleibt") return "Dieser Verlust zählt für deine Steuer erst, wenn du die ganze Holding auflöst oder verkaufst (§ 17 EStG). Sie bleibt bestehen, wie angegeben, deshalb ist dafür keine Ersparnis gerechnet. Löst du nur eine GmbH unter ihr auf, mindert das auch die Steuer der Holding nicht (§ 8b Abs. 3 Satz 3 KStG).";
  if (!d.privat.verlusteVerrechenbar) return "Was das an Steuern spart, ist nicht eingerechnet, weil „verlusteVerrechenbar“ false ist. Dann fehlen dir andere Einkünfte, von denen er abgeht.";
  const betraege = verluste.length > 0 ? `: ${verluste.map((x) => `${x.name} ${alsText(x.gespartCent)}`).join(", ")}` : "";
  return `Davon zählen ${saetze.wert("anteilsverlustTeil")} % mit deinem Satz im Jahr der Auszahlung (§ 17 Abs. 4 und § 3c Abs. 2 EStG). Die Ersparnis ist eingerechnet${betraege}. Das gilt, wenn du die Holding selbst gegründet hast, sie nach dem Verkauf auflöst, wie angegeben, und genug andere Einkünfte hast. Der Verlust zählt in der Regel erst am Ende der Auflösung. ${SATZ_BEI_VERLUST}`;
}

const grunderwerbsteuer = (betrag: Cent, d: Immobilienvergleichsdatei, w: Wissen): Cent => abgerundet(betrag, d.kauf.grunderwerbsteuersatz / EIN_PROZENT, w.wert("rundungGrunderwerbsteuer"));
const anschaffung = (d: Immobilienvergleichsdatei, w: Wissen): Cent => summe([d.kauf.kaufpreis, d.kauf.nebenkosten, grunderwerbsteuer(d.kauf.kaufpreis, d, w)]);

function grundlage(d: Immobilienvergleichsdatei): Grundlage {
  const w = ladeWissen("immobilienvergleich", d.startjahr);
  const { kauf } = d;
  const anschaffungskosten = anschaffung(d, w);
  const gebaeude = vomSatz(anschaffungskosten, kauf.gebaeudeanteil);
  const afaSatz = linearerSatz(ladeWissen("vermietung", AFA_STAND), kauf.fertigstellungsjahr);
  const eigenesGeld = anschaffungskosten - d.kredit.betrag;
  if (eigenesGeld < 0) throw new SteuernFehler(`Der Kredit ist um ${alsText(-eigenesGeld)} höher als Kaufpreis und Nebenkosten zusammen. Zinsen für mehr Geld als den Kauf sind nicht voll abziehbar, das rechnet das Programm nicht.`);

  const objekt: Objektjahr[] = [];
  let rest = gebaeude;
  let [miete, kosten, grundsteuer, wert] = [d.miete.imErstenJahr, d.kosten.imErstenJahr, d.kosten.davonGrundsteuer, kauf.kaufpreis];
  for (let i = 0; i < d.jahre; i++) {
    if (i > 0) [miete, kosten, grundsteuer] = [wachse(miete, d.miete.entwicklung), wachse(kosten, d.kosten.entwicklung), wachse(grundsteuer, d.kosten.entwicklung)];
    const afa = Math.min(anteil(gebaeude, Math.round(afaSatz * 10), 1000), rest);
    rest -= afa;
    wert = wachse(wert, d.verkauf.wertentwicklung);
    objekt.push({ jahr: d.startjahr + i, mieteCent: miete, kostenCent: kosten, grundsteuerCent: grundsteuer, abschreibungCent: afa, wertEndeCent: wert });
  }
  return {
    d, w, saetze: ladeWissen("aktienvergleich", d.startjahr), ausschuettung: ladeWissen("ausschuettung", d.startjahr), kauf: { steuer: grunderwerbsteuer(kauf.kaufpreis, d, w), kosten: anschaffungskosten, gebaeude, afaSatz },
    objekt, eigenesGeld, buchwert: anschaffungskosten - gebaeude + rest, preis: wert, verkaufskosten: vomSatz(wert, d.verkauf.kosten),
    firmenkosten: (erste) => {
      let k = erste;
      return objekt.map((_, i) => (i === 0 ? k : (k = wachse(k, d.kosten.entwicklung))));
    },
  };
}

/** Dieselbe Datei mit anderem Kaufpreis. Nebenkosten, Kredit, Miete und Kosten der Immobilie wachsen mit, die Kosten der Firmen nicht. */
function mitKaufpreis(d: Immobilienvergleichsdatei, kaufpreis: Cent): Immobilienvergleichsdatei {
  const mal = (c: Cent): Cent => anteil(c, kaufpreis, d.kauf.kaufpreis);
  const neu = { ...d, kauf: { ...d.kauf, kaufpreis, nebenkosten: mal(d.kauf.nebenkosten) }, miete: { ...d.miete, imErstenJahr: mal(d.miete.imErstenJahr) }, kosten: { ...d.kosten, imErstenJahr: mal(d.kosten.imErstenJahr), davonGrundsteuer: mal(d.kosten.davonGrundsteuer) } };
  // Durch das Runden darf ein Kredit über den ganzen Kauf nicht einen Cent zu hoch werden.
  return { ...neu, kredit: { ...d.kredit, betrag: Math.min(mal(d.kredit.betrag), anschaffung(neu, ladeWissen("immobilienvergleich", d.startjahr))) } };
}

/** Plus je Weg, genau wie in der Tabelle, bei den Firmen das höhere von beiden */
function pluswerte(d: Immobilienvergleichsdatei): Kippwerte {
  if (d.holdingAmEnde === null) {
    return unabhaengigVon(pluswerte({ ...d, holdingAmEnde: "aufgeloest" }), pluswerte({ ...d, holdingAmEnde: "bleibt" }), "Mit der Firma entsteht dort ein Verlust. Wer vorn liegt, hängt dann an „holdingAmEnde“, und das fehlt in der Datei.");
  }
  const g = grundlage(d);
  const plus = (firma: Vermieterfirma, darueber: Immobilienvergleichsdatei["eigeneGmbh"]["holding"] | null): Cent => {
    const { weg } = rechneFirma(g, firma, kuerzungsfall(d, firma).kuerzung, darueber);
    return Math.max(weg.plusCent, weg.teileinkuenfte.plusCent);
  };
  return { Privat: rechnePrivat(g).weg.plusCent, Holding: plus(d.holding, null), "Eigene GmbH unter der Holding": plus(d.eigeneGmbh, d.eigeneGmbh.holding) };
}

const kippgrenzen = (d: Immobilienvergleichsdatei): Kippsuche[] => [
  sucheKippgrenze({ was: "jahre", titel: "Jahre bis zum Verkauf", jetzt: d.jahre }, JAHRESBEREICH, (jahre) => pluswerte(mitJahren(d, jahre))),
  sucheKippgrenze({ was: "betrag", titel: "Kaufpreis, wenn Miete, Kosten und Kredit im selben Verhältnis größer oder kleiner sind", jetzt: d.kauf.kaufpreis }, betragsbereich(0, Math.min(4 * d.kauf.kaufpreis, HOECHSTE_ANLAGE)), (preis) => pluswerte(mitKaufpreis(d, preis))),
];

export function berechneImmobilienvergleich(inhalt: string): Immobilienvergleich {
  const d = leseImmobilienvergleich(inhalt);
  const { kauf } = d;
  const bis = d.startjahr + d.jahre - 1;
  const g = grundlage(d);
  const { w, saetze, ausschuettung, objekt, preis: wert } = g;
  const steuerAuf = (betrag: Cent): Cent => grunderwerbsteuer(betrag, d, w);

  const privat = rechnePrivat(g);
  const holding = firmenweg(g, d.holding, null);
  const gmbh = firmenweg(g, d.eigeneGmbh, d.eigeneGmbh.holding);
  const wertText = d.grundbesitzwert === null ? "amtlicher Wert, nicht angegeben" : `amtlicher Wert von ${alsText(d.grundbesitzwert)}`;
  const aufWert = d.grundbesitzwert === null ? null : steuerAuf(d.grundbesitzwert);
  const abstaende = [holding.weg, gmbh.weg].map((x) => x.teileinkuenfte.steuerCent - x.steuerAusschuettungCent);
  const verluste = ([["Holding", holding.weg], ["Eigene GmbH unter der Holding", gmbh.weg]] as const).flatMap(([name, { anteilsverlust: x }]) => (x ? [{ name, ...x }] : []));
  // Ohne Verlust in den drei Wegen kann es ihn noch in der Tabelle zur erweiterten Kürzung geben.
  const nurInTabelle = [holding.weg, gmbh.weg].some((x) => x.anteilsverlust === null && Object.values(x.jeKuerzung).some((k) => k.anteilsverlust !== null));
  const mitAntrag = abstaende.every((a) => a < 0) ? "niedriger" : abstaende.every((a) => a > 0) ? "höher" : null;

  return {
    art: "immobilienvergleich", name: d.name, von: d.startjahr, bis,
    kauf: { kaufpreisCent: kauf.kaufpreis, nebenkostenCent: kauf.nebenkosten, grunderwerbsteuerCent: g.kauf.steuer, anschaffungskostenCent: g.kauf.kosten, gebaeudeCent: g.kauf.gebaeude, abschreibungssatz: g.kauf.afaSatz, kreditCent: d.kredit.betrag, eigenesGeldCent: g.eigenesGeld },
    verkauf: { preisCent: wert, kostenCent: g.verkaufskosten, buchwertCent: g.buchwert },
    privat: privat.weg, holding: holding.weg, eigeneGmbh: gmbh.weg, kippgrenzen: kippgrenzen(d),
    verlauf: objekt.map((o, i) => ({ ...o, koerperschaftsteuersatz: koerperschaftsteuersatz(o.jahr, saetze), privat: privat.jahre[i]!, holding: holding.jahre[i]!, eigeneGmbh: gmbh.jahre[i]! })),
    uebertragungen: [
      { fall: `Verkauf zwischen dir und deiner Firma, in beide Richtungen, Ende ${bis}`, grunderwerbsteuerCent: steuerAuf(wert), grundlage: `Kaufpreis wie der angenommene Wert von ${alsText(wert)}` },
      { fall: "Du bringst die Immobilie gegen Anteile in die Firma ein", grunderwerbsteuerCent: aufWert, grundlage: wertText },
      { fall: `Mindestens ${w.wert("anteilsgrenze")} % der GmbH-Anteile gehen innerhalb von ${w.wert("anteilsjahre")} Jahren auf neue Gesellschafter über`, grunderwerbsteuerCent: aufWert, grundlage: wertText },
      { fall: `Jemand kommt auf mindestens ${w.wert("anteilsvereinigung")} % der GmbH-Anteile, auch in Schritten und egal über wie viele Jahre`, grunderwerbsteuerCent: aufWert, grundlage: wertText },
      { fall: "Immobilie privat verschenken oder vererben, oder an Ehepartner, Kinder, Enkel oder Eltern verkaufen", grunderwerbsteuerCent: 0, grundlage: "frei, eine Schenkung nur ohne Gegenleistung" },
    ],
    eigennutzung: d.eigennutzung ? rechneEigennutzung(d.eigennutzung, holding.weg, g) : null,
    kuerzungBedingungen: [
      "Die Firma verwaltet das ganze Jahr nur eigene Immobilien und eigenes Kapital. Schon wenig andere Arbeit schadet, z. B. bezahlte Leistungen für Tochterfirmen. Kauft eine bestehende Firma ihre erste Immobilie mitten im Jahr, kann die Kürzung im ersten Jahr fehlen.",
      "Kein Teil der Immobilie dient dem Betrieb eines Gesellschafters.",
      `Andere Leistungen an Mieter bringen höchstens ${w.wert("kuerzungMieterleistungen")} % der Miete ein, Solarstrom und Ladestationen höchstens ${w.wert("kuerzungStrom")} %.`,
      "Die Firma handelt nicht gewerblich mit Immobilien.",
      "Die letzte Immobilie geht erst mit dem Ende des 31. Dezember über. Sonst ist die Kürzung für das Verkaufsjahr weg, auch für den Verkaufsgewinn.",
      "Die Firma stellt jedes Jahr den Antrag in der Gewerbesteuererklärung.",
    ],
    annahmen: [
      `Die Immobilie geht am 01.01.${d.startjahr} über und wird Ende ${bis} verkauft und bezahlt. Sie ist immer vermietet und die einzige Immobilie der Firma.`,
      "Miete, Kosten und Wert ändern sich jedes Jahr gleich. Die Kosten der Firmen steigen wie die Kosten der Immobilie.",
      "Die Rate des Kredits bleibt gleich. Der Rest wird nach dem Verkauf zurückgezahlt.",
      "Reicht das Geld nicht, legst du es nach. Was übrig bleibt, liegt ohne Zinsen auf dem Konto. Deshalb ist je Weg verschieden viel eingezahlt, „Plus“ zieht es ab.",
      "Privat wirkt jeder Euro mit deinem angegebenen Steuersatz, ein Verlust aus der Vermietung spart sofort Steuern.",
      "Andere Gewinne oder Verluste der Holding fehlen. Gründungskosten mindern keine Steuer.",
      "„Am Ende privat“: Im Jahr nach dem Verkauf wird alles ausgezahlt, erst der Gewinn, dann die Einlagen. Einlagen sind nur steuerfrei, wenn das Finanzamt sie im Einlagekonto festgestellt hat. Für Stammkapital braucht es eine Herabsetzung oder Auflösung, ihre Kosten fehlen hier.",
      ...(privat.weg.verkaufSteuerpflichtig ? ["Im Jahr des privaten Verkaufs gibt es keine anderen privaten Verkäufe mit Gewinn oder Verlust."] : []),
    ],
    hinweise: [
      "Das ist eine Rechnung mit deinen Annahmen, keine Empfehlung und keine Prognose. Gerechnet ist mit dem Recht vom 01.01.2027, auch für spätere Jahre. Andere Annahmen können die Reihenfolge umdrehen.",
      `Steuer auf die Ausschüttung: Ohne Antrag sind es 25 %. Auf Antrag zählen nur ${100 - ausschuettung.wert("teileinkuenfteSteuerfrei")} %, aber mit deinem Steuersatz (Teileinkünfteverfahren). ${mitAntrag === null ? "" : `Mit deinen ${satzText(d.privat.steuersatzAusschuettung)} ist die Steuer mit Antrag ${mitAntrag}. `}Das kann die Reihenfolge der Wege ändern. Eine große Ausschüttung kann deinen Steuersatz erhöhen.`,
      `Der Antrag geht ab ${ausschuettung.wert("teileinkuenfteBeteiligung")} % Anteil, direkt oder über eine Holding. Er muss spätestens mit der Steuererklärung für das Jahr der Ausschüttung gestellt sein und gilt auch für die ${ausschuettung.wert("teileinkuenfteFolgejahre")} Jahre danach, wenn du ihn nicht widerrufst. Nach einem Widerruf geht er für diese Firma nicht noch einmal. Der Sparer-Pauschbetrag gilt dafür nicht.`,
      privat.weg.verkaufSteuerpflichtig
        ? "Zum privaten Verkaufsgewinn zählt auch die Abschreibung, die du vorher abgezogen hast."
        : "Für die zehn Jahre zählen die Verträge. Ein Vertrag mit Bedingung oder fehlender Genehmigung zählt meist trotzdem ab der Unterschrift beim Notar.",
      ...(privat.weg.verkaufSteuerpflichtig && privat.weg.verkaufsgewinnCent < 0 ? ["Privat bleibt ein Verlust aus dem Verkauf. Er mindert nur Gewinne aus anderen privaten Verkäufen und ist hier nicht bewertet."] : []),
      ...([["Holding", holding.weg], ["Eigene GmbH", gmbh.weg]] as const).flatMap(([name, weg]) => (weg.kuerzungGruende.length > 0 ? [`${name} ohne erweiterte Kürzung, Grund: ${weg.kuerzungGruende.join("; ")}.`] : [])),
      ...(verluste.length > 0 ? [`Verlust mit der Firma: Am Ende kommt weniger zurück, als du eingezahlt hast: ${verluste.map((x) => `${x.name} ${alsText(x.verlustCent)}`).join(", ")}. ${verlusttext(d, saetze, verluste)}`] : []),
      ...(nurInTabelle ? [`In der Tabelle zur Gewerbesteuer kommt in manchen Fällen weniger zurück, als du eingezahlt hast. ${verlusttext(d, saetze, [])}`] : []),
      d.privat.solidaritaetszuschlag
        ? "Solidaritätszuschlag ist privat mit vollen 5,5 % gerechnet. Knapp über der Freigrenze kann jeder weitere Euro stärker belastet sein."
        : "Auf deinen Steuersatz ist kein Solidaritätszuschlag gerechnet, wie angegeben. Ein hoher Verkaufsgewinn oder eine große Ausschüttung kann ihn auslösen.",
      "Kommt eine privat gekaufte Immobilie innerhalb von zehn Jahren in deine Firma, kann auch der Wertzuwachs steuerpflichtig werden.",
      "Wohnst du selbst in der Wohnung der Firma, muss deine Miete Kosten, Verzinsung und Gewinn decken, auch wenn das mehr ist als ortsüblich. Was fehlt, gilt als verdeckte Gewinnausschüttung. In der eigenen Wohnung zahlst du keine Miete, ziehst aber auch keine Kosten ab, und ein Verkauf ist oft schon vor zehn Jahren frei.",
    ],
    geplant: [...GEPLANTE_GESETZE],
    offen: Object.entries(w.datei.werte).filter(([name, x]) => x.status === "offen" && name !== "fristWochenende" && (d.eigennutzung !== null || !NUR_EIGENNUTZUNG.includes(name))).map(([, x]) => x.text),
    nichtUnterstuetzt: IMMOBILIEN_NICHT_UNTERSTUETZT,
    quellen: [
      ...Object.values(w.datei.quellen),
      ...["kstg23", "kstg8b", "kstg27", "solzg4", "gewstg11", "gewstg16", "estg10d", "estg32d"].map((name) => saetze.datei.quellen[name]!),
      ausschuettung.datei.quellen["estg3"]!, ladeWissen("verluste", d.startjahr).datei.quellen["wachstumschancen"]!,
      ...(verluste.length > 0 || nurInTabelle ? ["estg17", ...ANTEILSVERLUST_QUELLEN].map((name) => saetze.datei.quellen[name]!) : []),
    ],
  };
}
