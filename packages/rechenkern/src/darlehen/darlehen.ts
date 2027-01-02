import { type Tag, jahrVon, plusTage, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsEingabe, alsText, summe } from "../gemeinsam/geld.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { inKurzerZeit } from "../euer/abfluss.ts";
import { prozentText } from "../holding/abschluss.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { abgerundet, vomHundert } from "../holding/steuern.ts";
import { vortag } from "../holding/zinsen.ts";
import { DARLEHENSFAELLE, DARLEHEN_NICHT_UNTERSTUETZT, type Darlehensdatei, type Darlehensfall, type Darlehenszahlung } from "./format.ts";
import { leseDarlehensdatei } from "./lesen.ts";
import { type Planzeile, type Tilgungsplan, Zinslauf, erstellePlan, letzterZinstag } from "./plan.ts";
import { type Zinsvorteil, berechneZinsvorteil } from "./zinsvorteil.ts";

export const SELBSTVERTRAG = "Unterschreibt dieselbe Person für sich und für die Gesellschaft, muss die Satzung sie davon befreit haben, und das muss im Handelsregister stehen (§ 181 BGB, H 8.5 III KStH).";

export type Pruefstand = "liegt-vor" | "fehlt" | "klaeren" | "entfaellt";
export interface Pruefpunkt { punkt: string; stand: Pruefstand; text: string }

export interface Darlehensjahr {
  jahr: number;
  kapitalAnfangCent: Cent;
  kapitalEndeCent: Cent;
  /** Für dieses Jahr entstanden, gezahlt oder nicht */
  zinsenEntstandenCent: Cent;
  zinsenGezahltCent: Cent;
  zinsenOffenAnfangCent: Cent;
  zinsenOffenEndeCent: Cent;
}

export interface Rueckstand { faellig: Tag; zahlbarBis: Tag; erfuelltAm: Tag | null }

export interface Darlehenssteuer {
  /** `offen`: hängt von einer Frage ab, die noch nicht geklärt ist */
  weg: "keine-zinsen" | "abgeltungsteuer" | "persoenlicher-satz" | "offen" | "gesellschaft";
  text: string;
  /** Zinsen, die der Geldgeber für dieses Jahr versteuert. null: offen, der Grund steht im Text */
  zinsenCent: Cent | null;
  /** Nur beim festen Steuersatz: Steuer ohne Sparer-Pauschbetrag und ohne Kirchensteuer */
  steuerCent: Cent | null;
  solidaritaetszuschlagCent: Cent | null;
  nehmer: string;
}

export interface Darlehensergebnis {
  art: "darlehen";
  jahr: number;
  fall: Darlehensfall;
  fallText: string;
  name: string;
  geber: string;
  nehmer: string;
  zinssatz: string;
  auszahlungenCent: Cent;
  plan: Tilgungsplan;
  /** true: Es sind noch keine Zahlungen eingetragen, das Jahr folgt dem Plan */
  nurPlan: boolean;
  jahreswerte: Darlehensjahr;
  /** Zinsen und offener Betrag je Jahr nach dem Plan */
  planjahre: Darlehensjahr[];
  rueckstaende: Rueckstand[];
  steuer: Darlehenssteuer;
  zinsvorteil: Zinsvorteil | null;
  fremdvergleich: Pruefpunkt[];
  warnungen: string[];
  /** Abschnitte zum Übernehmen. null: passt nicht, der Grund steht in den Hinweisen */
  holdingdatei: { darlehen: Record<string, unknown>; vorgaenge: Record<string, string>[] } | null;
  abschlussdatei: { darlehen: Record<string, unknown>; zinsaufwandCent: Cent; davonOffenCent: Cent } | null;
  hinweise: string[];
  quellen: Quelle[];
  nichtUnterstuetzt: readonly string[];
}

/** Eine Zahlung mit dem letzten Tag, an dem das zurückgezahlte Geld noch Zinsen kostet */
interface Bewegung { datum: Tag; zinstag: Tag; zinsen: Cent; tilgung: Cent }

/** Alle Zinsen bis einschließlich `bis`, mit den Auszahlungen und Rückzahlungen bis dahin. */
function zinsenBis(d: Darlehensdatei, bewegungen: readonly Bewegung[], bis: Tag, zinssatz: Prozent = d.zinssatz): Cent {
  const beginn = d.auszahlungen[0]!.datum;
  if (bis < beginn) return 0;
  const lauf = new Zinslauf({ ...d, zinssatz }, beginn);
  const aenderungen = [
    ...d.auszahlungen.map((a) => ({ nach: vortag(a.datum), betrag: a.betrag })),
    ...bewegungen.map((b) => ({ nach: b.zinstag, betrag: -b.tilgung })),
  ].filter((a) => a.nach <= bis).sort((a, b) => (a.nach < b.nach ? -1 : a.nach > b.nach ? 1 : 0));
  for (const a of aenderungen) lauf.aendere(a.nach, a.betrag);
  return lauf.zinsenBis(bis);
}

const bisher = (d: Darlehensdatei, bewegungen: readonly Bewegung[], t: Tag) => {
  const gezahlt = bewegungen.filter((b) => b.datum <= t);
  return {
    kapital: summe(d.auszahlungen.filter((a) => a.datum <= t).map((a) => a.betrag)) - summe(gezahlt.map((b) => b.tilgung)),
    zinsen: summe(gezahlt.map((b) => b.zinsen)),
  };
};

function jahreswerte(d: Darlehensdatei, bewegungen: readonly Bewegung[], jahr: number): Darlehensjahr {
  const [anfang, ende] = [tag(jahr - 1, 12, 31), tag(jahr, 12, 31)];
  const [vorher, nachher] = [bisher(d, bewegungen, anfang), bisher(d, bewegungen, ende)];
  const [bisAnfang, bisEnde] = [zinsenBis(d, bewegungen, anfang), zinsenBis(d, bewegungen, ende)];
  return {
    jahr, kapitalAnfangCent: vorher.kapital, kapitalEndeCent: nachher.kapital,
    zinsenEntstandenCent: bisEnde - bisAnfang, zinsenGezahltCent: nachher.zinsen - vorher.zinsen,
    zinsenOffenAnfangCent: bisAnfang - vorher.zinsen, zinsenOffenEndeCent: bisEnde - nachher.zinsen,
  };
}

/** Was nicht sein kann, darf kein Ergebnis liefern: mehr zurückgezahlt als geliehen oder mehr Zinsen als entstanden. */
function pruefeZahlungen(d: Darlehensdatei, bewegungen: readonly Bewegung[]): void {
  for (const b of bewegungen) {
    if (bisher(d, bewegungen, b.datum).kapital < 0) throw new SteuernFehler(`Bis zum ${tagAlsText(b.datum)} ist mehr zurückgezahlt als ausgezahlt. Bitte „zahlungen“ prüfen.`);
  }
  for (const jahr of new Set(bewegungen.map((b) => jahrVon(b.datum)))) {
    const zuViel = -jahreswerte(d, bewegungen, jahr).zinsenOffenEndeCent;
    if (zuViel > 0) throw new SteuernFehler(`Bis Ende ${jahr} sind ${alsText(zuViel)} mehr Zinsen gezahlt als entstanden. Prüf Tage und Beträge mit dem Kontoauszug und dem Vertrag. Im Voraus gezahlte Zinsen werden nicht unterstützt.`);
  }
}

/** Zahlungstage, an denen bis dahin weniger da war als vereinbart. Ein Cent je Zahlung bleibt als Rundung frei. */
function rueckstaende(d: Darlehensdatei, plan: Tilgungsplan, bewegungen: readonly Bewegung[], heute: Tag, verzicht: Bewegung | null): Rueckstand[] {
  const ist = { zinsen: 0, gesamt: 0 };
  // Ein Verzicht ist keine Zahlung. Danach ist nur noch der Rest fällig.
  const ganzErlassen = verzicht !== null && bisher(d, bewegungen, verzicht.datum).kapital === 0;
  const stand = bewegungen.filter((b) => b !== verzicht).map((b) => {
    ist.zinsen += b.zinsen;
    ist.gesamt += b.zinsen + b.tilgung;
    return { am: b.datum, ...ist };
  });
  const soll = { zinsen: 0, tilgung: 0 };
  const ergebnis: Rueckstand[] = [];
  for (const [i, z] of plan.zeilen.entries()) {
    soll.zinsen += z.zinsenCent;
    soll.tilgung += z.tilgungCent;
    if (z.zahlbarBis >= heute || (ganzErlassen && z.faellig > verzicht.datum)) break;
    const tilgung = soll.tilgung - (verzicht && z.faellig > verzicht.datum ? verzicht.tilgung : 0);
    // Nach einer Sondertilgung entstehen weniger Zinsen als im Plan.
    const zinsen = Math.min(soll.zinsen, zinsenBis(d, bewegungen, letzterZinstag(d, z.faellig))) - i - 1;
    if (zinsen <= 0 && zinsen + tilgung <= 0) continue;
    const erfuellt = stand.find((s) => s.zinsen >= zinsen && s.gesamt >= zinsen + tilgung)?.am ?? null;
    if (erfuellt === null || erfuellt > z.zahlbarBis) ergebnis.push({ faellig: z.faellig, zahlbarBis: z.zahlbarBis, erfuelltAm: erfuellt });
  }
  return ergebnis;
}

interface Zufluss { cent: Cent; hinweise: string[] }

/**
 * Zinsen, die eine Privatperson für `jahr` versteuert: nach Zahlungstag, bei regelmäßigen Zinsen um den Jahreswechsel nach dem Jahr,
 * zu dem sie gehören (§ 11 Abs. 1 Satz 2 EStG). Zahlungen begleichen immer die ältesten offenen Zinsen.
 * Mit `faelligBis` zählt schon der Tag der Fälligkeit, wenn er früher liegt, auch ohne Zahlung (BFH, VIII R 30/23).
 */
function zugeflossen(d: Darlehensdatei, plan: Tilgungsplan, bewegungen: readonly Bewegung[], jahr: number, tage: number, faelligBis: Tag | null): Zufluss {
  const hinweise: string[] = [];
  let von = d.auszahlungen[0]!.datum;
  let bisher = 0;
  const faellig = plan.zeilen.filter((z) => z.faellig <= plusTage(tag(jahr, 12, 31), tage)).map((z) => {
    const bis = letzterZinstag(d, z.faellig);
    // Wirklich entstandene Zinsen: Nach einer Sondertilgung sind es weniger als im Plan.
    const entstanden = zinsenBis(d, bewegungen, bis);
    const zeitraum = { z, von, bis, rest: entstanden - bisher };
    bisher = entstanden;
    von = plusTage(bis, 1);
    return zeitraum;
  });
  let cent = 0;
  const zaehle = (am: Tag, betrag: Cent, offen: (typeof faellig)[number] | undefined, gezahltAm: Tag | null): void => {
    const zuflussjahr = jahrVon(am);
    const gezahlt = am === gezahltAm;
    const wann = `${gezahlt ? "" : "fällig "}am ${tagAlsText(am)}`;
    let zuJahr = zuflussjahr;
    if (offen && d.rueckzahlung.rhythmus !== "ende") {
      for (const wechsel of [zuflussjahr - 1, zuflussjahr]) {
        if (!inKurzerZeit(am, wechsel, tage) || !inKurzerZeit(offen.z.faellig, wechsel, tage)) continue;
        const [erstes, letztes] = [jahrVon(offen.von), jahrVon(offen.bis)];
        if (erstes === letztes && (erstes === wechsel || erstes === wechsel + 1)) zuJahr = erstes;
        else if (erstes !== letztes && (zuflussjahr === jahr || wechsel === jahr || wechsel + 1 === jahr)) {
          hinweise.push(`Offen: Die Zinsen, die ${wann} ${gezahlt ? "gezahlt wurden" : "waren"}, gehören zu zwei Jahren. Das Programm zählt sie im Jahr der ${gezahlt ? "Zahlung" : "Fälligkeit"}. Kläre das, wenn es für dich darauf ankommt (§ 11 EStG).`);
        }
      }
    }
    if (!gezahlt && zuJahr === jahr && (gezahltAm === null || jahrVon(gezahltAm) !== jahr)) hinweise.push(`${alsText(betrag)} Zinsen, ${wann}, zählen schon zu ${jahr}, obwohl sie bis dahin nicht gezahlt waren: Bei mehr als der Hälfte der Anteile zählt der Tag der Fälligkeit, wenn die Gesellschaft zahlen konnte (BFH, Urteil vom 17.09.2025, VIII R 30/23). Bei der Zahlung zählen sie nicht noch einmal.`);
    else if (zuJahr !== zuflussjahr && (zuJahr === jahr || zuflussjahr === jahr)) hinweise.push(`${alsText(betrag)} Zinsen vom ${tagAlsText(am)} zählen nach der 10-Tage-Regel zu ${zuJahr} (§ 11 EStG).`);
    if (zuJahr === jahr) cent += betrag;
  };
  for (const b of bewegungen) {
    let rest = b.zinsen;
    while (rest > 0) {
      const offen = faellig.find((f) => f.rest > 0);
      const betrag = offen ? Math.min(rest, offen.rest) : rest;
      const frueher = faelligBis !== null && offen !== undefined && offen.z.faellig < b.datum;
      zaehle(frueher ? offen.z.faellig : b.datum, betrag, offen, b.datum);
      if (offen) offen.rest -= betrag;
      rest -= betrag;
    }
  }
  if (faelligBis !== null) for (const f of faellig) if (f.rest > 0 && f.z.zahlbarBis < faelligBis) zaehle(f.z.faellig, f.rest, f, null);
  return { cent, hinweise };
}

/** So viele Tage vor dem Termin gilt eine Zahlung noch als Zahlung zu diesem Termin. Das reicht für den letzten Werktag vor langen Feiertagen. */
const TAGE_VOR_TERMIN = 5;

/**
 * Zinsen laufen bis zum Tag der Rückzahlung. Zahlt jemand wenige Tage vor dem Termin die Zinsen bis zum Termin, laufen sie bis zum Termin.
 * Sonst wären mehr Zinsen gezahlt als entstanden.
 */
function mitZinstagen(d: Darlehensdatei, plan: Tilgungsplan, zahlungen: readonly Darlehenszahlung[]): Bewegung[] {
  const bewegungen = zahlungen.map((z) => ({ ...z, zinstag: letzterZinstag(d, z.datum) }));
  for (const z of plan.zeilen) {
    const vorher = bewegungen.filter((b) => b.tilgung > 0 && b.datum < z.faellig && plusTage(b.datum, TAGE_VOR_TERMIN) >= z.faellig);
    if (vorher.length === 0) continue;
    const bis = letzterZinstag(d, z.faellig);
    if (bisher(d, bewegungen, z.faellig).zinsen > zinsenBis(d, bewegungen, bis)) for (const b of vorher) b.zinstag = bis;
  }
  return bewegungen;
}

function besteuere(d: Darlehensdatei, wissen: Wissen, zugerechnet: Cent | null, entstanden: Cent, nachVerzicht: boolean): Darlehenssteuer {
  const g = d.gesellschaft;
  const grenze = wissen.wert("beteiligungsgrenze");
  const abzug = d.nehmerZiehtZinsenAb;
  const nehmer = d.fall === "an-gesellschaft"
    ? "Für die Gesellschaft sind die Zinsen Betriebsausgaben des Jahres, für das sie entstehen, auch wenn sie noch nicht gezahlt sind. Das gilt nur, soweit keine verdeckte Gewinnausschüttung vorliegt. Bei der Gewerbesteuer zählt ab einem Freibetrag ein Viertel wieder mit (§ 8 Nr. 1 GewStG)."
    : abzug
      ? "Der Geldnehmer zieht die Zinsen nur ab, soweit das geliehene Geld Einnahmen dient, die er versteuert, z. B. einer vermieteten Wohnung, und das Darlehen dem Fremdvergleich standhält. Es zählt das Jahr der Zahlung, bei einer Bilanz das Jahr der Entstehung."
      : "Der Geldnehmer zieht die Zinsen nicht ab. Privat verwendetes Geld bringt keinen Abzug.";
  if (d.zinssatz === 0) return { weg: "keine-zinsen", text: d.fall === "von-gesellschaft" ? "Es gibt keine Zinsen. Der entgangene Zins kann aber als verdeckte Gewinnausschüttung zählen, siehe Warnungen." : "Ohne Zinsen hat der Geldgeber nichts zu versteuern. Eine Schenkung kann trotzdem vorliegen, siehe unten.", zinsenCent: 0, steuerCent: null, solidaritaetszuschlagCent: null, nehmer: "Ohne Zinsen gibt es nichts abzuziehen." };
  if (d.fall === "von-gesellschaft") {
    return { weg: "gesellschaft", text: "Die Zinsen sind Ertrag der Gesellschaft, in dem Jahr, für das sie entstehen. Sie zahlt darauf Körperschaftsteuer, Soli und Gewerbesteuer. Das rechnet der Jahresabschluss.", zinsenCent: entstanden, steuerCent: null, solidaritaetszuschlagCent: null, nehmer };
  }

  const persoenlich = "mit dem persönlichen Steuersatz wie andere Einkünfte, ohne Sparer-Pauschbetrag (§ 32d Abs. 2 Nr. 1 EStG)";
  const fest = `mit festem Steuersatz von ${wissen.wert("abgeltungsteuer")} % und Soli (§ 32d Abs. 1 EStG)`;
  const erklaeren = " Der Geldnehmer behält keine Steuer ein. Der Geldgeber muss die Zinsen deshalb in der Steuererklärung angeben (§ 32d Abs. 3 EStG).";
  let weg: Darlehenssteuer["weg"];
  let grund: string;
  const beteiligt = g && `${prozentText(g.anteil)} der Anteile`;
  if (g && g.anteil < grenze * EIN_PROZENT) [weg, grund] = ["abgeltungsteuer", `Mit ${beteiligt} liegt die Beteiligung unter ${grenze} %: Der Geldgeber versteuert die Zinsen ${fest}.`];
  else if (!g && !abzug) [weg, grund] = ["abgeltungsteuer", `Der Geldgeber versteuert die Zinsen ${fest}.`];
  else if (g?.person === "gesellschafter") [weg, grund] = ["persoenlicher-satz", `Der Geldgeber hält ${beteiligt}, und die Gesellschaft zieht die Zinsen ab: Er versteuert sie ${persoenlich}.`];
  else if (d.beherrschung === "ja") [weg, grund] = ["persoenlicher-satz", g ? `Der Geldgeber steht einem Gesellschafter mit ${beteiligt} nahe, und die Gesellschaft zieht die Zinsen ab: Er versteuert sie ${persoenlich}.` : `Der Geldnehmer zieht die Zinsen ab, und einer beherrscht den anderen: Der Geldgeber versteuert sie ${persoenlich}.`];
  else if (d.beherrschung === "nein") [weg, grund] = ["abgeltungsteuer", `Verwandtschaft allein reicht nicht für die Ausnahme: Der Geldgeber versteuert die Zinsen ${fest}.`];
  else [weg, grund] = ["offen", `Offen: Beherrscht einer den anderen, versteuert der Geldgeber die Zinsen ${persoenlich}. Sonst ${fest}.`];
  if (nachVerzicht) grund += " Offen: Bis zum Verzicht sind Zinsen entstanden, die nicht gezahlt sind. Bei mehr als der Hälfte der Anteile können sie schon vor der Zahlung zählen, sobald sie fällig sind (BFH, Urteil vom 17.09.2025, VIII R 30/23). Wann das nach einem ganzen Verzicht ist, steht nicht fest. Lass das klären.";
  else if (zugerechnet === null) grund += " Offen: Zinsen waren fällig, aber nicht pünktlich gezahlt. Bei mehr als der Hälfte der Anteile zählen sie schon am Tag der Fälligkeit, wenn die Gesellschaft zahlen konnte und der Anspruch unstrittig war (BFH, Urteil vom 17.09.2025, VIII R 30/23). Sonst zählen sie erst bei der Zahlung. Kläre das und trag bei „gesellschaft“ das Feld „zahlungsfaehig“ mit \"ja\" oder \"nein\" ein. Vorher nennt das Programm keinen Betrag.";

  const steuerCent = weg === "abgeltungsteuer" && zugerechnet !== null ? vomHundert(zugerechnet, wissen.wert("abgeltungsteuer")) : null;
  return {
    weg, zinsenCent: zugerechnet, steuerCent, nehmer, text: grund + erklaeren,
    solidaritaetszuschlagCent: steuerCent === null ? null : abgerundet(steuerCent, wissen.wert("solidaritaetszuschlag"), 1),
  };
}

function vergleiche(d: Darlehensdatei, plan: Tilgungsplan, rueckstand: readonly Rueckstand[]): Pruefpunkt[] {
  const erste = d.auszahlungen[0]!.datum;
  const rechtzeitig = d.schriftlichAm !== null && d.schriftlichAm <= erste;
  const { ende, art } = d.rueckzahlung;
  const v = d.vergleichszins;
  const leichter = d.familie?.unabhaengig && d.familie.fuerAnschaffung;
  const offen = rueckstand.filter((r) => r.erfuelltAm === null).length;
  return [
    d.schriftlichAm === null ? { punkt: "Schriftlicher Vertrag", stand: "fehlt", text: "Haltet alles schriftlich fest und unterschreibt beide. Ein später geschriebener Vertrag wirkt nicht zurück." }
      : rechtzeitig ? { punkt: "Schriftlicher Vertrag", stand: "liegt-vor", text: `Unterschrieben am ${tagAlsText(d.schriftlichAm)}, nicht nach der ersten Auszahlung am ${tagAlsText(erste)}. Ob er wirksam ist, prüft das Programm nicht.` }
        : { punkt: "Schriftlicher Vertrag", stand: "klaeren", text: `Erst am ${tagAlsText(d.schriftlichAm)} unterschrieben, nach der ersten Auszahlung am ${tagAlsText(erste)}. Für die Zeit davor fehlt der Nachweis, was vereinbart war.` },
    ende === null && art === "endfaellig"
      ? { punkt: "Laufzeit und Rückzahlung", stand: "klaeren", text: "Es ist kein Ende vereinbart. Ohne andere Regel kann jede Seite mit drei Monaten Frist kündigen (§ 488 Abs. 3 BGB). Schreibt auf, wann und wie das Geld zurückkommt." }
      : { punkt: "Laufzeit und Rückzahlung", stand: "liegt-vor", text: `Vereinbart ist die letzte Zahlung am ${tagAlsText(plan.zeilen.at(-1)!.faellig)}.` },
    d.zinssatz === 0
      ? { punkt: "Höhe der Zinsen", stand: "fehlt", text: "Es sind keine Zinsen vereinbart. Ein Fremder hätte sie verlangt." }
      : { punkt: "Höhe der Zinsen", stand: "klaeren", text: `${v ? `Vereinbart sind ${prozentText(d.zinssatz)}, dein Vergleich nennt ${prozentText(v.satz)} (${v.quelle}, ${tagAlsText(v.vom)}).` : `Vereinbart sind ${prozentText(d.zinssatz)}, ein Vergleich fehlt.`} Welcher Zins üblich ist, legt das Programm nicht fest. Sammle Belege vom Tag des Vertrags: Angebote von Banken mit gleichem Betrag, gleicher Laufzeit und gleicher Sicherheit, dazu veröffentlichte Zinssätze für Kredite und Geldanlagen.` },
    d.sicherheit !== null ? { punkt: "Sicherheit", stand: "klaeren", text: `Angegeben: ${d.sicherheit}. Prüfe, ob sie den Betrag deckt, und bewahre den Nachweis auf.` }
      : leichter ? { punkt: "Sicherheit", stand: "entfaellt", text: "Beide sind volljährig und wirtschaftlich unabhängig, und ohne dieses Geld wäre für die Anschaffung oder Herstellung ein Kredit bei Fremden nötig gewesen. Dann muss das Finanzamt Sicherheit und Tilgung nicht prüfen, aber die Zinsen müssen regelmäßig fließen (BMF-Schreiben vom 23.12.2010, Rn. 8)." }
        : { punkt: "Sicherheit", stand: "fehlt", text: "Banken verlangen meist eine, z. B. eine Grundschuld oder Bürgschaft. Ohne Sicherheit ist ein höherer Zins üblich. Haltet fest, warum es keine gibt." },
    d.zahlungen === null ? { punkt: "Zahlungen wie vereinbart", stand: "klaeren", text: "Noch keine Zahlungen eingetragen. Überweist pünktlich, mit klarem Verwendungszweck und von Konto zu Konto." }
      : rueckstand.length === 0 ? { punkt: "Zahlungen wie vereinbart", stand: "liegt-vor", text: "Nach deinen Angaben ist bis heute alles Fällige pünktlich gezahlt. Hebe die Kontoauszüge auf." }
        : { punkt: "Zahlungen wie vereinbart", stand: offen > 0 ? "fehlt" : "klaeren", text: `${rueckstand.length === 1 ? "Eine Zahlung war" : `${rueckstand.length} Zahlungen waren`} nicht pünktlich oder nicht vollständig${offen > 0 ? `, ${offen} davon bis heute` : ""}.` },
  ];
}

function warne(d: Darlehensdatei, wissen: Wissen, rueckstand: readonly Rueckstand[], unterschied: Cent | null): string[] {
  const g = d.gesellschaft;
  if (!g) return [];
  const warnungen: string[] = [];
  const vga = "verdeckte Gewinnausschüttung";
  const erste = d.auszahlungen[0]!.datum;
  const anGesellschaft = d.fall === "an-gesellschaft";
  const beherrschend = g.anteil > wissen.wert("beherrschung") * EIN_PROZENT;
  const spaet = d.schriftlichAm === null || d.schriftlichAm > erste;
  if (!anGesellschaft && d.zinssatz === 0) warnungen.push(`Das Darlehen kostet keine Zinsen. Der Zins, den die Gesellschaft von einem Fremden bekommen hätte, zählt als ${vga}: Er erhöht ihren Gewinn und gilt beim Gesellschafter als Ausschüttung (H 8.5 V KStH).${unterschied === null ? "" : ` Nach deinem Vergleichszins sind das für dieses Jahr ${alsText(unterschied)}.`}`);
  if (d.zinssatz > 0 && beherrschend && spaet) warnungen.push(`Gefahr einer verdeckten Gewinnausschüttung: Bei mehr als der Hälfte der Anteile verlangt das Finanzamt eine klare Vereinbarung, die vor der Auszahlung geschlossen ist (R 8.5 Abs. 2 KStR). ${anGesellschaft ? "Sonst können alle Zinsen bis dahin als Ausschüttung zählen." : "Halte fest, was vorher mündlich vereinbart war, und womit du das belegst."}`);
  if (d.zinssatz > 0 && rueckstand.length > 0) warnungen.push(`Gefahr einer verdeckten Gewinnausschüttung: Es wurde nicht so gezahlt wie vereinbart. ${beherrschend ? "Bei mehr als der Hälfte der Anteile spricht das dafür, dass die Vereinbarung nicht ernst gemeint war (R 8.5 Abs. 2 KStR)." : "Auch ein Fremder würde auf pünktlicher Zahlung bestehen."}`);
  if (unterschied !== null && unterschied > 0 && d.zinssatz > 0) warnungen.push(`Gefahr einer verdeckten Gewinnausschüttung: Der Zins liegt ${anGesellschaft ? "über" : "unter"} deinem Vergleichszins. Der Unterschied für dieses Jahr beträgt ${alsText(unterschied)}. Ob das Finanzamt ihn so ansetzt, hängt vom Fremdvergleich ab.${anGesellschaft ? " Tut es das, ist dieser Teil beim Gesellschafter eine Ausschüttung und kein Zins (§ 20 Abs. 1 Nr. 1 EStG). Was oben zur Steuer auf Zinsen steht, gilt für ihn dann nicht." : ""}`);
  if (!anGesellschaft && d.sicherheit === null) warnungen.push(`Ohne Sicherheit: Fällt das Geld später aus, kann der Verlust als ${vga} zählen (H 8.5 V KStH).`);
  if (!anGesellschaft && g.geschaeftsfuehrer) warnungen.push("Der Geldnehmer leitet die Gesellschaft: Sie darf ihm kein Geld leihen, das sie zum Erhalt des Stammkapitals braucht. Ein solches Darlehen ist sofort zurückzuzahlen, egal was vereinbart ist (§ 43a GmbHG).");
  if (g.person === "nahestehende-person") warnungen.push(`Eine ${vga} an eine nahestehende Person wird dem Gesellschafter zugerechnet.`);
  return warnungen;
}

/** Gilt bei jedem Darlehen mit einer Gesellschaft, auch wenn heute nichts daran falsch ist. */
function vorsorge(d: Darlehensdatei): string[] {
  if (!d.gesellschaft) return [];
  return d.fall === "an-gesellschaft"
    ? ["Vor einem Rangrücktritt oder Verzicht erst beraten lassen. Eine falsche Formulierung im Rangrücktritt kann bei der Gesellschaft sofort Gewinn auslösen (§ 5 Abs. 2a EStG). Ein Verzicht kann beim Gesellschafter als zugeflossenes Geld und bei der Gesellschaft als Gewinn zählen (H 8.9 KStH). Die Folgen rechnet der Befehl „darlehenskrise“."]
    : [
      "Verzichtet die Gesellschaft auf Geld oder Zinsen, kann das eine verdeckte Gewinnausschüttung sein. Vorher beraten lassen.",
      ...(d.gesellschaft.geschaeftsfuehrer ? [] : ["Hat der Geldnehmer Prokura oder eine Vollmacht für den ganzen Betrieb, darf die Gesellschaft ihm kein Geld leihen, das sie zum Erhalt des Stammkapitals braucht. Ein solches Darlehen ist sofort zurückzuzahlen, egal was vereinbart ist (§ 43a GmbHG)."]),
    ];
}

function fuerHolding(d: Darlehensdatei, j: Darlehensjahr): Darlehensergebnis["holdingdatei"] {
  const im = (t: Tag): boolean => jahrVon(t) === j.jahr;
  const vorgang = (art: string, text: string, datum: Tag, betrag: Cent) => ({ art, datum, text, darlehen: d.name, betrag: alsEingabe(betrag) });
  return {
    darlehen: {
      konto: d.fall === "an-gesellschaft" ? "2300" : "1300", name: d.name, art: d.fall === "an-gesellschaft" ? "vom-gesellschafter" : "an-gesellschafter",
      zinssatz: prozentText(d.zinssatz).replace(" %", ""), zinsmethode: d.zinsmethode, letzterTagZaehlt: d.letzterTagZaehlt, zinsenJahresbeginn: alsEingabe(j.zinsenOffenAnfangCent),
      vorherSchriftlich: d.schriftlichAm !== null && d.schriftlichAm <= d.auszahlungen[0]!.datum,
    },
    vorgaenge: [
      ...d.auszahlungen.filter((a) => im(a.datum)).map((a) => vorgang("darlehen-auszahlung", `Auszahlung ${d.name}`, a.datum, a.betrag)),
      ...(d.zahlungen ?? []).filter((z) => im(z.datum)).flatMap((z) => [
        ...(z.zinsen > 0 ? [vorgang("zinszahlung", `Zinsen ${d.name}`, z.datum, z.zinsen)] : []),
        ...(z.tilgung > 0 ? [vorgang("darlehen-rueckzahlung", `Rückzahlung ${d.name}`, z.datum, z.tilgung)] : []),
      ]),
    ].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)),
  };
}

/** Quellen, die in diesem Fall keine Rolle spielen */
const OHNE_QUELLEN: Record<Darlehensfall, readonly string[]> = {
  familie: ["estg5", "estg6", "bmfRangruecktritt", "gewstg8", "kstg8", "ksth8", "gmbhg43a", "bfhZufluss"],
  "an-gesellschaft": ["bmfAngehoerige", "bewg9a", "bewg13", "bewg15", "bfhZinsvorteil", "gmbhg43a"],
  "von-gesellschaft": ["bmfAngehoerige", "bewg9a", "bewg13", "bewg15", "bfhZinsvorteil", "erbstg7", "estg5", "estg6", "estg32d", "estg43", "solzg4", "bmfAbgeltung", "bmfRangruecktritt", "gewstg8", "bfhZufluss"],
};

const alsBewegung = (d: Darlehensdatei, z: Planzeile): Bewegung => ({ datum: z.zahlbarBis, zinstag: letzterZinstag(d, z.faellig), zinsen: z.zinsenCent, tilgung: z.tilgungCent });

/** Ein Darlehen in einem Steuerjahr: Tilgungsplan, Zinsen, Steuer, Fremdvergleich und Werte für den Jahresabschluss. */
export function berechneDarlehen(inhalt: string, jahr: number, heute: Tag): Darlehensergebnis {
  const wissen = ladeWissen("darlehen", jahr);
  const d = leseDarlehensdatei(inhalt, heute);
  const erste = d.auszahlungen[0]!.datum;
  const stichtag = tag(jahr, 12, 31);
  // Zinsen, die Anfang Januar fällig sind, können noch zu diesem Jahr gehören.
  const plan = erstellePlan(d, plusTage(stichtag, wissen.wert("kurzeZeit")));
  const hinweise: string[] = [];

  const nachPlan = plan.zeilen.map((z) => alsBewegung(d, z));
  // Ein Wochenende am Jahresende soll im Plan keine Rate ins nächste Jahr schieben.
  const planjahr = (x: number): Darlehensjahr => jahreswerte(d, nachPlan.map((b, i) => ({ ...b, datum: plan.zeilen[i]!.faellig })), x);
  // Der Verzicht mindert das Darlehen wie eine Rückzahlung, nur ohne Geld.
  const verzicht: Bewegung[] = d.verzicht ? [{ datum: d.verzicht.datum, zinstag: letzterZinstag(d, d.verzicht.datum), zinsen: 0, tilgung: d.verzicht.betrag }] : [];
  const bewegungen = d.zahlungen ? [...mitZinstagen(d, plan, d.zahlungen), ...verzicht].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)) : nachPlan;
  if (d.zahlungen) pruefeZahlungen(d, bewegungen);
  const j = d.zahlungen ? jahreswerte(d, bewegungen, jahr) : planjahr(jahr);
  if (erste > stichtag) throw new SteuernFehler(`Das Darlehen beginnt erst am ${tagAlsText(erste)}. Bitte ein späteres Jahr wählen.`);
  if (j.kapitalAnfangCent === 0 && j.zinsenOffenAnfangCent === 0 && !d.auszahlungen.some((a) => jahrVon(a.datum) === jahr) && !bewegungen.some((b) => jahrVon(b.datum) === jahr)) {
    throw new SteuernFehler(`In ${jahr} lief das Darlehen nicht mehr. Bitte ein anderes Jahr wählen.`);
  }
  const ohneEnde = d.rueckzahlung.ende === null && d.rueckzahlung.art === "endfaellig";
  const letztesPlanjahr = ohneEnde ? jahr : jahrVon(plan.zeilen.at(-1)!.faellig);
  const planjahre = Array.from({ length: letztesPlanjahr - jahrVon(erste) + 1 }, (_, i) => planjahr(jahrVon(erste) + i));

  const rueckstand = d.zahlungen ? rueckstaende(d, plan, bewegungen, heute, verzicht[0] ?? null) : [];
  const g = d.gesellschaft;
  const ueberHaelfte = d.fall === "an-gesellschaft" && g !== null && g.anteil > wissen.wert("beherrschung") * EIN_PROZENT;
  let zugerechnet: Cent | null = 0;
  let nachVerzicht = false;
  if (d.fall !== "von-gesellschaft") {
    const zufluss = (faelligBis: Tag | null): Zufluss => zugeflossen(d, plan, bewegungen, jahr, wissen.wert("kurzeZeit"), faelligBis);
    let gewaehlt = zufluss(null);
    zugerechnet = gewaehlt.cent;
    // Wer immer pünktlich gezahlt hat, hat höchstens Rundungsreste offen.
    if (ueberHaelfte && rueckstand.length > 0) {
      const nachFaelligkeit = zufluss(heute);
      if (nachFaelligkeit.cent !== gewaehlt.cent) {
        if (g.person === "nahestehende-person") hinweise.push("Offen: Bei einem Gesellschafter mit mehr als der Hälfte der Anteile zählen fällige Zinsen oft schon vor der Zahlung (BFH, Urteil vom 17.09.2025, VIII R 30/23). Ob das auch für eine nahestehende Person gilt, haben wir amtlich nicht gefunden. Das Programm zählt sie bei der Zahlung. Bitte klären.");
        else if (g.zahlungsfaehig === "ja") [gewaehlt, zugerechnet] = [nachFaelligkeit, nachFaelligkeit.cent];
        else if (g.zahlungsfaehig === "nein") hinweise.push("Die Gesellschaft konnte fällige Zinsen nicht zahlen, oder sie waren strittig. Deshalb zählt das Programm sie erst bei der Zahlung (BFH, Urteil vom 17.09.2025, VIII R 30/23). Ist das Geld gefährdet, beantworte „ausfall“ mit true.");
        else [gewaehlt, zugerechnet] = [{ cent: 0, hinweise: [] }, null];
      }
    }
    // Nach einem ganzen Verzicht läuft der Plan nicht weiter. Wann die Zinsen bis dahin fällig werden, steht dann nicht fest.
    if (ueberHaelfte && g.person === "gesellschafter" && g.zahlungsfaehig !== "nein" && d.verzicht && d.verzicht.datum <= stichtag && j.kapitalEndeCent === 0 && j.zinsenOffenEndeCent > 0) {
      [gewaehlt, zugerechnet, nachVerzicht] = [{ cent: 0, hinweise: [] }, null, true];
    }
    hinweise.push(...gewaehlt.hinweise);
    const letzter = plan.zeilen.at(-1);
    if (ueberHaelfte && d.zahlungen && letzter && (d.rueckzahlung.ende !== null || d.rueckzahlung.art !== "endfaellig") && letzter.faellig < stichtag && letzter.zahlbarBis < heute && j.zinsenOffenEndeCent > 0 && j.kapitalEndeCent > 0) {
      hinweise.push("Offen: Nach dem letzten vereinbarten Zahlungstag laufen Zinsen weiter, für die kein Tag der Fälligkeit vereinbart ist. Das Programm zählt sie erst bei der Zahlung. Bitte klären.");
    }
  }
  const steuer = besteuere(d, wissen, zugerechnet, j.zinsenEntstandenCent, nachVerzicht);

  let unterschied: Cent | null = null;
  if (d.gesellschaft && d.vergleichszins) {
    const zum = (satz: Prozent): Cent => zinsenBis(d, bewegungen, stichtag, satz) - zinsenBis(d, bewegungen, tag(jahr - 1, 12, 31), satz);
    const mehr = zum(d.vergleichszins.satz) - zum(d.zinssatz);
    unterschied = d.fall === "an-gesellschaft" ? -mehr : mehr;
  }
  const warnungen = warne(d, wissen, rueckstand, unterschied);
  const zinsvorteil = d.fall === "familie" ? berechneZinsvorteil(d, plan, wissen) : null;

  hinweise.push(...vorsorge(d));
  if (d.zahlungen && heute < stichtag) hinweise.push("Die Werte zum Jahresende gelten, wenn bis dahin nichts weiter gezahlt wird.");
  if (!d.zahlungen) hinweise.push("Es sind keine Zahlungen eingetragen. Alle Zahlen folgen dem Plan. Für die Steuer zählt, was wirklich gezahlt wurde.");
  if (d.auszahlungen.length > 1 && d.rueckzahlung.art !== "endfaellig" && plan.berechnet) hinweise.push("Die Rate ist so gerechnet, dass alle Auszahlungen zusammen bis zum Ende zurückgezahlt sind.");
  if (steuer.weg === "abgeltungsteuer" && steuer.zinsenCent !== null && steuer.zinsenCent > 0) hinweise.push(`Von der Steuer geht noch der Sparer-Pauschbetrag ab, soweit er nicht bei Banken verbraucht ist: ${alsText(wissen.wert("sparerPauschbetrag"))} Zinsen und andere Kapitalerträge je Person und Jahr sind frei. Kirchensteuer kommt dazu, wenn du in der Kirche bist.`);
  if (d.beherrschung === "unklar") hinweise.push("Beherrschen heißt: Einer hat im Wesentlichen keine eigene Entscheidung mehr, wirtschaftlich oder persönlich. Beispiel des Bundesfinanzministeriums: Der Ehepartner ohne eigenes Geld bekommt den ganzen Kaufpreis einer Wohnung geliehen (BMF-Schreiben vom 14.05.2025, Rz. 136).");
  if (d.fall === "an-gesellschaft" && d.zinssatz === 0) hinweise.push("Ein zinsloses Darlehen an die eigene Gesellschaft ist keine Einlage und keine verdeckte Gewinnausschüttung (H 8.9 KStH). Die Gesellschaft muss es in der Steuerbilanz nicht abzinsen (§ 6 Abs. 1 Nr. 3 EStG).");
  if (d.fall === "an-gesellschaft" && g && (g.anteil < 100 * EIN_PROZENT || g.person === "nahestehende-person") && (d.zinssatz === 0 || (d.vergleichszins && d.vergleichszins.satz > d.zinssatz))) hinweise.push("Offen: Von fehlenden oder niedrigen Zinsen profitieren auch andere Gesellschafter. Ob das eine Schenkung an sie ist (§ 7 Abs. 8 ErbStG), bitte klären.");
  if (g?.person === "gesellschafter" && g.geschaeftsfuehrer) hinweise.push(SELBSTVERTRAG);
  for (const z of plan.zeilen.filter((x) => x.landesfeiertag && jahrVon(x.zahlbarBis) === jahr)) hinweise.push(`Der ${tagAlsText(z.zahlbarBis)} ist in manchen Bundesländern ein Feiertag (${z.landesfeiertag}). Zahl trotzdem bis zu diesem Tag.`);

  // So viel weniger Zinsen wären es, wenn sie nur bis zur Zahlung liefen.
  const bisTermin = d.zahlungen ? j.zinsenEntstandenCent - jahreswerte(d, [...d.zahlungen.map((z) => ({ ...z, zinstag: letzterZinstag(d, z.datum) })), ...verzicht], jahr).zinsenEntstandenCent : 0;
  if (bisTermin > 0) hinweise.push(`Gezahlt wurde wenige Tage vor dem Termin, mit den Zinsen bis zum Termin. Das Programm rechnet sie deshalb bis zum Termin. Bis zum Tag der Zahlung wären es für ${jahr} ${alsText(bisTermin)} weniger.`);

  const passt = bisTermin === 0 && d.verzicht === null && g !== null && d.zahlungen !== null && (g.person === "gesellschafter" && g.anteil === 100 * EIN_PROZENT) && (d.fall === "an-gesellschaft" || d.zinssatz > 0);
  if (g && !passt) hinweise.push(`Werte für die Holdingdatei gibt es hier nicht: ${d.verzicht ? "Den Verzicht auf ein Darlehen an die Holding selbst kann der Befehl „holding“ nicht." : d.zahlungen === null ? "Dafür müssen die echten Zahlungen eingetragen sein." : g.person !== "gesellschafter" || g.anteil !== 100 * EIN_PROZENT ? "Das Programm nennt sie nur, wenn ein Gesellschafter alle Anteile hält. Sonst trag das Darlehen selbst ein, mit „gesellschafter“." : bisTermin > 0 ? "Der Befehl „holding“ rechnet Zinsen nur bis zum Tag der Zahlung. Hier gehen sie bis zum Termin." : "Der Befehl „holding“ bricht bei einem zinslosen Darlehen an den Gesellschafter ab."}`);
  if (passt) hinweise.push("In die Holdingdatei gehört noch „marktueblich“. Das Programm setzt es nicht, weil es den Zins nicht beurteilt. Trag true nur ein, wenn deine Belege das zeigen.");
  if (d.fall === "von-gesellschaft") hinweise.push("Für die Abschlussdatei (Befehl „gmbh“) gibt es keine Werte: Dort brechen vergebene Darlehen ab.");
  if (d.verzicht) {
    hinweise.push(`Verzicht am ${tagAlsText(d.verzicht.datum)} über ${alsText(d.verzicht.betrag)}: Der Plan zeigt das Darlehen, wie es vereinbart war. Die Werte für ${jahr} rechnen mit dem Verzicht. Was er für die Steuer bedeutet, zeigt der Befehl „darlehenskrise“.`);
    if (jahrVon(d.verzicht.datum) <= jahr && j.zinsenOffenEndeCent > 0) hinweise.push(`${alsText(j.zinsenOffenEndeCent)} Zinsen sind noch offen. Der Verzicht hier betrifft nur das Darlehen. Verzichtet der Gesellschafter auch auf die Zinsen, rechnet das „darlehenskrise“ mit „zinsverzicht“, und die Werte hier stimmen nicht mehr.`);
  }
  const imJahr = (t: Tag): boolean => jahrVon(t) === jahr;
  const mitVerzicht = d.verzicht && imJahr(d.verzicht.datum) ? {
    bewegungen: [
      ...d.auszahlungen.map((a) => ({ datum: a.datum, cent: a.betrag })), ...(d.zahlungen ?? []).map((z) => ({ datum: z.datum, cent: -z.tilgung })),
    ].filter((b) => imJahr(b.datum) && b.cent !== 0).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)).map((b) => ({ datum: b.datum, betrag: alsEingabe(b.cent) })),
    verzicht: {
      datum: d.verzicht.datum, betrag: alsEingabe(d.verzicht.betrag), werthaltig: alsEingabe(d.verzicht.werthaltig), ...(d.verzicht.werthaltig > 0 ? { kapitalruecklage: true } : {}), besserungsschein: d.verzicht.besserungsschein,
      ...(d.verzicht.beleg === null ? {} : { beleg: d.verzicht.beleg }),
    },
  } : {};
  const abschlussdatei = d.fall !== "an-gesellschaft" || !g || d.zahlungen === null ? null : {
    darlehen: { name: d.name, art: "gesellschafter", vorjahr: alsEingabe(j.kapitalAnfangCent), jahresende: alsEingabe(j.kapitalEndeCent), zinsen: alsEingabe(j.zinsenEntstandenCent), /* Grenze der E-Bilanz-Taxonomie. Ohne Zinsen kennt die Abschlussdatei das Feld nicht */ ...(j.zinsenEntstandenCent > 0 ? { ueber25Prozent: g.anteil > 25 * EIN_PROZENT } : {}), ...mitVerzicht },
    zinsaufwandCent: j.zinsenEntstandenCent, davonOffenCent: Math.min(j.zinsenOffenEndeCent, j.zinsenEntstandenCent),
  };

  return {
    art: "darlehen", jahr, fall: d.fall, fallText: DARLEHENSFAELLE[d.fall], name: d.name, geber: d.geber, nehmer: d.nehmer, zinssatz: prozentText(d.zinssatz),
    auszahlungenCent: summe(d.auszahlungen.map((a) => a.betrag)), plan, nurPlan: d.zahlungen === null, jahreswerte: j, planjahre, rueckstaende: rueckstand,
    steuer, zinsvorteil, fremdvergleich: vergleiche(d, plan, rueckstand), warnungen, holdingdatei: passt ? fuerHolding(d, j) : null, abschlussdatei,
    hinweise: [...new Set(hinweise)], quellen: Object.entries(wissen.datei.quellen).filter(([q]) => !OHNE_QUELLEN[d.fall].includes(q)).map(([, q]) => q), nichtUnterstuetzt: DARLEHEN_NICHT_UNTERSTUETZT,
  };
}
