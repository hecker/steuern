import { type Tag, jahrVon, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { stichtag } from "../fahrzeug/monate.ts";
import { type Cent, alsEingabe, alsText } from "../gemeinsam/geld.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { DARLEHENSKRISE_NICHT_UNTERSTUETZT, type Darlehenskrise, type Krisenereignis } from "./format.ts";
import { leseDarlehenskrise } from "./lesen.ts";

/**
 * einlage: erhöht die Anschaffungskosten der Anteile. paragraf17: Darlehensverlust, auch nachträgliche Anschaffungskosten.
 * zufluss: Zinsen, die als gezahlt gelten und zu versteuern sind. offen: wie der Betrag zählt, ist nicht belegt. paragraf20: Verlust bei den Kapitalerträgen. abziehbar, nicht-abziehbar: nur Holding. zaehlt-nicht: Darlehen von vor 2009 oder Zinsen, die nie versteuert wurden
 */
export type Krisenteil = "zufluss" | "einlage" | "paragraf17" | "paragraf20" | "abziehbar" | "nicht-abziehbar" | "zaehlt-nicht" | "offen";

export interface Krisenposten {
  teil: Krisenteil;
  betragCent: Cent;
  text: string;
  /** Jahr, in dem der Betrag zählt. null beim Verzicht: erst beim Verkauf der Anteile oder bei der Auflösung. null beim Ausfall: noch zu klären */
  jahr: number | null;
}

export interface Krisenbuchung { soll: string; haben: string; betragCent: Cent; text: string }

export interface Firmenfolge {
  /** unveraendert: kein Gewinn, die Schuld bleibt. spanne: ohne Wert des Darlehens nur die Grenzen. offen: kein Ergebnis */
  stand: "gerechnet" | "spanne" | "unveraendert" | "offen";
  text: string;
  /** Steuerlicher Gewinn. Bei „spanne“ höchstens so viel */
  gewinnCent: Cent | null;
  /** Werthaltiger Teil: kein Gewinn, Zugang zum steuerlichen Einlagekonto */
  einlageCent: Cent | null;
  /** So viel steht in der Handelsbilanz anders als in der Steuerbilanz */
  nurSteuerbilanz: boolean;
  buchungen: Krisenbuchung[];
}

export interface Geberfolge {
  /** noch-nicht: Der Verlust zählt noch nicht */
  stand: "gerechnet" | "noch-nicht" | "offen";
  text: string;
  posten: Krisenposten[];
}

export interface Besserungsfolge {
  datum: Tag;
  geplant: boolean;
  /** Aufwand der Gesellschaft, so hoch wie der frühere Gewinn */
  aufwandCent: Cent;
  /** So viel sinken Kapitalrücklage und Einlagekonto */
  einlageZurueckCent: Cent;
  /** Kapitalerträge des Geldgebers, so hoch wie der frühere Verlust */
  ertragGeldgeberCent: Cent;
}

export interface Krisenergebnis {
  art: "darlehenskrise";
  /** Steht in jeder Ausgabe ganz oben. */
  insolvenz: string[];
  jahr: number;
  gesellschaft: string;
  darlehen: string;
  geldgeber: string;
  ereignis: Krisenereignis;
  datum: Tag;
  geplant: boolean;
  betragCent: Cent;
  firma: Firmenfolge;
  geber: Geberfolge;
  besserung: Besserungsfolge | null;
  /** Abschnitt für den Jahresabschluss. null: geht nicht, der Grund steht in `uebernahmeText` */
  uebernahme: { datei: "abschlussdatei" | "holdingdatei"; werte: Record<string, unknown> } | null;
  uebernahmeText: string;
  offeneRechtsfragen: string[];
  hinweise: string[];
  quellen: Quelle[];
  nichtUnterstuetzt: readonly string[];
}

const BERATUNG = "Bitte an eine Steuerberatung wenden.";

export function insolvenzhinweis(w: Wissen): string[] {
  return [
    "Kann die Firma Rechnungen nicht mehr bezahlen, oder hat sie mehr Schulden als Vermögen? Dann hol dir sofort rechtlichen Rat, bevor du irgendetwas unterschreibst oder zurückzahlst.",
    `Die Geschäftsführung muss den Insolvenzantrag ohne Zögern stellen: spätestens ${w.wert("antragZahlungsunfaehig")} Wochen, nachdem die Firma zahlungsunfähig ist, und spätestens ${w.wert("antragUeberschuldet")} Wochen, nachdem sie überschuldet ist (§ 15a InsO). Das sind Höchstfristen. Wer zu spät ist, kann sich strafbar machen.`,
    "Ab diesem Zeitpunkt darf die Firma fast nichts mehr bezahlen. Wer es trotzdem tut, haftet oft mit dem eigenen Geld (§ 15b InsO).",
    `Überschuldet heißt: Das Vermögen deckt die Schulden nicht, und es ist nicht überwiegend wahrscheinlich, dass die Firma die nächsten ${w.wert("fortfuehrung")} Monate übersteht (§ 19 InsO). Ein Rangrücktritt hilft dagegen nur, wenn das Darlehen hinter alle Forderungen nach § 39 Abs. 1 Nr. 1 bis 5 InsO zurücktritt. Ob er oder ein Verzicht reicht, prüft eine Anwältin oder ein Anwalt für Insolvenzrecht.`,
    "Das Programm stellt nie fest, dass keine Insolvenz vorliegt.",
  ];
}

const GEWINN = "Alte Verluste können den Gewinn mindern, aber nicht immer ganz. Das rechnet der Jahresabschluss.";

function firma(d: Darlehenskrise): Firmenfolge {
  const e = d.ereignis;
  const leer = { gewinnCent: null, einlageCent: null, nurSteuerbilanz: false, buchungen: [] };
  if (e.art === "ausfall") return { ...leer, stand: "unveraendert", text: "Ein Ausfall beim Geldgeber ändert bei der Gesellschaft nichts. Die Schuld bleibt in der Bilanz, solange niemand verzichtet." };
  if (e.art === "rangruecktritt" && e.zahltAus === "unklar") {
    return { ...leer, stand: "offen", text: `Ohne den genauen Wortlaut gibt es kein Ergebnis. Im ungünstigsten Fall sind bis zu ${alsText(d.betrag)} sofort Gewinn. Lass klären, woraus die Gesellschaft nach dem Text zurückzahlen muss.` };
  }
  if (e.art === "rangruecktritt" && e.zahltAus !== "nur-gewinne-oder-ueberschuesse") {
    return {
      ...leer, stand: "unveraendert", gewinnCent: 0, einlageCent: 0,
      text: e.zahltAus === "auch-freies-vermoegen"
        ? "Die Schuld bleibt in der Steuerbilanz, es entsteht kein Gewinn. Der Grund: Die Gesellschaft muss auch aus sonstigem freien Vermögen zahlen (BMF vom 08.09.2006, Rn. 6)."
        : "Die Schuld bleibt in der Steuerbilanz, es entsteht kein Gewinn. Der Grund: Nur der Rang hat sich geändert, die Zahlung hängt nicht von Gewinnen ab (BMF vom 08.09.2006, Rn. 7 und 8).",
    };
  }
  if (e.art === "zinsverzicht" && e.vorEntstehung) {
    return {
      ...leer, stand: "unveraendert", gewinnCent: 0, einlageCent: 0,
      text: `${e.bis === null ? `Ab dem ${tagAlsText(e.von)}` : `Vom ${tagAlsText(e.von)} bis zum ${tagAlsText(e.bis)}`} entstehen keine Zinsen. Die Gesellschaft hat dafür keinen Aufwand, keinen Gewinn und keine Einlage: Dass ein Darlehen nichts kostet, ist kein Gut, das man einlegen kann (H 8.9 KStH „Nutzungsvorteile“, BFH, Urteil vom 24.05.1984, I R 166/78). Der Gewinn ist höher, weil die Zinsen fehlen.`,
    };
  }
  const { werthaltig } = e;
  const zins = e.art === "zinsverzicht";
  const rang = e.art === "rangruecktritt";
  const warum = rang ? "Die Schuld verschwindet aus der Steuerbilanz, weil die Gesellschaft nur noch aus Gewinnen oder Überschüssen zahlen muss, auch aus einem Überschuss bei der Auflösung (§ 5 Abs. 2a EStG, BMF vom 08.09.2006, Rn. 6). In der Handelsbilanz bleibt sie in der Regel stehen." : zins ? "Die Zinsen waren schon entstanden, die Schuld dafür ist jetzt weg. Sie bleiben Betriebsausgaben." : "Die Schuld ist weg.";
  if (werthaltig === null) {
    return { ...leer, stand: "spanne", gewinnCent: d.betrag, nurSteuerbilanz: rang, text: `${warum} Ohne den Wert ${zins ? "der Zinsforderung" : "des Darlehens"} an diesem Tag ist der Gewinn nicht bestimmbar: Er liegt zwischen 0,00 € und ${alsText(d.betrag)}. ${GEWINN}` };
  }
  const gewinnCent = d.betrag - werthaltig;
  const ruecklage = !rang && e.kapitalruecklage ? werthaltig : 0;
  return {
    stand: "gerechnet", gewinnCent, einlageCent: werthaltig, nurSteuerbilanz: rang || ruecklage !== werthaltig,
    text: `${warum} Was ${zins ? "die Forderung auf Zinsen" : "das Darlehen"} noch wert war, ist eine Einlage und kein Gewinn. Der Rest ist Gewinn. ${GEWINN}${!rang && ruecklage !== werthaltig ? " In der Handelsbilanz ist hier alles Ertrag, weil die Einlage nicht in die Kapitalrücklage geht. Für die Steuer wird der werthaltige Teil wieder abgezogen (§ 8 Abs. 3 Satz 3 KStG)." : ""}`,
    buchungen: rang ? [] : [
      { soll: zins ? "2200" : "2300", haben: "2010", betragCent: ruecklage, text: "Verzicht, werthaltiger Teil in die Kapitalrücklage" },
      { soll: zins ? "2200" : "2300", haben: "4130", betragCent: d.betrag - ruecklage, text: "Verzicht, Rest als Ertrag" },
    ].filter((b) => b.betragCent !== 0),
  };
}

export const ENDGUELTIG: readonly string[] = ["mangels-masse-abgelehnt", "masseunzulaenglich", "beendet-ohne-rueckzahlung"];

/** So viel war der Betrag wert, als die Krise kam. Nur dieser Teil gehört zu § 17 EStG (BMF vom 07.06.2022, Rn. 11 bis 18). */
function wertBeiKrise(d: Darlehenskrise, jetzt: Cent): Cent {
  if (!d.krise || d.krise.art === "keine") return jetzt;
  return d.krise.art === "stehen-gelassen" ? d.krise.wert ?? 0 : d.betrag;
}

function privat(d: Darlehenskrise, jetzt: Cent, w: Wissen): Geberfolge {
  const g = d.geldgeber;
  const jahr = jahrVon(d.datum);
  if (g.art !== "holding" && g.mittelbar) {
    return {
      stand: "offen", posten: [],
      text: `Ohne Betrag bleiben hier Einlage und Verlust des Geldgebers. Der Grund: Er hat oder hatte Anteile über eine andere Firma, z. B. seine Holding. Solche Anteile zählen bei der Grenze von ${w.wert("wesentlicheBeteiligung")} % mit (§ 17 Abs. 1 Satz 1 EStG). Ob der Verlust dann zu § 17 oder § 20 EStG gehört und welche Anteile er teurer macht, ist nicht amtlich belegt. Für die Steuerberatung brauchst du alle Anteile der letzten fünf Jahre, direkt und über Firmen, den Beginn der Krise und was das Darlehen damals wert war.${d.ereignis.art === "verzicht" ? " Das Ergebnis der Gesellschaft oben gilt trotzdem." : ""}`,
    };
  }
  if (d.krise?.art === "unklar") {
    return { stand: "offen", posten: [], text: "Ab 1 % Anteil kommt es darauf an, wie das Darlehen zur Krise der Gesellschaft steht. Ohne diese Angabe gibt es hier keinen Betrag. Kläre: Wann begann die Krise, was war das Darlehen damals noch wert, und was war vorher vereinbart?" };
  }
  if (g.art === "nahestehende-person" && g.zinslos) {
    return { stand: "offen", posten: [], text: "Ein zinsloses Darlehen von jemandem, der selbst keine Anteile hat: Der Verlust zählt nur, wenn mit dem Darlehen Geld verdient werden sollte. Ob das hier so ist, ist nicht amtlich belegt. Deshalb steht hier kein Betrag." };
  }
  const beiKrise = wertBeiKrise(d, jetzt);
  const alt = d.gewaehrtAm < stichtag(w, "ersterTagAbgeltung");
  const gesellschafter = g.art === "gesellschafter";
  const grund = d.ereignis.art === "ausfall" ? d.ereignis.grund : null;
  const beendet = grund === "beendet-ohne-rueckzahlung";
  const rest = d.betrag - beiKrise;
  const posten: Krisenposten[] = [
    ...(gesellschafter ? [{
      teil: "einlage" as const, betragCent: jetzt, jahr: null,
      text: d.krise ? "Einlage: erhöht die Anschaffungskosten der Anteile (§ 17 Abs. 2a Satz 3 Nr. 1 EStG)" : "Einlage: erhöht die Anschaffungskosten der Anteile (BMF vom 14.05.2025, Rn. 61)",
    }] : [{ teil: "offen" as const, betragCent: jetzt, jahr: null, text: "Werthaltiger Teil: Wie er zählt, ist offen" }]),
    { teil: "paragraf17", betragCent: beiKrise - jetzt, jahr: beendet ? jahr : null, text: "Darlehensverlust: erhöht die Anschaffungskosten der Anteile (§ 17 Abs. 2a Satz 3 Nr. 2 EStG)" },
    alt
      ? { teil: "zaehlt-nicht", betragCent: rest, jahr, text: "Verlust, der bei der Steuer nicht zählt: Das Darlehen ist von vor 2009 (BMF vom 07.06.2022, Rn. 26)" }
      : { teil: "paragraf20", betragCent: rest, jahr, text: "Verlust bei den Kapitalerträgen (§ 20 Abs. 2 Satz 1 Nr. 7 EStG)" },
  ];
  const sichtbar = posten.filter((p) => p.betragCent !== 0);
  const hat = (...teile: Krisenteil[]): boolean => sichtbar.some((p) => teile.includes(p.teil));
  const zuParagraf17 = [
    ...(hat("einlage", "paragraf17") && grund === null ? ["Was die Anschaffungskosten erhöht, zählt erst, wenn du die Anteile verkaufst oder die Gesellschaft aufgelöst ist. Heb die Unterlagen so lange auf."] : []),
    ...(hat("paragraf17") && beendet ? [`Der Teil nach § 17 EStG zählt ${jahr}, im Jahr des Endes. Stand der Verlust schon früher fest, kann ein früheres Jahr richtig sein (H 17 Abs. 7 EStH). Lass das prüfen.`] : []),
    ...(hat("paragraf17") && grund !== null && !beendet ? [`Die Gesellschaft ist meist schon aufgelöst (§ 60 Abs. 1 Nr. 4 und 5 GmbHG). Der Teil nach § 17 EStG kann schon für ${jahr} zählen, wenn der Verlust feststeht (H 17 Abs. 7 EStH). Warte nicht, lass das Jahr jetzt klären.`] : []),
    ...(d.krise && hat("einlage", "paragraf17") ? [`Von den Beträgen nach § 17 EStG zählen nur ${w.wert("teilParagraf17")} %, mit dem persönlichen Steuersatz (§ 3c Abs. 2 EStG).`] : []),
  ];
  // Je Vorschrift ein Absatz, sonst ist der Text kaum zu lesen.
  const absaetze = [hat("paragraf20") ? verlustParagraf20(w, gesellschafter) : "", zuParagraf17.join(" ")];
  return { stand: "gerechnet", posten: sichtbar, text: absaetze.filter((a) => a !== "").join("\n\n") };
}

/** Wogegen ein Verlust nach § 20 EStG zählt */
export function verlustParagraf20(w: Wissen, eigeneAnteile: boolean): string {
  const satz = w.wert("eigenerSteuersatz");
  const zinsen = eigeneAnteile
    ? `Zinsen von einer GmbH, an der du mindestens ${satz} % hältst, haben meist den persönlichen Steuersatz und zählen dann nicht dazu.`
    : `Zinsen von dieser Gesellschaft können den persönlichen Steuersatz haben, wenn dir jemand nahesteht, der mindestens ${satz} % ihrer Anteile hält (§ 32d Abs. 2 Nr. 1 Buchst. b EStG). Dann zählen sie nicht dazu.`;
  return `Der Verlust bei den Kapitalerträgen mindert nur Kapitalerträge mit dem festen Steuersatz, nicht Gehalt oder Miete. ${zinsen} Ausnahme: Du beantragst die Günstigerprüfung und gibst alle Kapitalerträge an (BMF vom 14.05.2025, Rn. 119a und 135). Was übrig bleibt, geht in die nächsten Jahre (§ 20 Abs. 6 EStG). Eine Bank kennt den Verlust nicht, er gehört in die Steuererklärung.`;
}

/** Verzicht auf Zinsen: Vor der Entstehung passiert nichts. Danach gilt der werthaltige Teil als gezahlt und wieder eingelegt (H 8.9 KStH). */
function zinsgeber(d: Darlehenskrise, e: Extract<Darlehenskrise["ereignis"], { art: "zinsverzicht" }>, w: Wissen): Geberfolge {
  const g = d.geldgeber;
  const jahr = jahrVon(d.datum);
  if (e.vorEntstehung) return { stand: "gerechnet", posten: [], text: "Für diese Zeit entstehen keine Zinsen. Der Geldgeber hat keinen Ertrag und keinen Verlust, und seine Anteile werden nicht teurer. Das gilt nur, wenn der Verzicht nachweisbar vorher vereinbart war." };
  if (e.werthaltig === null) return { stand: "offen", posten: [], text: "Ohne den Wert der Zinsforderung am Tag des Verzichts lässt sich nicht sagen, welcher Teil als gezahlt gilt." };
  const rest = d.betrag - e.werthaltig;
  const sichtbar = (posten: Krisenposten[]): Krisenposten[] => posten.filter((p) => p.betragCent !== 0);
  if (g.art === "holding") {
    const sicher = g.gegenbeweis === null || g.gegenbeweis === "ja";
    return {
      stand: rest === 0 || sicher ? "gerechnet" : "offen",
      posten: sichtbar([
        { teil: "einlage", betragCent: e.werthaltig, jahr, text: "Einlage: erhöht den Buchwert der Beteiligung" },
        { teil: sicher ? "abziehbar" : "offen", betragCent: rest, jahr, text: sicher ? "Verlust: mindert Körperschaftsteuer und Gewerbesteuer" : "Verlust: Ob er die Steuer mindert, ist offen" },
      ]),
      text: `Die Zinsen waren bei der Holding schon Ertrag.${rest === 0 || sicher ? "" : ` Ob das Abzugsverbot über ${w.wert("abzugsverbot")} % Anteil (§ 8b Abs. 3 Satz 4 KStG) auch für offene Zinsen gilt, haben wir nicht amtlich belegt.`}`,
    };
  }
  if (g.art !== "gesellschafter" || g.mittelbar) {
    return { stand: "offen", posten: [], text: "Ohne Betrag bleibt hier, was beim Geldgeber zählt. Der Grund: Er hat keine eigenen Anteile, oder er hat auch Anteile über eine andere Firma. Wem die Zinsen dann als zugeflossen gelten und wessen Anteile teurer werden, haben wir nicht amtlich belegt. Das Ergebnis der Gesellschaft oben gilt trotzdem." };
  }
  return {
    stand: "gerechnet",
    posten: sichtbar([
      { teil: "zufluss", betragCent: e.werthaltig, jahr, text: "Kapitalertrag: gilt als gezahlt, obwohl kein Geld kommt (§ 20 Abs. 1 Nr. 7 EStG, H 8.9 KStH)" },
      { teil: "einlage", betragCent: e.werthaltig, jahr: null, text: "Einlage in gleicher Höhe: erhöht die Anschaffungskosten der Anteile" },
      { teil: "zaehlt-nicht", betragCent: rest, jahr, text: "Zinsen, die nie versteuert wurden: kein Ertrag und kein Verlust (BMF vom 14.05.2025, Rn. 60)" },
    ]),
    text: e.werthaltig === 0 ? "Die Zinsen waren nichts mehr wert. Es gibt nichts zu versteuern und nichts abzuziehen."
      : `Der werthaltige Teil gehört in die Steuererklärung ${jahr}. Hältst du mindestens ${w.wert("eigenerSteuersatz")} % der Anteile, gilt meist dein persönlicher Steuersatz, sonst der feste (§ 32d EStG). Was die Anschaffungskosten erhöht, zählt erst, wenn du die Anteile verkaufst oder die Gesellschaft aufgelöst ist.`,
  };
}

function holding(d: Darlehenskrise, jetzt: Cent, w: Wissen): Geberfolge {
  const g = d.geldgeber;
  if (g.art !== "holding") throw new SteuernFehler("Interner Fehler: kein Darlehen der Holding.");
  const verlust = d.betrag - jetzt;
  const grenze = w.wert("abzugsverbot");
  const jahr = jahrVon(d.datum);
  const streng = g.gegenbeweis !== null;
  const abziehbar = !streng || g.gegenbeweis === "ja";
  const posten: Krisenposten[] = [
    { teil: "einlage", betragCent: jetzt, jahr, text: "Einlage: erhöht den Buchwert der Beteiligung" },
    { teil: abziehbar ? "abziehbar" : "nicht-abziehbar", betragCent: verlust, jahr, text: abziehbar ? "Verlust: mindert Körperschaftsteuer und Gewerbesteuer" : "Verlust: mindert nur das Jahresergebnis, nicht die Steuer (§ 8b Abs. 3 Satz 4 KStG)" },
  ];
  const grund = !streng ? `Die Holding ist und war mit höchstens ${grenze} % beteiligt. Das Abzugsverbot gilt für sie nicht.`
    : g.gegenbeweis === "ja" ? "Abziehbar ist der Verlust nur, weil du nachweisen kannst: Auch ein Fremder hätte das Darlehen so gegeben oder noch nicht zurückverlangt. Dabei zählen nur Sicherheiten der Gesellschaft selbst (§ 8b Abs. 3 Satz 7 KStG)."
    : `Die Holding ${g.nahestehend ? `steht jemandem nahe, der mit mehr als ${grenze} % beteiligt ist oder war` : `ist oder war mit mehr als ${grenze} % beteiligt`}. Dann ist der Verlust nicht abziehbar, außer ein Fremder hätte das Darlehen nachweislich auch so gegeben oder noch nicht zurückverlangt (§ 8b Abs. 3 Satz 4 bis 7 KStG).`;
  return { stand: "gerechnet", posten: posten.filter((p) => p.betragCent !== 0), text: grund };
}

/** Warum ein Ausfall noch nicht zählt */
export const nochNicht = (grund: string): string => grund === "insolvenz-eroeffnet"
  ? "Der Verlust zählt noch nicht. Dass ein Insolvenzverfahren eröffnet ist, reicht in der Regel nicht. Er zählt, wenn feststeht, dass nichts mehr kommt, z. B. wenn dem Insolvenzgericht angezeigt ist, dass das Geld nicht für alle Kosten reicht (§ 208 InsO), oder das Verfahren endet."
  : "Der Verlust zählt noch nicht. Dass die Gesellschaft nicht zahlt, reicht nicht. Es muss feststehen, dass nichts mehr kommt.";

export function geber(d: Darlehenskrise, w: Wissen): Geberfolge {
  const e = d.ereignis;
  if (e.art === "rangruecktritt") {
    const weg = e.zahltAus === "nur-gewinne-oder-ueberschuesse";
    return {
      stand: weg ? "offen" : "noch-nicht", posten: [],
      text: `Der Geldgeber hat seine Forderung noch. Ein Rangrücktritt allein ist kein Ausfall und kein Verlust.${weg ? " Ob die Einlage schon jetzt seine Anschaffungskosten erhöht, lass klären. Das Programm nennt dafür keinen Betrag." : ""}`,
    };
  }
  if (e.art === "zinsverzicht") return zinsgeber(d, e, w);
  if (e.art === "ausfall" && !ENDGUELTIG.includes(e.grund)) return { stand: "noch-nicht", posten: [], text: nochNicht(e.grund) };
  if (e.art === "verzicht" && e.werthaltig === null) return { stand: "offen", posten: [], text: "Ohne den Wert des Darlehens am Tag des Verzichts lässt sich nicht sagen, was Einlage und was Verlust ist." };
  const jetzt = e.art === "verzicht" ? e.werthaltig ?? 0 : 0;
  return d.geldgeber.art === "holding" ? holding(d, jetzt, w) : privat(d, jetzt, w);
}

/** Die Besserung macht den Verzicht rückgängig (BMF vom 14.05.2025, Rn. 62, H 8.9 KStH). */
function besserung(d: Darlehenskrise, f: Firmenfolge, g: Geberfolge, heute: Tag): Besserungsfolge | null {
  const e = d.ereignis;
  if (e.art !== "verzicht" || e.besserungAm === null) return null;
  const nicht = (grund: string): never => { throw new SteuernFehler(`Nicht unterstützt: Die Besserung ist eingetragen, und ${grund}. ${BERATUNG}`); };
  if (e.werthaltig === null) nicht("der Wert des Darlehens beim Verzicht fehlt");
  if (e.werthaltig !== 0 && !e.kapitalruecklage) nicht("der werthaltige Teil stand nicht in der Kapitalrücklage");
  if (d.geldgeber.art !== "gesellschafter") nicht("der Geldgeber ist nicht selbst Gesellschafter als Privatperson");
  if (g.stand !== "gerechnet") nicht("beim Geldgeber ist noch etwas offen");
  if (g.posten.some((p) => p.teil === "paragraf17" || p.teil === "zaehlt-nicht")) nicht("ein Teil des Verlusts gehört zu § 17 EStG oder zählte nicht. Wie er dann rückgängig gemacht wird, ist nicht amtlich belegt");
  return { datum: e.besserungAm, geplant: e.besserungAm > heute, aufwandCent: f.gewinnCent ?? 0, einlageZurueckCent: f.einlageCent ?? 0, ertragGeldgeberCent: g.posten.find((p) => p.teil === "paragraf20")?.betragCent ?? 0 };
}

export const prozentEingabe = (p: number): string => String(p / EIN_PROZENT).replace(".", ",");

function zinsuebernahme(d: Darlehenskrise, e: Extract<Darlehenskrise["ereignis"], { art: "zinsverzicht" }>): Pick<Krisenergebnis, "uebernahme" | "uebernahmeText"> {
  const nicht = (uebernahmeText: string) => ({ uebernahme: null, uebernahmeText });
  const holding = d.geldgeber.art === "holding" ? d.geldgeber : null;
  const grund = { datum: d.datum, text: `Zinsverzicht ${d.darlehen}` };
  if (e.vorEntstehung) {
    const firma = "Für den Jahresabschluss der Gesellschaft: Buch für diese Zeit keine Zinsen. Im Feld „zinsen“ beim Darlehen steht nur, was vorher entstanden ist.";
    if (!holding) return nicht(firma);
    return {
      uebernahme: { datei: "holdingdatei", werte: { art: "zinspause", ...grund, darlehen: d.darlehen, von: e.von, bis: e.bis } },
      uebernahmeText: `Für den Jahresabschluss der Holding: diesen Eintrag unter „vorgaenge“ in die Holdingdatei ${jahrVon(d.datum)}. Im nächsten Jahr gehört er mit „datum“ und „von“ "${jahrVon(d.datum) + 1}-01-01" noch einmal hinein, solange der Verzicht gilt. ${firma}`,
    };
  }
  if (e.werthaltig === null) return nicht("Erst mit dem Wert der Zinsforderung kann der Jahresabschluss den Verzicht übernehmen.");
  const werte = { betrag: alsEingabe(d.betrag), werthaltig: alsEingabe(e.werthaltig) };
  if (holding) {
    if (holding.gegenbeweis !== null && e.werthaltig < d.betrag) return nicht("Über 25 % Anteil oder mit einer nahestehenden Person ist offen, ob der Verlust aus Zinsen abziehbar ist. Diesen Jahresabschluss der Holding kann das Programm nicht machen.");
    return {
      uebernahme: { datei: "holdingdatei", werte: { art: "zinsverzicht", ...grund, darlehen: d.darlehen, ...werte, beteiligung: d.gesellschaft, hoechsterAnteil: prozentEingabe(holding.hoechsterAnteil), nahestehend: holding.nahestehend } },
      uebernahmeText: "Für den Jahresabschluss der Holding: diesen Eintrag unter „vorgaenge“ in die Holdingdatei. Verzichtet sie am selben Tag auch auf das Darlehen, steht der Eintrag für die Zinsen zuerst. Die andere Seite, der Abschluss der Gesellschaft, braucht den Verzicht auch: in ihrer Abschlussdatei beim Darlehen unter „zinsverzicht“.",
    };
  }
  if (e.werthaltig > 0 && !e.kapitalruecklage) return nicht("Ohne Kapitalrücklage weichen Handelsbilanz und Steuer voneinander ab. Diesen Jahresabschluss kann das Programm nicht machen.");
  return {
    uebernahme: { datei: "abschlussdatei", werte: { zinsverzicht: { datum: d.datum, ...werte, ...(e.werthaltig === 0 ? {} : { kapitalruecklage: true }) } } },
    uebernahmeText: "Für den Jahresabschluss der Gesellschaft: diesen Eintrag in der Abschlussdatei beim Darlehen ergänzen. Die Zinsen selbst bleiben als Kosten in der Buchungsdatei, ohne Zahlungstag.",
  };
}

function uebernahme(d: Darlehenskrise, f: Firmenfolge, g: Geberfolge, geplant: boolean, abzugsverbot: number): Pick<Krisenergebnis, "uebernahme" | "uebernahmeText"> {
  const e = d.ereignis;
  const nicht = (uebernahmeText: string) => ({ uebernahme: null, uebernahmeText });
  if (geplant) return nicht("Noch nicht geschehen. In den Jahresabschluss kommt es erst, wenn es passiert ist.");
  if (e.art === "rangruecktritt") {
    return nicht(f.stand === "unveraendert"
      ? "Im Jahresabschluss ändert sich nichts. Das Darlehen steht dort weiter unter „darlehen“."
      : "Handelsbilanz und Steuerbilanz weichen voneinander ab oder der Wortlaut ist offen. Diesen Jahresabschluss kann das Programm nicht machen. Beantworte dort „andereSteuerwerte“ mit true.");
  }
  if (e.art === "zinsverzicht") return zinsuebernahme(d, e);
  if (d.geldgeber.art === "holding") {
    const h = d.geldgeber;
    if (g.stand !== "gerechnet") return nicht("Solange das nicht feststeht, kann das Programm den Jahresabschluss der Holding nicht machen: Beantworte dort „ausleihungGefaehrdet“ mit true.");
    if (h.nahestehend) return nicht(`Nicht abziehbar wegen einer nahestehenden Person, bei höchstens ${abzugsverbot} % eigenem Anteil: Diesen Fall kann der Jahresabschluss der Holding nicht übernehmen.`);
    const werthaltig = e.art === "verzicht" ? e.werthaltig ?? 0 : 0;
    return {
      uebernahme: {
        datei: "holdingdatei",
        werte: {
          art: "darlehen-verlust", datum: d.datum, text: `${e.art === "verzicht" ? "Verzicht auf" : "Ausfall von"} ${d.darlehen}`, darlehen: d.darlehen, betrag: alsEingabe(d.betrag), anlass: e.art, werthaltig: alsEingabe(werthaltig),
          beteiligung: d.gesellschaft, hoechsterAnteil: prozentEingabe(h.hoechsterAnteil),
          ...(h.gegenbeweis === null ? { nahestehend: false } : { gegenbeweis: h.gegenbeweis === "ja" }),
        },
      },
      uebernahmeText: `Für den Jahresabschluss der Holding: diesen Eintrag unter „vorgaenge“ in die Holdingdatei. Die Namen müssen dort genauso in „darlehen“ und „beteiligungen“ stehen.${d.betrag === d.offenVorher && (h.gegenbeweis !== null || e.art === "verzicht") ? " Sind bis zu diesem Tag noch Zinsen offen, bricht der Jahresabschluss damit ab. Dann brauchst du eine Steuerberatung." : ""}${e.art === "verzicht" ? " Die andere Seite, der Abschluss der Gesellschaft, braucht den Verzicht auch: in ihrer Abschlussdatei beim Darlehen unter „verzicht“." : ""}`,
    };
  }
  if (e.art === "ausfall") return nicht("Im Jahresabschluss der Gesellschaft ändert sich nichts. Der Verlust gehört nur in die Steuererklärung des Geldgebers.");
  if (e.werthaltig === null) return nicht("Erst mit dem Wert des Darlehens kann der Jahresabschluss den Verzicht übernehmen.");
  if (f.nurSteuerbilanz) return nicht("Ohne Kapitalrücklage weichen Handelsbilanz und Steuer voneinander ab. Diesen Jahresabschluss kann das Programm nicht machen.");
  return {
    uebernahme: { datei: "abschlussdatei", werte: { verzicht: { datum: d.datum, betrag: alsEingabe(d.betrag), werthaltig: alsEingabe(e.werthaltig), ...(e.werthaltig === 0 ? {} : { kapitalruecklage: true }), besserungsschein: e.besserungsschein } } },
    uebernahmeText: "Für den Jahresabschluss der Gesellschaft: diesen Eintrag in der Abschlussdatei beim Darlehen ergänzen. „jahresende“ ist dann der Rest nach dem Verzicht.",
  };
}

export function berechneDarlehenskrise(inhalt: string, heute: Tag): Krisenergebnis {
  const d = leseDarlehenskrise(inhalt, heute);
  const jahr = jahrVon(d.datum);
  const w = ladeWissen("darlehenskrise", jahr);
  const e = d.ereignis;
  const g = d.geldgeber;
  const geplant = d.datum > heute;
  const f = firma(d);
  const folge = geber(d, w);
  const besser = besserung(d, f, folge, heute);
  const einlage = (f.einlageCent ?? 0) > 0;
  const ohneWert = e.art !== "ausfall" && f.stand === "spanne";
  return {
    art: "darlehenskrise", insolvenz: insolvenzhinweis(w), jahr, gesellschaft: d.gesellschaft, darlehen: d.darlehen, geldgeber: g.name, ereignis: e.art, datum: d.datum, geplant, betragCent: d.betrag,
    firma: f, geber: folge, besserung: besser, ...uebernahme(d, f, folge, geplant, w.wert("abzugsverbot")),
    offeneRechtsfragen: [
      ...(ohneWert ? [`Was ${e.art === "zinsverzicht" ? "war die Forderung auf Zinsen" : "war das Darlehen"} an diesem Tag noch wert? Dafür braucht es einen Nachweis, z. B. eine Zwischenbilanz und eine Planung. Ohne ihn steht weder der Gewinn der Gesellschaft noch ${e.art === "zinsverzicht" ? "der Kapitalertrag" : "der Verlust"} des Geldgebers fest.`] : []),
      ...(e.art === "rangruecktritt" && f.stand === "gerechnet" && einlage ? ["Die Einlage beim Rangrücktritt gilt nur, wenn er mit den Anteilen zu tun hat, nicht mit einem Geschäft (BFH, Urteil vom 15.04.2015, I R 44/14)."] : []),
      ...(g.art === "nahestehende-person" && einlage ? ["Der werthaltige Teil kommt von jemandem ohne eigene Anteile. Er kann auch eine Schenkung an den Gesellschafter sein."] : []),
      ...(g.art === "holding" && g.gegenbeweis === "unklar" ? ["Kann die Holding nachweisen, dass auch ein Fremder das Darlehen so gegeben oder noch nicht zurückverlangt hätte? Solange das offen ist, rechnet das Programm ohne Abzug."] : []),
    ],
    hinweise: [
      ...(e.art === "zinsverzicht" ? ["Für Zinsen zählt der Tag: Sie entstehen Tag für Tag, auch wenn sie erst später fällig sind. Was bis zum Verzicht entstanden ist, ist schon eine Schuld der Gesellschaft. Ein Verzicht wirkt für die Steuer nicht zurück. Du brauchst einen Beleg mit Datum und Unterschrift."] : []),
      ...(e.art === "verzicht" ? [geplant
        ? `${e.besserungsschein ? "" : "Ein Verzicht ist endgültig. "}Lass den Text vorher prüfen.`
        : `Du brauchst einen Beleg für den Verzicht selbst, mit Datum und Unterschrift. Ist der Jahresabschluss ${jahr} schon fertig, prüf, ob der Verzicht dort richtig steht.`] : []),
      ...(e.art === "rangruecktritt" ? [`Der Wortlaut entscheidet. Schon ein fehlender Halbsatz kann sofort Gewinn auslösen. Lass den Text prüfen${geplant ? ", bevor jemand unterschreibt" : ""}.`] : []),
      ...(einlage ? [`${alsText(f.einlageCent ?? 0)} erhöhen das steuerliche Einlagekonto der Gesellschaft zum 31.12.${jahr} (§ 27 KStG).`] : []),
      ...(e.art === "verzicht" && e.besserungsschein && besser === null ? ["Besserungsschein: Lebt die Schuld später wieder auf, wird der Verzicht umgekehrt: Die Gesellschaft hat Aufwand, das Einlagekonto sinkt, und der frühere Verlust des Geldgebers wird zu einem Kapitalertrag. Im Anhang des Jahresabschlusses gehört die Zusage erwähnt."] : []),
      ...(besser ? [`Ab der Besserung am ${tagAlsText(besser.datum)} steht die Schuld wieder in der Bilanz. Diesen Schritt übernimmt der Jahresabschluss des Programms nicht. Ob die Steuererklärung für ${jahr} geändert werden muss, entscheidet das Finanzamt, wenn die Anteile schon verkauft sind (§ 175 AO).`] : []),
      ...(g.art !== "holding" && (e.art === "verzicht" || e.art === "zinsverzicht") ? ["Gibt es noch andere Gesellschafter, kann der Verzicht sie beschenken (§ 7 Abs. 8 ErbStG). Das prüft das Programm nicht."] : []),
      ...(g.art === "holding" ? ["Prüf auch die Beteiligung selbst: Ist sie weniger wert, muss die Holding sie vielleicht abschreiben."] : []),
      ...(folge.posten.some((p) => p.teil === "einlage" || p.teil === "paragraf17") && g.art !== "holding" ? ["Die Befehle „firmenverkauf“ und „liquidation“ rechnen diese Anschaffungskosten nicht von selbst mit."] : []),
      ...(e.art === "ausfall" ? [`Offene Zinsen rechnet das Programm hier nicht mit.${g.art === "holding" ? "" : " Zinsen, die nie versteuert wurden, sind kein Verlust (BMF vom 14.05.2025, Rn. 60)."}`] : []),
      ...(e.art === "verzicht" ? ["Verzichtet der Geldgeber auch auf Zinsen? Dann braucht es dafür eine zweite Datei mit „zinsverzicht“."] : []),
    ],
    quellen: Object.values(w.datei.quellen),
    nichtUnterstuetzt: DARLEHENSKRISE_NICHT_UNTERSTUETZT,
  };
}
