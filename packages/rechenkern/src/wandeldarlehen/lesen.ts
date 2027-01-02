import { leseJson } from "../buchungen/json.ts";
import { istObjekt } from "../buchungen/lesen.ts";
import { AUSFALL_GRUENDE, GEGENBEWEIS } from "../darlehenskrise/format.ts";
import { leseKrise } from "../darlehenskrise/lesen.ts";
import { stichtag } from "../fahrzeug/monate.ts";
import { type Tag, jahrVon } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import { type Wissen, ladeWissen } from "../gemeinsam/wissen.ts";
import { EIN_PROZENT } from "../holding/format.ts";
import { HoldingLeser } from "../holding/lesen.ts";
import { WANDELDARLEHEN_AUSSCHLUESSE, WANDELDARLEHEN_FORMAT, WANDELEREIGNISSE, WANDELFORMEN, type Wandeldatei, type Wandelereignis, type Wandelform, type Wandelgeldgeber } from "./format.ts";

const BERATUNG = "Bitte an eine Steuerberatung wenden.";

function leseGeldgeber(l: HoldingLeser, ereignis: Wandelereignis, abzugsverbot: number): Wandelgeldgeber {
  const name = l.text("name");
  const art = l.auswahl("art", ["privat", "holding"] as const);
  const hoechsterAnteil = l.prozent("hoechsterAnteil", 100);
  let g: Wandelgeldgeber;
  if (art === "privat") g = { name, art, hoechsterAnteil, mittelbar: l.antwort("mittelbar") };
  // Ob ein Verlust abziehbar ist, spielt bei der Umwandlung keine Rolle.
  else if (ereignis === "wandlung") g = { name, art, hoechsterAnteil, nahestehend: false, gegenbeweis: null };
  else {
    const darueber = hoechsterAnteil > abzugsverbot * EIN_PROZENT;
    const nahestehend = !darueber && l.antwort("nahestehend");
    g = { name, art, hoechsterAnteil, nahestehend, gegenbeweis: darueber || nahestehend ? l.auswahl("gegenbeweis", GEGENBEWEIS) : null };
  }
  l.unbekannteFelder();
  return g;
}

function leseEreignis(l: HoldingLeser, art: Wandelereignis, kopf: { gezahlt: Cent; zinsenOffen: Cent; geldgeber: Wandelgeldgeber }, w: Wissen): Wandeldatei["ereignis"] {
  let e: Wandeldatei["ereignis"];
  if (art === "wandlung") {
    const neuerAnteil = l.prozent("neuerAnteil", 100);
    if (neuerAnteil === 0) l.melde("„neuerAnteil“ muss größer als 0 sein.");
    if (!l.hat("wertDerAnteile")) l.melde("„wertDerAnteile“ fehlt: Was die neuen Anteile am Tag der Umwandlung wert waren. Weißt du es nicht, trag null ein.");
    const wertDerAnteile = l.hat("wertDerAnteile") && l.roh("wertDerAnteile") !== null ? l.groesserNull("wertDerAnteile") : null;
    const nachweis = l.textOderNull("nachweis");
    if (wertDerAnteile !== null && nachweis === null) l.melde("„nachweis“ fehlt: Woher kommt der Wert, z. B. Preis je Anteil aus derselben Finanzierungsrunde?");
    const zinsen = kopf.zinsenOffen > 0 ? l.auswahl("zinsen", ["gewandelt", "bar"] as const) : "gewandelt";
    if (kopf.zinsenOffen > 0) l.nur("zinsenVollWert", true, `Nicht unterstützt: Die Firma hätte die Zinsen an diesem Tag nicht voll zahlen können. Dann gilt nur der Teil als zugeflossen, der noch etwas wert war. ${BERATUNG}`);
    e = { art, neuerAnteil, zuzahlung: l.positiv("zuzahlung"), zinsen, wertDerAnteile, nachweis, mitAbschlag: l.antwort("mitAbschlag") };
  } else if (art === "verkauf") e = { art, preis: l.positiv("preis"), kosten: l.positiv("kosten") };
  else {
    const g = kopf.geldgeber;
    const ab1 = g.art === "privat" && !g.mittelbar && g.hoechsterAnteil >= w.wert("wesentlicheBeteiligung") * EIN_PROZENT;
    e = { art, grund: l.auswahl("grund", AUSFALL_GRUENDE), krise: ab1 ? leseKrise(l.abschnitt("krise"), kopf.gezahlt, 0) : null };
  }
  l.unbekannteFelder();
  return e;
}

export function leseWandeldatei(inhalt: string, heute: Tag): Wandeldatei {
  const daten = leseJson(inhalt);
  if (!istObjekt(daten)) throw new SteuernFehler("Die Wandeldarlehensdatei muss ein JSON-Objekt sein.");
  if (daten["format"] !== WANDELDARLEHEN_FORMAT) throw new SteuernFehler(`Wandeldarlehensdatei: „format“ muss "${WANDELDARLEHEN_FORMAT}" sein.`);
  const fehler: string[] = [];
  const l = new HoldingLeser(daten, "Wandeldarlehensdatei", fehler);
  l.roh("format");
  const datum = l.tag("datum");
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  ladeWissen("wandeldarlehen", jahrVon(datum)); // bricht bei einem Jahr ohne Wissen ab
  const w = ladeWissen("darlehenskrise", jahrVon(datum));
  const art = l.auswahl("ereignis", Object.keys(WANDELEREIGNISSE) as Wandelereignis[]);
  const form = l.auswahl("art", Object.keys(WANDELFORMEN) as Wandelform[]);
  const gezahlt = l.groesserNull("gezahlt");
  const zinslos = form === "safe" || l.antwort("zinslos");
  const zinsenOffen = form === "safe" && !l.hat("zinsenOffen") ? 0 : l.positiv("zinsenOffen");
  if (zinsenOffen > 0 && zinslos) l.melde(form === "safe" ? "Ein SAFE mit Zinsen wird nicht unterstützt." : "„zinslos“ ist true, „zinsenOffen“ ist aber größer als 0.");
  const geldgeber = leseGeldgeber(l.abschnitt("geldgeber"), art, w.wert("abzugsverbot"));
  const d: Wandeldatei = {
    gesellschaft: l.text("gesellschaft"), darlehen: l.text("darlehen"), form, gezahltAm: l.tag("gezahltAm"), gezahlt, zinslos, zinsenOffen, datum, geldgeber,
    ereignis: leseEreignis(l.abschnitt(art), art, { gezahlt, zinsenOffen, geldgeber }, w),
  };
  if (d.gezahltAm > datum) l.melde("„gezahltAm“ liegt nach „datum“.");
  if (d.gezahltAm < stichtag(w, "ersterTagAbgeltung")) l.melde(`Nicht unterstützt: Das Geld floss vor 2009. Dafür gelten andere Regeln. ${BERATUNG}`);
  if (art === "ausfall" && datum > heute) l.melde("Ein Ausfall kann nicht in der Zukunft liegen. Er zählt erst, wenn feststeht, dass nichts mehr kommt.");
  const a = l.abschnitt("ausschluss");
  for (const [frage, text] of Object.entries(WANDELDARLEHEN_AUSSCHLUESSE)) if (a.antwort(frage)) fehler.push(`Nicht unterstützt: ${text} ${BERATUNG}`);
  a.unbekannteFelder();
  l.unbekannteFelder();
  if (fehler.length > 0) throw new SteuernFehler([...new Set(fehler)]);
  return d;
}
