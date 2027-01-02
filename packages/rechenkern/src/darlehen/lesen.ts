import { leseJson } from "../buchungen/json.ts";
import { istObjekt } from "../buchungen/lesen.ts";
import { type Tag, monatsende, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { alsText } from "../gemeinsam/geld.ts";
import { leseVerzicht } from "../gmbh/lesen.ts";
import { ZINSMETHODEN } from "../holding/format.ts";
import { HoldingLeser } from "../holding/lesen.ts";
import {
  BEHERRSCHUNG, DARLEHENSFAELLE, DARLEHENSFORMAT, DARLEHENSVERTRAG_AUSSCHLUESSE, type Darlehensdatei, type Darlehensfall, type DarlehenAusschluss, PERSONEN, RHYTHMUS_MONATE, type Rueckzahlung, TILGUNGSARTEN, ZAHLUNGSFAEHIG,
} from "./format.ts";

/** Ein Feld, das null sein darf, aber nicht fehlen. */
function oderNull<T>(l: HoldingLeser, feld: string, lies: () => T, sonst: string): T | null {
  if (!l.hat(feld)) {
    l.melde(`„${feld}“ fehlt. ${sonst}`);
    return null;
  }
  return l.roh(feld) === null ? null : lies();
}

function leseRueckzahlung(l: HoldingLeser, zinslos: boolean): Rueckzahlung {
  const art = l.auswahl("art", TILGUNGSARTEN);
  const rhythmus = l.auswahl("rhythmus", Object.keys(RHYTHMUS_MONATE) as (keyof typeof RHYTHMUS_MONATE)[]);
  const ende = oderNull(l, "ende", () => l.tag("ende"), "Trag den Tag der letzten Zahlung ein, bei unbestimmter Zeit null.");
  let ersteZahlung: Tag | null = null;
  let immerMonatsende = false;
  if (rhythmus !== "ende") {
    ersteZahlung = l.tag("ersteZahlung");
    if (ersteZahlung === monatsende(ersteZahlung) && !ersteZahlung.endsWith("-31")) {
      if (l.hat("immerMonatsende")) immerMonatsende = l.antwort("immerMonatsende");
      else l.melde(`„immerMonatsende“ fehlt. Die erste Zahlung ist am Monatsende. true: alle Zahlungen sind am letzten Tag des Monats. false: immer am ${ersteZahlung.slice(8)}.`);
    } else if (l.hat("immerMonatsende")) immerMonatsende = l.antwort("immerMonatsende");
    if (immerMonatsende && ersteZahlung !== monatsende(ersteZahlung)) l.melde("„immerMonatsende“ passt nicht zu „ersteZahlung“.");
    if (ende !== null && ende < ersteZahlung) l.melde("„ende“ liegt vor „ersteZahlung“.");
  }
  let betrag: number | null = null;
  if (art !== "endfaellig") {
    if (rhythmus === "ende") l.melde("Mit Tilgung oder Raten braucht „rhythmus“ monat, quartal, halbjahr oder jahr.");
    if (l.hat("betrag")) betrag = l.groesserNull("betrag");
    else if (ende === null) l.melde("„betrag“ oder „ende“ fehlt. Ohne beides steht die Rückzahlung nicht fest.");
  } else if (zinslos && rhythmus !== "ende") l.melde("Ohne Zinsen und mit Rückzahlung in einer Summe ist „rhythmus“ \"ende\".");
  l.unbekannteFelder();
  return { art, rhythmus, ersteZahlung, immerMonatsende, ende, betrag };
}

export function leseDarlehensdatei(inhalt: string, heute: Tag): Darlehensdatei {
  const daten = leseJson(inhalt);
  if (!istObjekt(daten)) throw new SteuernFehler("Die Datei muss ein JSON-Objekt sein.");
  if (daten["format"] !== DARLEHENSFORMAT) throw new SteuernFehler(`„format“ muss "${DARLEHENSFORMAT}" sein.`);
  const fehler: string[] = [];
  const l = new HoldingLeser(daten, "Datei", fehler);
  l.roh("format");
  const fall = l.auswahl("fall", Object.keys(DARLEHENSFAELLE) as Darlehensfall[]);
  const zinssatz = l.prozent("zinssatz", 100);
  const familie = fall === "familie";

  const g = familie ? null : l.abschnitt("gesellschaft");
  const gesellschaft = g && { person: g.auswahl("person", PERSONEN), anteil: g.prozent("anteil", 100), geschaeftsfuehrer: g.antwort("geschaeftsfuehrer"), zahlungsfaehig: g.hat("zahlungsfaehig") && g.roh("zahlungsfaehig") !== null ? g.auswahl("zahlungsfaehig", ZAHLUNGSFAEHIG) : null };
  g?.unbekannteFelder();
  if (gesellschaft?.anteil === 0) g?.melde("„anteil“ muss größer als 0 sein. Bei einer nahestehenden Person zählt der Anteil des Gesellschafters, dem sie nahesteht.");
  const f = familie ? l.abschnitt("familie") : null;
  const umstaende = f && { unabhaengig: f.antwort("unabhaengig"), fuerAnschaffung: f.antwort("fuerAnschaffung") };
  f?.unbekannteFelder();

  const datei: Darlehensdatei = {
    fall, zinssatz, gesellschaft, familie: umstaende,
    name: l.text("name"), geber: l.text("geber"), nehmer: l.text("nehmer"),
    zinsmethode: l.auswahl("zinsmethode", ZINSMETHODEN),
    letzterTagZaehlt: l.antwort("letzterTagZaehlt"),
    auszahlungen: l.liste("auszahlungen", (a) => ({ datum: a.tag("datum"), betrag: a.groesserNull("betrag") })).sort((a, b) => (a.datum < b.datum ? -1 : 1)),
    rueckzahlung: leseRueckzahlung(l.abschnitt("rueckzahlung"), zinssatz === 0),
    zahlungen: oderNull(l, "zahlungen", () => l.liste("zahlungen", (z) => ({ datum: z.tag("datum"), zinsen: z.positiv("zinsen"), tilgung: z.positiv("tilgung") })).sort((a, b) => (a.datum < b.datum ? -1 : 1)),
      "Trag alle bisherigen Zahlungen ein, [] wenn noch nichts gezahlt ist, oder null, wenn nur der Plan gerechnet werden soll."),
    schriftlichAm: oderNull(l, "schriftlichAm", () => l.tag("schriftlichAm"), "Trag den Tag der Unterschrift ein, ohne schriftlichen Vertrag null."),
    sicherheit: oderNull(l, "sicherheit", () => l.text("sicherheit"), "Beschreib die Sicherheit, z. B. Grundschuld, sonst null."),
    vergleichszins: oderNull(l, "vergleichszins", () => {
      const v = l.abschnitt("vergleichszins");
      const wert = { satz: v.prozent("satz", 100), quelle: v.text("quelle"), vom: v.tag("vom") };
      if (wert.satz === 0) v.melde("„satz“ muss größer als 0 sein. Gibt es keinen Vergleich, schreib null.");
      v.unbekannteFelder();
      return wert;
    }, "Trag den Zins ein, den ein Fremder verlangt hätte, mit Beleg, sonst null."),
    nehmerZiehtZinsenAb: l.antwort("nehmerZiehtZinsenAb"),
    verzicht: l.hat("verzicht") && l.roh("verzicht") !== null ? leseVerzicht(l.abschnitt("verzicht"), null) : null,
    beherrschung: null,
  };
  if (datei.verzicht) {
    const { datum, betrag } = datei.verzicht;
    if (fall !== "an-gesellschaft" || gesellschaft?.person !== "gesellschafter") l.melde("„verzicht“ geht nur, wenn ein Gesellschafter auf das Darlehen an seine Gesellschaft verzichtet.");
    if (datei.zahlungen === null) l.melde("Mit „verzicht“ müssen unter „zahlungen“ die echten Zahlungen stehen, [] wenn nichts gezahlt wurde.");
    if (datum > heute) l.melde("„verzicht“ liegt in der Zukunft. Trag ihn erst ein, wenn er unterschrieben ist. Was er bedeuten würde, zeigt der Befehl „darlehenskrise“.");
    const offen = datei.auszahlungen.filter((a) => a.datum <= datum).reduce((s, a) => s + a.betrag, 0) - (datei.zahlungen ?? []).filter((z) => z.datum <= datum).reduce((s, z) => s + z.tilgung, 0);
    if (betrag > offen) l.melde(`„verzicht“: Am ${tagAlsText(datum)} sind nur noch ${alsText(Math.max(offen, 0))} offen.`);
    else if (betrag < offen && datei.rueckzahlung.art !== "endfaellig") l.melde("„verzicht“ betrifft nur einen Teil des Darlehens, und es gibt Tilgung oder Raten. Wie sie danach weitergehen, steht im Vertrag. Das wird nicht unterstützt.");
    if (datei.auszahlungen.some((a) => a.datum > datum)) l.melde("Nach dem Verzicht wurde noch Geld ausgezahlt. Das ist ein neues Darlehen und gehört in eine eigene Datei.");
  }
  if ((familie && datei.nehmerZiehtZinsenAb) || (fall === "an-gesellschaft" && gesellschaft?.person === "nahestehende-person")) datei.beherrschung = l.auswahl("beherrschung", BEHERRSCHUNG);
  else if (l.hat("beherrschung") && l.roh("beherrschung") !== null) l.auswahl("beherrschung", BEHERRSCHUNG);

  if (fall === "an-gesellschaft" && zinssatz > 0 && !datei.nehmerZiehtZinsenAb) l.melde("„nehmerZiehtZinsenAb“ ist false. Bei einer GmbH oder UG sind Zinsen fast immer Betriebsausgaben. Ist das bei euch anders, wird der Fall nicht unterstützt.");

  const erste = datei.auszahlungen[0]?.datum;
  const { ersteZahlung, ende, art } = datei.rueckzahlung;
  if (!erste) l.melde("„auszahlungen“ ist leer. Trag mindestens eine ein, auch eine geplante.");
  else {
    const letzte = datei.auszahlungen.at(-1)!.datum;
    if (ersteZahlung !== null && ersteZahlung <= erste) l.melde("„ersteZahlung“ muss nach der ersten Auszahlung liegen.");
    if (ende !== null && ende <= letzte) l.melde("„ende“ muss nach der letzten Auszahlung liegen.");
    if (art !== "endfaellig" && ersteZahlung !== null && letzte >= ersteZahlung) l.melde("Mit Tilgung oder Raten muss alles vor der ersten Zahlung ausgezahlt sein. Sonst wird der Fall nicht unterstützt.");
    if (datei.zahlungen?.some((z) => z.datum < erste)) l.melde("Eine Zahlung liegt vor der ersten Auszahlung.");
  }
  if (datei.zahlungen !== null && datei.auszahlungen.some((a) => a.datum > heute)) l.melde("„zahlungen“ ist ausgefüllt, aber eine Auszahlung liegt in der Zukunft. Für einen Plan schreib bei „zahlungen“ null.");
  for (const z of datei.zahlungen ?? []) {
    if (z.datum > heute) l.melde(`Die Zahlung vom ${tagAlsText(z.datum)} liegt in der Zukunft. Trag nur ein, was geflossen ist.`);
    if (z.zinsen + z.tilgung === 0) l.melde(`Die Zahlung vom ${tagAlsText(z.datum)} hat keinen Betrag.`);
  }
  if (datei.schriftlichAm !== null && datei.schriftlichAm > heute) l.melde("„schriftlichAm“ liegt in der Zukunft. Ist der Vertrag noch nicht unterschrieben, schreib null.");

  const a = l.abschnitt("ausschluss");
  for (const [frage, text] of Object.entries(DARLEHENSVERTRAG_AUSSCHLUESSE) as [DarlehenAusschluss, string][]) if (a.antwort(frage)) fehler.push(`Nicht unterstützt: ${text} Bitte vorher mit einer Steuerberatung klären.`);
  a.unbekannteFelder();
  l.unbekannteFelder();
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  return datei;
}
