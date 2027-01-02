import { abgeltungsteuer, koerperschaftsteuersatz } from "../aktienvergleich/aktienvergleich.ts";
import { type Auszahlungsplan, type Tilgungsplan, erstellePlan } from "../darlehen/plan.ts";
import { type Zinsvorteil, type Zinsvorteilsvariante, berechneZinsvorteil } from "../darlehen/zinsvorteil.ts";
import { type Tag, jahrVon, plusMonate, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsEingabe, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { prozentText } from "../holding/abschluss.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { abgerundet, gewerbesteuer, hinzurechnungFinanzierung } from "../holding/steuern.ts";
import { verlustabzug, verlustruecktrag } from "../verluste/verlustabzug.ts";
import { SCHENKUNG_AUSSCHLUESSE, SCHENKUNG_FORMAT, type Verhaeltnis } from "../schenkung/format.ts";
import { type Schenkungsergebnis, berechneSchenkung } from "../schenkung/schenkung.ts";
import { type Elternteil, FINANZIERUNG_NICHT_UNTERSTUETZT, type Finanzierungsdatei } from "./format.ts";
import { leseFinanzierung } from "./lesen.ts";

export interface Finanzierungsjahr { jahr: number; zinsenCent: Cent; tilgungCent: Cent; offenCent: Cent }

/** Steuer eines Elternteils auf die Zinsen, nach beiden Regeln. `steuerCent` steht in der Übersicht. */
export interface Elternzinsen {
  name: string;
  zinsenCent: Cent;
  abgeltungCent: Cent;
  persoenlichCent: Cent;
  gerechnet: "abgeltung" | "persoenlich" | "hoeherer";
  steuerCent: Cent;
}

export interface Holdingjahreswirkung {
  jahr: number;
  zinsenCent: Cent;
  /** Mehr Hinzurechnung bei der Gewerbesteuer durch diese Zinsen */
  hinzurechnungCent: Cent;
  /** Verlust dieses Jahres, der bei der Körperschaftsteuer den Gewinn der beiden Jahre davor mindert */
  ruecktragCent: Cent;
  steuerOhneCent: Cent;
  steuerMitCent: Cent;
}

export interface Holdingwirkung {
  zinsenCent: Cent;
  ersparnisCent: Cent;
  jahre: Holdingjahreswirkung[];
  /** Verlust, der auch in Jahre vor der Auszahlung zurückgehen könnte. Deren Gewinn kennt das Programm nicht */
  ruecktragDavorCent: Cent;
  /** Verluste, die nach dem letzten Jahr noch übrig sind */
  verlustKoerperschaftsteuerCent: Cent;
  verlustGewerbesteuerCent: Cent;
}

export interface Geschenk {
  von: string;
  an: string;
  was: string;
  wertCent: Cent;
  steuerCent: Cent;
  freibetragCent: Cent;
  freibetragRestCent: Cent;
  anzeigeBis: Tag | null;
  anzeigeText: string;
  /** Ab diesem Tag zählt sie bei neuen Schenkungen oder einer Erbschaft nicht mehr mit */
  zaehltNichtMehrAb: Tag;
  rechnung: Schenkungsergebnis["rechnung"];
  hinweise: string[];
}

export interface Finanzierungsweg {
  art: "darlehen-holding" | "darlehen-kind" | "schenkung-kind" | "zuwendung-holding";
  titel: string;
  ablauf: string;
  eltern: Elternzinsen[];
  /** Nur wenn das Kind Zinsen von der Holding bekommt */
  kindzinsen: { bekommtCent: Cent; zahltCent: Cent; steuerCent: Cent } | null;
  /** Zinsen, die das Kind an die Eltern zahlt und nicht abzieht */
  kindOhneAbzugCent: Cent;
  holding: Holdingwirkung | null;
  geschenke: Geschenk[];
  /** Andere Einordnung desselben Vorgangs: Steuer, wenn die Holding selbst als beschenkt gilt */
  geschenkeAnHolding: Geschenk[];
  /** Veränderung gegenüber dem Tag vor der Auszahlung, am Ende der Laufzeit */
  veraenderung: { elternCent: Cent; kindCent: Cent; holdingCent: Cent; zusammenCent: Cent };
  bedingungen: string[];
  risiken: string[];
  offen: string[];
  todesfall: string[];
}

/** Zinsvorteil und Schenkungsteuer darauf, je Vergleichszins. Gilt für beide Darlehen gleich. */
export interface Zinsvorteilsfall extends Zinsvorteilsvariante { steuerCent: Cent }

export interface Finanzierungsvergleich {
  art: "finanzierungsvergleich";
  name: string;
  eltern: { name: string; betragCent: Cent }[];
  kind: string;
  holding: string;
  betragCent: Cent;
  auszahlung: Tag;
  ende: Tag;
  zinssatz: string;
  /** Darlehen aller Eltern zusammen */
  plan: Finanzierungsjahr[];
  /** Zuerst der gesetzliche Zins, dann der eigene Vergleichszins, wenn es einen anderen gibt */
  zinsvorteil: { name: string; vorteil: Zinsvorteil; faelle: Zinsvorteilsfall[] }[];
  wege: Finanzierungsweg[];
  nichtGerechnet: { art: Finanzierungsweg["art"]; titel: string; grund: string }[];
  ausserhalbSteuer: string[];
  annahmen: string[];
  hinweise: string[];
  nichtUnterstuetzt: readonly string[];
  quellen: Quelle[];
}

const vomSatz = (cent: Cent, satz: Prozent): Cent => anteil(cent, satz, 100 * EIN_PROZENT);

function auszahlungsplan(d: Finanzierungsdatei, betrag: Cent, zinssatz: Prozent): Auszahlungsplan {
  const jahr = jahrVon(d.auszahlung);
  const silvester = tag(jahr, 12, 31);
  return {
    zinssatz, zinsmethode: "30/360", letzterTagZaehlt: false, auszahlungen: [{ datum: d.auszahlung, betrag }],
    rueckzahlung: {
      art: d.darlehen.tilgung, rhythmus: "jahr", ersteZahlung: d.auszahlung < silvester ? silvester : tag(jahr + 1, 12, 31), immerMonatsende: true,
      ende: plusMonate(d.auszahlung, 12 * d.darlehen.laufzeit), betrag: null,
    },
  };
}

function jeJahr(plaene: readonly Tilgungsplan[], von: number, bis: number): Finanzierungsjahr[] {
  const zeilen = plaene.flatMap((p) => p.zeilen);
  const betrag = summe(zeilen.map((z) => z.tilgungCent));
  let getilgt = 0;
  return Array.from({ length: bis - von + 1 }, (_, i) => {
    const jahr = von + i;
    const diese = zeilen.filter((z) => jahrVon(z.faellig) === jahr);
    const tilgungCent = summe(diese.map((z) => z.tilgungCent));
    getilgt += tilgungCent;
    return { jahr, zinsenCent: summe(diese.map((z) => z.zinsenCent)), tilgungCent, offenCent: betrag - getilgt };
  });
}

const koerperschaftsteuerMitSoli = (einkommen: Cent, jahr: number, w: Wissen): Cent => {
  const kst = abgerundet(einkommen, koerperschaftsteuersatz(jahr, w), w.wert("rundungKoerperschaftsteuer"));
  return kst + abgerundet(kst, w.wert("soli"), 1);
};

/**
 * Verluste gehen bei der Körperschaftsteuer zuerst ins Vorjahr, dann ins Jahr davor, der Rest nach vorn (§ 10d EStG, § 8 Abs. 1 KStG).
 * Bei der Gewerbesteuer gehen sie nur nach vorn (§ 10a GewStG).
 */
function holdingwirkung(h: Finanzierungsdatei["holding"], plan: readonly Finanzierungsjahr[], regeljahr: number, aktien: Wissen, zinsschranke: Cent): Holdingwirkung {
  const kst = ladeWissen("koerperschaftsteuer", regeljahr);
  const zurueck = kst.wert("verlustruecktragJahre");
  const vorher = hinzurechnungFinanzierung(h.andereFinanzierungskosten, regeljahr);
  const einkommen: Cent[] = [];
  let vortragKst = 0;
  let vortragGewst = 0;
  let ruecktragDavorCent = 0;
  const zeilen = plan.map(({ jahr, zinsenCent }, i) => {
    if (zinsenCent + h.andereFinanzierungskosten >= zinsschranke) throw new SteuernFehler(`Nicht unterstützt: Die Holding hätte ${jahr} Finanzierungskosten von ${alsText(zinsschranke)} oder mehr. Dann kann der Abzug der Zinsen begrenzt sein (Zinsschranke, § 4h EStG).`);
    const gewinn = h.gewinn - zinsenCent;
    const verlust = Math.max(-gewinn, 0);
    const { abzuege } = verlustruecktrag("koerperschaftsteuer", verlust, einkommen.slice(-zurueck).reverse(), regeljahr);
    abzuege.forEach((abzug, n) => { einkommen[i - 1 - n]! -= abzug; });
    const ruecktragCent = summe(abzuege);
    if (i < zurueck) ruecktragDavorCent += Math.min(verlust, kst.wert("verlustruecktragHoechst")) - ruecktragCent;
    const k = verlustabzug("koerperschaftsteuer", gewinn + ruecktragCent, vortragKst, jahr, false, regeljahr);
    einkommen.push(Math.max(gewinn - k.abzug, 0));
    vortragKst = k.rest;

    const hinzurechnungCent = hinzurechnungFinanzierung(h.andereFinanzierungskosten + zinsenCent, regeljahr) - vorher;
    const ertrag = h.gewerbeertrag - zinsenCent + hinzurechnungCent;
    const g = verlustabzug("gewerbesteuer", ertrag, vortragGewst, regeljahr);
    vortragGewst = g.rest;
    return { jahr, zinsenCent, hinzurechnungCent, ruecktragCent, gewst: gewerbesteuer(Math.max(ertrag - g.abzug, 0), h.hebesatz, regeljahr).gewerbesteuer };
  });
  const gewstOhne = gewerbesteuer(h.gewerbeertrag, h.hebesatz, regeljahr).gewerbesteuer;
  const jahre = zeilen.map(({ gewst, ...z }, i) => ({
    ...z, steuerOhneCent: koerperschaftsteuerMitSoli(h.gewinn, z.jahr, aktien) + gewstOhne, steuerMitCent: koerperschaftsteuerMitSoli(einkommen[i]!, z.jahr, aktien) + gewst,
  }));
  return {
    zinsenCent: summe(jahre.map((j) => j.zinsenCent)), ersparnisCent: summe(jahre.map((j) => j.steuerOhneCent - j.steuerMitCent)), jahre,
    ruecktragDavorCent, verlustKoerperschaftsteuerCent: vortragKst, verlustGewerbesteuerCent: vortragGewst,
  };
}

function elternzinsen(e: Elternteil, jahre: readonly Finanzierungsjahr[], gerechnet: Elternzinsen["gerechnet"], aktien: Wissen): Elternzinsen {
  const abgeltungCent = summe(jahre.map((j) => abgeltungsteuer(j.zinsenCent, e.freierPauschbetrag, aktien)));
  // Mit dem persönlichen Satz gibt es keinen Sparer-Pauschbetrag (§ 32d Abs. 2 Nr. 1 Satz 2 EStG).
  const persoenlichCent = summe(jahre.map((j) => vomSatz(j.zinsenCent, e.steuersatz)));
  const steuerCent = { abgeltung: abgeltungCent, persoenlich: persoenlichCent, hoeherer: Math.max(abgeltungCent, persoenlichCent) }[gerechnet];
  return { name: e.name, zinsenCent: summe(jahre.map((j) => j.zinsenCent)), abgeltungCent, persoenlichCent, gerechnet, steuerCent };
}

/** Rechnet wie der Befehl „schenkung“, mit denselben Regeln und Prüfungen. */
function schenke(e: Elternteil, an: string, was: string, wertCent: Cent, verhaeltnis: Verhaeltnis, am: Tag, heute: Tag): Geschenk {
  const s = (() => {
    try {
      return berechneSchenkung(JSON.stringify({
        format: SCHENKUNG_FORMAT, art: "schenkung", von: e.name, an, am, verhaeltnis, urkunde: "keine", auslandsvermoegen: false,
        positionen: [{ was, betrag: alsEingabe(wertCent) }], abzuege: [], fruehere: verhaeltnis === "kind" ? e.fruehere : [],
        ausschluss: Object.fromEntries(Object.keys(SCHENKUNG_AUSSCHLUESSE).map((k) => [k, false])),
      }), heute);
    } catch (f) {
      if (f instanceof SteuernFehler) throw new SteuernFehler(f.meldungen.map((m) => `Schenkung von ${e.name}: ${m}`));
      throw f;
    }
  })();
  return {
    von: e.name, an, was, wertCent, steuerCent: s.steuerCent, freibetragCent: s.freibetragCent, freibetragRestCent: s.freibetragRestCent,
    anzeigeBis: s.anzeige.frist, anzeigeText: s.anzeige.fristText ?? s.anzeige.grund, zaehltNichtMehrAb: s.zaehltNichtMehr.at(-1)!.ab, rechnung: s.rechnung, hinweise: s.hinweise,
  };
}

const steuern = (liste: readonly { steuerCent: Cent }[]): Cent => summe(liste.map((x) => x.steuerCent));

export function berechneFinanzierungsvergleich(inhalt: string, heute: Tag): Finanzierungsvergleich {
  const d = leseFinanzierung(inhalt);
  const regeljahr = jahrVon(d.auszahlung);
  const w = ladeWissen("finanzierungsvergleich", regeljahr);
  const aktien = ladeWissen("aktienvergleich", regeljahr);
  const darlehen = ladeWissen("darlehen", regeljahr);
  const ende = plusMonate(d.auszahlung, 12 * d.darlehen.laufzeit);
  const betragCent = summe(d.eltern.map((e) => e.betrag));
  const kind = d.kind.name;
  const mitZins = d.darlehen.zinssatz > 0;

  const teile = d.eltern.map((e) => {
    const a = auszahlungsplan(d, e.betrag, d.darlehen.zinssatz);
    const plan = erstellePlan(a, ende);
    return { e, plan, jahre: jeJahr([plan], regeljahr, jahrVon(ende)), vorteil: berechneZinsvorteil({ ...a, vergleichszins: d.darlehen.vergleichszins }, plan, darlehen) };
  });
  const plan = jeJahr(teile.map((t) => t.plan), regeljahr, jahrVon(ende));
  const zinsschranke = w.wert("zinsschranke");

  const vorteile = teile.flatMap(({ e, vorteil }) => {
    const hoechster = Math.max(0, ...(vorteil?.varianten ?? []).map((v) => v.wertCent));
    return hoechster > 0 ? [{ e, wertCent: hoechster }] : [];
  });
  const gesetzlich = darlehen.wert("zinsGeldsumme") * EIN_PROZENT;
  const eigener = d.darlehen.vergleichszins?.satz ?? gesetzlich;
  /** Beide Vergleiche, auch wenn einer keinen Vorteil ergibt */
  const faelle = (e: Elternteil, vorteil: Zinsvorteil): Zinsvorteilsfall[] => (eigener === gesetzlich ? [gesetzlich] : [gesetzlich, eigener]).map((satz) => {
    const v = vorteil.varianten.find((x) => x.vergleich === prozentText(satz))
      ?? { vergleich: prozentText(satz), grund: `${satz === gesetzlich ? "gesetzlicher Wert (§ 15 Abs. 1 BewG)" : "dein Vergleichszins, wenn das Finanzamt ihn anerkennt"}. Der vereinbarte Zins ist nicht niedriger`, jahresvorteilCent: 0, wertCent: 0 };
    return { ...v, steuerCent: v.wertCent > 0 ? schenke(e, kind, "Zinsvorteil", v.wertCent, "kind", d.auszahlung, heute).steuerCent : 0 };
  });
  const zinsenDerEltern = d.kirchensteuer && mitZins;
  const zinsenDesKindes = d.kirchensteuer && d.weitergabe.art === "darlehen" && d.weitergabe.zinssatz > 0;
  const zinsgeschenke = (was: string): Geschenk[] => vorteile.map(({ e, wertCent }) => schenke(e, kind, was, wertCent, "kind", d.auszahlung, heute));
  const unklar = d.eltern.filter((e) => e.nahestehend === "unklar").map((e) => e.name);
  const nahe = d.eltern.filter((e) => e.nahestehend !== "nein").map((e) => e.name);

  const offenZins = [
    ...(d.darlehen.vergleichszins === null && mitZins ? ["Ob der Zins üblich ist. Ohne Vergleichszins prüft das Programm nicht, ob er zu hoch ist. Was zu viel ist, darf die Holding nicht abziehen (verdeckte Gewinnausschüttung)."] : []),
    ...(vorteile.length > 0 ? [`Ob und in welcher Höhe der Zinsvorteil eine Schenkung ist.${eigener === gesetzlich ? "" : ` Die Steuer steht für ${prozentText(gesetzlich)} und für deinen Vergleichszins da, in „Mehr oder weniger als vorher“ zählt die höhere.`}`] : []),
  ];
  const offenNahe = unklar.length > 0 && mitZins ? [`Ob ${unklar.join(" und ")} dem Kind oder der Holding nahesteht. Gezeigt sind beide Steuern, in der Übersicht steht die höhere.`] : [];
  const tod = plan.slice(0, -1).filter((j) => j.offenCent > 0);
  const offeneForderung = `Stirbt ein Elternteil in der Laufzeit, gehört das noch offene Darlehen dieses Elternteils zum Nachlass, in der Regel mit dem vollen Nennwert${mitZins ? "" : ". Ein zinsloses Darlehen wird abgezinst, wenn es noch länger als ein Jahr läuft"} (§ 12 ErbStG, § 12 BewG).${tod.length > 0 ? " Wie viel am Jahresende offen ist, steht im Plan." : ""}`;
  const ablauf = `${prozentText(d.darlehen.zinssatz)} Zinsen, ${{ endfaellig: "Rückzahlung am Ende", "gleiche-tilgung": "jedes Jahr gleich viel Tilgung", "gleiche-rate": "jedes Jahr dieselbe Rate" }[d.darlehen.tilgung]}, bis ${tagAlsText(ende)}`;
  const fremd = "Der Vertrag ist vorher schriftlich geschlossen, mit Zins, Laufzeit, Rückzahlung und Sicherheit wie unter Fremden, und alle halten sich daran. Details prüft der Befehl „darlehen“.";

  // 1. Darlehen an die Holding
  const a1 = zinsenDerEltern ? null : (() => {
    const eltern = teile.map(({ e, jahre }) => elternzinsen(e, jahre, ({ ja: "persoenlich", nein: "abgeltung", unklar: "hoeherer" } as const)[e.nahestehend], aktien));
    const holding = holdingwirkung(d.holding, plan, regeljahr, aktien, zinsschranke);
    const geschenke = zinsgeschenke("Vorteil aus niedrigen Zinsen, höchstens um so viel sind die Anteile mehr wert");
    const elternCent = summe(eltern.map((e) => e.zinsenCent - e.steuerCent));
    const holdingCent = holding.ersparnisCent - holding.zinsenCent;
    const kindCent = 0 - steuern(geschenke);
    return {
      art: "darlehen-holding", titel: "Darlehen an die Holding", ablauf: `Die Eltern leihen der Holding das Geld. ${ablauf}.`,
      eltern, kindzinsen: null, kindOhneAbzugCent: 0, holding, geschenke, geschenkeAnHolding: [],
      veraenderung: { elternCent, kindCent, holdingCent, zusammenCent: summe([elternCent, kindCent, holdingCent]) },
      bedingungen: [
        fremd,
        ...(mitZins ? [
          "Die Holding darf die Zinsen abziehen, auch wenn sie mit dem Geld Anteile kauft (§ 8b Abs. 3 Satz 2 und Abs. 5 Satz 2 KStG). Nicht abziehbar ist, was nur wegen der Familie gezahlt wird (§ 8 Abs. 3 Satz 2 KStG).",
          `Eltern: 25 % gilt nur, wenn sie weder dem Kind noch der Holding nahestehen. Sonst gilt der persönliche Satz ohne Sparer-Pauschbetrag (§ 32d Abs. 2 Nr. 1 EStG). Verwandtschaft allein reicht dafür nicht. Es kommt darauf an, ob einer den anderen beherrscht (BMF-Schreiben vom 14.05.2025, Rz. 136).`,
        ] : []),
      ],
      risiken: [
        "Wird die Holding zahlungsunfähig, können Geld und Zinsen weg sein. Ob der Verlust steuerlich zählt, rechnet das Programm nicht.",
        ...(mitZins ? ["Gewerbesteuer: Ein Viertel der Finanzierungskosten wird wieder dazugerechnet, aber erst über dem Freibetrag von 200.000 € im Jahr (§ 8 Nr. 1 GewStG)."] : ["Ohne Zinsen spart die Holding keine Steuer, und die Eltern versteuern keine Zinsen."]),
        ...(geschenke.length > 0 ? ["Niedrige Zinsen können die Anteile des Kindes wertvoller machen. Das gilt dann als Schenkung an das Kind (§ 7 Abs. 8 Satz 1 ErbStG, R E 7.5 Abs. 11 ErbStR)."] : []),
      ],
      offen: [...offenNahe, ...offenZins],
      todesfall: [
        offeneForderung,
        `Erbt ${kind} die Forderung, ist das Kind Gesellschafter und Geldgeber zugleich.${mitZins ? ` Ab dann gilt für die Zinsen sein persönlicher Satz, weil ihm mindestens ${w.wert("beteiligungsgrenze")} % gehören (§ 32d Abs. 2 Nr. 1 Buchst. b EStG).` : ""} In einer Insolvenz der Holding steht das Darlehen dann hinten (§ 39 Abs. 1 Nr. 5 InsO).`,
        "Erben auch andere, schuldet die Holding ihnen das Geld. Der Vertrag läuft weiter wie vereinbart.",
      ],
    } satisfies Finanzierungsweg;
  })();

  // 2. Darlehen an das Kind
  const a2 = zinsenDerEltern || zinsenDesKindes ? null : (() => {
    const g = d.weitergabe;
    const alsDarlehen = g.art === "darlehen";
    // Bei einer Einlage zieht das Kind die Zinsen nicht ab (§ 20 Abs. 9 Satz 1 EStG). Dann fehlt die Bedingung für den persönlichen Satz der Eltern.
    const eltern = teile.map(({ e, jahre }) => elternzinsen(e, jahre, alsDarlehen && e.nahestehend !== "nein" ? "hoeherer" : "abgeltung", aktien));
    const zahltCent = summe(eltern.map((e) => e.zinsenCent));
    const geschenke = zinsgeschenke("Vorteil aus niedrigen Zinsen");
    const weiter = alsDarlehen ? jeJahr([erstellePlan(auszahlungsplan(d, betragCent, g.zinssatz), ende)], regeljahr, jahrVon(ende)) : null;
    const holding = weiter ? holdingwirkung(d.holding, weiter, regeljahr, aktien, zinsschranke) : null;
    const kindzinsen = weiter ? {
      bekommtCent: summe(weiter.map((j) => j.zinsenCent)), zahltCent,
      steuerCent: summe(weiter.map((j, i) => vomSatz(Math.max(j.zinsenCent - plan[i]!.zinsenCent, 0), d.kind.steuersatz))),
    } : null;
    const elternCent = summe(eltern.map((e) => e.zinsenCent - e.steuerCent));
    const kindCent = summe([-zahltCent, -steuern(geschenke), kindzinsen ? kindzinsen.bekommtCent - kindzinsen.steuerCent : -betragCent]);
    const holdingCent = holding ? holding.ersparnisCent - holding.zinsenCent : betragCent;
    return {
      art: "darlehen-kind", titel: "Darlehen an das Kind",
      ablauf: `Die Eltern leihen ${kind} das Geld. ${ablauf}. ${g.art === "darlehen" ? `Das Kind leiht es der Holding weiter, zu ${prozentText(g.zinssatz)} und mit demselben Plan.` : "Das Kind legt es als Einlage in die Holding."}`,
      eltern, kindzinsen, kindOhneAbzugCent: alsDarlehen ? 0 : zahltCent, holding, geschenke, geschenkeAnHolding: [],
      veraenderung: { elternCent, kindCent, holdingCent, zusammenCent: summe([elternCent, kindCent, holdingCent]) },
      bedingungen: [
        fremd,
        ...(alsDarlehen ? [
          "Auch der Vertrag zwischen Kind und Holding steht vorher klar fest. Dem Kind gehört die Holding allein, deshalb prüft das Finanzamt hier besonders streng (H 8.5 KStH).",
          "Das Kind versteuert Zinsen der Holding mit dem persönlichen Satz, ohne Sparer-Pauschbetrag. Zinsen an die Eltern darf es davon abziehen (§ 32d Abs. 2 Nr. 1 Buchst. b und Satz 2 EStG).",
        ] : [
          "Das Kind zahlt Zinsen und Rückzahlung aus eigenem Geld. Die Holding schuldet ihm nichts.",
          ...(mitZins ? ["Das Kind darf die Zinsen nicht abziehen (§ 20 Abs. 9 Satz 1 EStG). Auch die Holding zieht nichts ab, denn sie zahlt keine Zinsen."] : []),
          "Die Holding versteuert die Einlage nicht (§ 8 Abs. 3 Satz 3 KStG). Sie gehört in die Erklärung zum Einlagekonto (§ 27 KStG).",
        ]),
      ],
      risiken: [
        alsDarlehen ? "Zahlt die Holding nicht, schuldet das Kind den Eltern das Geld trotzdem." : "Holt das Kind Geld aus der Holding, um die Eltern zu bezahlen, gilt zuerst der Gewinn als ausgeschüttet. Darauf fällt Steuer an, die hier fehlt (§ 27 Abs. 1 Satz 3 KStG).",
        ...(alsDarlehen ? ["In einer Insolvenz der Holding steht das Darlehen des Kindes hinten (§ 39 Abs. 1 Nr. 5 InsO). Was im letzten Jahr vor dem Antrag zurückgezahlt wurde, kann zurückverlangt werden (§ 135 Abs. 1 Nr. 2 InsO)."] : []),
        ...(!alsDarlehen && mitZins && nahe.length > 0 ? [`Beantragt das Kind für Ausschüttungen das Teileinkünfteverfahren (§ 32d Abs. 2 Nr. 3 EStG), zieht es einen Teil der Zinsen ab. Dann kann für ${nahe.join(" und ")} der persönliche Satz gelten.`] : []),
        ...(geschenke.length > 0 ? ["Zu niedrige Zinsen können eine Schenkung an das Kind sein (§ 7 Abs. 1 Nr. 1 ErbStG, BFH II R 20/22)."] : []),
      ],
      offen: [
        ...(alsDarlehen && mitZins && nahe.length > 0 ? [`Welcher Satz für die Zinsen von ${nahe.join(" und ")} gilt. Nach dem Gesetz kommt der persönliche Satz in Betracht, weil das Kind die Zinsen abzieht (§ 32d Abs. 2 Nr. 1 Buchst. a EStG). Das BMF-Schreiben nennt in Rz. 134 andere Einkünfte, aber nicht Zinsen des Kindes. Gezeigt sind beide, in der Übersicht steht die höhere Steuer.`] : []),
        ...offenZins,
      ],
      todesfall: [
        offeneForderung,
        `Erbt ${kind} allein, schuldet das Kind das Geld sich selbst. Das Darlehen erlischt dann. Für die Erbschaftsteuer zählt es trotzdem als Vermögen (§ 10 Abs. 3 ErbStG).`,
        "Erben auch andere, muss das Kind ihren Teil an sie zahlen.",
      ],
    } satisfies Finanzierungsweg;
  })();

  const zehnJahre = (g: readonly Geschenk[]): string => `Stirbt ein Elternteil vor dem ${tagAlsText(g[0]!.zaehltNichtMehrAb)}, zählt die Schenkung bei der Erbschaftsteuer mit, und der Freibetrag gilt nur einmal (§ 14 ErbStG).`;

  // 3. Schenkung an das Kind
  const a3 = (() => {
    const geschenke = d.eltern.map((e) => schenke(e, kind, "Geld", e.betrag, "kind", d.auszahlung, heute));
    const kindCent = 0 - steuern(geschenke);
    return {
      art: "schenkung-kind", titel: "Schenkung an das Kind", ablauf: `Die Eltern schenken ${kind} das Geld. Das Kind legt es als Einlage in die Holding.`,
      eltern: [], kindzinsen: null, kindOhneAbzugCent: 0, holding: null, geschenke, geschenkeAnHolding: [],
      veraenderung: { elternCent: -betragCent, kindCent, holdingCent: betragCent, zusammenCent: kindCent },
      bedingungen: [
        "Beide zeigen die Schenkung beim Finanzamt an, auch wenn keine Steuer anfällt (§ 30 ErbStG).",
        "Das Geld geht erst an das Kind. Das Kind entscheidet frei, was es damit macht. Sonst kann es als Zuwendung direkt an die Holding gelten.",
        "Die Holding versteuert die Einlage nicht (§ 8 Abs. 3 Satz 3 KStG). Sie gehört in die Erklärung zum Einlagekonto (§ 27 KStG).",
      ],
      risiken: [
        "Das Geld der Eltern ist weg. Zurück gibt es nur in Ausnahmen.",
        "Die Steuer schulden Kind und Eltern beide (§ 20 Abs. 1 ErbStG). Gerechnet ist, dass das Kind sie aus anderem Geld zahlt.",
      ],
      offen: [],
      todesfall: [zehnJahre(geschenke), "Eine Forderung gibt es nicht. Andere Erben können aber Geld verlangen, siehe Pflichtteil."],
    } satisfies Finanzierungsweg;
  })();

  // 4. Direkt an die Holding
  const a4 = (() => {
    const geschenke = d.eltern.map((e) => schenke(e, kind, "Höherer Wert der Anteile, höchstens der gezahlte Betrag", e.betrag, "kind", d.auszahlung, heute));
    const geschenkeAnHolding = d.eltern.map((e) => schenke(e, d.holding.name, "Geld", e.betrag, "sonstige", d.auszahlung, heute));
    const kindCent = 0 - steuern(geschenke);
    return {
      art: "zuwendung-holding", titel: "Geld direkt an die Holding", ablauf: "Die Eltern zahlen das Geld an die Holding, ohne Anteile und ohne Rückzahlung.",
      eltern: [], kindzinsen: null, kindOhneAbzugCent: 0, holding: null, geschenke, geschenkeAnHolding,
      veraenderung: { elternCent: -betragCent, kindCent, holdingCent: betragCent, zusammenCent: kindCent },
      bedingungen: [
        "Beschenkt ist das Kind, soweit seine Anteile dadurch mehr wert sind (§ 7 Abs. 8 Satz 1 ErbStG). Der Freibetrag für Kinder gilt.",
        "Beide zeigen die Schenkung beim Finanzamt an, auch wenn keine Steuer anfällt (§ 30 ErbStG).",
        "Die Holding versteuert das Geld nicht, wenn es wegen der Beteiligung des Kindes kommt. Dann ist es eine verdeckte Einlage, auch von jemandem, der dem Kind nahesteht (§ 8 Abs. 3 Satz 3 KStG, R 8.9 KStR). Das gehört schriftlich festgehalten.",
      ],
      risiken: [
        `Will jemand die Holding selbst bereichern, ist sie die Beschenkte (§ 7 Abs. 1 Nr. 1 ErbStG, R E 7.5 Abs. 10 ErbStR). Dann gelten Steuerklasse III und ein kleiner Freibetrag. Die Steuer wäre ${alsText(steuern(geschenkeAnHolding))}, wenn die Holding noch nichts von den Eltern bekommen hat.`,
        "Das Geld der Eltern ist weg. Zurück gibt es nur in Ausnahmen.",
      ],
      offen: ["Um wie viel die Anteile mehr wert werden. Das ist in jedem Fall festzustellen (BFH II R 22/21). Gerechnet ist der ganze Betrag, mehr kann es nicht sein. Hat die Holding hohe Schulden, kann es weniger sein."],
      todesfall: [zehnJahre(geschenke), "Eine Forderung gibt es nicht. Ob andere Erben Geld verlangen können, ist eine Frage des Erbrechts."],
    } satisfies Finanzierungsweg;
  })();

  const wege = [a1, a2, a3, a4].filter((x) => x !== null);
  const mitDarlehen = a1 !== null || a2 !== null;
  const grund = "Jemand zahlt Kirchensteuer, und hier sind Zinsen zu versteuern. Kirchensteuer auf Zinsen rechnet das Programm nicht.";
  const verlusthinweise = [a1, a2].flatMap((x) => {
    const h = x?.holding;
    if (!h || h.jahre.every((j) => j.zinsenCent <= d.holding.gewinn && j.zinsenCent - j.hinzurechnungCent <= d.holding.gewerbeertrag)) return [];
    const zurueck = summe(h.jahre.map((j) => j.ruecktragCent));
    const uebrig = h.verlustKoerperschaftsteuerCent + h.verlustGewerbesteuerCent > 0;
    return [[
      `${x.titel}: In manchen Jahren sind die Zinsen höher als der Gewinn.`,
      ...(zurueck > 0 ? [`Bei der Körperschaftsteuer mindern ${alsText(zurueck)} dieser Verluste den Gewinn der beiden Jahre davor (Verlustrücktrag, § 10d Abs. 1 EStG). Die Ersparnis steht in den Jahren davor, das Geld kommt erst später. Auf den Rücktrag kann die Holding verzichten, das ist nicht gerechnet.`] : []),
      ...(h.ruecktragDavorCent > 0 ? [`Bis zu ${alsText(h.ruecktragDavorCent)} Verlust könnten auch in Jahre vor ${regeljahr} zurückgehen, wenn die Holding dort Gewinn versteuert hat. Diese Gewinne kennt das Programm nicht. Gerechnet ist ohne diesen Rücktrag, das Ergebnis kann also anders ausfallen.`] : []),
      ...(uebrig ? [`Nach ${jahrVon(ende)} bleiben Verluste übrig, ${alsText(h.verlustKoerperschaftsteuerCent)} bei der Körperschaftsteuer und ${alsText(h.verlustGewerbesteuerCent)} bei der Gewerbesteuer. Sie mindern spätere Gewinne.`] : []),
    ].join(" ")];
  });
  const schenkungshinweise = new Map<string, Set<string>>();
  for (const g of [...a3.geschenke, ...(a1 ?? a2)?.geschenke ?? []]) for (const h of g.hinweise) schenkungshinweise.set(h, (schenkungshinweise.get(h) ?? new Set()).add(g.von));
  const jahre = (name: string): string => tagAlsText(plusMonate(d.auszahlung, 12 * w.wert(name)));
  return {
    art: "finanzierungsvergleich", name: d.name, eltern: d.eltern.map((e) => ({ name: e.name, betragCent: e.betrag })), kind, holding: d.holding.name, betragCent,
    auszahlung: d.auszahlung, ende, zinssatz: prozentText(d.darlehen.zinssatz), plan: mitDarlehen ? plan : [],
    zinsvorteil: mitDarlehen ? teile.flatMap(({ e, vorteil }) => (vorteil ? [{ name: e.name, vorteil, faelle: faelle(e, vorteil) }] : [])) : [],
    wege,
    nichtGerechnet: [
      ...(a1 ? [] : [{ art: "darlehen-holding" as const, titel: "Darlehen an die Holding", grund }]),
      ...(a2 ? [] : [{ art: "darlehen-kind" as const, titel: "Darlehen an das Kind", grund }]),
    ],
    ausserhalbSteuer: [
      `Verarmen die Eltern, können sie Geschenktes zurückverlangen, auch über das Sozialamt. Das geht bis zehn Jahre nach der Schenkung, hier bis ${jahre("rueckforderungJahre")} (§§ 528, 529 BGB).`,
      `Pflichtteil: Wer enterbt ist oder zu wenig bekommt, kann wegen einer Schenkung Geld verlangen. Der Anspruch sinkt jedes volle Jahr um ein Zehntel und endet nach zehn Jahren, hier am ${jahre("pflichtteilJahre")} (§ 2325 Abs. 3 BGB).`,
      "Ein Versprechen, etwas zu schenken, braucht einen Notar. Ist das Geld geflossen, gilt die Schenkung auch ohne Notar (§ 518 BGB).",
      `Insolvenz der Holding: Darlehen von Gesellschaftern stehen hinten (§ 39 Abs. 1 Nr. 5 InsO). Für Darlehen der Eltern gilt das nicht schon wegen der Verwandtschaft (BGH, Urteil vom 17.02.2011, IX ZR 131/10). Kommt das Geld in Wahrheit vom Kind, kann es anders sein.`,
      `Insolvenz der Eltern: Geschenktes kann zurückgeholt werden, wenn es in den letzten ${w.wert("schenkungsanfechtungJahre")} Jahren vor dem Antrag geflossen ist (§ 134 InsO).`,
      "Zu allen Punkten gibt es Ausnahmen. Dafür sind Anwältinnen, Anwälte und Notariate da.",
    ],
    annahmen: [
      ...(mitDarlehen ? [
        `Zinsen nach der Methode 30/360, gezahlt an jedem 31.12. und am ${tagAlsText(ende)}. Sie zählen in dem Jahr, für das sie gezahlt werden.`,
        "Gewinn und Gewerbeertrag der Holding sind jedes Jahr gleich hoch, wie in der Datei. Die Zinsen sind darin noch nicht abgezogen.",
        "Die persönlichen Steuersätze bleiben gleich. Der Soli steckt schon darin.",
      ] : []),
      "Was die Holding mit dem Geld verdient, ist auf allen Wegen gleich und steht nicht in der Rechnung. Beträge aus späteren Jahren sind nicht abgezinst.",
      "Schenkungsteuer zahlt das Kind aus anderem Geld.",
    ],
    hinweise: [
      "Das ist eine Rechnung mit deinen Annahmen, keine Empfehlung. Andere Annahmen können das Ergebnis umdrehen.",
      "Geld in der Holding gehört der Holding, nicht direkt dem Kind. Holt das Kind es heraus, kann Steuer anfallen.",
      `Alle Sätze sind geltendes Recht mit Stand 01.01.2027, auch für spätere Jahre. Die Körperschaftsteuer sinkt nach diesem Recht von ${aktien.wert("koerperschaftsteuer2027")} % (2027) in Schritten auf ${aktien.wert("koerperschaftsteuer2032")} % (ab 2032). Ein Gesetz kann das ändern. Geplante Gesetze sind nicht eingerechnet.`,
      ...(mitZins && mitDarlehen ? ["Die Holding behält von den Zinsen keine Steuer ein. Die Eltern tragen sie selbst in die Steuererklärung ein (§ 32d Abs. 3 EStG)."] : []),
      ...verlusthinweise,
      ...[...schenkungshinweise].map(([h, von]) => `${von.size === d.eltern.length ? "Schenkungen" : `Schenkung von ${[...von].join(" und ")}`}: ${h}`),
    ],
    nichtUnterstuetzt: FINANZIERUNG_NICHT_UNTERSTUETZT, quellen: Object.values(w.datei.quellen),
  };
}
