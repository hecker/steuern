/**
 * Dieselbe Ferienwohnung privat, in einer GbR, einer UG und einer GmbH bis zum Verkauf.
 * Die Reihenfolge ist fest. Das Ergebnis sagt, was mit diesen Zahlen mehr übrig lässt, und empfiehlt nichts.
 */
import { HOECHSTE_ANLAGE } from "../aktienvergleich/lesen.ts";
import { type Tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText } from "../gemeinsam/geld.ts";
import type { Quelle } from "../gemeinsam/wissen.ts";
import { ANTEILSVERLUST_QUELLEN, SATZ_BEI_VERLUST } from "../holding/anteilsverlust.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { GEPLANTE_GESETZE, type Kuerzung } from "../immobilienvergleich/bausteine.ts";
import { KUERZUNG_FRAGEN, type Kuerzungsfrage } from "../immobilienvergleich/format.ts";
import { FEWO_VERGLEICH_NICHT_UNTERSTUETZT, FEWO_WEGE, type Ferienwohnungsvergleichsdatei, type Fewoweg } from "./format.ts";
import { type Abschnitt, type Abstand, EINNAHMEN_FAKTOR, EINNAHMEN_SCHRITTE, mitEinnahmen, sucheBis, sucheNachEinnahmen, sucheNachJahren } from "./kippgrenze.ts";
import { leseFerienwohnungsvergleich } from "./lesen.ts";
import { ABZUEGE, type Abzug, type Grundlagen, type Wegergebnis, type Wegzahlen, gemeinsamerErtrag, ladeGrundlagen, rechneWeg, werte } from "./wege.ts";

type Datei = Ferienwohnungsvergleichsdatei;

export interface Fewovergleichsweg {
  weg: Fewoweg;
  name: string;
  /** Warum dieser Weg mit diesen Angaben nicht gerechnet ist, sonst null */
  gehtNicht: string | null;
  zahlen: Wegzahlen | null;
  /** Plus minus Plus des privaten Wegs */
  mehrAlsPrivatCent: Cent | null;
  /** Nur UG und GmbH: dasselbe mit erweiterter Kürzung bei der Gewerbesteuer. null: fällt nach deinen Angaben aus */
  mitKuerzung: { kuerzung: Kuerzung; gewerbesteuerCent: Cent; plusCent: Cent; mehrAlsPrivatCent: Cent | null } | null;
}
export interface Kippgrenze {
  weg: Fewoweg;
  name: string;
  /** Nach Einnahmen von Gästen im ersten Jahr, in Cent */
  einnahmen: Abschnitt[];
  /** Privater Überschuss im ersten Jahr an jeder Grenze, in derselben Reihenfolge wie die Wechsel */
  einnahmenGrenzen: { abCent: Cent; gewinnPrivatCent: Cent; danach: string }[];
  /** Nach Jahren bis zum Verkauf */
  jahre: Abschnitt[];
  jahreGrenzen: { ab: number; danach: string }[];
  ohneJahre: number[];
  /** Für welche Dauer oder Einnahmen ein Verlust der Anteile fehlt, der die Firma besser stellen könnte */
  verlustFehlt: { jahre: number[]; einnahmen: { vonCent: Cent; bisCent: Cent } | null };
  /** Ohne den Namen des Wegs, damit gleiche Texte zusammen stehen können */
  text: string[];
}
export interface Ferienwohnungsvergleich {
  art: "ferienwohnungsvergleich"; name: string; von: number; bis: number;
  ausgangslage: Datei["lage"]["art"]; einordnung: "vermietung" | "gewerbe";
  startwertCent: Cent; verkaufspreisCent: Cent; gemeinsamerErtragCent: Cent;
  wege: Fewovergleichsweg[];
  /** Was mit diesen Zahlen am meisten übrig lässt, und warum */
  ergebnis: string[];
  kippgrenzen: Kippgrenze[];
  kuerzungAusgefallen: string[];
  annahmen: string[]; hinweise: string[];
  /** Was die Textausgabe weglässt: weitere Annahmen und Erklärungen */
  einzelheiten: string[];
  geplant: string[]; offen: string[]; nichtUnterstuetzt: readonly string[]; quellen: Quelle[];
}

const MIT_KUERZUNG = " mit Kürzung";

function kuerzungAusfall(d: Datei): string[] {
  return [
    ...(d.gewerbe ? ["Die Vermietung ist nach deinen Angaben ein Gewerbe. Dann geht sie über das bloße Verwalten hinaus (H 9.2 (2) GewStH, „Gewerbliche Grundstücksverwaltung“)"] : []),
    ...(d.eigeneMiete && d.eigeneMiete.gezahlt < d.eigeneMiete.angemessen ? ["Ihr zahlt der Firma weniger als die angemessene Miete. Ob die Kürzung auch für diesen Teil gilt, ist offen"] : []),
    ...(Object.keys(KUERZUNG_FRAGEN) as Kuerzungsfrage[]).filter((f) => d.kuerzung[f]).map((f) => KUERZUNG_FRAGEN[f]),
  ];
}

const betragText = (c: Cent): string => alsText(Math.abs(c));
const rund = (c: Cent): string => alsText(Math.round(c / 10_000) * 10_000).replace(/,00 €$/, " €");

/** Die größten Posten, in denen sich zwei Wege unterscheiden. Was ein Verlust der Anteile spart, ist kein Kostenposten und steht in einem eigenen Satz. */
function unterschied(a: Wegzahlen, b: Gerechnet): string {
  const posten = (Object.keys(ABZUEGE) as Abzug[]).filter((k) => k !== "verlustAnteile").map((k) => ({ text: ABZUEGE[k], cent: b.zahlen.abzuege[k] - a.abzuege[k] }));
  const nimm = (vorzeichen: 1 | -1, anzahl: number): string[] => posten.filter((p) => p.cent * vorzeichen > 0).sort((x, y) => Math.abs(y.cent) - Math.abs(x.cent)).slice(0, anzahl).map((p) => `${p.text} (${betragText(p.cent)})`);
  const [weniger, mehr] = [nimm(1, 2), nimm(-1, 2)];
  const [hier, dort] = [-a.abzuege.verlustAnteile, -b.zahlen.abzuege.verlustAnteile];
  return [
    weniger.length > 0 ? `Weniger kosten dort vor allem: ${weniger.join("; ")}.` : "", mehr.length > 0 ? `Mehr kosten dort: ${mehr.join("; ")}.` : "",
    hier > 0 ? `Der Verlust eurer Anteile spart dort ${alsText(hier)} Einkommensteuer${dort > 0 ? `, bei ${b.name} ${alsText(dort)}` : ""}.` : dort > 0 ? `Bei ${b.name} spart der Verlust eurer Anteile ${alsText(dort)} Einkommensteuer.` : "",
  ].filter(Boolean).join(" ");
}

type Gerechnet = Fewovergleichsweg & { zahlen: Wegzahlen };
const undListe = (namen: readonly string[]): string => namen.join(", ").replace(/, ([^,]+)$/, " und $1");
const gegenPrivatText = (c: Cent): string => (c === 0 ? "gleich viel übrig wie Privat" : `${betragText(c)} ${c > 0 ? "mehr" : "weniger"} übrig als Privat`);

/** Dreht die offene erweiterte Kürzung den ersten Platz oder einen Vergleich mit privat um? Sonst null */
function kuerzungDreht(gerechnet: readonly Gerechnet[]): string | null {
  const vorne = (plus: (w: Gerechnet) => Cent): string[] => {
    const hoechstes = Math.max(...gerechnet.map(plus));
    return gerechnet.filter((w) => plus(w) === hoechstes).map((w) => w.name);
  };
  const [ohne, mit] = [vorne((w) => w.zahlen.plusCent), vorne((w) => w.mitKuerzung?.plusCent ?? w.zahlen.plusCent)];
  const gedreht = gerechnet.flatMap((w) => {
    const [a, b] = [w.mehrAlsPrivatCent, w.mitKuerzung?.mehrAlsPrivatCent ?? null];
    return a === null || b === null || Math.sign(a) === Math.sign(b) ? [] : [`${w.name} lässt dann ${gegenPrivatText(b)}, ohne sie ${gegenPrivatText(a).replace(" übrig", "")}.`];
  });
  if (ohne.join() === mit.join() && gedreht.length === 0) return null;
  return [`Das hängt an einer offenen Frage: Bekommt die Firma die erweiterte Kürzung bei der Gewerbesteuer, ${ohne.join() === mit.join() ? (mit.length > 1 ? "bleiben" : "bleibt") : mit.length > 1 ? "liegen" : "liegt"} ${undListe(mit)} vorn.`, ...gedreht].join(" ");
}

function verlustFehltText(d: Datei, wege: readonly Fewovergleichsweg[], g: Grundlagen): string[] {
  const ohne = wege.filter((w) => (w.zahlen?.anteilsverlust?.nichtGerechnetCent ?? 0) > 0);
  if (ohne.length === 0) return [];
  const grenze = g.saetze.wert("privatHoechstens");
  const klein = d.personen.filter((p) => p.anteile.firma > 0 && p.anteile.firma < grenze * EIN_PROZENT).map((p) => p.name);
  const wen = undListe(ohne.map((w) => w.name));
  const unterGrenze = klein.length > 0 ? [`${wen}: ${undListe(klein)} ${klein.length === 1 ? "hat" : "haben"} weniger als ${grenze} % der Anteile. Die Regel für größere Anteile (§ 17 EStG) gilt dort nicht. Ob der Verlust dieser Anteile trotzdem Steuern spart, rechnet das Programm nicht. Spart er etwas, bliebe dort mehr übrig.`] : [];
  if (d.verlusteVerrechenbar || klein.length === d.personen.filter((p) => p.anteile.firma > 0).length) return unterGrenze;
  return [`${wen}: Ihr bekommt am Ende weniger zurück, als ihr eingezahlt habt. Dieser Verlust kann Steuern sparen (§ 17 Abs. 4 EStG). Das ist hier nicht eingerechnet, weil „verlusteVerrechenbar“ false ist. Mit der Ersparnis bliebe dort mehr übrig.`, ...unterGrenze];
}

function ergebnisText(d: Datei, wege: readonly Fewovergleichsweg[], g: Grundlagen): string[] {
  const gerechnet = wege.filter((w): w is Gerechnet => w.zahlen !== null);
  // Ist „gbr“ null, will der Mensch diesen Weg nicht vergleichen.
  const fehlt = wege.filter((w) => !w.zahlen && (w.weg !== "gbr" || d.gbr)).map((w) => w.name);
  const vorab = fehlt.length > 0 ? [`Nicht gerechnet und deshalb nicht verglichen: ${undListe(fehlt)}. Dort kann auch mehr übrig bleiben. Die Gründe stehen unter der ersten Tabelle.`] : [];
  const hoechstes = Math.max(...gerechnet.map((w) => w.zahlen.plusCent));
  const vorn = gerechnet.filter((w) => w.zahlen.plusCent === hoechstes);
  const erste = vorn[0]!;
  if (gerechnet.length === 1) return [...vorab, `Mit diesen Angaben ist nur ein Weg gerechnet: ${erste.name}. Ein Vergleich ist so nicht möglich.`, ...verlustFehltText(d, wege, g)];
  const dreht = kuerzungDreht(gerechnet);
  const mitZahlen = `Mit diesen Zahlen${dreht ? " und ohne erweiterte Kürzung" : ""}`;
  const danach = [...(dreht ? [dreht] : []), ...verlustFehltText(d, wege, g)];
  const zweite = gerechnet.filter((w) => w !== erste).sort((a, b) => b.zahlen.plusCent - a.zahlen.plusCent)[0]!;
  if (vorn.length > 1) return [...vorab, `${mitZahlen} lassen diese Wege gleich viel übrig: ${vorn.map((w) => w.name).join(", ")}.`, ...danach];
  const gegen = erste.weg === "privat" ? zweite : gerechnet.find((w) => w.weg === "privat") ?? zweite;
  const satz = (a: Gerechnet, b: Gerechnet): string => `${alsText(a.zahlen.plusCent - b.zahlen.plusCent)} mehr als ${b.name}`;
  return [
    ...vorab,
    `${mitZahlen} lässt am meisten übrig: ${erste.name}, ${satz(erste, gegen)}${gegen === zweite ? "" : ` und ${satz(erste, zweite)}`}.`,
    ...danach,
    `Warum, ${erste.name} gegen ${gegen.name}: ${unterschied(erste.zahlen, gegen)}`,
  ];
}

/** [3, 4, 5, 9] wird „3 bis 5, 9“ */
function bereiche(zahlen: readonly number[]): string {
  const teile: [number, number][] = [];
  for (const z of zahlen) {
    const letzter = teile.at(-1);
    if (letzter && letzter[1] === z - 1) letzter[1] = z;
    else teile.push([z, z]);
  }
  return teile.map(([a, b]) => (a === b ? String(a) : `${a} bis ${b}`)).join(", ");
}

const vorn = (name: string, a: Abschnitt): string => (a.mehrAls === 1 ? `lässt ${name} mehr übrig` : a.mehrAls === -1 ? "lässt Privat mehr übrig" : "ist beides gleich");

/** Alles, was im Text einer Kippgrenze steht */
interface Fund extends Pick<Kippgrenze, "einnahmen" | "einnahmenGrenzen" | "jahre" | "ohneJahre" | "verlustFehlt"> {
  /** Warum die Suche nach Einnahmen später beginnt als bei 0 € oder früher endet als geplant, sonst null */
  anfangWegen: string | null; endeWegen: string | null;
}

function beschreibe(f: Fund): string[] {
  const { einnahmen: e, einnahmenGrenzen: grenzen, jahre: j, ohneJahre: ohne, verlustFehlt } = f;
  const name = "dieser Weg";
  const texte: string[] = [];
  if (e.length === 0) texte.push("Einnahmen: keine Grenze, weil sich die beiden Wege nicht vergleichen lassen.");
  else {
    const bereich = `zwischen ${rund(e[0]!.von)} und ${rund(e.at(-1)!.bis)} im ersten Jahr`;
    if (grenzen.length === 0) texte.push(`Einnahmen: keine Grenze ${bereich} gefunden. Dort ${vorn(name, e[0]!)}, auf kurzen Stücken kann es anders sein.`);
    else {
      texte.push(`Einnahmen: ${grenzen.length === 1 ? "eine Grenze" : `${grenzen.length} Grenzen`} ${bereich}. Zuerst ${vorn(name, e[0]!)}. ${grenzen.map((g) => `Ab rund ${rund(g.abCent)} (privat rund ${rund(Math.abs(g.gewinnPrivatCent))} ${g.gewinnPrivatCent < 0 ? "Verlust" : "Überschuss"}) ${g.danach}.`).join(" ")}`);
    }
    if (f.anfangWegen) texte.push(`Unter ${rund(e[0]!.von)} Einnahmen ist nichts verglichen: ${f.anfangWegen}`);
    if (f.endeWegen) texte.push(`Über ${rund(e.at(-1)!.bis)} Einnahmen ist nichts verglichen: ${f.endeWegen}`);
  }
  if (j.length === 0) texte.push("Jahre: keine Grenze, weil sich die beiden Wege nicht vergleichen lassen.");
  else {
    const wechsel = j.filter((a, i) => i > 0 && j[i - 1]!.mehrAls !== a.mehrAls).length;
    const teile = j.map((a) => `${a.von === a.bis ? `bei ${a.von} ${a.von === 1 ? "Jahr" : "Jahren"}` : `bei ${a.von} bis ${a.bis} Jahren`} ${vorn(name, a)}`);
    texte.push(`Jahre bis zum Verkauf: ${wechsel === 0 ? "keine Grenze" : wechsel === 1 ? "eine Grenze" : `${wechsel} Grenzen`}, ${teile.join(", ")}.`);
  }
  if (ohne.length > 0) texte.push(`Nicht verglichen: ${bereiche(ohne)} ${ohne.length === 1 && ohne[0] === 1 ? "Jahr" : "Jahre"}. Meist geht dort ein Weg nicht, z. B. wegen der Umsatzgrenze für Kleinunternehmer oder weil die zehn Jahre an einem Wochenende enden.`);
  if (e.some((a, i) => i > 0 && a.von > e[i - 1]!.bis + 100)) texte.push("Dazwischen gibt es Einnahmen, bei denen ein Weg nicht geht. Dort ist nichts verglichen.");
  const fehlt = [
    ...(verlustFehlt.einnahmen ? [`bei Einnahmen zwischen ${rund(verlustFehlt.einnahmen.vonCent)} und ${rund(verlustFehlt.einnahmen.bisCent)}`] : []),
    ...(verlustFehlt.jahre.length > 0 ? [`bei ${bereiche(verlustFehlt.jahre)} ${verlustFehlt.jahre.join() === "1" ? "Jahr" : "Jahren"}`] : []),
  ];
  if (fehlt.length > 0) texte.push(`Nicht eingerechnet ist, was ein Verlust eurer Anteile an Steuern sparen kann: ${fehlt.join(" und ")}. Dort kann die Firma besser stehen als hier gezeigt.`);
  return texte;
}

function kippgrenze(d: Datei, weg: Fewoweg, kuerzung: Kuerzung, g: Grundlagen, name: string): Kippgrenze {
  const ohneVerlust: Datei[] = [];
  const beide = (x: Datei): [Wegergebnis, Wegergebnis] => [rechneWeg(x, weg, kuerzung, g), rechneWeg(x, "privat", kuerzung, g)];
  const abstand: Abstand = (x) => {
    const [a, b] = beide(x).map((w) => w.zahlen);
    if (!a || !b) return null;
    if ((a.anteilsverlust?.nichtGerechnetCent ?? 0) > 0) ohneVerlust.push(x);
    return a.plusCent - b.plusCent;
  };
  const einnahmen = sucheNachEinnahmen(d, abstand, HOECHSTE_ANLAGE);
  const betraege = ohneVerlust.splice(0).map((x) => x.einnahmen.gaeste);
  const wechselt = (a: Abschnitt, i: number, alle: readonly Abschnitt[]): boolean => i > 0 && alle[i - 1]!.mehrAls !== a.mehrAls;
  const einnahmenGrenzen = einnahmen.filter(wechselt).map((a) => {
    const privat = rechneWeg(mitEinnahmen(d, a.von), "privat", kuerzung, g).zahlen!;
    return { abCent: a.von, gewinnPrivatCent: privat.gewinnErstesJahrCent, danach: vorn("dieser Weg", a) };
  });
  const ende = einnahmen.at(-1)?.bis;
  const anfang = einnahmen[0]?.von;
  const warumNicht = (gaeste: Cent): string | null => {
    const [a, b] = beide(mitEinnahmen(d, gaeste));
    return b.gehtNicht ? `Privat geht dann nicht. ${b.gehtNicht}` : a.gehtNicht ? `Dieser Weg geht dann nicht. ${a.gehtNicht}` : null;
  };
  const { abschnitte: jahre, ohne } = sucheNachJahren(d, abstand);
  const fund: Fund = {
    einnahmen, einnahmenGrenzen,
    anfangWegen: anfang !== undefined && anfang > 0 ? warumNicht(anfang - 100) : null,
    endeWegen: ende !== undefined && ende < sucheBis(d, HOECHSTE_ANLAGE) ? warumNicht(ende + 100) : null,
    jahre, ohneJahre: ohne,
    verlustFehlt: { jahre: ohneVerlust.map((x) => x.jahre), einnahmen: betraege.length > 0 ? { vonCent: Math.min(...betraege), bisCent: Math.max(...betraege) } : null },
  };
  const { anfangWegen: _, endeWegen: __, ...gefunden } = fund;
  return { weg, name, ...gefunden, jahreGrenzen: jahre.filter(wechselt).map((a) => ({ ab: a.von, danach: vorn("dieser Weg", a) })), text: beschreibe(fund) };
}

const fristText = (ab: Tag): string => `Privat und in der GbR ist ein Verkauf sicher steuerfrei, wenn der Verkaufsvertrag ab dem ${tagAlsText(ab)} geschlossen wird.`;

const antraege = (wege: readonly Fewovergleichsweg[]): Wegzahlen["antrag"] => wege.find((w) => w.zahlen && (w.weg === "ug" || w.weg === "gmbh"))?.zahlen?.antrag ?? [];

function hinweise(d: Datei, wege: readonly Fewovergleichsweg[], g: Grundlagen): string[] {
  const privat = wege[0]!.zahlen;
  const verluste = wege.filter((w) => (w.zahlen?.anteilsverlust?.gespartCent ?? 0) > 0);
  const gmbh = wege.find((w) => w.weg === "gmbh")?.zahlen;
  const antrag = antraege(wege);
  return [
    "Das ist eine Rechnung mit deinen Annahmen, keine Empfehlung und keine Prognose. Gerechnet ist mit dem Recht vom 02.01.2027, auch für spätere Jahre. Andere Annahmen können die Reihenfolge umdrehen.",
    d.gewerbe
      ? "Gerechnet ist ein Gewerbe, wie angegeben. Dann ist auch privat und in der GbR jeder Verkauf steuerpflichtig, egal nach wie vielen Jahren. Ob es wirklich ein Gewerbe ist, entscheidet das Finanzamt."
      : "Gerechnet ist eine private Vermietung, kein Gewerbe. Das beruht auf deinen Antworten. Kommen Leistungen wie in einem Hotel dazu, kann das Finanzamt ein Gewerbe sehen. Dann stimmt die Rechnung nicht mehr, auch der Verkauf nach zehn Jahren ist dann nicht steuerfrei.",
    ...(privat?.verkauf.steuerfreiAb ? [fristText(privat.verkauf.steuerfreiAb)] : []),
    ...(verluste.length > 0 ? [`Verlust eurer Anteile: Am Ende kommt weniger zurück, als ihr eingezahlt habt. Eingerechnet ist, was das an Steuern spart: ${verluste.map((w) => `${w.name} ${alsText(w.zahlen!.anteilsverlust!.gespartCent)}`).join(", ")}. Es zählen ${g.saetze.wert("anteilsverlustTeil")} % des Verlusts mit dem Satz bei der Auszahlung (§ 17 Abs. 4 und § 3c Abs. 2 EStG), in der Regel erst, wenn die Firma ganz abgewickelt ist. ${SATZ_BEI_VERLUST}`] : []),
    ...(antrag.some((a) => a.mitAntrag) ? [`Auszahlung aus der Firma: Für ${antrag.filter((a) => a.mitAntrag).map((a) => a.name).join(" und ")} ist mit dem Antrag auf das Teileinkünfteverfahren gerechnet, weil das weniger Steuer ergibt: Nur ${100 - g.ausschuettung.wert("teileinkuenfteSteuerfrei")} % zählen, aber mit dem eigenen Steuersatz. Der Antrag muss spätestens mit der Steuererklärung gestellt sein (§ 32d Abs. 2 Nr. 3 EStG).`] : []),
    ...(d.lage.art === "bestand" && d.lage.erwerb !== "kauf" ? [`Die Wohnung ist ${d.lage.erwerb === "schenkung" ? "geschenkt" : "geerbt"}: Es zählen Vertrag, Kosten und Abschreibung von dem, der zuletzt gekauft hat, nicht der Wert bei der ${d.lage.erwerb === "schenkung" ? "Schenkung" : "Erbschaft"} (§ 23 Abs. 1 Satz 3 EStG, § 11d EStDV). ${d.lage.erwerb === "erbschaft" && d.kredit.betrag > 0 ? "Ein Kredit, der zum Erbe gehört, ändert daran nichts. " : ""}Steuer auf die ${d.lage.erwerb === "schenkung" ? "Schenkung" : "Erbschaft"} selbst ist nicht gerechnet.${d.lage.erwerb === "schenkung" && d.kredit.betrag > 0 ? " Der Kredit darf nicht mit der Schenkung übernommen sein. Sonst ist das eine Gegenleistung, und die Rechnung stimmt nicht." : ""}`] : []),
    ...(gmbh && gmbh.eingezahltCent - gmbh.nachgelegtCent < 2_500_000 ? ["GmbH: Sie braucht mindestens 25.000 € Stammkapital, davon zur Gründung in der Regel 12.500 € auf dem Konto. In der Rechnung steckt weniger eigenes Geld."] : []),
    ...(d.lage.art === "bestand" ? [
      "Wechsel in die Firma: Gerechnet ist immer mit dem Marktwert. Ist der Preis höher, kann das eine verdeckte Gewinnausschüttung sein, ist er niedriger, eine verdeckte Einlage.",
      "Der private Kredit wird beim Wechsel abgelöst, und die Firma nimmt einen gleich hohen auf. Den übrigen Kaufpreis lasst ihr als Einlage in der Firma. Die Kosten für die Ablösung mindern hier keine Steuer.",
    ] : []),
    ...(d.lage.art === "bestand" && d.gbr ? [`GbR: Grunderwerbsteuer fällt nicht an, wenn jeder in der GbR so viel Anteil hat wie vorher an der Wohnung. Sinkt ein Anteil in den nächsten ${g.w.wert("gbrBehaltefrist")} Jahren, fällt sie dafür nachträglich an (§ 5 Abs. 3 GrEStG).`] : []),
    ...(d.lage.art === "bestand" && d.gbr?.anteilGeschenkt ? ["GbR: Ein verschenkter Anteil kann Schenkungsteuer kosten. Sie ist hier nicht gerechnet, dafür gibt es den Befehl „schenkung“. Ohne sie ist das Ergebnis der GbR nur ein Zwischenstand. Verschenkt werden muss der Anteil an der Wohnung, bevor sie in die GbR geht."] : []),
    ...(d.nutzung.selbstnutzung !== "keine" ? [
      "Eigene Nutzung: Privat zählen die Kosten der Wohnung nur zum Teil. In der Firma zählen sie ganz, dafür muss die Firma Miete von euch bekommen. Was zur angemessenen Miete fehlt, gilt als verdeckte Gewinnausschüttung: Die Firma versteuert es, und ihr auch.",
      ...(d.personen.length > 1 ? ["Eigene Nutzung: Gerechnet ist, als hätten alle sie im Verhältnis ihrer Anteile. Nutzt nur einer die Wohnung, ist die Steuer bei jedem anders."] : []),
      ...(d.gewinnabsicht === "offen" ? ["Eigene Nutzung: Ob sich die Vermietung auf Dauer lohnt, ist offen. Ohne positive Prognose zählen Verluste privat nicht."] : []),
    ] : []),
    ...(d.gewerbe ? ["Gewerbe: Die Gewerbesteuer ist auf die Einkommensteuer angerechnet (§ 35 EStG). Ist dein Durchschnittssatz sehr niedrig, kann weniger angerechnet werden."] : []),
    ...(d.lage.art === "kauf" && d.personen.some((p) => new Set([p.anteile.privat, p.anteile.firma, ...(d.gbr ? [p.anteile.gbr] : [])]).size > 1) ? ["Anteile: Sie sind nicht auf jedem Weg gleich. Zahlt einer für den anderen mit, kann das eine Schenkung sein. Schenkungsteuer ist hier nicht gerechnet."] : []),
  ];
}

/** Erklärungen zum Nachlesen. Keine davon ändert, wie das Ergebnis zu lesen ist. */
function einzelheiten(d: Datei, wege: readonly Fewovergleichsweg[], g: Grundlagen): string[] {
  const antrag = antraege(wege);
  return [
    "Gäste zahlen auf jedem Weg gleich viel. Einnahmen, Kosten und Wert ändern sich jedes Jahr gleich. Kosten der GbR oder Firma steigen wie die anderen Kosten.",
    "Kleinunternehmer: Im ersten Jahr rechnet das Programm immer mit der unteren Grenze, auch wenn du schon länger vermietest.",
    "Einlagen kommen nur ohne Steuer zurück, wenn das Finanzamt sie im Einlagekonto festgestellt hat (§ 27 KStG).",
    "Möbel werden gleichmäßig abgeschrieben und am Ende zum Restwert verkauft. Neue Möbel gehören in die Kosten.",
    `Suche nach der Grenze: Gesucht wird bis zum ${EINNAHMEN_FAKTOR}-fachen der Einnahmen. Kosten für Gäste wachsen mit. Geprüft sind ${EINNAHMEN_SCHRITTE} Schritte, zwei Wechsel innerhalb eines Schritts können fehlen. Bei den Jahren ist jede Dauer von 1 bis 40 einzeln gerechnet, mit dem Verkauf am selben Tag im Jahr.`,
    ...(d.gewerbe ? [] : [`Abschreibung: Eine Ferienwohnung gilt nicht als Wohnraum. In der Firma sind es deshalb ${g.w.wert("afaBetrieb")} % im Jahr, wenn der Bauantrag nach dem 31.03.1985 gestellt wurde, privat richtet sich der Satz nach dem Baujahr (§ 7 Abs. 4 EStG).`]),
    ...(antrag.some((a) => a.mitAntrag === false) ? [`Auszahlung aus der Firma: Für ${antrag.filter((a) => a.mitAntrag === false).map((a) => a.name).join(" und ")} ist mit 25 % und Soli gerechnet. Mit dem Antrag auf das Teileinkünfteverfahren wäre es nicht weniger.`] : []),
    ...(antrag.some((a) => a.mitAntrag === null) ? [`Auszahlung aus der Firma: Unter ${g.ausschuettung.wert("teileinkuenfteBeteiligung")} % Anteil ist mit 25 % und Soli gerechnet.`] : []),
    "Umsatzsteuer: Kurze Vermietung ist nicht steuerfrei. Die Übernachtung hat 7 %, Extras 19 %. Privat zählen für die Grenze der Kleinunternehmer alle deine Umsätze zusammen, eine GbR oder Firma zählt für sich (§ 19 UStG).",
    ...(d.gewerbe ? ["Gewerbe: Mit dem Verkauf endet der Betrieb. Auf diesen Gewinn zahlen Einzelpersonen und die GbR Einkommensteuer, aber keine Gewerbesteuer (R 7.1 Abs. 3 GewStR)."] : []),
    "GbR: Gerechnet ist eine GbR, die nur vermietet. Tut sie daneben etwas Gewerbliches, kann alles gewerblich werden (§ 15 Abs. 3 Nr. 1 EStG).",
  ];
}

export function berechneFerienwohnungsvergleich(inhalt: string): Ferienwohnungsvergleich {
  const d = leseFerienwohnungsvergleich(inhalt);
  const g = ladeGrundlagen(d.startjahr);
  const ausfall = kuerzungAusfall(d);
  const moeglich: Kuerzung = d.verkauf.uebergangZumJahresende ? "immer" : "ohne-verkaufsjahr";
  const einzeln = (Object.keys(FEWO_WEGE) as Fewoweg[]).map((weg) => ({ weg, ...rechneWeg(d, weg, "keine", g) }));
  const privat = einzeln[0]!.zahlen;
  const gegenPrivat = (z: Wegzahlen): Cent | null => (privat ? z.plusCent - privat.plusCent : null);
  const wege = einzeln.map(({ weg, zahlen, gehtNicht }): Fewovergleichsweg => {
    const mit = zahlen && ausfall.length === 0 && (weg === "ug" || weg === "gmbh") ? rechneWeg(d, weg, moeglich, g).zahlen : null;
    return {
      weg, name: FEWO_WEGE[weg], gehtNicht, zahlen, mehrAlsPrivatCent: zahlen ? gegenPrivat(zahlen) : null,
      mitKuerzung: mit ? { kuerzung: moeglich, gewerbesteuerCent: mit.gewerbesteuerCent, plusCent: mit.plusCent, mehrAlsPrivatCent: gegenPrivat(mit) } : null,
    };
  });
  const gerechnet = wege.filter((w) => w.zahlen);
  if (gerechnet.length === 0) throw new SteuernFehler(wege.map((w) => `${w.name}: ${w.gehtNicht!}`));
  const ertrag = gemeinsamerErtrag(d);
  for (const { name, zahlen } of gerechnet) {
    const abzuege = Object.values(zahlen!.abzuege).reduce((a, b) => a + b, 0);
    // Zweite Probe über die Posten. Nur beim Runden der Möbel darf ein Cent je Jahr fehlen.
    if (Math.abs(ertrag - abzuege - zahlen!.plusCent) > d.jahre) throw new SteuernFehler(`Interner Fehler: Die Posten von ${name} ergeben nicht das Ergebnis.`);
  }
  const { startwert, preis } = werte(d);
  const paare = privat ? wege.filter((w) => w.weg !== "privat" && w.zahlen).flatMap((w) => [
    kippgrenze(d, w.weg, "keine", g, w.name), ...(w.mitKuerzung ? [kippgrenze(d, w.weg, moeglich, g, w.name + MIT_KUERZUNG)] : []),
  ]) : [];
  const nurSonst: Record<string, boolean> = { kuerzungFerienwohnung: !d.gewerbe, angemesseneMiete: d.eigeneMiete !== null, ermaessigungHoechstbetrag: d.gewerbe !== null, fristWochenende: !d.gewerbe, verlustjahrKuerzung: ausfall.length === 0 };
  return {
    art: "ferienwohnungsvergleich", name: d.name, von: d.startjahr, bis: d.startjahr + d.jahre - 1, ausgangslage: d.lage.art, einordnung: d.gewerbe ? "gewerbe" : "vermietung",
    startwertCent: startwert, verkaufspreisCent: preis, gemeinsamerErtragCent: ertrag, wege, ergebnis: ergebnisText(d, wege, g), kippgrenzen: paare, kuerzungAusgefallen: ausfall,
    annahmen: [
      `Die Rechnung beginnt am 01.01.${d.startjahr} und endet mit dem Verkauf Ende ${d.startjahr + d.jahre - 1}. Dann wird der Kredit zurückgezahlt und alles Geld ausgezahlt. Verkauft wird für ${alsText(preis)}. Das ist ${d.lage.art === "kauf" ? "der Kaufpreis" : "der heutige Wert"} mit deiner Annahme, wie er sich jedes Jahr ändert, auf jedem Weg gleich.`,
      "Reicht das Geld nicht, legt ihr es nach. Was übrig bleibt, liegt ohne Zinsen auf dem Konto. „Plus“ zieht alles ab, was ihr eingezahlt oder sonst dafür gezahlt habt.",
      "Jeder Euro wirkt mit dem angegebenen Steuersatz. Gründungskosten mindern keine Steuer. Ein Verlust aus einem privaten Verkauf auch nicht.",
      "UG und GmbH gründet ihr neu für diese Wohnung und löst sie nach dem Verkauf auf.",
      d.auszahlung === "jaehrlich"
        ? "Die Firma zahlt jedes Jahr aus, was als Gewinn da ist und auf dem Konto liegt. Die UG behält ein Viertel des Gewinns als Rücklage (§ 5a Abs. 3 GmbHG). Den Rest gibt es nach dem Verkauf."
        : "Die Firma zahlt erst nach dem Verkauf aus, erst den Gewinn, dann die Einlagen. Bis dahin bleibt das Geld in der Firma.",
    ],
    hinweise: hinweise(d, wege, g), einzelheiten: einzelheiten(d, wege, g), geplant: [...GEPLANTE_GESETZE],
    offen: Object.entries(g.w.datei.werte).filter(([name, x]) => x.status === "offen" && (nurSonst[name] ?? true)).map(([, x]) => x.text),
    nichtUnterstuetzt: FEWO_VERGLEICH_NICHT_UNTERSTUETZT,
    quellen: [
      ...Object.values(g.w.datei.quellen),
      ...["kstg23", "kstg27", "solzg4", "gewstg16", "estg10d", "estg32d"].map((n) => g.saetze.datei.quellen[n]!), g.ausschuettung.datei.quellen["estg3"]!,
      ...(wege.some((x) => x.zahlen?.anteilsverlust) || paare.some((k) => k.verlustFehlt.jahre.length > 0 || k.verlustFehlt.einnahmen) ? ["estg17", ...ANTEILSVERLUST_QUELLEN].map((n) => g.saetze.datei.quellen[n]!) : []),
    ],
  };
}
