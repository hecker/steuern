import type { Ausgabe, Buchhaltung } from "../buchungen/format.ts";
import { jahrVon, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsEingabe, alsText, prozent, summe } from "../gemeinsam/geld.ts";
import { textpruefungHinweis } from "../gemeinsam/nebenleistungen.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import {
  type Bilanz, type Gewerbesteuer, type Koerperschaftsteuer, type Posten, type Saldo, type Steueraufwand, type Termin,
  VERLUST_GRUENDUNG, berechneFristen, bilanzposten, erstelleGuv, pruefeKapital, vorBeginn,
} from "../holding/abschluss.ts";
import { type Eintragung, ausfuellhilfe } from "../holding/ausfuellhilfe.ts";
import { NICHT_EINGEFORDERT, einlagenhinweise, einlagenstand, pruefeDeckung, pruefeStand } from "../holding/einlagen.ts";
import { type Gruendungsergebnis, eroeffnungsbilanz, gekuerzterFreibetrag, gewerbesteuerBeginn, gruendungshinweise, hochgerechneterUmsatz, pruefeFreibetrag, pruefeGruendungskosten, pruefeEinzahlung } from "../holding/gruendung.ts";
import type { Buchungssatz, Journal } from "../holding/konten.ts";
import { type Offenlegung, pruefeOffenlegung } from "../holding/offenlegung.ts";
import { gewerbesteuer, koerperschaftsteuer, ugRegelnGelten, ugRuecklage } from "../holding/steuern.ts";
import { VERLUSTJAHR, verlustbescheidHinweise } from "../verluste/bescheid.ts";
import { verlustabzug } from "../verluste/verlustabzug.ts";
import { type Anlagenspiegel, anlagenspiegel } from "./anlagen.ts";
import { stichtag } from "../fahrzeug/monate.ts";
import { NUR_UEBERLASSEN, firmenwagen, ueberlassungsmonate } from "../fahrzeug/ueberlassung.ts";
import { FINANZIERUNGSKONTEN, GmbhBuchhalter, NICHT_ABZIEHBAR } from "./buchen.ts";
import type { Abschlussangaben } from "./format.ts";
import { GMBH_AKTIVA, GMBH_GUV, GMBH_KONTEN, GMBH_PASSIVA, ZINSEN_FUER_DARLEHEN } from "./konten.ts";

export interface Gmbhabschluss {
  art: "gmbh";
  jahr: number;
  firma: string;
  /** Nur im Gründungsjahr */
  gruendung: Gruendungsergebnis | null;
  bilanz: Omit<Bilanz, "davonForderungenGegenGesellschafterCent">;
  guv: Posten[];
  ergebnisVorSteuernCent: Cent;
  jahresergebnisCent: Cent;
  /** Nur UG */
  einstellungRuecklageCent: Cent;
  koerperschaftsteuer: Koerperschaftsteuer;
  gewerbesteuer: Gewerbesteuer;
  steueraufwand: Steueraufwand;
  steuerlichesEinlagekontoCent: Cent;
  anlagenspiegel: Anlagenspiegel;
  offenlegung: Offenlegung;
  anhang: string[];
  fristen: Termin[];
  ausfuellhilfe: Eintragung[];
  saldenliste: Saldo[];
  buchungen: Buchungssatz[];
  /** Für die Abschlussdatei des nächsten Jahres, Beträge schon als Text */
  folgejahr: { vorjahr: Record<string, unknown>; rueckstellungen: Record<string, string>[]; darlehen: Record<string, string>[] };
  hinweise: string[];
  nichtUnterstuetzt: readonly string[];
}

export const GMBH_NICHT_UNTERSTUETZT: readonly string[] = [
  "Gründungsjahr mit Sacheinlage, mit einem Firmenwagen vor dem Beginn der Gewerbesteuer, mit offenen Einlagen und Aufgeld zugleich, mit Kosten aus der Zeit vor dem Notartermin oder mit höheren Gründungskosten als im Gesellschaftsvertrag",
  "Auflösung, Erhöhung des Stammkapitals, freiwillige Einlagen, Beteiligungen und Immobilien",
  "Fahrzeuge, außer Autos, die eine angestellte Person laut Vertrag privat fahren darf (Firmenwagen)",
  "Mietkauf von Autos, Leasing mit fest vereinbartem Kauf oder Verlängerung und eine Sonderzahlung beim Leasing, die erst in einem späteren Jahr als dem Beginn bezahlt ist",
  "Ausschüttungen, die nicht im selben Jahr beschlossen, ausgezahlt und versteuert wurden, Vorabausschüttungen und Auszahlungen aus Rücklagen",
  "Ausschüttungen mit nicht eingefordertem Stammkapital, wenn danach Rücklagen und Gewinnvortrag kleiner sind als der Teil, der am 1. Januar nicht eingefordert war",
  "Steuern, Zinsen und Zuschläge des Finanzamts und Bußgelder unter den Ausgaben, wenn der Text sie nicht nennt",
  "Angefangene Aufträge, unsichere Forderungen, Fremdwährung, Betriebsrenten, Zuschüsse",
  "Außerplanmäßige Abschreibungen, Sammelposten, degressive Abschreibung, 75 % im ersten Jahr für Elektroautos, Computer und Software mit einem Jahr Nutzungsdauer",
  "Gewerbesteuer, wenn Zinsen, Mieten, Leasing und Lizenzen zusammen über 200.000 € liegen können. Lizenzen, die als Fremdleistung gebucht sind, erkennt das Programm nicht",
  "Verlustrücktrag in der Bilanz (die Erstattung rechnet der Befehl „verluste“), Zinsschranke, Forschungszulage",
  "Mittelgroße und große Gesellschaften",
  "Handelsbilanz und Steuerbilanz mit verschiedenen Werten, auch in der E-Bilanz",
  "Lohnabrechnung. Löhne und Sozialabgaben kommen fertig aus dem Lohnprogramm",
];

const FREMDLEISTUNGEN = ["5010", "5020", "5030", "5040", "5090"] as const;
const finanzierungHoechstens = (j: Journal): Cent => summe(FINANZIERUNGSKONTEN.map((konto) => Math.max(j.saldo(konto), 0)));

export function pruefeFirma(buchhaltung: Buchhaltung, a: Abschlussangaben): void {
  const { firma, jahr } = buchhaltung;
  if (firma.rechtsform !== "ug" && firma.rechtsform !== "gmbh") throw new SteuernFehler("Den Jahresabschluss mit Bilanz gibt es nur für UG und GmbH. Für Einzelunternehmen, Freiberufler und GbR ist der Befehl „euer“ da.");
  if (jahr !== a.jahr) throw new SteuernFehler(`Die Buchungsdatei ist für ${jahr}, die Abschlussdatei für ${a.jahr}. Beide müssen dasselbe Jahr haben.`);
  const { gruendung: g } = a;
  if (g) {
    if (firma.gruendung === null) throw new SteuernFehler("firma: „gruendung“ fehlt in der Buchungsdatei. Wann hat die Gesellschaft mit der Tätigkeit angefangen? Vorbereitungen zählen mit.");
    if (jahrVon(firma.gruendung) !== jahr || firma.gruendung < g.vertrag) throw new SteuernFehler(`„gruendung“ in der Buchungsdatei (${tagAlsText(firma.gruendung)}) passt nicht zum Notartermin am ${tagAlsText(g.vertrag)} in der Abschlussdatei. Die Gesellschaft kann frühestens an diesem Tag angefangen haben.`);
    const fehler = pruefeEinzahlung(g, firma.rechtsform);
    if (fehler.length > 0) throw new SteuernFehler(fehler);
  } else if (firma.gruendung && jahrVon(firma.gruendung) >= jahr) {
    throw new SteuernFehler(`Laut Buchungsdatei begann die Gesellschaft am ${tagAlsText(firma.gruendung)}. Im Jahr der Gründung braucht die Abschlussdatei den Abschnitt „gruendung“ statt „vorjahr“. Ein Beispiel steht in docs/abschlussdatei.md.`);
  }
  if (buchhaltung.fahrzeuge?.some((f) => f.zuordnung !== "ueberlassen")) throw new SteuernFehler(NUR_UEBERLASSEN);
  for (const f of g ? firmenwagen(buchhaltung) : []) {
    if (g && f.ueberlassung.von < gewerbesteuerBeginn(g)) throw new SteuernFehler(`Fahrzeug „${f.id}“: Es ist ab dem ${tagAlsText(f.ueberlassung.von)} überlassen, die Gewerbesteuer beginnt aber erst am ${tagAlsText(gewerbesteuerBeginn(g))}. Wie Lohn und Umsatzsteuer aus der Zeit davor zählen, rechnet das Programm nicht. Bitte an eine Steuerberatung wenden.`);
  }
  if (firma.ende) throw new SteuernFehler("Der Abschluss einer beendeten Gesellschaft wird nicht unterstützt.");
}

function berechneKst(a: Abschlussangaben, j: Journal, vorauszahlungen: GmbhBuchhalter["vorauszahlungen"], ergebnisVorSteuern: Cent): Koerperschaftsteuer {
  const nichtAbziehbareKosten = summe(NICHT_ABZIEHBAR.map((k) => j.saldo(k)));
  const einkommen = ergebnisVorSteuern + nichtAbziehbareKosten;
  const verrechnet = verlustabzug("koerperschaftsteuer", einkommen, a.vorjahr.verlustvortragKoerperschaftsteuer, a.jahr);
  const steuer = koerperschaftsteuer(einkommen - verrechnet.abzug, a.jahr);
  return {
    ergebnisVorSteuern,
    steuerfreieDividenden: 0, nichtAbziehbarDividenden: 0, steuerfreierVerkaufsgewinn: 0, nichtAbziehbarVerkaufsgewinn: 0,
    nichtAbziehbarerVerkaufsverlust: 0, nichtAbziehbareAbschreibung: 0, andereAbgrenzung: 0,
    nichtAbziehbareKosten,
    einkommenVorVerlustabzug: einkommen,
    verlustabzug: 0 - verrechnet.abzug,
    zuVersteuerndesEinkommen: einkommen - verrechnet.abzug,
    ...steuer,
    anrechenbareKapitalertragsteuer: 0,
    anrechenbarerSolidaritaetszuschlag: 0,
    vorauszahlungenKoerperschaftsteuer: vorauszahlungen.koerperschaftsteuer,
    vorauszahlungenSolidaritaetszuschlag: vorauszahlungen.solidaritaetszuschlag,
    erstattungKoerperschaftsteuer: vorauszahlungen.koerperschaftsteuer - steuer.koerperschaftsteuer,
    erstattungSolidaritaetszuschlag: vorauszahlungen.solidaritaetszuschlag - steuer.solidaritaetszuschlag,
    verlustvortragJahresende: verrechnet.rest,
  };
}

function berechneGewSt(a: Abschlussangaben, j: Journal, vorauszahlungen: Cent, gewinn: Cent, b: GmbhBuchhalter): Gewerbesteuer {
  // Obergrenze mit vollen Beträgen: Liegt sie im Freibetrag, ist die Hinzurechnung sicher 0.
  const hoechstens = finanzierungHoechstens(j);
  const freibetrag = ladeWissen("gewerbesteuer", a.jahr).wert("finanzierungFreibetrag");
  if (hoechstens > freibetrag) {
    throw new SteuernFehler(`Zinsen, Mieten, Leasing und Lizenzen können zusammen über dem Freibetrag von ${alsText(freibetrag)} liegen (§ 8 Nr. 1 GewStG, geprüft sind volle ${alsText(hoechstens)}). Dann erhöht ein Teil die Gewerbesteuer. Das wird nicht unterstützt.`);
  }
  const { gruendung: g } = a;
  if (g) pruefeFreibetrag(g, hoechstens - b.finanzierungVorGewerbesteuer);
  const kostenVorBeginn = g ? vorBeginn(gewerbesteuerBeginn(g), a.jahr, gewinn, b.kostenVorGewerbesteuer) : 0;
  const ertrag = gewinn + kostenVorBeginn;
  const verrechnet = verlustabzug("gewerbesteuer", ertrag, a.vorjahr.verlustvortragGewerbesteuer, a.jahr);
  const steuer = gewerbesteuer(ertrag - verrechnet.abzug, a.hebesatz, a.jahr);
  return {
    gewinn,
    kostenVorBeginn,
    hinzurechnungFinanzierung: 0, hinzurechnungDividenden: 0, kuerzungen: 0,
    ertragVorVerlustabzug: ertrag,
    verlustabzug: 0 - verrechnet.abzug,
    ...steuer,
    hebesatzProzent: a.hebesatz,
    vorauszahlungen,
    nachzahlung: steuer.gewerbesteuer - vorauszahlungen,
    verlustvortragJahresende: verrechnet.rest,
  };
}

/** Zugang zum Einlagekonto am Jahresende (§ 27 Abs. 1 KStG). Der werthaltige Teil ist eine verdeckte Einlage (H 8.9 KStH). */
export const verzichtseinlage = (a: Abschlussangaben): Cent => summe(a.darlehen.map((d) => (d.verzicht?.werthaltig ?? 0) + (d.zinsverzicht?.werthaltig ?? 0)));

function anhangspunkte(a: Abschlussangaben, j: Journal): string[] {
  const gesellschafter = j.saldo("2300");
  return [
    `Firma, Sitz (${a.sitz}), Registergericht und Registernummer`,
    "Bewertungsmethoden: Anlagen zu Anschaffungskosten, linear abgeschrieben, geringwertige sofort. Waren zu Einkaufspreisen oder niedrigerem Marktwert. Rückstellungen in Höhe der voraussichtlichen Kosten",
    "Bei Forderungen der Betrag mit mehr als einem Jahr Restlaufzeit, bei Schulden der Betrag bis zu einem Jahr und der darüber (§ 268 Abs. 4 und 5 HGB)",
    ...(gesellschafter === 0 ? [] : [`Verbindlichkeiten gegenüber Gesellschaftern: ${alsText(gesellschafter)}`]),
    ...a.darlehen.flatMap((d) => (d.verzicht ? [`Verzicht auf „${d.name}“ über ${alsText(d.verzicht.betrag)}: ${alsText(d.verzicht.betrag - d.verzicht.werthaltig)} Ertrag, ${alsText(d.verzicht.werthaltig)} in die Kapitalrücklage${d.verzicht.besserungsschein ? ". Nach dem Besserungsschein kann die Schuld wieder aufleben" : ""}`] : [])),
    ...a.darlehen.flatMap((d) => (d.zinsverzicht ? [`Verzicht auf Zinsen für „${d.name}“ über ${alsText(d.zinsverzicht.betrag)}: ${alsText(d.zinsverzicht.betrag - d.zinsverzicht.werthaltig)} Ertrag, ${alsText(d.zinsverzicht.werthaltig)} in die Kapitalrücklage`] : [])),
    `Durchschnittliche Zahl der Arbeitnehmer: ${a.arbeitnehmer}`,
    "Schulden mit mehr als fünf Jahren Restlaufzeit und gesicherte Schulden, mit Art der Sicherheit",
    "Kredite und Vorschüsse an die Geschäftsführung, Bürgschaften und andere Haftungen, falls vorhanden",
    "Ungewöhnlich hohe oder seltene Erträge und Aufwendungen",
  ];
}

function sammleHinweise(a: Abschlussangaben, j: Journal, e: { kst: Koerperschaftsteuer; gewst: Gewerbesteuer; ug: boolean; ergebnis: Cent; ruecklage: Cent; einlagen: Cent }): string[] {
  const { einlagen } = e;
  const umsatzsteuer = j.saldo("2410") - j.saldo("1430");
  const gewstWissen = ladeWissen("gewerbesteuer", a.jahr);
  const fremdleistungen = summe(FREMDLEISTUNGEN.map((konto) => Math.max(j.saldo(konto), 0)));
  const mitLizenzen = finanzierungHoechstens(j) + prozent(fremdleistungen, gewstWissen.wert("lizenzenAnteil"));
  return [
    `Umsatzsteuer am 31.12.: ${umsatzsteuer < 0 ? `${alsText(-umsatzsteuer)} Guthaben` : `${alsText(umsatzsteuer)} Schuld`}. Vergleiche das mit den letzten Voranmeldungen und der Jahreserklärung. Bei Ist-Besteuerung steckt darin auch die Steuer auf offene Rechnungen. Cent-Unterschiede kommen vom Runden in der Voranmeldung, größere bitte klären.`,
    ...(mitLizenzen > (a.gruendung ? gekuerzterFreibetrag(a.gruendung) : gewstWissen.wert("finanzierungFreibetrag")) ? [`Stecken in den Fremdleistungen von ${alsText(fremdleistungen)} Lizenzen oder andere Rechte auf Zeit? Davon zählt ein Viertel zu den Zinsen und Mieten. Liegt die Summe über dem Freibetrag, ist die Gewerbesteuer höher als hier gerechnet (§ 8 Nr. 1 Buchst. f GewStG). Das wird nicht unterstützt. Ohne Lizenzen ist nichts zu tun.`] : []),
    ...(a.ausschuettungen.length > 0 ? [`Ausgeschüttet wurden ${alsText(summe(a.ausschuettungen.map((x) => x.betrag)))}. Das mindert den Gewinnvortrag, nicht das Ergebnis und nicht die Steuer der Gesellschaft.${einlagen > 0 ? ` ${alsText(einlagen)} davon mindern das steuerliche Einlagekonto. Vergleiche das mit den Steuerbescheinigungen.` : ""}`] : []),
    ...(a.darlehen.some((d) => d.verzicht || d.zinsverzicht) ? [`Verzicht auf ein Darlehen oder Zinsen: Der Teil, der nichts mehr wert war, ist Gewinn (Konto 4130) und steuerpflichtig, soweit keine alten Verluste dagegenstehen.${verzichtseinlage(a) > 0 ? ` Der werthaltige Teil von ${alsText(verzichtseinlage(a))} ist eine Einlage und erhöht das steuerliche Einlagekonto.` : ""} Heb den Nachweis für den Wert auf. Ob nach dem Verzicht noch eine Insolvenz droht, prüft das Programm nicht.`] : []),
    ...(a.vorraete !== 0 ? ["Der Warenbestand zählt mit dem Einkaufspreis. Ist der Marktwert am 31.12. niedriger, gilt der niedrigere Wert (§ 253 Abs. 4 HGB). Trag ihn dann selbst ein."] : []),
    ...(a.rueckstellungen.every((r) => r.jahresende === 0) ? ["Es gibt keine Rückstellungen. Üblich sind Kosten für Jahresabschluss und Steuererklärungen, nicht genommener Urlaub und fehlende Rechnungen. Solche Rückstellungen sind Pflicht, kein Wahlrecht (§ 249 Abs. 1 HGB)."] : []),
    ...(a.darlehen.some((d) => d.art !== "kaution" && d.jahresende !== 0) && ZINSEN_FUER_DARLEHEN.every((k) => j.saldo(k) === 0) ? ["Es gibt Darlehen, aber keine Zinsen. Sind Zinsen für dieses Jahr noch offen, gehören sie als Ausgabe mit „zahlungsdatum“: null in die Buchungsdatei."] : []),
    ...verlustbescheidHinweise(a.vorjahr, a.jahr),
    ...(e.kst.einkommenVorVerlustabzug < 0 ? [a.gruendung ? VERLUST_GRUENDUNG : VERLUSTJAHR] : []),
    ...(e.kst.koerperschaftsteuer > 0 || e.gewst.gewerbesteuer > 0 ? ["Das Finanzamt und die Gemeinde können Vorauszahlungen für die Folgejahre festsetzen."] : []),
    ...(e.ug && e.ergebnis < 0 && j.saldo("2015") > 0 ? ["Die gesetzliche Rücklage darf Verluste ausgleichen. Das rechnet dieses Programm nicht."] : []),
    ...(e.ruecklage > 0 ? ["Die Einstellung in die gesetzliche Rücklage (Konto 2040) ist kein Aufwand. Trägst du die Saldenliste in ein E-Bilanz-Programm ein, gehört sie dort zur Ergebnisverwendung. Mit „--ebilanz“ ist das schon so."] : []),
  ];
}

function elektrohinweise(b: Buchhaltung): string[] {
  const elektro = new Set(firmenwagen(b).filter((f) => f.antrieb === "elektro").map((f) => f.id));
  if (elektro.size === 0) return [];
  const w = ladeWissen("fahrzeug", b.jahr);
  const [ab, bis] = [stichtag(w, "elektroAfaAb"), stichtag(w, "elektroAfaBis")];
  const gekauft = b.buchungen.filter((x) => x.art === "anlage" && x.fahrzeug && elektro.has(x.fahrzeug) && jahrVon(x.leistungsdatum) === b.jahr && x.leistungsdatum >= ab && x.leistungsdatum <= bis);
  return gekauft.map((x) => `„${x.id}“: Für Elektroautos, gekauft vom ${tagAlsText(ab)} bis zum ${tagAlsText(bis)}, darf die Gesellschaft bei der Steuer im Jahr des Kaufs ${w.wert("elektroAfaErstesJahr")} % abschreiben statt gleicher Beträge (§ 7 Abs. 2a EStG). Das ist eine Wahl, keine Pflicht. Hier ist mit gleichen Beträgen gerechnet, die andere Abschreibung wird nicht unterstützt.`);
}

/** Bruttolohn samt Sachbezug gebucht: Dann bleibt genau der Wert der privaten Nutzung als Gehalt offen stehen. */
function offenerLohn(b: Buchhaltung): string[] {
  const silvester = tag(b.jahr, 12, 31);
  const werte = new Set<Cent>();
  const jeAuto = new Map<string, Cent>();
  for (const m of ueberlassungsmonate(b)) {
    jeAuto.set(m.fahrzeug, (jeAuto.get(m.fahrzeug) ?? 0) + m.lohnCent);
    werte.add(m.lohnCent).add(jeAuto.get(m.fahrzeug) ?? 0);
  }
  werte.add(summe([...jeAuto.values()]));
  const offen = b.buchungen.filter((x): x is Ausgabe => x.art === "ausgabe" && x.kategorie === "personal" && jahrVon(x.leistungsdatum) === b.jahr && (x.zahlungsdatum === null || x.zahlungsdatum > silvester) && werte.has(x.netto));
  return offen.map((x) => `Buchung „${x.id}“ ist am 31.12. nicht bezahlt und genau so hoch wie der Wert der privaten Nutzung eines Firmenwagens (${alsText(x.netto)}). Ist das der Teil vom Bruttolohn, der nur auf der Abrechnung steht? Dann nimm sie heraus, sonst zählt er doppelt.`);
}

function firmenwagenhinweise(b: Buchhaltung, j: Journal, andereKlasse: () => boolean): string[] {
  const lohn = j.saldo("6005");
  if (lohn === 0) return [];
  const ertrag = j.saldo("4105");
  let anders: boolean;
  try {
    anders = andereKlasse();
  } catch (fehler) {
    if (!(fehler instanceof SteuernFehler)) throw fehler;
    anders = true;
  }
  return [
    `Privat genutzte Firmenwagen: ${alsText(lohn)} stehen als Lohn im Abschluss (Konto 6005), dafür ${alsText(ertrag)} als Ertrag (Konto 4105) und ${alsText(lohn - ertrag)} als Umsatzsteuer. Den Gewinn mindert davon nur die Umsatzsteuer. Dazu kommen die echten Kosten der Autos. Buch den Wert nicht noch einmal unter „personal“. Im Lohnjournal muss derselbe Betrag stehen.`,
    ...(firmenwagen(b).some((f) => f.leasing) ? ["Geleaste Autos zählen hier mit ihren Raten als Kosten, sie gehören der Leasingfirma. Das gilt nicht beim Mietkauf oder wenn Kauf oder Verlängerung zu einem festen Preis vereinbart sind. Sieh im Leasingvertrag nach."] : []),
    ...(anders ? [`Ob der Ertrag aus der privaten Nutzung (${alsText(ertrag)}) zum Umsatz zählt, ist nicht eindeutig. Hier zählt er nicht dazu. Mit ihm käme bei der Größe der Gesellschaft etwas anderes heraus (§ 267, § 267a HGB).`] : []),
  ];
}

/** Jahresabschluss und Steuern einer kleinen GmbH oder UG mit laufendem Geschäft */
export function berechneGmbh(buchhaltung: Buchhaltung, a: Abschlussangaben): Gmbhabschluss {
  pruefeFirma(buchhaltung, a);
  const { firma } = buchhaltung;
  const buchhalter = new GmbhBuchhalter(buchhaltung, a);
  const { journal: j, vorauszahlungen } = buchhalter;

  const vorSteuern = summe(erstelleGuv(j, GMBH_GUV).filter((p) => p.posten !== "14").map((p) => p.betragCent));
  const kst = berechneKst(a, j, vorauszahlungen, vorSteuern);
  const gewst = berechneGewSt(a, j, vorauszahlungen.gewerbesteuer, kst.einkommenVorVerlustabzug, buchhalter);
  buchhalter.bucheSteuer("koerperschaftsteuer", kst.koerperschaftsteuer);
  buchhalter.bucheSteuer("solidaritaetszuschlag", kst.solidaritaetszuschlag);
  buchhalter.bucheSteuer("gewerbesteuer", gewst.gewerbesteuer);
  buchhalter.schliesse();

  const guv = erstelleGuv(j, GMBH_GUV);
  const ergebnis = summe(guv.map((p) => p.betragCent));
  const steueraufwand: Steueraufwand = {
    laufendesJahr: kst.koerperschaftsteuer + kst.solidaritaetszuschlag + gewst.gewerbesteuer,
    vorjahre: buchhalter.steuernVorjahre,
    hinzurechnung: vorSteuern - ergebnis,
  };
  if (steueraufwand.laufendesJahr + summe(Object.values(steueraufwand.vorjahre)) !== steueraufwand.hinzurechnung) throw new SteuernFehler("Interner Fehler: Der Steueraufwand geht nicht auf.");

  const vortrag = j.saldo("2020");
  const stammkapital = j.saldo("2000");
  const stand = einlagenstand((k) => j.saldo(k));
  const eigenkapital = summe([stammkapital, 0 - stand.nichtEingefordert, j.saldo("2010"), j.saldo("2015"), vortrag, ergebnis]);
  if (a.einlagen) {
    const fehler = [...new Set([...pruefeStand(einlagenstand((k) => a.vorjahr.salden.get(k) ?? 0), firma.rechtsform, a.jahr, false), ...pruefeStand(stand, firma.rechtsform, a.jahr, true)])];
    if (fehler.length > 0) throw new SteuernFehler(fehler);
  }
  const ungedeckt = a.ausschuettungen.length > 0 ? pruefeDeckung(eigenkapital - stammkapital + stand.nichtEingefordert, 0 - (a.vorjahr.salden.get(NICHT_EINGEFORDERT) ?? 0), true) : null;
  if (ungedeckt) throw new SteuernFehler(`ausschuettungen: ${ungedeckt}`);
  const kapitalhinweise = pruefeKapital({ jahr: a.jahr, rechtsform: firma.rechtsform, eigenkapital, stammkapital, nichtEingefordert: stand.nichtEingefordert, ruecklage: j.saldo("2015") });
  const ug = ugRegelnGelten(firma.rechtsform, stammkapital, a.jahr);
  const ruecklage = ug ? ugRuecklage(ergebnis, Math.max(-vortrag, 0), a.jahr) : 0;
  j.schliesse(tag(a.jahr, 12, 31), "2040", "2015", ruecklage, "Einstellung in die gesetzliche Rücklage der UG");
  const bilanz = { ...bilanzposten(j, { aktiva: GMBH_AKTIVA, passiva: GMBH_PASSIVA }, ergebnis, ruecklage), davonVerbindlichkeitenGegenueberGesellschafterCent: j.saldo("2300") };

  const plan = [...GMBH_KONTEN.values()];
  const { salden } = a.vorjahr;
  const umsatz = j.posten(["ertrag"], "1");
  const { gruendung: g } = a;
  const gruendungskosten = g && pruefeGruendungskosten(
    g, buchhaltung.buchungen.flatMap((b) => (b.art === "ausgabe" ? [{ name: `Buchung „${b.id}“`, text: b.text, bruttoCent: b.netto + b.steuer, gruendungskosten: g.kosten.includes(b.id) }] : [])),
    "trag die „id“ in „gruendung“ unter „kosten“ ein",
  );
  const klasse = (umsatzCent: Cent): ReturnType<typeof pruefeOffenlegung> => pruefeOffenlegung(
    { jahr: a.jahr, zweck: { lautVertrag: "auch-anderes", tatsaechlich: "auch-anderes", imJahrGeaendert: false } },
    { bilanzsummeCent: bilanz.summeCent, umsatzCent, arbeitnehmer: a.arbeitnehmer },
    g
      ? { bilanzsummeCent: bilanz.summeCent, umsatzCent: hochgerechneterUmsatz(g, umsatzCent), arbeitnehmer: a.arbeitnehmer }
      : { bilanzsummeCent: summe(plan.filter((k) => k.art === "aktiv").map((k) => salden.get(k.nummer) ?? 0)), umsatzCent: a.vorjahr.umsatz, arbeitnehmer: a.vorjahr.arbeitnehmer },
    g !== null,
  );
  const offenlegung = klasse(umsatz);
  const schlusssalden = plan
    .filter((k) => (k.art === "aktiv" || k.art === "passiv") && k.nummer !== "2040")
    .map((k): [string, Cent] => [k.nummer, k.nummer === "2030" ? ergebnis - ruecklage : j.saldo(k.nummer)]);

  const einlagekonto = a.vorjahr.einlagekonto - buchhalter.einlagenrueckgewaehr + verzichtseinlage(a);
  const abschluss = {
    jahr: a.jahr, guv, jahresergebnisCent: ergebnis, koerperschaftsteuer: kst, gewerbesteuer: gewst, steueraufwand, steuerlichesEinlagekontoCent: einlagekonto,
  };
  return {
    art: "gmbh",
    firma: firma.name,
    gruendung: g && { beginn: g.vertrag, eintragung: g.eintragung, gewerbesteuerBeginn: gewerbesteuerBeginn(g), eroeffnungsbilanz: eroeffnungsbilanz(g), gruendungskostenCent: gruendungskosten?.summeCent ?? 0 },
    ...abschluss,
    bilanz,
    guv: guv.filter((p) => p.betragCent !== 0),
    ergebnisVorSteuernCent: vorSteuern,
    einstellungRuecklageCent: ruecklage,
    anlagenspiegel: anlagenspiegel(j, a.vorjahr.salden, buchhalter.anlagen),
    offenlegung,
    anhang: anhangspunkte(a, j),
    fristen: berechneFristen(a.jahr, firma.umsatzsteuer !== "kleinunternehmer"),
    ausfuellhilfe: ausfuellhilfe(abschluss),
    saldenliste: plan.map((k) => ({ konto: k.nummer, name: k.name, saldoCent: j.sollsaldo(k.nummer) })).filter((s) => s.saldoCent !== 0),
    buchungen: j.saetze,
    folgejahr: {
      vorjahr: {
        salden: Object.fromEntries(schlusssalden.filter(([, cent]) => cent !== 0).map(([konto, cent]) => [konto, alsEingabe(cent)])),
        stammkapitalLautVertrag: alsEingabe(stammkapital),
        verlustvortragKoerperschaftsteuer: alsEingabe(kst.verlustvortragJahresende),
        verlustvortragGewerbesteuer: alsEingabe(gewst.verlustvortragJahresende),
        einlagekonto: alsEingabe(einlagekonto),
        umsatz: alsEingabe(Math.max(umsatz, 0)),
        arbeitnehmer: a.arbeitnehmer,
        abgegrenzt: buchhalter.abgegrenzt.map(({ beleg, von, ...x }) => ({ ...x, betrag: alsEingabe(x.betrag), ...(von === null ? {} : { von }), ...(beleg === null ? {} : { beleg }) })),
      },
      rueckstellungen: a.rueckstellungen.filter((r) => r.jahresende !== 0).map((r) => ({ name: r.name, art: r.art, vorjahr: alsEingabe(r.jahresende) })),
      darlehen: a.darlehen.filter((d) => d.jahresende !== 0).map((d) => ({ name: d.name, art: d.art, vorjahr: alsEingabe(d.jahresende) })),
    },
    hinweise: [...(g ? gruendungshinweise(g, gewst.kostenVorBeginn, buchhalter.ganzVorGewerbesteuer, buchhalter.kostenAbGewerbesteuer, firma.rechtsform, "unter „abgrenzungen“") : []), ...(gruendungskosten?.hinweise ?? []), ...einlagenhinweise(stand, g ?? a.einlagen, false), ...kapitalhinweise, ...(buchhaltung.buchungen.some((x) => x.art === "ausgabe") ? [textpruefungHinweis("in die Abschlussdatei unter „nebenleistungen“", "in die Abschlussdatei unter „steuern“", "nichtAbziehbar")] : []), ...buchhalter.hinweise, ...elektrohinweise(buchhaltung), ...offenerLohn(buchhaltung), ...firmenwagenhinweise(buchhaltung, j, () => klasse(umsatz + j.saldo("4105")).ergebnis !== offenlegung.ergebnis), ...sammleHinweise(a, j, { kst, gewst, ug, ergebnis, ruecklage, einlagen: buchhalter.einlagenrueckgewaehr })],
    nichtUnterstuetzt: GMBH_NICHT_UNTERSTUETZT,
  };
}
