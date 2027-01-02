/**
 * Derselbe Teil vom Gewinn der Firma auf allen Wegen zum Gesellschafter.
 * Die Reihenfolge ist fest. Nichts wird nach dem Ergebnis sortiert, hervorgehoben oder empfohlen.
 */
import { teileinkuenfteMoeglich, vergleichePrivat } from "../ausschuettung/privat.ts";
import { SELBSTVERTRAG } from "../darlehen/darlehen.ts";
import { familienausgleich, kinderfreibetrag, kindergeld, vorsorge } from "../einkommensteuer/abzuege.ts";
import { einkunft } from "../einkommensteuer/runden.ts";
import { solidaritaetszuschlag, tariflicheEinkommensteuer } from "../einkommensteuer/tarif.ts";
import { type Cent, alsEingabe, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Kippbereich, type Kippsuche, type Kippwerte, sucheKippgrenze } from "../gemeinsam/kippgrenze.ts";
import { type Quelle, type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { ausschuettung, dividendeSteuerfrei, dividendensteuer, gewerbesteuer, koerperschaftsteuer, ugRegelnGelten, ugRuecklage } from "../holding/steuern.ts";
import { type Geschaeftsfuehrung, gehaltstexte, pruefeGehalt, versicherungstext } from "../lohn/vorbereitung.ts";
import { AUSZAHLUNG_NICHT_UNTERSTUETZT, type Auszahlungsvergleichsdatei } from "./format.ts";
import { leseAuszahlungsvergleich, versicherungspflichtig } from "./lesen.ts";
import { monatsbeitraege } from "./sozialversicherung.ts";

/** Alle Felder außer `schuldenCent` ergeben zusammen immer den verglichenen Betrag. */
export interface Auszahlungszahlen {
  /** Körperschaftsteuer, Soli und Gewerbesteuer */
  firmensteuernCent: Cent;
  sozialabgabenFirmaCent: Cent;
  sozialabgabenPersonCent: Cent;
  /** Einkommensteuer und Soli, die durch diesen Weg dazukommen */
  privateSteuerCent: Cent;
  /** Steuern und Kosten der Holding */
  holdingCent: Cent;
  bleibtInFirmaCent: Cent;
  bleibtInHoldingCent: Cent;
  /** Kann unter null liegen, wenn auf dem Weg nur Kosten der Holding übrig bleiben */
  privatCent: Cent;
  /** Das muss die Person noch zurückzahlen */
  schuldenCent: Cent;
}

export interface Auszahlungsweg {
  name: string;
  /** Warum dieser Weg so nicht geht oder nicht gerechnet ist, sonst null */
  gehtNicht: string | null;
  /** null: nicht gerechnet */
  zahlen: Auszahlungszahlen | null;
  rechenweg: { text: string; cent: Cent }[];
}

export const AUSZAHLUNGSGRUPPEN = {
  gehalt: "Gehalt als Geschäftsführer",
  ausschuettung: "Ausschüttung an dich",
  einlage: "Rückzahlung von eingelegtem Geld",
  "darlehen-zurueck": "Die Firma zahlt dein Darlehen zurück",
  "darlehen-an-mich": "Darlehen der Firma an dich",
  holding: "Ausschüttung an deine Holding, später an dich",
  mischung: "Mischung: Gehalt und der Rest als Ausschüttung",
} as const;

export interface Auszahlungsgruppe {
  art: keyof typeof AUSZAHLUNGSGRUPPEN;
  titel: string;
  wege: Auszahlungsweg[];
  bedingungen: string[];
  risiken: string[];
}

export interface Auszahlungsvergleich {
  art: "auszahlungsvergleich";
  name: string;
  jahr: number;
  betragCent: Cent;
  gruppen: Auszahlungsgruppe[];
  /** Gehalt, Ausschüttung und Mischungen nach dem Geld auf dem Konto. null: nicht gesucht, siehe `kippgrenzeFehlt` */
  kippgrenze: Kippsuche | null;
  kippgrenzeFehlt: string | null;
  annahmen: string[];
  hinweise: string[];
  quellen: Quelle[];
  nichtUnterstuetzt: readonly string[];
}

type Datei = Auszahlungsvergleichsdatei;
const GANZ = 100 * EIN_PROZENT;
const NULL: Auszahlungszahlen = { firmensteuernCent: 0, sozialabgabenFirmaCent: 0, sozialabgabenPersonCent: 0, privateSteuerCent: 0, holdingCent: 0, bleibtInFirmaCent: 0, bleibtInHoldingCent: 0, privatCent: 0, schuldenCent: 0 };
const nicht = (name: string, gehtNicht: string): Auszahlungsweg => ({ name, gehtNicht, zahlen: null, rechenweg: [] });
const grund = (...gruende: (string | null)[]): string | null => gruende.filter((g) => g !== null).join(" ") || null;

function weg(name: string, zahlen: Partial<Auszahlungszahlen>, gehtNicht: string | null = null): Auszahlungsweg {
  const z = { ...NULL, ...zahlen };
  const abzuege: [string, Cent][] = [
    ["Körperschaftsteuer, Soli und Gewerbesteuer der Firma", z.firmensteuernCent], ["Sozialabgaben, Anteil der Firma", z.sozialabgabenFirmaCent], ["Sozialabgaben, dein Anteil", z.sozialabgabenPersonCent],
    ["Steuern und Kosten der Holding", z.holdingCent], ["Deine Einkommensteuer mit Soli", z.privateSteuerCent], ["Bleibt in der Firma", z.bleibtInFirmaCent], ["Bleibt in der Holding", z.bleibtInHoldingCent],
  ];
  return { name, gehtNicht, zahlen: z, rechenweg: [...abzuege.filter(([, cent]) => cent !== 0).map(([text, cent]) => ({ text, cent: -cent })), { text: "Privat auf dem Konto", cent: z.privatCent }] };
}

/** So viel Steuer spart die Firma, wenn ihr Gewinn von `gewinn` um `teil` sinkt. */
function steuerAufTeil(gewinn: Cent, teil: Cent, hebesatz: number, jahr: number): Cent {
  const gesamt = (g: Cent): Cent => {
    const k = koerperschaftsteuer(g, jahr);
    return k.koerperschaftsteuer + k.solidaritaetszuschlag + gewerbesteuer(g, hebesatz, jahr).gewerbesteuer;
  };
  return gesamt(gewinn) - gesamt(gewinn - teil);
}

/** Einkommensteuer mit Soli auf ein Einkommen vor den Freibeträgen für Kinder. Zurückzuzahlendes Kindergeld zählt mit (§ 31 Satz 4 EStG). */
function einkommensteuer(p: Datei["person"], tarifjahr: number): (einkommen: Cent) => Cent {
  const w = ladeWissen("einkommensteuer", tarifjahr);
  const kinder = p.kinder.map((k) => ({ freibetragCent: kinderfreibetrag({ ...k, monate: 12 }, w), kindergeldCent: kindergeld({ ...k, monate: 12 }, w) }));
  const tarif = (cent: Cent): Cent => tariflicheEinkommensteuer(Math.max(cent, 0), tarifjahr, p.zusammenveranlagung);
  return (einkommen) => {
    const a = familienausgleich(kinder, einkommen, tarif);
    // Für den Soli zählen die Freibeträge immer (§ 3 Abs. 2 SolzG).
    const soli = solidaritaetszuschlag(tarif(einkommen - summe(kinder.map((k) => k.freibetragCent))), tarifjahr, p.zusammenveranlagung);
    return tarif(a.rest) + summe(a.kinder.map((k) => (k.freibetragBesser ? k.kindergeldCent : 0))) + soli;
  };
}

interface Gehaltsrechnung {
  monatCent: Cent;
  jahrCent: Cent;
  firmaCent: Cent;
  personCent: Cent;
  steuerCent: Cent;
  /** Um so viel steigt das zu versteuernde Einkommen */
  einkommenCent: Cent;
  nettoCent: Cent;
}
const OHNE_GEHALT: Gehaltsrechnung = { monatCent: 0, jahrCent: 0, firmaCent: 0, personCent: 0, steuerCent: 0, einkommenCent: 0, nettoCent: 0 };

const kostenDerFirma = (monat: Cent, d: Datei, w: Wissen): Cent => 12 * (monat + (d.gehalt.versicherung ? monatsbeitraege(monat, d.gehalt.versicherung, w).firmaCent : 0));

/** Das höchste feste Monatsgehalt, das mit dem Anteil der Firma an den Sozialabgaben in den Betrag passt */
function hoechstesGehalt(d: Datei, w: Wissen): Cent {
  let unten = 0;
  let oben = Math.floor(d.betrag / 12);
  while (unten < oben) {
    const mitte = Math.ceil((unten + oben) / 2);
    if (kostenDerFirma(mitte, d, w) <= d.betrag) unten = mitte;
    else oben = mitte - 1;
  }
  return unten;
}

function rechneGehalt(monat: Cent, d: Datei, w: Wissen, tarifjahr: number): Gehaltsrechnung {
  const { person: p, gehalt: { versicherung } } = d;
  const jahr = monat * 12;
  const b = versicherung ? monatsbeitraege(monat, versicherung, w) : null;
  let abzug = 0;
  if (b) {
    const ohneAbzug = { erstattet: 0, zuschuss: 0 };
    const v = vorsorge({
      kinder: [],
      personen: [{
        altersvorsorge: { arbeitnehmeranteil: b.rente.person * 12, arbeitgeberanteil: b.rente.firma * 12, gesetzlicheRente: 0, versorgungswerk: 0, basisrente: 0 },
        krankenversicherung: { art: "arbeitnehmer", beitraege: b.kranken.person * 12, ...ohneAbzug, krankengeld: true, wahlleistungen: 0 },
        pflegeversicherung: { beitraege: b.pflege.person * 12, ...ohneAbzug },
        weitereVorsorge: { arbeitslosigkeit: b.arbeitslos.person * 12, erwerbsunfaehigkeit: 0, unfallHaftpflichtRisikoleben: 0 },
        krankheitskostenAnspruch: true,
      }],
    }, w);
    abzug = v.altersvorsorge.abziehbarCent + v.sonstigeVorsorge.abziehbarCent;
  }
  const pauschbetrag = p.andererLohn === "ich" || p.andererLohn === "beide" ? 0 : w.wert("arbeitnehmerPauschbetrag");
  const einkommenCent = Math.max(einkunft(Math.max(jahr - pauschbetrag, 0)) - abzug, 0);
  const tarif = einkommensteuer(p, tarifjahr);
  const steuerCent = tarif(p.zuVersteuerndesEinkommen + einkommenCent) - tarif(p.zuVersteuerndesEinkommen);
  const personCent = (b?.personCent ?? 0) * 12;
  return { monatCent: monat, jahrCent: jahr, firmaCent: (b?.firmaCent ?? 0) * 12, personCent, steuerCent, einkommenCent, nettoCent: jahr - personCent - steuerCent };
}

/** Warum ein Gehalt in dieser Höhe nicht gerechnet wird, sonst null */
function gehaltGehtNicht(monat: Cent, d: Datei): string | null {
  const pflicht = versicherungspflichtig(d);
  if (pflicht === null) return "Die Anteile gehören deiner Holding. Ob dein Gehalt dann versicherungspflichtig ist, lässt sich hier nicht sagen. Mit dem Bescheid der Deutschen Rentenversicherung Bund („status“) rechnet das Programm.";
  const grenze = ladeWissen("lohn", d.jahr).wert("uebergangsbereichBis");
  if (pflicht && monat <= grenze) return `${alsText(monat)} im Monat sind mit Versicherungspflicht höchstens ${alsText(grenze)}. Dafür gelten die Regeln für Minijob oder Übergangsbereich, die hier nicht gerechnet werden.`;
  return monat === 0 ? "Der Betrag reicht nicht für ein Gehalt in jedem Monat." : null;
}

const SCHON_181 = (d: Datei): string | null => (d.gehalt.befreiung181 === false ? "Vorher braucht es die Befreiung von § 181 BGB in Satzung und Handelsregister. Ohne sie ist dein Vertrag mit der eigenen Firma nicht wirksam." : null);

/** Zieht die Kosten einer schon vorhandenen Holding ab, wenn auf dem Weg kein Geld bei ihr ankommt. Dann zahlt sie die Person. */
function mitHoldingkosten(x: Auszahlungsweg, d: Datei): Auszahlungsweg {
  const kosten = d.holding?.gibtEsSchon ? d.holding.laufendeKosten : 0;
  return x.zahlen && kosten > 0 ? weg(x.name, { ...x.zahlen, holdingCent: kosten, privatCent: x.zahlen.privatCent - kosten }, x.gehtNicht) : x;
}

/** Bei 100 % in eigener Hand fragt die Datei nach der Befreiung, siehe SCHON_181. */
const selbstvertrag = (d: Datei): string[] => (d.gehalt.befreiung181 !== null ? [] : [
  `${SELBSTVERTRAG}${d.firma.inhaber === "ich" ? "" : " Für deine Holding unterschreibst du auch selbst. Frag beim Notariat, ob sie dich ebenfalls befreien muss."}`,
]);

/** Gewinn nach Steuern ausschütten, direkt oder über die Holding. `g` ist ein Gehalt, das schon vorher abgeht. */
function ausschuettungswege(ziel: "ich" | "holding", d: Datei, g: Gehaltsrechnung, tarifjahr: number, vorsatz = ""): Auszahlungsweg[] {
  const { firma: f, person: p, jahr } = d;
  const kosten = g.jahrCent + g.firmaCent;
  const rest = d.betrag - kosten;
  const firmensteuernCent = steuerAufTeil(f.gewinn - kosten, rest, f.hebesatz, jahr);
  const nachSteuern = rest - firmensteuernCent;
  const bleibtInFirmaCent = ugRegelnGelten(f.rechtsform, f.stammkapital, jahr) ? ugRuecklage(nachSteuern, 0, jahr) : 0;
  const dividende = nachSteuern - bleibtInFirmaCent;
  const gehaltsteil = { sozialabgabenFirmaCent: g.firmaCent, sozialabgabenPersonCent: g.personCent };

  // Ausgeschüttet wird nach Anteilen. Mehr als den eigenen Teil am Gewinn gibt es nicht.
  const meinTeil = anteil(f.gewinn - kosten, f.anteil, GANZ);
  const zuViel = rest > meinTeil ? `Nach deinem Anteil stehen dir höchstens ${alsText(meinTeil)} vom Gewinn zu, hier wären es ${alsText(rest)}.` : null;
  const falscherInhaber = ziel === "ich"
    ? (f.inhaber === "ich" ? null : "Die Anteile gehören deiner Holding. Die Ausschüttung bekommt sie, nicht du.")
    : (f.inhaber === "ich" ? "Die Anteile gehören dir, nicht der Holding. Erst müsste sie die Anteile haben, siehe „pnpm steuern anteilstausch“." : null);
  const allgemein = grund(falscherInhaber, zuViel);

  const privat = (betrag: Cent, teileinkuenfte: boolean, mehr: Partial<Auszahlungszahlen>): Auszahlungsweg[] => {
    const einbehalten = ausschuettung(betrag, betrag, jahr);
    const angaben = { zusammenveranlagung: p.zusammenveranlagung, zuVersteuerndesEinkommen: p.zuVersteuerndesEinkommen + g.einkommenCent, freierPauschbetrag: p.freierPauschbetrag, werbungskosten: 0, taetigMitEinfluss: p.taetigMitEinfluss };
    const namen = { abgeltung: "25 % und Soli", guenstigerpruefung: "auf Antrag persönlicher Steuersatz", teileinkuenfte: "auf Antrag Teileinkünfteverfahren" };
    return vergleichePrivat(angaben, betrag, einbehalten.kapitalertragsteuer + einbehalten.solidaritaetszuschlag, teileinkuenfte, tarifjahr, einkommensteuer(p, tarifjahr)).map((v) => weg(
      `${vorsatz}${ziel === "holding" ? "Holding schüttet später aus, " : ""}${namen[v.weg]}`,
      { firmensteuernCent, ...gehaltsteil, privateSteuerCent: g.steuerCent + v.steuerCent, bleibtInFirmaCent, privatCent: g.nettoCent + betrag - v.steuerCent, ...mehr },
      grund(allgemein, v.gehtNicht),
    ));
  };

  if (ziel === "ich") return privat(dividende, teileinkuenfteMoeglich(f.anteil, GANZ, p.taetigMitEinfluss, jahr), {}).map((x) => mitHoldingkosten(x, d));
  const h = d.holding;
  if (!h) return [nicht(`${vorsatz}Holding`, "Es gibt keine Holding und keine ist geplant.")];
  const s = dividendensteuer(dividende, dividendeSteuerfrei(f.anteil, [], jahr), f.anteil, jahr);
  const einkommen = dividende - s.steuerfrei + s.nichtAbziehbar - h.laufendeKosten;
  const k = koerperschaftsteuer(einkommen, jahr);
  const holdingCent = h.laufendeKosten + k.koerperschaftsteuer + k.solidaritaetszuschlag + gewerbesteuer(einkommen + s.hinzurechnungGewerbesteuer, h.hebesatz, jahr).gewerbesteuer;
  const inHolding = dividende - holdingCent;
  if (inHolding <= 0) return [nicht(`${vorsatz}Holding`, `Die Ausschüttung von ${alsText(dividende)} deckt Kosten und Steuern der Holding von ${alsText(holdingCent)} nicht.`)];
  const ruecklage = ugRegelnGelten(h.rechtsform, h.stammkapital, jahr) ? ugRuecklage(inHolding, 0, jahr) : 0;
  return [
    weg(`${vorsatz}Geld bleibt in der Holding`, { firmensteuernCent, ...gehaltsteil, privateSteuerCent: g.steuerCent, holdingCent, bleibtInFirmaCent, bleibtInHoldingCent: inHolding, privatCent: g.nettoCent }, allgemein),
    // Die Holding gehört der Person allein, siehe „ausschluss.holdingMitAnderem“.
    ...privat(inHolding - ruecklage, teileinkuenfteMoeglich(GANZ, GANZ, p.taetigMitEinfluss, jahr), { holdingCent, bleibtInHoldingCent: ruecklage }),
  ];
}

function gehaltsbedingungen(monat: Cent, d: Datei, firmaCent: Cent): { bedingungen: string[]; risiken: string[] } {
  const { firma: f, gehalt: g } = d;
  const b: Geschaeftsfuehrung = {
    art: "geschaeftsfuehrung", monatsgehalt: monat, weitereGehaelter: g.weitereGehaelter, vertragAm: null, beschlussAm: null, anteil: f.anteil, sperrminoritaet: versicherungspflichtig(d) ? g.sperrminoritaet : "umfassend", befreiung181: g.befreiung181,
    gewinnVorGehalt: f.gewinn + g.weitereGehaelter * 12 - firmaCent,
  };
  const nachAnteil = pruefeGehalt(b, ladeWissen("lohn", d.jahr), true);
  const pruefung = { ...nachAnteil, sozialversicherung: versicherungspflichtig(d) ? "in-der-regel-ja" as const : "in-der-regel-nicht" as const };
  const t = gehaltstexte(b, pruefung);
  const status = g.status === "nach-anteil" ? null : `Sozialversicherung: Nach deiner Angabe hat die Deutsche Rentenversicherung Bund festgestellt, dass ${g.status === "festgestellt-pflichtig" ? "Pflicht besteht" : "keine Pflicht besteht"}. Ändern sich Anteile, Stimmrechte oder Vertrag, gilt das nicht mehr sicher.`;
  return {
    bedingungen: [...t.fehlt.map((x) => `Vor der ersten Zahlung nötig: ${x}`), ...selbstvertrag(d), ...t.ergebnis.map((x) => (status !== null && x === versicherungstext(pruefung) ? status : x))],
    risiken: [...t.hinweise, ...(g.versicherung ? ["Umlagen für Krankheit, Mutterschaft und Insolvenzgeld und der Beitrag zur Berufsgenossenschaft können dazukommen. Sie fehlen hier, das Gehalt kostet die Firma dann etwas mehr."] : [])],
  };
}

function gehaltsgruppen(d: Datei, w: Wissen, tarifjahr: number): { gehalt: Auszahlungsgruppe; mischung: Auszahlungsgruppe } {
  const titel = (monat: Cent): string => `${alsText(monat)} im Monat`;
  const monat = hoechstesGehalt(d, w);
  const geht = gehaltGehtNicht(monat, d);
  const g = geht === null ? rechneGehalt(monat, d, w, tarifjahr) : OHNE_GEHALT;
  const rest = d.betrag - g.jahrCent - g.firmaCent;
  const restSteuer = geht === null ? steuerAufTeil(d.firma.gewinn - g.jahrCent - g.firmaCent, rest, d.firma.hebesatz, d.jahr) : 0;
  const gehalt: Auszahlungsgruppe = {
    art: "gehalt", titel: AUSZAHLUNGSGRUPPEN.gehalt,
    wege: [geht !== null ? nicht("Gehalt", geht) : mitHoldingkosten(weg(`Gehalt, ${titel(monat)}`, {
      firmensteuernCent: restSteuer, sozialabgabenFirmaCent: g.firmaCent, sozialabgabenPersonCent: g.personCent, privateSteuerCent: g.steuerCent, bleibtInFirmaCent: rest - restSteuer, privatCent: g.nettoCent,
    }, SCHON_181(d)), d)],
    ...(geht === null ? gehaltsbedingungen(monat, d, g.firmaCent) : { bedingungen: [], risiken: [] }),
  };

  const ziel = d.firma.inhaber === "ich" ? "ich" : "holding";
  const wege = d.mischungen.flatMap((m) => {
    const name = `Gehalt ${titel(m)}`;
    const warum = gehaltGehtNicht(m, d);
    if (warum !== null) return [nicht(name, warum)];
    const kosten = kostenDerFirma(m, d, w);
    if (kosten >= d.betrag) return [nicht(name, `Dieses Gehalt kostet die Firma ${alsText(kosten)} im Jahr. Vom Betrag bleibt nichts für eine Ausschüttung.`)];
    return ausschuettungswege(ziel, d, rechneGehalt(m, d, w, tarifjahr), tarifjahr, `${name}, Rest: `).map((x) => ({ ...x, gehtNicht: grund(SCHON_181(d), x.gehtNicht) }));
  });
  return {
    gehalt,
    mischung: {
      art: "mischung", titel: AUSZAHLUNGSGRUPPEN.mischung, wege,
      bedingungen: wege.length === 0 ? [] : ["Für das Gehalt und für die Ausschüttung gelten jeweils alle Bedingungen von oben."],
      risiken: wege.length === 0 ? [] : ["Ein niedriges Gehalt darf nicht nachträglich erhöht werden. Was du später für schon geleistete Arbeit bekommst, kann eine verdeckte Gewinnausschüttung sein (R 8.5 Abs. 2 KStR)."],
    },
  };
}

function einlagenweg(d: Datei, nachSteuern: Cent, firmensteuernCent: Cent, tarifjahr: number): Auszahlungsweg {
  const { firma: f, person: p, jahr } = d;
  const name = "Kapitalrücklage zurückzahlen";
  if (f.inhaber !== "ich") return nicht(name, "Die Anteile gehören deiner Holding. Eine Rückzahlung bekommt sie, nicht du.");
  if (f.kapitalruecklage === 0) return nicht(name, "Die Firma hat keine Kapitalrücklage. Es gibt nichts zurückzuzahlen.");
  // Werte der ganzen Firma auf den eigenen Anteil: im Zweifel zulasten der Steuerfreiheit gerundet
  const meins = (cent: Cent): Cent => Number(BigInt(cent) * BigInt(f.anteil) / BigInt(GANZ));
  const betrag = Math.min(nachSteuern, meins(f.kapitalruecklage));
  const gewinnZuerst = f.ausschuettbarerGewinn - meins(f.ausschuettbarerGewinn) === 0 ? f.ausschuettbarerGewinn : meins(f.ausschuettbarerGewinn) + 1;
  const a = ausschuettung(betrag, gewinnZuerst, jahr);
  if (a.ausEinlagekonto > meins(f.einlagekonto)) return nicht(name, `Aus dem steuerlichen Einlagekonto müssten ${alsText(a.ausEinlagekonto)} kommen, auf deinen Anteil entfallen aber nur ${alsText(meins(f.einlagekonto))}. Der Rest wäre eine normale Ausschüttung. Prüf zuerst den Bescheid über das Einlagekonto (§ 27 Abs. 2 KStG).`);
  if (a.ausEinlagekonto > p.anschaffungskosten) return nicht(name, `Zurück kämen ${alsText(a.ausEinlagekonto)}, deine Anteile haben aber nur ${alsText(p.anschaffungskosten)} gekostet. Was darüber liegt, ist ein steuerpflichtiger Gewinn (§ 17 Abs. 4 EStG). Das wird nicht gerechnet.`);
  const ausGewinn = betrag - a.ausEinlagekonto;
  const steuer = vergleichePrivat({ zusammenveranlagung: p.zusammenveranlagung, zuVersteuerndesEinkommen: p.zuVersteuerndesEinkommen, freierPauschbetrag: p.freierPauschbetrag, werbungskosten: 0, taetigMitEinfluss: p.taetigMitEinfluss }, ausGewinn, 0, false, tarifjahr)
    .find((v) => v.weg === "abgeltung")?.steuerCent ?? 0;
  return weg(`${name}${ausGewinn > 0 ? `, davon ${alsText(ausGewinn)} als Gewinn mit 25 % und Soli` : ""}`, { firmensteuernCent, privateSteuerCent: steuer, bleibtInFirmaCent: nachSteuern - betrag, privatCent: betrag - steuer });
}

/**
 * Auf 100 € genau. Mehr als den Gewinn der Firma gibt es nicht. Bis 2 Millionen € Gewinn wird jede Stelle gerechnet, darüber höchstens 20.000:
 * Eine Mischung liegt oft nur auf ein paar Tausend Euro vorn, kurz über den Kosten ihres Gehalts.
 */
function auszahlungsbereich(gewinn: Cent): Kippbereich {
  const schritt = Math.min(10_000, gewinn - 1);
  const teil = (stellen: number): Cent => schritt * Math.ceil((gewinn - schritt) / schritt / stellen);
  const abstand = teil(20_000);
  // Was kürzer ist als ein Hundertstel des Bereichs, höchstens 1.000 €, ist keine eigene Grenze.
  return { von: schritt, bis: gewinn, schritt, abstand, mindestens: Math.max(Math.min(teil(100), 10 * schritt), abstand) };
}

/** Nur Wege, bei denen das Geld wirklich bei der Person ankommt und ihr gehört. Bei der Ausschüttung zählt die niedrigste mögliche Steuer. */
function kontowerte(d: Datei, w: Wissen, tarifjahr: number): Kippwerte {
  const moeglich = (wege: readonly Auszahlungsweg[]): Cent[] => wege.flatMap((x) => (x.gehtNicht === null && x.zahlen && x.zahlen.bleibtInHoldingCent === 0 ? [x.zahlen.privatCent] : []));
  const { gehalt, mischung } = gehaltsgruppen(d, w, tarifjahr);
  const ausschuettung = ausschuettungswege(d.firma.inhaber === "ich" ? "ich" : "holding", d, OHNE_GEHALT, tarifjahr);
  const [g, a] = [moeglich(gehalt.wege), moeglich(ausschuettung)];
  if (g.length === 0) return versicherungspflichtig(d) ? `Ein Gehalt mit Versicherungspflicht ist bis ${alsText(ladeWissen("lohn", d.jahr).wert("uebergangsbereichBis"))} im Monat nicht gerechnet.` : gehalt.wege[0]!.gehtNicht!;
  if (a.length === 0) return d.betrag > anteil(d.firma.gewinn, d.firma.anteil, GANZ) ? "Nach deinem Anteil steht dir nicht so viel vom Gewinn zu, dass eine Ausschüttung in dieser Höhe geht." : "Die Ausschüttung deckt Kosten und Steuern der Holding nicht.";
  const gemischt = d.mischungen.flatMap((m): [string, Cent][] => {
    const name = `Gehalt ${alsText(m)} im Monat, Rest: `;
    const x = moeglich(mischung.wege.filter((y) => y.name.startsWith(name)));
    return x.length === 0 ? [] : [[`${name}Ausschüttung`, Math.max(...x)]];
  });
  return { Gehalt: Math.max(...g), [d.firma.inhaber === "ich" ? "Ausschüttung" : "Ausschüttung über die Holding"]: Math.max(...a), ...Object.fromEntries(gemischt) };
}

const ABSCHLUSS = "Der Gewinn bleibt als Gewinn der Firma stehen. Schüttet sie ihn später aus, fällt die Steuer auf die Ausschüttung noch an. Sie fehlt in dieser Zeile.";

/** Vergleicht alle Wege mit den Annahmen der Datei. */
export function berechneAuszahlungsvergleich(inhalt: string): Auszahlungsvergleich {
  const d = leseAuszahlungsvergleich(inhalt);
  const { firma: f, person: p, jahr } = d;
  const w = ladeWissen("auszahlungsvergleich", jahr);
  const tarifjahr = ladeWissen("vorauszahlungen", jahr).wert("tarifjahr");
  const firmensteuernCent = steuerAufTeil(f.gewinn, d.betrag, f.hebesatz, jahr);
  const nachSteuern = d.betrag - firmensteuernCent;
  const { gehalt, mischung } = gehaltsgruppen(d, w, tarifjahr);
  const ug = ugRegelnGelten(f.rechtsform, f.stammkapital, jahr);
  const wa = ladeWissen("ausschuettung", jahr);

  const zurueck = Math.min(nachSteuern, p.darlehenAnFirma);
  const zinsen = anteil(nachSteuern, d.zinssatz, GANZ);
  const beschluss = [
    "Der Abschluss ist festgestellt, und die Gesellschafter haben die Ausschüttung beschlossen. Das Geld für den Gewinn eines Jahres kommt deshalb meist erst im nächsten Jahr.",
    ...(f.anteil === GANZ ? [] : [`Alle Gesellschafter bekommen ihren Teil nach ihren Anteilen. Damit dein Teil so hoch ist, muss die Firma insgesamt entsprechend mehr ausschütten. Dein Anteil: ${alsEingabe(anteil(f.anteil, 100, EIN_PROZENT))} %.`]),
    ...(ug ? ["Die UG legt ein Viertel vom Gewinn nach Steuern in die gesetzliche Rücklage. Dieses Geld bleibt in der Firma (§ 5a Abs. 3 GmbHG)."] : []),
  ];
  const teileinkuenfte = `Teileinkünfteverfahren: nur auf Antrag, spätestens mit der Steuererklärung, ab ${wa.wert("teileinkuenfteBeteiligung")} % Anteil oder ab ${wa.wert("teileinkuenfteMitTaetigkeit")} % mit beruflicher Tätigkeit und maßgeblichem Einfluss. ${100 - wa.wert("teileinkuenfteSteuerfrei")} % zählen zum persönlichen Steuersatz, den Sparer-Pauschbetrag gibt es dafür nicht. Der Antrag gilt auch für die nächsten ${wa.wert("teileinkuenfteFolgejahre")} Jahre, solange du ihn nicht widerrufst (§ 32d Abs. 2 Nr. 3 EStG).`;

  const gruppen: Auszahlungsgruppe[] = [
    gehalt,
    {
      art: "ausschuettung", titel: AUSZAHLUNGSGRUPPEN.ausschuettung, wege: ausschuettungswege("ich", d, OHNE_GEHALT, tarifjahr),
      bedingungen: [...beschluss, teileinkuenfte],
      risiken: ["Die Firma behält immer erst 25 % und Soli ein. Was nach einem Antrag zu viel war, kommt mit dem Steuerbescheid zurück.", "Ausgeschüttetes Geld fehlt der Firma. Braucht sie es für Schulden oder Stammkapital, darf sie nicht ausschütten (§ 30 Abs. 1 GmbHG)."],
    },
    {
      art: "einlage", titel: AUSZAHLUNGSGRUPPEN.einlage, wege: [mitHoldingkosten(einlagenweg(d, nachSteuern, firmensteuernCent, tarifjahr), d)],
      bedingungen: [
        `Gezahlt wird noch ${jahr}. Es zählen die Werte vom 31.12.${jahr - 1}: Zuerst gilt der ausschüttbare Gewinn als ausgezahlt, erst danach das Einlagekonto (§ 27 Abs. 1 Satz 3 und 5 KStG).`,
        "Die Einlage steht im gesonderten Bescheid über das steuerliche Einlagekonto, und die Firma stellt die Steuerbescheinigung dafür rechtzeitig aus (§ 27 Abs. 2, 3 und 5 KStG). Fehlt sie, zählt alles als normale Ausschüttung.",
        "Die Gesellschafter haben beschlossen, die Kapitalrücklage aufzulösen und zurückzuzahlen.",
      ],
      risiken: [ABSCHLUSS, "Die Rückzahlung senkt die Anschaffungskosten deiner Anteile. Bei einem Verkauf ist dein Gewinn dann höher (§ 17 EStG)."],
    },
    {
      art: "darlehen-zurueck", titel: AUSZAHLUNGSGRUPPEN["darlehen-zurueck"],
      wege: [p.darlehenAnFirma === 0 ? nicht("Darlehen zurückzahlen", "Die Firma schuldet dir kein Darlehen.") : mitHoldingkosten(weg("Darlehen zurückzahlen", { firmensteuernCent, bleibtInFirmaCent: nachSteuern - zurueck, privatCent: zurueck }), d)],
      bedingungen: ["Es gibt einen klaren Vertrag aus der Zeit vor der Auszahlung, und das Geld ist damals wirklich geflossen.", "Zurückgezahlt wird so, wie es im Vertrag steht. Zinsen kommen dazu, du versteuerst sie. Den Plan rechnet „pnpm steuern darlehen“."],
      risiken: [ABSCHLUSS, `Wird die Firma innerhalb von ${w.wert("anfechtungRueckzahlung") === 1 ? "einem Jahr" : `${w.wert("anfechtungRueckzahlung")} Jahren`} nach der Rückzahlung insolvent, kann die Insolvenzverwaltung das Geld zurückholen (§ 135 Abs. 1 Nr. 2 InsO).`],
    },
    {
      art: "darlehen-an-mich", titel: AUSZAHLUNGSGRUPPEN["darlehen-an-mich"],
      wege: [mitHoldingkosten(weg("Darlehen an dich", { firmensteuernCent, privatCent: nachSteuern, schuldenCent: nachSteuern }, SCHON_181(d)), d)],
      bedingungen: [
        "Das Geld gehört dir nicht. Du zahlst es ganz zurück, aus schon versteuertem Geld.",
        d.zinssatz === 0 ? "Gerechnet ist ohne Zinsen. Den Zins, auf den die Firma verzichtet, kann das Finanzamt als verdeckte Gewinnausschüttung ansetzen (H 8.5 KStH)." : `Dazu kommen nach deiner Annahme ${alsText(zinsen)} Zinsen im ersten Jahr. Du zahlst sie an die Firma, sie versteuert sie. In der Zeile sind sie nicht abgezogen.`,
        "Vor der Auszahlung schriftlich vereinbaren: Betrag, üblicher Zins, Raten, Ende und Sicherheit. Danach genau so zahlen. Den Plan rechnet „pnpm steuern darlehen“.",
        ...selbstvertrag(d),
      ],
      risiken: [
        "Ist nicht ernsthaft mit der Rückzahlung zu rechnen, ist schon die Auszahlung eine verdeckte Gewinnausschüttung (H 8.5 KStH). Dann versteuerst du den ganzen Betrag und schuldest ihn vielleicht trotzdem.",
        ...(d.zinssatz === 0 ? [] : ["Auch ein außergewöhnlich niedriger Zins ist eine verdeckte Gewinnausschüttung (H 8.5 KStH). Das Programm prüft deinen Zins nicht."]),
        "An Geschäftsführer darf die Firma kein Geld verleihen, das sie zum Erhalt des Stammkapitals braucht. Sonst ist es sofort zurückzuzahlen, egal was vereinbart ist (§ 43a GmbHG).",
        ABSCHLUSS,
      ],
    },
    {
      art: "holding", titel: AUSZAHLUNGSGRUPPEN.holding, wege: ausschuettungswege("holding", d, OHNE_GEHALT, tarifjahr),
      bedingungen: d.holding === null ? [] : [
        ...beschluss,
        "Bei der Holding bleiben ab 10 % Anteil zu Jahresbeginn 95 % der Ausschüttung frei von Körperschaftsteuer, ab 15 % auch von Gewerbesteuer (§ 8b Abs. 1, 4 und 5 KStG, § 9 Nr. 2a GewStG).",
        "„Bleibt in der Holding“ ist noch nicht dein eigenes Geld. Erst die zweite Ausschüttung bringt es zu dir, und sie wird dann noch einmal besteuert.",
        "Für das Teileinkünfteverfahren bei der zweiten Ausschüttung gelten dieselben Regeln wie bei der Ausschüttung an dich.",
      ],
      risiken: d.holding === null ? [] : ["Die Firma behält auch bei einer Ausschüttung an die Holding erst 25 % und Soli ein. Die Holding bekommt sie mit ihrer Steuererklärung angerechnet und wartet bis dahin auf das Geld.", "Die Holding kostet jedes Jahr Geld, auch ohne Ausschüttung. Wann und zu welchem Steuersatz sie später ausschüttet, weiß heute niemand."],
    },
    mischung,
  ];

  const ruecklage = ug || (f.inhaber !== "ich" && d.holding !== null && ugRegelnGelten(d.holding.rechtsform, d.holding.stammkapital, jahr));
  const gehaltJahr = gehalt.wege[0]?.zahlen ? hoechstesGehalt(d, w) * 12 : 0;
  return {
    art: "auszahlungsvergleich", name: d.name, jahr, betragCent: d.betrag, gruppen: gruppen.filter((g) => g.wege.length > 0),
    kippgrenze: ruecklage ? null : sucheKippgrenze({ was: "betrag", titel: "Betrag vom Gewinn der Firma, vor Steuern", jetzt: d.betrag }, auszahlungsbereich(f.gewinn), (betrag) => kontowerte({ ...d, betrag }, w, tarifjahr)),
    kippgrenzeFehlt: ruecklage ? "Keine Grenze gesucht: Die UG behält bei einer Ausschüttung ein Viertel als Rücklage. Dieses Geld gehört dir noch nicht, ist aber auch nicht weg. Deshalb lassen sich die Wege nicht an einem Betrag messen." : null,
    annahmen: [
      `Jeder Weg beginnt mit denselben ${alsText(d.betrag)} vom Gewinn der Firma vor Steuern. Es ist der letzte Teil ihres Gewinns von ${alsText(f.gewinn)}.`,
      `Deine Steuer ist der Unterschied zwischen deiner Steuer mit und ohne diesen Weg, bei ${alsText(p.zuVersteuerndesEinkommen)} anderem zu versteuernden Einkommen${p.zusammenveranlagung ? " von euch beiden" : ""}. Einbehaltene Lohnsteuer und Kapitalertragsteuer sind nur Vorauszahlungen darauf.`,
      `Steuertarif von ${tarifjahr}. Nach dem Gesetz vom Stand 01.01.2027 gilt er auch für ${jahr}. Ein neues Gesetz kann das noch ändern.`,
      `Auch spätere Ausschüttungen sind mit dem Recht von ${jahr} gerechnet.`,
      ...(d.holding === null || d.holding.laufendeKosten === 0 ? [] : [d.holding.gibtEsSchon
        ? `Deine Holding gibt es schon. Ihre laufenden Kosten von ${alsText(d.holding.laufendeKosten)} hast du auf jedem Weg, deshalb sind sie überall abgezogen. Kommt bei ihr keine Ausschüttung an, zahlst du sie aus eigenem Geld. Der Verlust der Holding und ein späterer Steuervorteil daraus fehlen hier.`
        : `Die Holding ist nur geplant. Ihre laufenden Kosten von ${alsText(d.holding.laufendeKosten)} sind nur bei den Wegen über sie abgezogen. Kosten der Gründung fehlen.`]),
      ...(p.kinder.length === 0 ? [] : [`Für ${p.kinder.length === 1 ? "ein Kind" : `${p.kinder.length} Kinder`} ist auf jedem Weg geprüft, ob Kindergeld oder Freibetrag mehr bringt (§ 31 EStG). Steigt dein Einkommen, kann der Freibetrag mehr bringen. Das senkt die Steuer auf diesem Weg.`]),
      "Das Gehalt läuft zwölf volle Monate in gleicher Höhe.",
      ...(d.gehalt.versicherung ? ["Sozialabgaben mit den Sätzen und Grenzen für 2027 und dem Zusatzbeitrag aus der Datei. Für die Steuer zählen nur diese Beiträge, keine weitere eigene Vorsorge."] : []),
    ],
    hinweise: [
      "Die Zahlen allein sagen nicht, was passt. Wege unterscheiden sich auch darin, wann das Geld kommt, ob es dir gehört und wie du versichert bist.",
      d.gehalt.versicherung ? "Aus den Sozialabgaben entstehen Ansprüche, z. B. auf Rente, Krankengeld und Arbeitslosengeld. Ausschüttungen und Darlehen geben keine." : "Ohne Versicherungspflicht zahlst du Kranken-, Pflege- und Altersvorsorge selbst. Diese Kosten fehlen in allen Wegen. Bist du freiwillig gesetzlich versichert, können Gehalt und Ausschüttung deinen Beitrag erhöhen. Frag deine Krankenkasse.",
      ...(d.gehalt.versicherung && gehaltJahr > w.wert("versicherungspflichtgrenze") ? [`Ein Jahresgehalt über ${alsText(w.wert("versicherungspflichtgrenze"))} kann die Pflicht zur gesetzlichen Krankenversicherung beenden (§ 6 Abs. 1, 4 und 6 SGB V). Gerechnet ist, dass du dort bleibst und die Firma den halben Beitrag zahlt.`] : []),
      ...(d.gehalt.versicherung && !d.gehalt.versicherung.kinderlosZuschlag && d.gehalt.versicherung.kinderUnter25 === 0 ? ["Pflegeversicherung: Gerechnet ist ohne Zuschlag für Kinderlose und ohne Abschlag für Kinder. Das passt, wenn alle deine Kinder 25 oder älter sind oder du noch keine 23 bist. Sonst prüf „kinderlosZuschlag“ und „kinderUnter25“ (§ 55 Abs. 3 SGB XI)."] : []),
      ...(f.anteil === GANZ ? [] : ["Ein Gehalt zahlt die ganze Firma. Es senkt auch den Gewinn der anderen Gesellschafter. Bei einer Ausschüttung bekommt jeder seinen Teil."]),
      "Nimm die Datei mehrmals mit anderen Annahmen, z. B. mit weniger Gewinn. Vor einer Entscheidung lass Vertrag und Beschluss prüfen.",
    ],
    quellen: Object.values(w.datei.quellen), nichtUnterstuetzt: AUSZAHLUNG_NICHT_UNTERSTUETZT,
  };
}
