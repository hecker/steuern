/**
 * Ein neues Projekt: selbstständig, eigene Firma, unter der Holding oder in einer vorhandenen GmbH.
 * Das Ergebnis nennt, was mit diesen Annahmen mehr übrig lässt und warum. Es empfiehlt nichts.
 */
import { type Cent, alsEingabe, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Kippabschnitt, type Kippbereich, kippabschnitte } from "../gemeinsam/kippgrenze.ts";
import { type Quelle, ladeWissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT, type Prozent } from "../holding/format.ts";
import { ugRegelnGelten } from "../holding/steuern.ts";
import { PROJEKT_NICHT_UNTERSTUETZT, type Projektvergleichsdatei, type VorhandeneGmbh } from "./format.ts";
import { leseProjektvergleich } from "./lesen.ts";
import { Person } from "./person.ts";
import { PROJEKTWEGE, type Projektlauf, type Projektwegname, type Projektzahlen, bleibt, laufe } from "./wege.ts";

export interface Projektweg extends Projektlauf {
  weg: Projektwegname;
  titel: string;
  /** Maß 1: privat und in den Firmen, soweit es der Person gehört. Die Steuer auf spätere Ausschüttungen fehlt. */
  bleibtCent: Cent;
  /** Steuer, wenn am Ende alles aus Firma und Holding bei der Person ankommt */
  spaetereSteuerCent: Cent;
  /** Beiträge zur Krankenkasse, die diese Auszahlung am Ende kostet */
  spaetereKrankenkasseCent: Cent;
  /** Maß 2: alles privat */
  allesPrivatCent: Cent;
  nichtInEuro: string[];
}

export type Projektmass = "bleibtCent" | "allesPrivatCent";

export interface Projektrang {
  mass: Projektmass;
  titel: string;
  vorn: Projektwegname;
  /** Warum bei den anderen Wegen weniger bleibt */
  saetze: string[];
}

export interface Projektkippgrenze {
  was: "gewinn" | "privat-anteil";
  mass: Projektmass;
  titel: string;
  /** Cent im Jahr oder Prozent */
  abschnitte: Kippabschnitt<Projektwegname>[];
  bereich: Kippbereich;
  /** So steht es in der Datei */
  jetzt: number;
}

/** Was der alte Verlust der vorhandenen GmbH für das Projekt ausmacht */
export interface AlterVerlust {
  /** So viel weniger Steuer zahlt die GmbH in den gerechneten Jahren auf das Projekt, ganze Firma */
  ersparnisCent: Cent;
  ohneVerlust: { bleibtCent: Cent; allesPrivatCent: Cent };
  text: string[];
}

export interface Projektvergleich {
  art: "projektvergleich";
  name: string;
  startjahr: number;
  jahre: number;
  privatAnteil: Prozent;
  /** Zwei Sätze mit der Antwort, und was sie noch drehen kann */
  ergebnis: string[];
  wege: Projektweg[];
  raenge: Projektrang[];
  kippgrenzen: Projektkippgrenze[];
  /** Warum eine Grenze nicht gerechnet ist */
  kippgrenzeFehlt: string | null;
  alterVerlust: AlterVerlust | null;
  /** Die vorhandene GmbH hat mehr Verlust als Stammkapital: wem der Gewinn hilft */
  minusInBilanz: string[];
  annahmen: string[];
  offen: string[];
  hinweise: string[];
  quellen: Quelle[];
  nichtUnterstuetzt: readonly string[];
}

/** Durchschnittlicher Gewinn der Gewinnjahre, 0 bis 500.000 €, auf 100 € genau */
const GEWINNBEREICH: Kippbereich = { von: 0, bis: 50_000_000, schritt: 10_000, abstand: 100_000 };
const PRIVATBEREICH: Kippbereich = { von: 0, bis: 100, schritt: 1, abstand: 1 };
const GANZ = 100 * EIN_PROZENT;
const NAMEN = Object.keys(PROJEKTWEGE) as Projektwegname[];
const alsProzent = (p: Prozent): string => `${alsEingabe(anteil(p, 100, EIN_PROZENT)).replace(/,00$/, "")} %`;

type Werte = { weg: Projektwegname; lauf: Projektlauf; alles: Projektlauf; bleibtCent: Cent; allesPrivatCent: Cent };
function rechneWege(d: Projektvergleichsdatei, person: Person): Werte[] {
  return NAMEN.flatMap((weg) => {
    const lauf = laufe(d, weg, person, { allesPrivat: false });
    const alles = laufe(d, weg, person, { allesPrivat: true });
    return lauf && alles ? [{ weg, lauf, alles, bleibtCent: bleibt(lauf.summe), allesPrivatCent: bleibt(alles.summe) }] : [];
  });
}

/** Bei Gleichstand zählt der frühere in der festen Reihenfolge. */
const vornBei = (wege: readonly Werte[], mass: Projektmass): Projektwegname => wege.reduce((a, b) => (b[mass] > a[mass] ? b : a)).weg;

const gewinnjahre = (d: Projektvergleichsdatei): Cent[] => d.projekt.gewinne.filter((g) => g > 0);

/** Verlustjahre bleiben, alle Gewinnjahre wachsen im gleichen Verhältnis, bis ihr Durchschnitt `ziel` ist. */
export function mitGewinn(d: Projektvergleichsdatei, ziel: Cent): Projektvergleichsdatei {
  const positive = gewinnjahre(d);
  const gesamt = summe(positive);
  return { ...d, projekt: { ...d.projekt, gewinne: d.projekt.gewinne.map((g) => (g > 0 ? Number((2n * BigInt(g) * BigInt(ziel) * BigInt(positive.length) + BigInt(gesamt)) / (2n * BigInt(gesamt))) : g)) } };
}

const MASSE: Record<Projektmass, string> = { bleibtCent: "Privat und in den Firmen zusammen", allesPrivatCent: "Alles privat ausgezahlt" };

function kippgrenzen(d: Projektvergleichsdatei, person: Person): Projektkippgrenze[] {
  const positive = gewinnjahre(d);
  const gemerkt = new Map<number, Werte[]>();
  const beiGewinn = (x: Cent): Werte[] => {
    const werte = gemerkt.get(x) ?? rechneWege(mitGewinn(d, x), person);
    gemerkt.set(x, werte);
    return werte;
  };
  return [
    ...(positive.length === 0 ? [] : (["bleibtCent", "allesPrivatCent"] as const).map((mass): Projektkippgrenze => ({
      was: "gewinn", mass, titel: `Gewinn im Jahr, gemessen an: ${MASSE[mass]}`, bereich: GEWINNBEREICH, jetzt: anteil(summe(positive), 1, positive.length),
      abschnitte: kippabschnitte(GEWINNBEREICH, (x) => vornBei(beiGewinn(x), mass)),
    }))),
    {
      was: "privat-anteil", mass: "bleibtCent", titel: `Teil, den die Firma jedes Jahr ausschüttet, gemessen an: ${MASSE.bleibtCent}`, bereich: PRIVATBEREICH, jetzt: d.privatAnteil / EIN_PROZENT,
      abschnitte: kippabschnitte(PRIVATBEREICH, (x) => vornBei(rechneWege({ ...d, privatAnteil: x * EIN_PROZENT }, person), "bleibtCent")),
    },
  ];
}

function raenge(wege: readonly Projektweg[]): Projektrang[] {
  return (["bleibtCent", "allesPrivatCent"] as const).map((mass) => {
    const sortiert = [...wege].sort((a, b) => b[mass] - a[mass]);
    const erster = sortiert[0]!;
    const posten: [string, (w: Projektweg) => Cent][] = [
      ["Kosten", (w) => w.summe.kostenCent], ["Steuern von Betrieb, Firma und Holding", (w) => w.summe.betriebssteuernCent],
      ["deine Steuer", (w) => w.summe.privateSteuerCent], ["Krankenkasse", (w) => w.summe.krankenkasseCent + (mass === "allesPrivatCent" ? w.spaetereKrankenkasseCent : 0)], ...(mass === "allesPrivatCent" ? [["Steuer auf die Auszahlung am Ende", (w: Projektweg) => w.spaetereSteuerCent] as [string, (w: Projektweg) => Cent]] : []),
      ["Teil der Gläubiger", (w) => w.summe.glaeubigerCent], ["Teil der anderen Gesellschafter", (w) => w.summe.andereCent],
    ];
    return {
      mass, titel: MASSE[mass], vorn: erster.weg,
      saetze: [
        ...sortiert.slice(1).map((w) => {
          const weniger = erster[mass] - w[mass];
          const unterschiede = posten.map(([name, wert]) => [name, wert(w) - wert(erster)] as const).filter(([, x]) => x !== 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
          return `${w.titel}: ${weniger === 0 ? "genauso viel wie bei" : `${alsText(weniger)} weniger als`} ${erster.titel}.${unterschiede.length === 0 ? "" : ` Warum: ${unterschiede.map(([name, x]) => `${name} ${alsText(Math.abs(x))} ${x > 0 ? "höher" : "niedriger"}`).join(", ")}.`}`;
        }),
      ],
    };
  });
}

const nachzahler = (v: VorhandeneGmbh): string => (v.anteil < GANZ ? "alle Gesellschafter nach Anteilen nachzahlen" : v.inhaber === "meine-holding" ? "deine Holding nachzahlt" : "du nachzahlst");
const nachzahlerBei = (d: Projektvergleichsdatei, weg: Projektwegname): string => (weg === "vorhandene-gmbh" ? nachzahler(d.vorhandeneGmbh!) : weg === "tochter" ? "du oder deine Holding nachzahlt" : "du nachzahlst");
const KEINE_PFLICHT = "Pflicht ist das nur, wenn es im Gesellschaftsvertrag steht (§ 26 GmbHG) oder z. B. eine Bürgschaft gilt. Zahlt niemand nach, ist dein Verlust kleiner, und die Gläubiger bekommen weniger.";

/** Zahlt niemand nach, verliert die Person höchstens so viel weniger. Dreht das den ersten Platz, steht es gleich bei der Antwort. */
function ohneNachzahlen(d: Projektvergleichsdatei, wege: readonly Projektweg[]): string[] {
  const weniger = (w: Projektweg): Cent => (w.weg === "vorhandene-gmbh" ? anteil(w.minus?.ungedecktAmEndeCent ?? 0, d.vorhandeneGmbh!.anteil, GANZ) : w.ungedecktCent);
  const dreht = (["bleibtCent", "allesPrivatCent"] as const).flatMap((mass) => {
    const ohne = (w: Projektweg): Cent => w[mass] + weniger(w);
    const neu = wege.reduce((a, b) => (ohne(b) > ohne(a) ? b : a));
    const bester = Math.max(...wege.filter((x) => x !== neu).map((x) => x[mass]));
    return weniger(neu) > 0 && neu[mass] <= bester ? [{ mass, neu }] : [];
  });
  return wege.flatMap((w) => {
    const masse = dreht.filter((x) => x.neu === w).map((x) => x.mass);
    if (masse.length === 0) return [];
    const wann = masse.length === 2 ? "" : masse[0] === "bleibtCent" ? ", solange das Geld in der Firma bleibt" : ", wenn du am Ende alles privat brauchst";
    return [`Achtung: Bei „${w.titel}“ ist gerechnet, dass ${nachzahlerBei(d, w.weg)}, was ${w.weg === "vorhandene-gmbh" ? "ihr" : "der Firma"} am Ende für ihre Schulden fehlt. Pflicht ist das meist nicht. Ohne Nachzahlen ist dein Verlust kleiner, und dieser Weg kann vorn liegen${wann}. Mehr dazu steht ${w.weg === "vorhandene-gmbh" ? "beim Minus in der Bilanz" : "bei den Hinweisen"}.`];
  });
}

/** Die Antwort in zwei Sätzen */
function ergebnis(d: Projektvergleichsdatei, wege: readonly Projektweg[]): string[] {
  const satz = (wenn: string, mass: Projektmass): string => {
    const [erster, zweiter] = [...wege].sort((a, b) => b[mass] - a[mass]) as [Projektweg, Projektweg];
    const mehr = erster[mass] - zweiter[mass];
    return mehr === 0 ? `${wenn}, bleibt bei „${erster.titel}“ und „${zweiter.titel}“ gleich viel: ${alsText(erster[mass])}.`
      : `${wenn}, liegt „${erster.titel}“ vorn: ${alsText(erster[mass])}, ${alsText(mehr)} mehr als „${zweiter.titel}“.`;
  };
  const versicherung = d.person.krankenversicherung;
  return [
    satz(d.privatAnteil === 0 ? "Bleibt das Geld in der Firma" : d.privatAnteil === GANZ ? "Schüttet die Firma jedes Jahr alles aus, was sie darf" : `Schüttet die Firma ${alsProzent(d.privatAnteil)} aus und bleibt der Rest dort`, "bleibtCent"),
    satz("Brauchst du am Ende alles privat", "allesPrivatCent"),
    ...ohneNachzahlen(d, wege),
    ...(d.krankenkasse ? ["Die Beiträge zur Krankenkasse sind mit deinen Angaben geschätzt und eingerechnet."] : []),
    ...(!d.krankenkasse && (versicherung === "freiwillig" || versicherung === "familienversichert") ? [`Achtung: Ohne Krankenkasse gerechnet. Die Beiträge können die Reihenfolge drehen.${versicherung === "freiwillig" ? " Mit dem Abschnitt „krankenkasse“ in der Datei schätzt das Programm sie." : ""}`] : []),
  ];
}

/** Nur wenn mehr verloren ist als das Stammkapital, heute, später oder durch das Projekt */
function minusInBilanz(d: Projektvergleichsdatei, lauf: Projektlauf | undefined): string[] {
  const v = d.vorhandeneGmbh;
  if (!v || !lauf?.minus) return [];
  const heute = Math.max(v.verlustInBilanz - v.stammkapital, 0);
  const { ohneProjektCent, jahr, mitProjektCent, jahrMitProjekt, ungedecktCent, ungedecktAmEndeCent } = lauf.minus;
  const loch = Math.max(heute, ohneProjektCent);
  const { glaeubigerCent, darlehenCent } = lauf.summe;
  if (loch === 0 && mitProjektCent === 0) return [];
  const e = v.eigenesDarlehen;
  // Dürfte die Person ihr Geld zuerst holen, wäre höchstens so viel mehr gedeckt.
  const vorab = e ? Math.min(glaeubigerCent, Math.min(e.betrag, loch) - darlehenCent) : 0;
  const nachzahlen = `Gerechnet ist, dass ${nachzahler(v)}, damit die GmbH ihre Schulden bezahlen kann. ${KEINE_PFLICHT}${v.anteil < GANZ ? " Zahlst du allein, ist er höher." : ""}`;
  return [
    ...(heute > 0 ? [`Heute fehlen ihr ${alsText(heute)}, um alle Schulden zu decken.`] : []),
    ...(ohneProjektCent > heute ? [`Nach deinen Angaben fehlen ihr Ende ${jahr} auch ohne das Projekt ${alsText(ohneProjektCent)}, um alle Schulden zu decken.`] : []),
    ...(mitProjektCent > loch ? [`Mit dem Projekt fehlen ihr Ende ${jahrMitProjekt} ${alsText(mitProjektCent)}, um alle Schulden zu decken.`] : []),
    ...(Math.max(ohneProjektCent, mitProjektCent) > heute ? ["Dann kann sie überschuldet sein (§ 19 Abs. 2 InsO). Lass das früh prüfen, es gelten kurze Fristen."] : []),
    ...(loch > 0 ? ["Ein Gewinn füllt zuerst dieses Loch. Erst was darüber liegt, gehört den Gesellschaftern."] : []),
    ...(darlehenCent < 0 ? [`Durch den Verlust des Projekts sind ${alsText(-darlehenCent)} von deinem Darlehen nicht mehr gedeckt. Das zählt ganz als dein Verlust${v.anteil < GANZ ? ", auch wenn dir nur ein Teil der GmbH gehört" : ""}.`] : []),
    ...(ungedecktCent === 0 ? [] : ungedecktAmEndeCent === 0
      ? [`Zeitweise ${e ? `decken weder das Kapital der GmbH noch dein Darlehen bis zu ${alsText(ungedecktCent)} Verlust des Projekts` : `deckt das Kapital der GmbH bis zu ${alsText(ungedecktCent)} Verlust des Projekts nicht`}. Spätere Gewinne gleichen das aus, am Ende zählt davon nichts als dein Verlust. Bis dahin braucht die GmbH zusätzliches Geld.`]
      : [`${e ? `Weder das Kapital der GmbH noch dein Darlehen decken am Ende ${alsText(ungedecktAmEndeCent)} Verlust des Projekts` : `Das Kapital der GmbH deckt am Ende ${alsText(ungedecktAmEndeCent)} Verlust des Projekts nicht`}${ungedecktCent > ungedecktAmEndeCent ? `, zeitweise bis zu ${alsText(ungedecktCent)}` : ""}. ${nachzahlen}`]),
    ...(glaeubigerCent === 0 && darlehenCent <= 0 ? [] : [`Von den Gewinnen des Projekts kommen ${alsText(glaeubigerCent)} anderen Gläubigern zugute${e ? ` und ${alsText(darlehenCent)} deinem eigenen Darlehen` : ""}. Nur ${e ? "dein Darlehen und dein Anteil am Rest zählen" : "dein Anteil am Rest zählt"} hier als dein Geld.`]),
    ...(e ? [e.rangruecktritt
      ? "Dein Darlehen hat einen Rangrücktritt: Es kommt nach allen anderen Schulden. Bei der Prüfung auf Überschuldung zählt es nicht mit (§ 19 Abs. 2 InsO). Zurückzahlen darf die GmbH es erst, wenn der Vertrag es erlaubt."
      : `Dein Darlehen hat keinen Rangrücktritt: Du kannst es zurückverlangen, sobald es fällig ist, auch vor anderen.${vorab > 0 ? ` Gelingt das, sind bis zu ${alsText(vorab)} mehr davon gedeckt.` : ""} Gerechnet ist die Reihenfolge der Insolvenz, dort kommt es meist zuletzt (§ 39 Abs. 1 Nr. 5 InsO), und Rückzahlungen aus dem Jahr davor können zurückgefordert werden (§ 135 InsO). Bei der Prüfung auf Überschuldung zählt es als Schuld mit.`]
      : []),
    ...(v.anteil < GANZ ? ["Geld, das andere Gesellschafter geliehen haben, zählt wie das anderer Gläubiger."] : []),
  ];
}

function alterVerlust(d: Projektvergleichsdatei, person: Person, mit: Werte | undefined): AlterVerlust | null {
  const v = d.vorhandeneGmbh;
  if (!v || !mit || (v.verlustvortragKoerperschaftsteuer === 0 && v.verlustvortragGewerbesteuer === 0)) return null;
  const ohne = rechneWege({ ...d, vorhandeneGmbh: { ...v, verlustvortragKoerperschaftsteuer: 0, verlustvortragGewerbesteuer: 0 } }, person).find((w) => w.weg === "vorhandene-gmbh")!;
  const ersparnisCent = ohne.lauf.summe.betriebssteuernCent - mit.lauf.summe.betriebssteuernCent;
  const rest = mit.lauf.ohneProjekt!;
  return {
    ersparnisCent, ohneVerlust: { bleibtCent: ohne.bleibtCent, allesPrivatCent: ohne.allesPrivatCent },
    text: [
      `Die alten Verluste sparen auf das Projekt in den gerechneten Jahren ${alsText(ersparnisCent)} Steuern.`,
      `Am Ende sind noch ${alsText(mit.lauf.verlustEinkommenCent)} Verlust bei der Körperschaftsteuer und ${alsText(mit.lauf.verlustGewerbesteuerCent)} bei der Gewerbesteuer übrig. Ohne das Projekt wären es ${alsText(rest.verlustEinkommenCent)} und ${alsText(rest.verlustGewerbesteuerCent)}. Der verbrauchte Teil fehlt der GmbH für andere Gewinne.`,
      `Fällt der alte Verlust ganz weg, bleiben dir hier ${alsText(ohne.bleibtCent)} statt ${alsText(mit.bleibtCent)}, alles privat ausgezahlt ${alsText(ohne.allesPrivatCent)} statt ${alsText(mit.allesPrivatCent)}.`,
      "Er fällt ganz weg, wenn innerhalb von fünf Jahren mehr als 50 % der Anteile oder Stimmen an einen Erwerber oder eine Gruppe mit gleichen Interessen gehen. Es gibt Ausnahmen (§ 8c KStG, § 10a Satz 10 GewStG). Auch Investoren zählen. Das prüft der Befehl „beteiligungswechsel“.",
    ],
  };
}

function nichtInEuro(d: Projektvergleichsdatei, weg: Projektwegname): string[] {
  const firma = "Haftung: Für Schulden der Firma haftet grundsätzlich nur ihr Vermögen (§ 13 Abs. 2 GmbHG). Bürgschaften und Fehler der Geschäftsführung können dich trotzdem treffen.";
  const papier = "Aufwand: Notar, Handelsregister, Buchhaltung mit Bilanz, Steuererklärungen der Firma und Offenlegung.";
  switch (weg) {
    case "einzelunternehmen": return ["Haftung: Du haftest mit deinem ganzen Vermögen, auch mit dem privaten.", "Aufwand: meist am kleinsten. Für kleine Betriebe reicht oft eine Einnahmenüberschussrechnung.", "Später in eine GmbH zu wechseln geht, braucht aber eigene Schritte. Das ist hier nicht gerechnet, dafür gibt es den Befehl „einbringung“."];
    case "eigene-firma": return [firma, papier];
    case "tochter": return [firma, papier, `Dieser Aufwand kommt ${d.holding?.gibtEsSchon ? "zur Holding dazu" : "doppelt, für Firma und Holding"}.`, "Geht das Projekt schief, sind andere Firmen unter der Holding davon grundsätzlich getrennt."];
    case "vorhandene-gmbh": return [
      "Haftung: Läuft das Projekt schlecht, haftet das ganze Vermögen dieser GmbH, auch für ihr bisheriges Geschäft.",
      "Aufwand: Es gibt schon Bücher und Abschluss. Passt das Projekt nicht zum Gegenstand im Gesellschaftsvertrag, muss er vorher beim Notariat geändert werden.",
      ...(d.vorhandeneGmbh!.anteil < GANZ ? ["Mitgesellschafter: Sie verdienen am Projekt mit und tragen Verluste mit. Ob sie das wollen und wer entscheidet, klärt ihr vorher. Auch jede Ausschüttung und dein Gehalt brauchen einen Beschluss der Gesellschafter."] : []),
      "Ein Verkauf geht nur als Verkauf des Projekts durch die GmbH oder mit ihrem übrigen Geschäft zusammen. Gerechnet ist der erste Fall.",
    ];
  }
}

const KRANKENKASSE: Record<Projektvergleichsdatei["person"]["krankenversicherung"], string> = {
  pflichtversichert: "Krankenkasse: Bist du über deinen Job pflichtversichert, kostet ein Gewinn nebenher in der Regel keinen Beitrag (§ 226 Abs. 1 SGB V). Wird die Selbstständigkeit zur Hauptsache, endet die Pflichtversicherung (§ 5 Abs. 5 SGB V), und der Beitrag richtet sich auch nach dem Gewinn. Das entscheidet die Krankenkasse.",
  freiwillig: "Krankenkasse: Bist du freiwillig gesetzlich versichert, zählt dein ganzes Einkommen bis zur Beitragsbemessungsgrenze (§ 240 SGB V), also Gewinn, Gehalt und Ausschüttung. Liegt dein Gehalt schon darüber, kommt nichts dazu. Liegt es darunter, fehlen in diesem Vergleich Beiträge, auf jedem Weg andere.",
  familienversichert: "Krankenkasse: Die kostenlose Familienversicherung endet, wenn dein Einkommen über einer Grenze liegt oder du hauptberuflich selbstständig bist (§ 10 Abs. 1 SGB V). Dann kommen eigene Beiträge dazu. Sie fehlen hier, und das kann das Ergebnis ändern.",
  privat: "Krankenkasse: Bei einer privaten Versicherung hängt der Beitrag nicht vom Einkommen ab. Gerechnet ist, dass sich durch das Projekt nichts ändert.",
};

function annahmen(d: Projektvergleichsdatei): string[] {
  const { person: p, projekt, holding: h, vorhandeneGmbh: v } = d;
  const w = ladeWissen("projektvergleich", d.startjahr);
  const wv = ladeWissen("verluste", d.startjahr);
  const ug = [d.eigeneFirma, d.tochter, v, d.tochter || v?.inhaber === "meine-holding" ? h : null].some((f) => f && ugRegelnGelten(f.rechtsform, f.stammkapital, d.startjahr));
  return [
    "Alle Wege beginnen mit demselben Ergebnis des Projekts. Gezeigt ist nur, was durch das Projekt dazukommt oder wegfällt. Eingezahltes Stammkapital zählt nicht als Gewinn.",
    `Dein Einkommen ohne das Projekt bleibt jedes Jahr gleich: ${alsText(p.einkuenfte)} Einkünfte, ${alsText(p.abzuege)} Abzüge${p.zusammenveranlagung ? ", von euch beiden zusammen" : ""}.`,
    `Steuertarif von ${ladeWissen("vorauszahlungen", d.startjahr).wert("tarifjahr")} für alle Jahre. Die Körperschaftsteuer sinkt ab 2028 jedes Jahr um einen Punkt bis auf 10 % im Jahr 2032 (§ 23 Abs. 1 KStG). Sonst gilt das Recht von ${d.startjahr} weiter.`,
    "Selbstständig: Ein Verlust mindert zuerst andere Einkünfte im selben Jahr, z. B. dein Gehalt (§ 2 Abs. 3 EStG). Der Rest geht in die nächsten Jahre (§ 10d EStG).",
    "Firma: Ein Verlust bleibt in der Firma und mindert ihre Gewinne späterer Jahre. Eine neue Firma gibt es ab Anfang des ersten Jahres.",
    "Ohne Antrag geht ein Verlust zuerst in die zwei Jahre davor zurück, bei dir und bei der Körperschaftsteuer der Firma (§ 10d Abs. 1 EStG, § 8 Abs. 1 KStG). Gerechnet ist, dass ihr darauf verzichtet. Bei der Gewerbesteuer gibt es das nicht.",
    `Alte Verluste mindern Gewinne bis ${alsText(wv.wert("vortragSockel"))} im Jahr ganz. Darüber sind es ${wv.wert("vortragDarueber")} %, ab ${wv.wert("vortragGrenzeWiederAb")} wieder ${wv.wert("vortragDarueberSpaeter")} %, bei der Gewerbesteuer immer ${ladeWissen("gewerbesteuer", d.startjahr).wert("verlustDarueber")} %.`,
    `Jede Firma schüttet jedes Jahr ${alsProzent(d.privatAnteil)} ihres Gewinns nach Steuern aus, höchstens was sie darf.${d.tochter || v?.inhaber === "meine-holding" ? " Die Holding gibt es nach ihren Kosten und Steuern gleich an dich weiter." : ""} Die Ausschüttung steht beim Jahr des Gewinns. Das Geld kommt meist erst im nächsten Jahr.`,
    p.teileinkuenfte ? "Ausschüttungen sind nach dem Teileinkünfteverfahren versteuert: 60 % zum persönlichen Steuersatz, ohne Sparer-Pauschbetrag. Der Antrag gilt für fünf Jahre, wenn du ihn nicht widerrufst (§ 32d Abs. 2 Nr. 3 EStG)." : "Ausschüttungen kosten 25 % und Soli, oder deinen persönlichen Steuersatz, wenn er weniger kostet (§ 32d EStG).",
    "„Alles privat ausgezahlt“: Am Ende des letzten Jahres kommt alles, was noch in Firma und Holding liegt, auf einmal zu dir, als ob sie dann aufgelöst wird. Kosten und Sperrjahr einer Auflösung fehlen. Ist eingezahltes Geld verloren, zählen 60 % davon mit deinem Steuersatz als Verlust (§ 17 Abs. 4 und § 3c Abs. 2 EStG), in der Regel erst nach der Abwicklung. Verteilst du es auf mehrere Jahre, kann die Steuer niedriger sein.",
    ...(ug ? ["Eine UG unter 25.000 € Stammkapital legt jedes Jahr ein Viertel ihres Gewinns zurück (§ 5a Abs. 3 GmbHG). Gerechnet ist, dass sie das Stammkapital nicht erhöht."] : []),
    ...(projekt.art === "freier-beruf" ? ["Selbstständig im freien Beruf fällt keine Gewerbesteuer an. Eine GmbH oder UG zahlt sie immer (§ 2 Abs. 2 GewStG)."] : []),
    ...(d.vorhandenerBetrieb ? [`Dein anderer Betrieb macht jedes Jahr ${alsText(d.vorhandenerBetrieb.gewinn)} Gewinn, auf allen Wegen gleich. ${d.vorhandenerBetrieb.mitProjektEinBetrieb
      ? "Machst du das Projekt selbstständig, ist beides ein einziger Betrieb, mit einem Freibetrag bei der Gewerbesteuer für alles zusammen."
      : d.vorhandenerBetrieb.art === "gewerbe" && projekt.art === "gewerbe" ? "Gerechnet ist, dass das Projekt ein eigener Betrieb ist und einen eigenen Freibetrag bei der Gewerbesteuer hat (R 11.1 GewStR). Sind die Tätigkeiten ähnlich oder hängen sie zusammen, ist es meist ein einziger Betrieb (R 2.4 GewStR). Dann gibt es den Freibetrag nur einmal." : "Projekt und Betrieb sind getrennt gerechnet."}`] : []),
    ...(d.krankenkasse ? [
      `Krankenkasse, geschätzt: ${alsProzent(d.krankenkasse.beitragssatzKranken + d.krankenkasse.beitragssatzPflege)} auf Gewinn, Gehalt aus der Firma, Gewinn aus einem Verkauf${d.krankenkasse.ausschuettungenZaehlen ? " und Ausschüttungen" : ""}, bis ${alsText(d.krankenkasse.grenze)} Einkommen im Jahr (§ 240 SGB V). Ein Verlust mindert nur anderes Einkommen aus selbstständiger Arbeit. ${d.krankenkasse.ausschuettungenZaehlen ? "" : "Ausschüttungen zählen laut deiner Angabe nicht. Nach dem Katalog des GKV-Spitzenverbands zählen Dividenden. Frag deine Krankenkasse. "}Der Mehrbeitrag senkt dein zu versteuerndes Einkommen${d.krankenkasse.mitKrankengeld ? ", beim Krankenbeitrag mit Krankengeld nur zu 96 %" : ""} (§ 10 Abs. 1 Nr. 3 EStG).`,
      `Mindestbeitrag: Die Kasse rechnet immer mit mindestens ${alsText(w.wert("beitragMindestens"))} Einkommen im Jahr, auch bei Verlust (§ 240 Abs. 4 SGB V). Das zahlst du auch ohne das Projekt, deshalb steht es nicht in der Tabelle.`,
    ] : []),
    ...(d.gehaelter.some((g) => g > 0) ? ["Das Gehalt aus der Firma ist auf allen Wegen mit Firma gleich und laut deiner Angabe frei von Sozialversicherung."] : ["Du arbeitest in der Firma ohne Gehalt."]),
    ...(d.tochter && h ? [h.gibtEsSchon ? "Firma unter der Holding: Von der Holding zählt nur, was durch das Projekt dazukommt. Gerechnet ist, dass sie sonst weder Gewinn noch alten Verlust hat." : "Firma unter der Holding: Gründung und laufende Kosten der neuen Holding sind eingerechnet."] : []),
    ...(v ? [
      `Vorhandene GmbH: Gerechnet ist der Unterschied zwischen der GmbH mit und ohne Projekt. Davon gehören dir ${alsProzent(v.anteil)}. Gewinne aus ihrem übrigen Geschäft bleiben in ihr.`,
      ...(v.inhaber === "meine-holding" && h && h.mehrkosten > 0 ? ["Vorhandene GmbH: Mehrkosten der Holding zählen hier nicht, weil keine neue Firma dazukommt."] : []),
      ...(v.verlustInBilanz > 0 ? [`Vorhandene GmbH: Solange der alte Verlust in der Bilanz steht, darf sie nichts ausschütten. Bei „Alles privat ausgezahlt“ ist der Teil, der nur das Stammkapital wieder auffüllt, eine Rückzahlung. ${v.inhaber === "ich" ? "Er kostet dich den Verlust, den du sonst bei einer Auflösung absetzen könntest (§ 17 Abs. 4 EStG). Gerechnet ist, dass dich deine Anteile so viel gekostet haben wie dein Teil am Stammkapital." : "Bei der Holding kostet sie keine Steuer, bei dir wird sie wie eine Ausschüttung versteuert."}`] : []),
      ...(v.eigenesDarlehen ? ["Dein Darlehen an die GmbH: Die Rückzahlung ist kein Einkommen. Zinsen sind nicht gerechnet, und auch nicht, ob ein Ausfall dir Steuern sparen würde. Ein Verlust des Projekts trifft zuerst das Kapital der GmbH, also dich nur mit deinem Anteil, danach ganz dein Darlehen."] : []),
    ] : []),
    ...(projekt.verkaufspreis !== null ? [
      `Verkauf am Ende des letzten Jahres für ${alsText(projekt.verkaufspreis)} nach Kosten. Selbst aufgebaute Werte haben keinen Buchwert, deshalb ist der ganze Preis Gewinn.`,
      "Selbstständig: Auf den Verkauf des ganzen Betriebs gibt es die Fünftelregelung und keine Gewerbesteuer (§§ 16, 18 Abs. 3 und 34 Abs. 1 EStG, R 7.1 Abs. 3 GewStR). Eigene Firma: Du verkaufst alle Anteile, 60 % vom Gewinn zählen (§ 17 EStG). Unter der Holding: Die Holding verkauft die Anteile, 5 % vom Gewinn zählen (§ 8b Abs. 2 und 3 KStG). Der Käufer bezahlt Geld, das noch in der Firma liegt, zusätzlich eins zu eins.",
      ...(v ? ["Vorhandene GmbH: Sie verkauft das Projekt selbst und versteuert den Gewinn ganz. Der Erlös bleibt in der GmbH."] : []),
    ] : []),
  ];
}

function hinweise(d: Projektvergleichsdatei, wege: readonly Projektweg[]): string[] {
  const verlust = d.projekt.gewinne.some((g) => g < d.einzelunternehmen.laufendeKosten);
  return [
    "Die Zahlen sagen, was mit deinen Annahmen mehr übrig lässt. Was du tun sollst, sagen sie nicht. Rechne auch mit weniger Gewinn.",
    ...(verlust ? ["Verluste am Anfang zählen nur, wenn du auf Dauer einen Gewinn anstrebst. War die Tätigkeit von Anfang an erkennbar dafür ungeeignet, streicht das Finanzamt sie, auch rückwirkend (H 15.3 EStH)."] : []),
    ...wege.filter((w) => w.anteilsverlust.verlustCent > 0).map((w) => `${w.titel}: Am Ende sind ${alsText(w.anteilsverlust.verlustCent)} eingezahltes Geld verloren. Das spart ${alsText(w.anteilsverlust.gespartCent)} deiner Steuer (§ 17 EStG) und ist ${d.projekt.verkaufspreis === null ? "in B" : "in A und B"} eingerechnet.`),
    ...wege.filter((w) => w.zuschussCent > 0 || w.ungedecktCent > 0).map((w) => `${w.titel}: ${[
      ...(w.zuschussCent > 0 && w.zuschussCent !== w.ungedecktCent ? [`Der Verlust am Anfang ist ${alsText(w.zuschussCent)} höher als das Stammkapital. Die Firma braucht dafür mindestens so viel zusätzliches Geld, z. B. von dir.`] : []),
      ...(w.ungedecktCent > 0 ? [`Am Ende fehlen ${w.weg === "tochter" ? "Firma und Holding" : "ihr"} ${alsText(w.ungedecktCent)} für Schulden${w.zuschussCent === w.ungedecktCent ? ", so viel ist der Verlust höher als das Stammkapital" : ""}. Gerechnet ist, dass ${nachzahlerBei(d, w.weg)}. ${KEINE_PFLICHT}`] : []),
      "Kann die Firma Rechnungen nicht mehr bezahlen oder ist sie überschuldet, gelten strenge Pflichten.",
    ].join(" ")}`),
    ...wege.filter((w) => w.weg !== "vorhandene-gmbh" && (w.verlustEinkommenCent > 0 || w.verlustGewerbesteuerCent > 0)).map((w) => `${w.titel}: Am Ende sind noch Verluste übrig, ${alsText(w.verlustEinkommenCent)} bei der ${w.weg === "einzelunternehmen" ? "Einkommensteuer" : "Körperschaftsteuer"} und ${alsText(w.verlustGewerbesteuerCent)} bei der Gewerbesteuer. Ihr Wert für spätere Jahre ist nicht gerechnet.`),
    "Arbeitest du für deine eigene Firma oder stellst ihr Rechnungen: Preis und Vertrag müssen so sein wie unter Fremden, klar und vorher vereinbart. Sonst kann das Finanzamt eine verdeckte Gewinnausschüttung annehmen (§ 8 Abs. 3 Satz 2 KStG, H 8.5 KStH).",
    "Arbeitgeber: Schau in deinen Arbeitsvertrag, ob du eine Nebentätigkeit melden oder genehmigen lassen musst. Im Geschäftszweig deines Arbeitgebers brauchst du seine Einwilligung (§ 60 HGB).",
    ...(d.projekt.art === "freier-beruf" ? ["Ob es ein freier Beruf ist, entscheidet das Finanzamt nach deiner wirklichen Tätigkeit (§ 18 Abs. 1 Nr. 1 EStG). Ist es ein Gewerbe, kommt Gewerbesteuer dazu. Rechne beide Fälle."] : []),
    "Geschäftsführer der eigenen Firma und einige Selbstständige, z. B. mit nur einem Auftraggeber, können rentenversicherungspflichtig sein (§ 2 Satz 1 Nr. 9 SGB VI). Das klärt die Deutsche Rentenversicherung Bund.",
  ];
}

export function berechneProjektvergleich(inhalt: string): Projektvergleich {
  const d = leseProjektvergleich(inhalt);
  const w = ladeWissen("projektvergleich", d.startjahr);
  const person = new Person(d);
  const werte = rechneWege(d, person);
  const titel = (weg: Projektwegname): string => {
    const f = weg === "eigene-firma" ? d.eigeneFirma : weg === "tochter" ? d.tochter : null;
    return f ? `${weg === "eigene-firma" ? "Eigene " : ""}${f.rechtsform === "ug" ? "UG" : "GmbH"}${weg === "tochter" ? " unter der Holding" : ""}` : weg === "vorhandene-gmbh" && d.vorhandeneGmbh?.rechtsform === "ug" ? "Vorhandene UG" : PROJEKTWEGE[weg];
  };
  const wege = werte.map((x): Projektweg => ({
    weg: x.weg, titel: titel(x.weg), ...x.lauf, anteilsverlust: x.alles.anteilsverlust, bleibtCent: x.bleibtCent, spaetereKrankenkasseCent: x.alles.summe.krankenkasseCent - x.lauf.summe.krankenkasseCent,
    spaetereSteuerCent: x.bleibtCent - x.allesPrivatCent - (x.alles.summe.krankenkasseCent - x.lauf.summe.krankenkasseCent), allesPrivatCent: x.allesPrivatCent, nichtInEuro: nichtInEuro(d, x.weg),
  }));
  return {
    art: "projektvergleich", name: d.name, startjahr: d.startjahr, jahre: d.projekt.gewinne.length, privatAnteil: d.privatAnteil,
    ergebnis: ergebnis(d, wege), wege, raenge: raenge(wege), kippgrenzen: kippgrenzen(d, person),
    kippgrenzeFehlt: gewinnjahre(d).length > 0 ? null : "In keinem Jahr gibt es einen Gewinn. Eine Grenze beim Gewinn lässt sich so nicht suchen.",
    alterVerlust: alterVerlust(d, person, werte.find((x) => x.weg === "vorhandene-gmbh")),
    minusInBilanz: minusInBilanz(d, werte.find((x) => x.weg === "vorhandene-gmbh")?.lauf),
    annahmen: [...annahmen(d), ...(d.person.krankenversicherung === "privat" ? [KRANKENKASSE.privat] : [])],
    offen: d.krankenkasse || d.person.krankenversicherung === "privat" ? [] : [KRANKENKASSE[d.person.krankenversicherung]],
    hinweise: hinweise(d, wege),
    quellen: [...Object.values(w.datei.quellen), ladeWissen("verluste", d.startjahr).datei.quellen["wachstumschancen"]!], nichtUnterstuetzt: PROJEKT_NICHT_UNTERSTUETZT,
  };
}
export type { Projektzahlen };
