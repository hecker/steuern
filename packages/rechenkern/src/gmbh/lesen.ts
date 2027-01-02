import { KATEGORIEN } from "../buchungen/format.ts";
import { leseJson } from "../buchungen/json.ts";
import { istObjekt } from "../buchungen/lesen.ts";
import { jahrVon, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, leseBetrag, summe } from "../gemeinsam/geld.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { HoldingLeser, leseGeldstaende, leseGesellschaftsangaben, leseNebenleistung } from "../holding/lesen.ts";
import { NICHT_EINGEFORDERT, NUR_NEGATIV, leseEinlagen, pruefeVertrag } from "../holding/einlagen.ts";
import { anfangswerte, leseGruendung } from "../holding/gruendung.ts";
import { type Abschlussangaben, GELDKONTO_ARTEN, GMBH_AUSSCHLUESSE, GMBH_DARLEHEN, GMBH_FORMAT, GMBH_STEUERN, type Darlehensverzicht, type GmbhDarlehen } from "./format.ts";
import { GMBH_KONTEN, SALDENKONTEN } from "./konten.ts";
import { leseVerlustbescheid } from "../verluste/bescheid.ts";

function leseVorjahr(l: HoldingLeser, jahr: number): Abschlussangaben["vorjahr"] {
  const salden = new Map<string, Cent>();
  const roh = l.roh("salden");
  if (!istObjekt(roh)) l.melde("Der Abschnitt „salden“ fehlt. Er enthält die Schlusssalden des Vorjahres je Konto.");
  else {
    for (const [konto, wert] of Object.entries(roh)) {
      const cent = typeof wert === "string" ? leseBetrag(wert) : null;
      if (!SALDENKONTEN.has(konto)) l.melde(`Konto ${konto} gibt es hier nicht. Die Liste steht in docs/abschlussdatei.md.`);
      else if (cent === null) l.melde(`Konto ${konto}: Der Saldo muss ein Betrag wie "1234,56" sein.`);
      else if (cent < 0 && konto !== "2020" && konto !== "2030" && konto !== NICHT_EINGEFORDERT) l.melde(`Konto ${konto}: Der Saldo darf nicht negativ sein. Negativ sind nur Verluste auf 2020 und 2030 und nicht eingefordertes Stammkapital auf 2005.`);
      else if (cent > 0 && konto === NICHT_EINGEFORDERT) l.melde(NUR_NEGATIV);
      else if (cent !== 0) salden.set(konto, cent);
    }
    const seite = (art: string): Cent => summe([...salden].filter(([k]) => GMBH_KONTEN.get(k)?.art === art).map(([, cent]) => cent));
    if (seite("aktiv") !== seite("passiv")) l.melde(`Die Salden gehen nicht auf: Vermögen ${alsText(seite("aktiv"))}, Kapital und Schulden ${alsText(seite("passiv"))}.`);
    if ((salden.get("2000") ?? 0) === 0) l.melde("Konto 2000 (Stammkapital) fehlt.");
  }
  pruefeVertrag(l, salden.get("2000") ?? 0);
  const vortrag = { verlustvortragKoerperschaftsteuer: l.positiv("verlustvortragKoerperschaftsteuer"), verlustvortragGewerbesteuer: l.positiv("verlustvortragGewerbesteuer") };
  const vorjahr = {
    salden,
    ...vortrag,
    verlustbescheid: leseVerlustbescheid(l, jahr, vortrag),
    einlagekonto: l.positiv("einlagekonto"),
    umsatz: l.positiv("umsatz"),
    arbeitnehmer: l.ganzeZahl("arbeitnehmer", 0, 100_000),
    abgegrenzt: l.liste("abgegrenzt", (a) => {
      const eintrag = { text: a.text("text"), art: a.auswahl("art", ["umsatz", ...KATEGORIEN.filter((k) => k !== "arbeitszimmer")] as const), betrag: a.groesserNull("betrag"), von: a.hat("von") ? a.tagOderNull("von") : null, bis: a.tag("bis"), beleg: a.textOderNull("beleg") };
      if (jahrVon(eintrag.bis) < jahr) a.melde(`„bis“ liegt vor ${jahr}. Dann gibt es nichts mehr zu verteilen.`);
      if (eintrag.von !== null && eintrag.von > eintrag.bis) a.melde("„bis“ liegt vor „von“.");
      return eintrag;
    }),
    steuernErledigt: l.hat("steuernErledigt") ? l.jaNein("steuernErledigt", false) : null,
  };
  l.unbekannteFelder();
  return vorjahr;
}

function leseGmbhGruendung(l: HoldingLeser, jahr: number, eroeffnung: boolean): NonNullable<Abschlussangaben["gruendung"]> {
  const roh = l.roh("kosten");
  const kosten = Array.isArray(roh) ? roh.filter((x): x is string => typeof x === "string") : [];
  if (!Array.isArray(roh) || kosten.length !== roh.length) l.melde("„kosten“ muss eine Liste mit der „id“ jeder Ausgabe für die Gründung sein, z. B. [\"a01\", \"a02\"]. Hat die Gesellschaft keine bezahlt, [] schreiben.");
  if (new Set(kosten).size !== kosten.length) l.melde("„kosten“: Eine Ausgabe steht mehrfach in der Liste.");
  return { kosten, ...leseGruendung(l, jahr, { eroeffnung }) };
}

function leseEBilanz(l: HoldingLeser, jahr: number, gruendung: boolean): Abschlussangaben["ebilanz"] {
  const angaben = leseGesellschaftsangaben(l, jahr, gruendung);
  l.unbekannteFelder();
  return angaben;
}

export function leseVerzicht(l: HoldingLeser, jahr: number | null, zinsen = false): Darlehensverzicht {
  const v = { datum: l.tag("datum"), betrag: l.groesserNull("betrag"), werthaltig: l.positiv("werthaltig"), besserungsschein: !zinsen && l.antwort("besserungsschein"), beleg: l.textOderNull("beleg") };
  if (jahr !== null && jahrVon(v.datum) !== jahr) l.melde(`„datum“ liegt nicht in ${jahr}.`);
  if (v.werthaltig > v.betrag) l.melde("„werthaltig“ ist höher als „betrag“.");
  if (v.werthaltig > 0) l.nur("kapitalruecklage", true, "Der werthaltige Teil geht nicht in die Kapitalrücklage. Dann weichen Handelsbilanz und Steuer voneinander ab. Das wird nicht unterstützt.");
  l.unbekannteFelder();
  return v;
}

function leseGmbhDarlehen(l: HoldingLeser, jahr: number, laufend: boolean): GmbhDarlehen {
  const art = l.auswahl("art", GMBH_DARLEHEN);
  const vorjahr = l.positiv("vorjahr");
  const bewegungen = l.hat("bewegungen") ? l.liste("bewegungen", (b) => {
    const x = { datum: b.tag("datum"), betrag: b.betrag("betrag"), beleg: b.textOderNull("beleg") };
    if (jahrVon(x.datum) !== jahr) b.melde(`„datum“ liegt nicht in ${jahr}.`);
    return x;
  }).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)) : null;
  const verzicht = art === "gesellschafter" && l.hat("verzicht") ? leseVerzicht(l.abschnitt("verzicht"), jahr) : null;
  const zinsverzicht = art === "gesellschafter" && l.hat("zinsverzicht") ? leseVerzicht(l.abschnitt("zinsverzicht"), jahr, true) : null;
  if (verzicht !== null && bewegungen === null) l.melde("Mit „verzicht“ braucht das Darlehen auch „bewegungen“: jede Auszahlung und Tilgung mit Tag, ohne Zahlung [].");
  let stand = vorjahr;
  let erlassen = verzicht === null;
  const erlasse = (): void => {
    erlassen = true;
    if (verzicht && verzicht.betrag > stand) l.melde(`„verzicht“: Am ${tagAlsText(verzicht.datum)} sind nur noch ${alsText(Math.max(stand, 0))} offen.`);
    stand -= verzicht?.betrag ?? 0;
  };
  for (const b of bewegungen ?? []) {
    if (!erlassen && verzicht && b.datum > verzicht.datum) erlasse();
    stand += b.betrag;
    if (stand < 0) l.melde(`„bewegungen“: Am ${tagAlsText(b.datum)} wäre mehr getilgt als offen. Eine Auszahlung ist positiv, eine Tilgung negativ.`);
  }
  if (!erlassen) erlasse();
  // Im laufenden Jahr ergibt sich der Stand aus den Zahlungen.
  const fehlt = laufend && !l.hat("jahresende");
  if (fehlt && bewegungen === null) l.melde("Im laufenden Jahr fehlt „jahresende“. Dann trag jede Auszahlung und Tilgung unter „bewegungen“ ein, ohne Zahlung [].");
  const jahresende = fehlt ? Math.max(stand, 0) : l.positiv("jahresende");
  if (bewegungen !== null && stand >= 0 && stand !== jahresende) l.melde(`„vorjahr“${verzicht ? ", „bewegungen“ und „verzicht“" : " und „bewegungen“"} ergeben ${alsText(stand)}, „jahresende“ ist ${alsText(jahresende)}.`);
  const zinsen = art === "gesellschafter" && l.hat("zinsen") ? l.positiv("zinsen") : null;
  return { name: l.text("name"), art, vorjahr, jahresende, bewegungen, beleg: l.textOderNull("beleg"), zinsen, ueber25Prozent: zinsen !== null && zinsen > 0 && l.antwort("ueber25Prozent"), verzicht, zinsverzicht };
}

/** Liest und prüft die Abschlussdatei. Bei jedem Fehler wird abgebrochen. `laufend`: Die Werte zum 31.12. dürfen noch fehlen. `eroeffnung`: nur für die Eröffnungsbilanz, auch offene Einlagen zum 31.12. zählen nicht. */
export function leseAbschlussangaben(json: string, { eroeffnung = false, laufend = eroeffnung }: { eroeffnung?: boolean; laufend?: boolean } = {}): Abschlussangaben {
  const daten = leseJson(json);
  if (!istObjekt(daten)) throw new SteuernFehler("Die Abschlussdatei muss ein JSON-Objekt enthalten.");
  if (daten["format"] !== GMBH_FORMAT) throw new SteuernFehler(`Abschlussdatei: Unbekanntes Format „${String(daten["format"])}“. Erwartet wird "format": "${GMBH_FORMAT}".`);
  const fehler: string[] = [];
  const kopf = new HoldingLeser(daten, "Abschlussdatei", fehler);
  kopf.roh("format");
  const jahr = kopf.ganzeZahl("jahr", 2000, 2100);
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  const mindestens = ladeWissen("gewerbesteuer", jahr).wert("mindesthebesatz");

  const ausschluss = kopf.abschnitt("ausschluss");
  for (const [feld, text] of Object.entries(GMBH_AUSSCHLUESSE)) {
    if (ausschluss.antwort(feld)) ausschluss.melde(`„${feld}“: ${text} Das wird nicht unterstützt. Bitte an eine Steuerberatung wenden.`);
  }
  ausschluss.unbekannteFelder();

  const gruendung = kopf.hat("gruendung") ? leseGmbhGruendung(kopf.abschnitt("gruendung"), jahr, eroeffnung) : null;
  if (gruendung && kopf.hat("vorjahr")) kopf.melde("Bitte nur „gruendung“ oder nur „vorjahr“ angeben. Im Jahr der Gründung gibt es kein Vorjahr.");
  const vorjahr = gruendung ? { ...anfangswerte(gruendung), abgegrenzt: [], steuernErledigt: null } : leseVorjahr(kopf.abschnitt("vorjahr"), jahr);
  const angaben: Abschlussangaben = {
    jahr,
    sitz: kopf.text("sitz"),
    hebesatz: kopf.ganzeZahl("hebesatz", mindestens, 2000),
    arbeitnehmer: kopf.ganzeZahl("arbeitnehmer", 0, 100_000),
    gruendung,
    vorjahr,
    einlagen: leseEinlagen(kopf, jahr, gruendung ? new Map() : vorjahr.salden),
    geldkonten: kopf.liste("geldkonten", (l) => {
      const jahresende = laufend && !l.hat("jahresende") ? null : l.betrag("jahresende");
      return { name: l.text("name"), jahresende: jahresende ?? 0, art: l.hat("art") ? l.auswahl("art", GELDKONTO_ARTEN) : null, staende: leseGeldstaende(l, "staende", jahr, jahresende) };
    }),
    vorraete: kopf.amJahresende("vorraete", laufend),
    vorraeteBeleg: kopf.textOderNull("vorraeteBeleg"),
    sozialabgaben: kopf.amJahresende("sozialabgaben", laufend),
    sozialabgabenBeleg: kopf.textOderNull("sozialabgabenBeleg"),
    abgrenzungen: kopf.liste("abgrenzungen", (l) => {
      const a = { buchung: l.text("buchung"), von: l.tag("von"), bis: l.tag("bis") };
      if (a.bis < a.von) l.melde("„bis“ liegt vor „von“.");
      if (gruendung && a.von < gruendung.vertrag) l.melde("Der Zeitraum beginnt vor dem Notartermin. Kosten der Gründer aus dieser Zeit gehören nicht der Gesellschaft. Das wird nicht unterstützt.");
      if (jahrVon(a.bis) < jahr || (jahrVon(a.bis) === jahr && !gruendung)) l.melde(`Der Zeitraum endet schon ${jahrVon(a.bis)}. Dann gibt es nichts zu verteilen.`);
      if (a.von < tag(jahr, 1, 1)) l.melde(`Der Zeitraum beginnt vor ${jahr}. Das wird nicht unterstützt: Ein Teil gehört in das Vorjahr.`);
      return a;
    }),
    rueckstellungen: kopf.liste("rueckstellungen", (l) => {
      const r = { name: l.text("name"), art: l.auswahl("art", ["personal", "uebrige"] as const), vorjahr: l.positiv("vorjahr"), verbraucht: l.amJahresende("verbraucht", laufend), aufgeloest: l.amJahresende("aufgeloest", laufend), jahresende: l.amJahresende("jahresende", laufend), beleg: l.textOderNull("beleg") };
      if (laufend && !l.hat("jahresende")) return r;
      const rest = r.vorjahr - r.verbraucht - r.aufgeloest;
      if (rest < 0) l.melde("„verbraucht“ und „aufgeloest“ sind zusammen höher als „vorjahr“.");
      else if (r.jahresende < rest) l.melde(`Von „vorjahr“ bleiben ${alsText(rest)} übrig, „jahresende“ ist niedriger. Trag den Unterschied unter „verbraucht“ oder „aufgeloest“ ein.`);
      return r;
    }),
    darlehen: kopf.liste("darlehen", (l) => leseGmbhDarlehen(l, jahr, laufend)),
    nebenleistungen: kopf.hat("nebenleistungen") ? kopf.liste("nebenleistungen", (l) => ({ buchung: l.text("buchung"), ...leseNebenleistung(l) })) : [],
    steuern: kopf.liste("steuern", (l) => {
      const s = { steuer: l.auswahl("steuer", GMBH_STEUERN), fuerJahr: l.ganzeZahl("fuerJahr", jahr - 10, jahr), betrag: l.betrag("betrag"), datum: l.tag("datum"), beleg: l.textOderNull("beleg") };
      if (gruendung && s.fuerJahr < jahr) l.melde(`Für ${s.fuerJahr} gab es die Gesellschaft noch nicht.`);
      if (jahrVon(s.datum) !== jahr) l.melde(`„datum“ liegt nicht in ${jahr}. Hier stehen nur Zahlungen aus ${jahr}.`);
      return s;
    }),
    ausschuettungen: kopf.hat("ausschuettungen") ? kopf.liste("ausschuettungen", (l) => {
      const x = {
        beschlossenAm: l.tag("beschlossenAm"), ausgezahltAm: l.tag("ausgezahltAm"), betrag: l.groesserNull("betrag"),
        kapitalertragsteuer: l.positiv("kapitalertragsteuer"), solidaritaetszuschlag: l.positiv("solidaritaetszuschlag"), kirchensteuer: l.positiv("kirchensteuer"),
        steuerGezahlt: l.positiv("steuerGezahlt"), steuerGezahltAm: l.tag("steuerGezahltAm"), beleg: l.textOderNull("beleg"),
      };
      for (const feld of ["beschlossenAm", "ausgezahltAm", "steuerGezahltAm"] as const) {
        if (jahrVon(x[feld]) !== jahr) l.melde(`„${feld}“ liegt nicht in ${jahr}. Unterstützt werden nur Ausschüttungen, bei denen Beschluss, Auszahlung und Zahlung der Steuer in dieses Jahr fallen.`);
      }
      if (x.ausgezahltAm < x.beschlossenAm) l.melde("„ausgezahltAm“ liegt vor dem Beschluss.");
      return x;
    }) : [],
    ebilanz: kopf.hat("ebilanz") ? leseEBilanz(kopf.abschnitt("ebilanz"), jahr, gruendung !== null) : null,
  };
  kopf.unbekannteFelder();

  const steuersalden = ["1400", "1410", "1420", "2100", "2120", "2130"].some((k) => vorjahr.salden.has(k));
  if (!laufend && vorjahr.steuernErledigt === null && (steuersalden || angaben.steuern.some((s) => s.fuerJahr < jahr))) {
    fehler.push("vorjahr: „steuernErledigt“ fehlt. true: Alle Bescheide für frühere Jahre sind da und bezahlt oder erstattet. false: Etwas ist noch offen.");
  }
  for (const liste of ["abgrenzungen", "nebenleistungen"] as const) {
    const ids = angaben[liste].map((a) => a.buchung);
    if (new Set(ids).size !== ids.length) fehler.push(`${liste}: Eine Buchung steht mehrfach in der Liste.`);
  }
  const abgegrenzt = new Set(angaben.abgrenzungen.map((a) => a.buchung));
  for (const n of angaben.nebenleistungen) if (n.steuer !== "keine" && abgegrenzt.has(n.buchung)) fehler.push(`„${n.buchung}“ steht in „abgrenzungen“ und „nebenleistungen“. Das wird nicht unterstützt.`);
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  return angaben;
}
