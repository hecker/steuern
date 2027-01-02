import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, summe } from "../gemeinsam/geld.ts";
import { JAHRESBEREICH, type Kippsuche, type Kippwerte, betragsbereich, sucheKippgrenze, unabhaengigVon } from "../gemeinsam/kippgrenze.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { ANTEILSVERLUST_QUELLEN, type Anteilsverlust, SATZ_BEI_VERLUST, anteilsverlust } from "../holding/anteilsverlust.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { AKTIEN_NICHT_UNTERSTUETZT, ANLAGE_NICHT_UNTERSTUETZT, type Aktienvergleichsdatei, type Anlageart, type Geldherkunft } from "./format.ts";
import { HOECHSTE_ANLAGE, leseAktienvergleich } from "./lesen.ts";
import { type Holdingjahr, Holdingweg, type Privatjahr, Privatweg, abgeltungsteuer, koerperschaftsteuersatz } from "./wege.ts";

export { type Holdingjahr, type Privatjahr, abgeltungsteuer, koerperschaftsteuersatz } from "./wege.ts";

export interface Vergleichsjahr {
  jahr: number;
  koerperschaftsteuersatz: number;
  privat: Privatjahr;
  holding: Holdingjahr;
  /** Nur bei Geld aus der Holding: ausgeschüttet, versteuert und wieder eingelegt */
  einlage?: Holdingjahr;
}

export interface Holdingergebnis {
  steuernCent: Cent;
  kostenCent: Cent;
  bleibtInHoldingCent: Cent;
  einlagenrueckzahlungCent: Cent;
  ausschuettungCent: Cent;
  steuerAusschuettungCent: Cent;
  /** Kommt weniger zurück als eingezahlt. Die Ersparnis steckt in „privatAusgeschuettetCent“ */
  anteilsverlust: Anteilsverlust | null;
  privatAusgeschuettetCent: Cent;
}

export interface Aktienvergleich {
  art: "aktienvergleich";
  name: string;
  anlage: Anlageart;
  herkunft: Geldherkunft;
  von: number;
  bis: number;
  verlauf: Vergleichsjahr[];
  /** Eigenes Geld, auf allen Wegen gleich viel. Liegt das Geld schon in der Holding, nur das Nachgelegte */
  eingezahltCent: Cent;
  privat: { steuernCent: Cent; nachVerkaufCent: Cent; verlustCent: Cent };
  holding: Holdingergebnis;
  /** Nur bei Geld aus der Holding: Was nach der Ausschüttung am Anfang privat ankommt, und der Weg zurück in die Holding */
  ausschuettungAmAnfang?: { betragCent: Cent; steuerCent: Cent; bleibtCent: Cent };
  einlage?: Holdingergebnis;
  /** Nur Bitcoin: der private Weg, wenn der Entwurf Gesetz würde. Kein geltendes Recht */
  geplant?: { steuernCent: Cent; nachVerkaufCent: Cent };
  /** Am meisten privat auf dem Konto, wenn am Ende alles ausgezahlt ist */
  kippgrenzen: Kippsuche[];
  annahmen: string[];
  hinweise: string[];
  nichtUnterstuetzt: readonly string[];
  quellen: Quelle[];
}

interface Wege { verlauf: Vergleichsjahr[]; eingezahlt: Cent; steuerAmAnfang: Cent; privatesGeld: Cent; privat: Privatweg; inHolding: Holdingergebnis; zurueck: Holdingergebnis | null }

function rechneWege(d: Aktienvergleichsdatei): Wege {
  const w = ladeWissen("aktienvergleich", d.startjahr);
  const ausHolding = d.herkunft === "holding";
  const verlauf: Vergleichsjahr[] = [];
  // Liegt das Geld schon in der Holding, kostet der Weg auf das private Konto zuerst Steuer.
  const steuerAmAnfang = ausHolding ? abgeltungsteuer(d.anlagebetrag, d.freierPauschbetrag, w) : 0;
  const privatesGeld = d.anlagebetrag - steuerAmAnfang;
  const privat = new Privatweg(privatesGeld, d, w);
  const holding = new Holdingweg(d.anlagebetrag - d.gruendungskosten, ausHolding ? 0 : d.anlagebetrag, d, w);
  const einlage = ausHolding ? new Holdingweg(privatesGeld, privatesGeld, d, w) : null;
  let eingezahlt = ausHolding ? 0 : d.anlagebetrag;

  for (let i = 0; i < d.jahre; i++) {
    const jahr = d.startjahr + i;
    const letztes = i === d.jahre - 1;
    // Die Ausschüttung am Anfang verbraucht den Pauschbetrag des ersten Jahres.
    const pauschbetrag = ausHolding && i === 0 ? Math.max(d.freierPauschbetrag - d.anlagebetrag, 0) : d.freierPauschbetrag;
    const p = privat.rechne(letztes, pauschbetrag);
    const h = holding.rechne(jahr, letztes);
    const e = einlage?.rechne(jahr, letztes);
    // Fehlt auf einem Weg Geld für Kosten oder Steuern, kommt auf allen Wegen gleich viel dazu. So bleibt das eigene Geld gleich.
    const nachgelegt = Math.max(p.fehlt, h.fehlt, e?.fehlt ?? 0);
    const mit = <T extends { nachgelegtCent: Cent; wertEndeCent: Cent }>(weg: Privatweg | Holdingweg, x: T): T => {
      weg.legeNach(nachgelegt);
      return { ...x, nachgelegtCent: nachgelegt, wertEndeCent: weg.wert };
    };
    eingezahlt += nachgelegt;
    verlauf.push({ jahr, koerperschaftsteuersatz: koerperschaftsteuersatz(jahr, w), privat: mit(privat, p.jahr), holding: mit(holding, h.jahr), ...(einlage && e ? { einlage: mit(einlage, e.jahr) } : {}) });
  }

  const ergebnis = (weg: Holdingweg, jahre: readonly Holdingjahr[]): Holdingergebnis => {
    // Erst der Gewinn, dann die Einlagen (§ 27 Abs. 1 Satz 3 KStG). Die Rückzahlung der Einlagen ist steuerfrei.
    const ausschuettung = Math.max(weg.wert - weg.einlagen, 0);
    const steuerAusschuettung = abgeltungsteuer(ausschuettung, d.freierPauschbetrag, w);
    // Gibt es die Holding weiter, steht der Verlust noch nicht fest (§ 17 Abs. 4 EStG). Dann fehlt der Steuersatz nicht.
    if (weg.wert < weg.einlagen && !ausHolding && d.steuersatzVerlust === null) {
      throw new SteuernFehler(`Aus der Holding kommt am Ende weniger zurück, als eingezahlt ist: ${alsText(weg.einlagen - weg.wert)} Verlust. Er kann deine Steuer auf andere Einkünfte senken (§ 17 Abs. 4 EStG). Trag dafür „steuersatzVerlust“ ein: deinen persönlichen Steuersatz im Jahr nach dem Verkauf, oder "0", wenn die Holding danach bestehen bleibt oder du dann keine anderen Einkünfte hast.`);
    }
    const verlust = anteilsverlust(weg.einlagen - weg.wert, ausHolding || !d.steuersatzVerlust ? null : { steuersatz: d.steuersatzVerlust, solidaritaetszuschlag: false }, w);
    return {
      steuernCent: summe(jahre.flatMap((v) => [v.koerperschaftsteuerCent, v.solidaritaetszuschlagCent, v.gewerbesteuerCent])),
      kostenCent: d.laufendeKosten * d.jahre + d.gruendungskosten, bleibtInHoldingCent: weg.wert,
      einlagenrueckzahlungCent: weg.wert - ausschuettung, ausschuettungCent: ausschuettung, steuerAusschuettungCent: steuerAusschuettung,
      anteilsverlust: verlust, privatAusgeschuettetCent: weg.wert - steuerAusschuettung + (verlust?.gespartCent ?? 0),
    };
  };
  return {
    verlauf, eingezahlt, steuerAmAnfang, privatesGeld, privat, inHolding: ergebnis(holding, verlauf.map((v) => v.holding)),
    zurueck: einlage ? ergebnis(einlage, verlauf.flatMap((v) => v.einlage ?? [])) : null,
  };
}

/** Der höchste Satz, den die Datei bei „steuersatzVerlust“ zulässt */
const HOECHSTER_SATZ = 50 * EIN_PROZENT;

/** Privat auf dem Konto je Weg, genau wie in der Tabelle */
function endwerte(d: Aktienvergleichsdatei): Kippwerte {
  if (d.herkunft === "privat" && d.steuersatzVerlust === null) {
    return unabhaengigVon(endwerte({ ...d, steuersatzVerlust: 0 }), endwerte({ ...d, steuersatzVerlust: HOECHSTER_SATZ }), "Aus der Holding kommt dort weniger zurück, als eingezahlt ist. Wer vorn liegt, hängt dann an „steuersatzVerlust“, und der fehlt in der Datei.");
  }
  const { privat, inHolding, zurueck } = rechneWege(d);
  return { Privat: privat.wert, Holding: inHolding.privatAusgeschuettetCent, ...(zurueck ? { "Zurück eingelegt": zurueck.privatAusgeschuettetCent } : {}) };
}

/** So weit wird mindestens gesucht. Die festen Kosten der Holding zählen erst bei größeren Beträgen wenig. */
const MINDESTENS_BIS = 100_000_000;

const kippgrenzen = (d: Aktienvergleichsdatei): Kippsuche[] => [
  sucheKippgrenze({ was: "jahre", titel: "Jahre bis zum Verkauf", jetzt: d.jahre }, JAHRESBEREICH, (jahre) => endwerte({ ...d, jahre })),
  sucheKippgrenze(
    { was: "betrag", titel: "Betrag am Anfang, bei gleichen Kosten der Holding", jetzt: d.anlagebetrag },
    // Die Gründungskosten müssen in den Betrag passen.
    betragsbereich(Math.min(Math.ceil((d.gruendungskosten + 1) / 100_000) * 100_000, d.anlagebetrag), Math.min(Math.max(4 * d.anlagebetrag, MINDESTENS_BIS), HOECHSTE_ANLAGE)),
    (anlagebetrag) => endwerte({ ...d, anlagebetrag }),
  ),
];

export function berechneAktienvergleich(inhalt: string): Aktienvergleich {
  const d = leseAktienvergleich(inhalt);
  const w = ladeWissen("aktienvergleich", d.startjahr);
  const ausHolding = d.herkunft === "holding";
  const bis = d.startjahr + d.jahre - 1;
  const { verlauf, eingezahlt, steuerAmAnfang, privatesGeld, privat, inHolding, zurueck } = rechneWege(d);
  // Bei der Suche nach der Grenze zählt so ein Weg mit, er liegt dann hinten.
  if (inHolding.bleibtInHoldingCent < 0 || (zurueck && zurueck.bleibtInHoldingCent < 0)) throw new SteuernFehler("Die Kosten der Holding sind höher als ihr ganzes Vermögen. Ein Vergleich ergibt so keinen Sinn.");
  const steuernPrivat = summe(verlauf.map((v) => v.privat.steuerCent));
  const bitcoinsteuer = verlauf.at(-1)?.privat.steuerCent ?? 0;
  return {
    art: "aktienvergleich", name: d.name, anlage: d.anlage.art, herkunft: d.herkunft, von: d.startjahr, bis, verlauf, eingezahltCent: eingezahlt,
    privat: { steuernCent: steuernPrivat, nachVerkaufCent: privat.wert, verlustCent: privat.verlust },
    holding: inHolding,
    ...(zurueck ? {
      ausschuettungAmAnfang: { betragCent: d.anlagebetrag, steuerCent: steuerAmAnfang, bleibtCent: privatesGeld },
      einlage: zurueck,
    } : {}),
    ...(d.anlage.art === "bitcoin" ? { geplant: { steuernCent: privat.steuerNachEntwurf, nachVerkaufCent: privat.wert + bitcoinsteuer - privat.steuerNachEntwurf } } : {}),
    kippgrenzen: kippgrenzen(d),
    annahmen: annahmen(d, bis),
    hinweise: [
      "Das ist eine Rechnung mit deinen Annahmen, keine Empfehlung. Andere Annahmen können das Ergebnis umdrehen.",
      `Alle Sätze sind geltendes Recht mit Stand 01.01.2027, auch für spätere Jahre${bis >= 2028 ? ". Die Körperschaftsteuer sinkt danach von 15 % auf 14 % (2028), 13 % (2029), 12 % (2030), 11 % (2031) und 10 % (ab 2032)" : ""}. Ein Gesetz kann das ändern.`,
      ...anlagehinweise(d, w, privat.verlust),
      ...verlusthinweis(inHolding, zurueck, w),
    ],
    nichtUnterstuetzt: d.anlage.art === "aktien" && !ausHolding ? AKTIEN_NICHT_UNTERSTUETZT : [...AKTIEN_NICHT_UNTERSTUETZT, ...ANLAGE_NICHT_UNTERSTUETZT], quellen: quellenFuer(d, inHolding.anteilsverlust !== null || zurueck?.anteilsverlust != null),
  };
}

function verlusthinweis(holding: Holdingergebnis, zurueck: Holdingergebnis | null, w: Wissen): string[] {
  const verluste = [holding, zurueck].flatMap((x) => x?.anteilsverlust ?? []);
  if (verluste.length === 0) return [];
  // Die Holding gibt es auf jedem Weg weiter, wenn das Geld schon in ihr lag.
  if (zurueck) return ["Aus der Holding kommt weniger zurück, als du hier eingelegt hast. Dieser Verlust zählt für deine Steuer erst, wenn du die ganze Holding auflöst oder verkaufst (§ 17 EStG). Hier besteht sie weiter, deshalb ist dafür keine Ersparnis gerechnet."];
  const { verlustCent, gespartCent } = verluste[0]!;
  if (gespartCent === 0) return [`Verlust mit der Holding: Es kommen ${alsText(verlustCent)} weniger zurück, als du eingezahlt hast. Dafür ist keine Ersparnis gerechnet, weil „steuersatzVerlust“ 0 ist. Das passt, wenn die Holding danach bestehen bleibt oder du keine anderen Einkünfte hast.`];
  return [`Verlust mit der Holding: Es kommen ${alsText(verlustCent)} weniger zurück, als du eingezahlt hast. Davon zählen ${w.wert("anteilsverlustTeil")} % mit deinem persönlichen Steuersatz (§ 17 Abs. 4 und § 3c Abs. 2 EStG). Die Ersparnis von ${alsText(gespartCent)} ist eingerechnet. Das gilt, wenn du die Holding gegründet hast, genug andere Einkünfte hast und sie danach auflöst, in der Regel erst am Ende der Auflösung. Bleibt sie bestehen, trag bei „steuersatzVerlust“ "0" ein. ${SATZ_BEI_VERLUST}`];
}

/** Nur Quellen, die für diese Anlage gelten */
function quellenFuer({ anlage, startjahr }: Aktienvergleichsdatei, mitVerlust: boolean): Quelle[] {
  const fonds = ["invstg18", "invstg19", "invstg20", "invstg21"];
  const bitcoin = ["estg23", "kryptoBmf", "kryptoEntwurf"];
  const dazu: readonly string[] = { aktien: [], "auslaendische-aktien": ["kstg26"], aktienfonds: fonds, mischfonds: fonds, bitcoin }[anlage.art];
  const eigene = Object.entries(ladeWissen("aktienvergleich", startjahr).datei.quellen).filter(([name]) => ![...fonds, ...bitcoin, "kstg26", ...ANTEILSVERLUST_QUELLEN].includes(name) || dazu.includes(name) || (mitVerlust && ANTEILSVERLUST_QUELLEN.includes(name)));
  const { bzst, estg34c } = ladeWissen("wertpapiere", startjahr).datei.quellen;
  return [...eigene.map(([, q]) => q), ladeWissen("verluste", startjahr).datei.quellen["wachstumschancen"]!, ...(anlage.art === "auslaendische-aktien" ? [estg34c, bzst].filter((q) => q !== undefined) : [])];
}

function annahmen(d: Aktienvergleichsdatei, bis: number): string[] {
  const { anlage } = d;
  const fonds = anlage.art === "aktienfonds" || anlage.art === "mischfonds";
  const bitcoin = anlage.art === "bitcoin";
  const ausHolding = d.herkunft === "holding";
  return [
    `${bitcoin ? "Der Kurs entwickelt" : fonds ? "Ausschüttung und Kurs entwickeln" : "Dividende und Kurs entwickeln"} sich jedes Jahr gleich, wie in der Datei angegeben. In Wirklichkeit ${bitcoin ? "schwankt er" : "schwanken sie"}, auch stark nach unten.`,
    bitcoin ? `Gekauft wird am Anfang von ${d.startjahr}, verkauft wird alles Ende ${bis}.`
      : fonds ? `Ausschüttungen werden nach Steuern am Anfang des nächsten Jahres wieder in denselben Fonds gesteckt. Verkauft wird alles Ende ${bis}.`
      : `Dividenden werden nach Steuern am Jahresende wieder in dieselben Aktien gesteckt. Verkauft wird alles Ende ${bis}.`,
    anlage.art === "aktien" && !ausHolding ? "Reichen die Dividenden nicht für die Kosten der Holding, legt der Gesellschafter den Rest ein. Privat wird dann gleich viel zusätzlich angelegt."
      : "Fehlt auf einem Weg Geld für Kosten oder Steuern, kommt am Jahresende eigenes Geld dazu, auf allen Wegen gleich viel. Was ein Weg davon nicht braucht, wird angelegt.",
    ausHolding ? "Die laufenden Kosten sind nur die, die durch diese Anlage dazukommen. Die Holding gibt es auf jedem Weg weiter."
      : `Die Gründungskosten mindern das Geld, aber keine Steuer. Die laufenden Kosten sind ${fonds ? "abziehbar, der Teil für den Fonds nur so weit, wie seine Erträge zu versteuern sind" : "voll abziehbar"}.`,
    "„Privat ausgeschüttet“ heißt: Die Holding zahlt danach alles aus, zuerst den Gewinn, dann die Einlagen. Einlagen sind nur steuerfrei, wenn das Finanzamt sie im Einlagekonto festgestellt hat. Für Stammkapital ist eine Herabsetzung oder Auflösung nötig, ihre Kosten fehlen hier.",
    ...(bitcoin ? [] : ["Einbehaltene Kapitalertragsteuer bekommt die Holding im selben Jahr voll angerechnet."]),
    ...(ausHolding ? ["Das Geld in der Holding ist Gewinn, der am Anfang frei ausgeschüttet werden darf. Die Ausschüttung verbraucht den Pauschbetrag des ersten Jahres."] : []),
    ...(fonds ? [`Der Basiszins ist jedes Jahr ${String(anlage.basiszins / 1_000_000).replace(".", ",")} %, wie in der Datei angegeben. In Wirklichkeit gibt ihn das BMF jedes Jahr neu bekannt.`, "Die Kosten im Fonds selbst stecken schon in deiner Annahme zum Kurs."] : []),
    ...(anlage.art === "auslaendische-aktien" ? ["Alle Aktien kommen aus Ländern mit denselben Sätzen. Was von der ausländischen Steuer nicht anrechenbar ist, gilt als verloren. Zahlt das Land es auf Antrag zurück, sieht das Ergebnis besser aus.", "Alle laufenden Kosten der Holding hängen an diesen Aktien. Sie mindern deshalb auch, wie viel ausländische Steuer anrechenbar ist."] : []),
    ...(bitcoin ? [`Innerhalb eines Jahres gilt privat der Steuersatz von ${String(anlage.steuersatz / EIN_PROZENT).replace(".", ",")} % aus der Datei. Solidaritätszuschlag kommt nicht dazu. Fällt er bei dir an, trag den Satz mit Zuschlag ein, z. B. 44,31 statt 42.`, "Andere private Verkäufe gibt es in dem Jahr nicht. Sie würden die Freigrenze mit verbrauchen."] : []),
  ];
}

function anlagehinweise(d: Aktienvergleichsdatei, w: ReturnType<typeof ladeWissen>, verlust: Cent): string[] {
  const { anlage } = d;
  switch (anlage.art) {
    case "aktien":
    case "auslaendische-aktien":
      return [
        `Dividenden sind in der Holding voll zu versteuern, weil sie weniger als ${w.wert("streubesitzGrenze")} % der Firma hält. Nur Gewinne aus dem Verkauf sind zu 95 % frei. Ab ${w.wert("streubesitzGrenze")} % und ab ${w.wert("schachtelGrenze")} % gelten für Dividenden andere Regeln.`,
        ...(anlage.art === "auslaendische-aktien" ? ["Ausländische Steuer mindert privat die Abgeltungsteuer und in der Holding nur die Körperschaftsteuer, nicht die Gewerbesteuer. Was über die deutsche Steuer hinausgeht, verfällt (§ 32d Abs. 5 EStG, § 26 KStG)."] : []),
        ...(verlust > 0 ? ["Privat bleibt ein Verlust aus Aktien. Er mindert nur spätere Gewinne aus Aktien und ist hier nicht bewertet. In der Holding mindert der Verlust aus den Aktien ihre Steuer nicht."] : []),
      ];
    case "aktienfonds":
    case "mischfonds": {
      const g = ladeWissen("wertpapiere", d.startjahr);
      const name = anlage.art === "aktienfonds" ? "Aktienfonds" : "Mischfonds";
      const satz = anlage.art === "aktienfonds" ? "teilfreistellungAktienfonds" : "teilfreistellungMischfonds";
      return [
        `${name}: Steuerfrei bleiben privat ${w.wert(satz)} % der Erträge, in der Holding ${g.wert(satz)} %, bei der Gewerbesteuer nur die Hälfte davon. Das gilt nur, solange der Fonds die Aktienquote einhält (§ 20 InvStG).`,
        "Auch ohne Ausschüttung fällt jedes Jahr Steuer auf die Vorabpauschale an, wenn der Kurs steigt. Beim Verkauf wird sie abgezogen (§§ 18 und 19 InvStG).",
        "Ob Buchhaltung und Abschluss einer Holding, die nur Fonds hält, zu den Kosten des Fonds zählen, ist nicht ausdrücklich geregelt. Zählen sie dazu, ist die Steuer der Holding höher. Rechne im Zweifel beides.",
        ...(verlust > 0 ? ["Privat bleibt ein Verlust aus dem Fonds. Er mindert spätere Kapitalerträge und ist hier nicht bewertet. Auch in der Holding sind Verluste am Ende nicht bewertet."] : []),
      ];
    }
    case "bitcoin":
      return [
        "Geplant, aber nicht beschlossen: Gewinne mit Bitcoin, die nach dem 31.12.2026 gekauft wurden, sollen privat auch nach mehr als einem Jahr mit 25 % und Solidaritätszuschlag versteuert werden. Das steht in einem Entwurf des BMF vom 30.09.2026. Die Rechnung nutzt geltendes Recht. Das Ergebnis nach dem Entwurf steht getrennt daneben und kann sich noch ändern.",
        `Privat ist der Gewinn nach geltendem Recht frei, wenn zwischen Kauf und Verkauf mehr als ein Jahr liegt. Sonst gilt der persönliche Steuersatz, sobald der Gewinn ${alsText(w.wert("freigrenzeKrypto"))} erreicht (§ 23 EStG). In der Holding gibt es keine Haltefrist, der Gewinn ist immer voll zu versteuern.`,
        ...(verlust > 0 ? ["Privat bleibt ein Verlust. Nach mehr als einem Jahr zählt er steuerlich nicht. In der Holding bleibt er als Verlustvortrag, der hier nicht bewertet ist."] : []),
      ];
  }
}
