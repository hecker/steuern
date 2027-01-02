import { leseJson } from "../buchungen/json.ts";
import { istObjekt } from "../buchungen/lesen.ts";
import { jahrVon, plusMonate, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { HoldingLeser } from "../holding/lesen.ts";
import { BUNDESLAENDER, type Bundesland } from "../immobilienkauf/format.ts";
import { VERKAUFSNUTZUNGEN } from "../immobilienverkauf/format.ts";
import { WERT_LAUT, type WertLaut } from "../schenkung/format.ts";
import { leseFrueheren } from "../schenkung/lesen.ts";
import { DANACH, HAUSUEBERTRAGUNG_FORMAT, HAUS_AUSSCHLUESSE, type Hausausschluss, type Hauselternteil, type Hausuebertragungsdatei } from "./format.ts";

const HOECHSTER_WERT = 1_000_000_000;
const MAX_ELTERN = 2;

function leseElternteil(l: HoldingLeser): Hauselternteil {
  const roh = l.roh("anteil");
  const m = typeof roh === "string" ? /^([1-9]\d{0,3})\/([1-9]\d{0,3})$/.exec(roh) : null;
  if (!m) l.melde("„anteil“ muss ein Bruch in Anführungszeichen sein, z. B. \"1/2\". Gehört das Haus einem Elternteil allein: \"1/1\".");
  const e: Hauselternteil = {
    name: l.text("name"), geburtstag: l.tag("geburtstag"), geschlecht: l.auswahl("geschlecht", ["mann", "frau"]),
    anteil: { zaehler: Number(m?.[1] ?? 1), nenner: Number(m?.[2] ?? 1) }, steuersatz: l.prozent("steuersatz", 50), fruehere: l.roh("fruehere"),
  };
  l.liste("fruehere", leseFrueheren);
  return e;
}

export function leseHausuebertragung(inhalt: string): Hausuebertragungsdatei {
  const daten = leseJson(inhalt);
  if (!istObjekt(daten)) throw new SteuernFehler("Die Datei muss ein JSON-Objekt sein.");
  if (daten["format"] !== HAUSUEBERTRAGUNG_FORMAT) throw new SteuernFehler(`„format“ muss "${HAUSUEBERTRAGUNG_FORMAT}" sein.`);
  const fehler: string[] = [];
  const l = new HoldingLeser(daten, "Datei", fehler);
  l.roh("format");
  const name = l.text("name");
  const uebertragungAm = l.tag("uebertragungAm");
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  const wissen = ladeWissen("hausuebertragung", jahrVon(uebertragungAm));
  const aktien = ladeWissen("aktienvergleich", jahrVon(uebertragungAm));
  const wert = (a: HoldingLeser, feld: string): Cent => {
    const cent = a.groesserNull(feld);
    if (cent > HOECHSTER_WERT) a.melde(`Nicht unterstützt: „${feld}“ über ${alsText(HOECHSTER_WERT)}.`);
    return cent;
  };

  const bundesland = l.auswahl("bundesland", Object.keys(BUNDESLAENDER) as Bundesland[]);
  const h = l.abschnitt("haus");
  const haus: Hausuebertragungsdatei["haus"] = {
    was: h.text("was"), marktwert: wert(h, "marktwert"), grundbesitzwert: wert(h, "grundbesitzwert"), grundbesitzwertLaut: h.auswahl("grundbesitzwertLaut", Object.keys(WERT_LAUT) as WertLaut[]),
    gebaeudeanteil: h.prozent("gebaeudeanteil", 100), fertig: h.ganzeZahl("fertig", 1700, jahrVon(uebertragungAm)),
  };
  if (haus.gebaeudeanteil === 0) h.melde("„gebaeudeanteil“ muss größer als 0 sein.");
  h.unbekannteFelder();

  const k = l.abschnitt("kauf");
  const kauf = { vertragAm: k.tag("vertragAm"), kosten: k.groesserNull("kosten"), abgeschrieben: k.positiv("abgeschrieben") };
  k.unbekannteFelder();
  if (kauf.abgeschrieben > kauf.kosten) k.melde("„abgeschrieben“ ist höher als „kosten“.");
  const grenze = plusMonate(uebertragungAm, -12 * wissen.wert("einlageJahre"));
  if (kauf.vertragAm >= uebertragungAm) k.melde("„vertragAm“ liegt nicht vor „uebertragungAm“. Gemeint ist der Kaufvertrag der Eltern. Haben sie geerbt oder geschenkt bekommen: der Kaufvertrag ihres Vorgängers.");
  else if (kauf.vertragAm >= grenze || haus.fertig >= jahrVon(uebertragungAm) - wissen.wert("einlageJahre")) {
    k.melde(`Nicht unterstützt: Das Haus wurde nach dem ${tagAlsText(grenze)} gekauft oder erst in den letzten Jahren fertig gebaut. Dann zählen in der Firma vielleicht nur die alten Kosten statt des Werts (§ 6 Abs. 1 Nr. 5 Satz 1 Buchst. a EStG).`);
  }

  const nutzung = l.liste("nutzung", (n) => ({ ab: n.tag("ab"), art: n.auswahl("art", VERKAUFSNUTZUNGEN) }));
  nutzung.forEach((n, i) => {
    if (i > 0 && n.ab <= nutzung[i - 1]!.ab) l.melde(`„nutzung“ Nr. ${i + 1}: Der ${tagAlsText(n.ab)} liegt nicht nach der Zeit davor. Bitte nach Zeit ordnen.`);
    if (n.ab > uebertragungAm) l.melde(`„nutzung“ Nr. ${i + 1} beginnt erst nach der Übertragung. Was danach kommt, gehört unter „danach“.`);
    if (n.art === "arbeitszimmer" || n.art === "arbeitszimmer-selbstaendig") l.melde("Nicht unterstützt: ein Arbeitszimmer als Nutzung. Hier zählt das ganze Haus.");
  });
  if (nutzung.length === 0) l.melde("„nutzung“ ist leer. Nenn jede Nutzung des Hauses mit ihrem ersten Tag, ab dem Übergang an die Eltern.");
  else if (nutzung[0]!.ab < kauf.vertragAm) l.melde("„nutzung“ beginnt vor dem Kaufvertrag.");

  const eltern = l.liste("eltern", leseElternteil);
  if (eltern.length === 0 || eltern.length > MAX_ELTERN) l.melde("„eltern“ braucht einen oder zwei Einträge: wer im Grundbuch steht.");
  else {
    const [a, b] = eltern.map((e) => e.anteil);
    const ganz = b ? a!.zaehler * b.nenner + b.zaehler * a!.nenner === a!.nenner * b.nenner : a!.zaehler === a!.nenner;
    if (!ganz) l.melde("Die Anteile der Eltern ergeben zusammen nicht das ganze Haus. Gehört ein Teil jemand anderem, wird das nicht unterstützt.");
  }
  const kindteil = l.abschnitt("kind");
  const kind = { name: kindteil.text("name"), steuersatz: kindteil.prozent("steuersatz", 50) };
  kindteil.unbekannteFelder();

  const f = l.abschnitt("firma");
  const firma = { name: f.text("name"), hebesatz: f.ganzeZahl("hebesatz", aktien.wert("mindesthebesatz"), 1000), erweiterteKuerzung: f.antwort("erweiterteKuerzung"), laufendeKosten: f.positiv("laufendeKosten") };
  f.unbekannteFelder();

  const kaufpreis = l.groesserNull("kaufpreis");
  if (kaufpreis > haus.marktwert && haus.marktwert > 0) l.melde("Nicht unterstützt: Der Kaufpreis ist höher als der Marktwert. Dann schenkt das Kind den Eltern etwas, und die Firma schüttet vielleicht verdeckt Gewinn aus.");

  const d = l.abschnitt("danach");
  const danach = { nutzung: d.auswahl("nutzung", DANACH), miete: wert(d, "miete"), kosten: d.positiv("kosten") };
  if (danach.kosten >= danach.miete && danach.miete > 0) d.melde("„kosten“ sind so hoch wie „miete“ oder höher. Das wird nicht unterstützt: Ein Nießbrauch hätte dann keinen Wert.");
  d.unbekannteFelder();

  let rueckkauf: Hausuebertragungsdatei["rueckkauf"] = null;
  if (!l.hat("rueckkauf")) l.melde("„rueckkauf“ fehlt. Soll das Programm nicht rechnen, was es später kostet, das Haus aus der Firma zurückzukaufen, null eintragen.");
  else if (l.roh("rueckkauf") !== null) {
    const r = l.abschnitt("rueckkauf");
    rueckkauf = { nachJahren: r.ganzeZahl("nachJahren", 1, 30), marktwert: wert(r, "marktwert") };
    r.unbekannteFelder();
  }

  const a = l.abschnitt("ausschluss");
  const gruende = (Object.keys(HAUS_AUSSCHLUESSE) as Hausausschluss[]).filter((frage) => a.antwort(frage)).map((frage) => `Nicht unterstützt: ${HAUS_AUSSCHLUESSE[frage]}.`);
  a.unbekannteFelder();
  l.unbekannteFelder();
  if (fehler.length + gruende.length > 0) throw new SteuernFehler([...fehler, ...gruende]);
  return { name, uebertragungAm, bundesland, haus, kauf, nutzung, vermietet: nutzung.at(-1)!.art === "vermietet", eltern, kind, firma, kaufpreis, danach, rueckkauf };
}
