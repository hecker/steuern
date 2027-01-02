import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { tag } from "../src/gemeinsam/datum.ts";
import { DARLEHENSKRISE_AUSSCHLUESSE, type Krisenergebnis, berechneDarlehenskrise, berechneGmbh, berechneHolding, erstelleEBilanz, erstelleGmbhEBilanz, leseAbschlussangaben, leseBuchhaltung, leseHolding } from "../src/index.ts";
import { FIRMA, angaben } from "./gmbh-hilfe.ts";
import { bricht, datei, werte } from "./hilfe.ts";

// Testdaten werden frei verändert, auch zu ungültigen Dateien.
type Datei = any;

const HEUTE = tag(2027, 1, 15);
const lies = (name: string): Datei => JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../beispiel", name), "utf8"));
const KRISE = { art: "stehen-gelassen", wert: "50000,00", zwischendurchErholt: false };
const gesellschafter = (hoechsterAnteil = "100", mittelbar = false): Datei => ({ art: "gesellschafter", name: "Test", hoechsterAnteil, mittelbar });
const holding = (hoechsterAnteil: string, rest: Datei = {}): Datei => ({ art: "holding", name: "Test", hoechsterAnteil, ...rest });
const ausschluss = Object.fromEntries(Object.keys(DARLEHENSKRISE_AUSSCHLUESSE).map((k) => [k, false]));
const basis = (ereignis: string, rest: Datei): Datei => ({
  format: "steuern-darlehenskrise/1", gesellschaft: "Probe GmbH", darlehen: "Darlehen", ereignis, datum: "2026-06-30", gewaehrtAm: "2022-01-10",
  offenVorher: "100000,00", betrag: "100000,00", geldgeber: gesellschafter(), ausschluss, ...rest,
});
const verzicht = (werthaltig: string | null, rest: Datei = {}, mehr: Datei = {}): Datei =>
  basis("verzicht", { krise: KRISE, verzicht: { werthaltig, nachweis: werthaltig === null ? null : "Zwischenbilanz", kapitalruecklage: true, besserungsschein: false, ...mehr }, ...rest });
const ausfall = (grund: string, rest: Datei = {}): Datei => basis("ausfall", { krise: KRISE, ausfall: { grund }, ...rest });
const rang = (zahltAus: string, mehr: Datei = {}, rest: Datei = {}): Datei => basis("rangruecktritt", { rangruecktritt: { zahltAus, ...mehr }, ...rest });
const ohneKrise = (d: Datei): Datei => { const { krise: _, ...rest } = d; return rest; };
const rechne = (d: Datei): Krisenergebnis => berechneDarlehenskrise(JSON.stringify(d), HEUTE);
/** Teil und Euro */
const posten = (e: Krisenergebnis): Record<string, number> => Object.fromEntries(e.geber.posten.map((p) => [p.teil, p.betragCent / 100]));

test("BMF vom 07.06.2022, Beispiel 1: Ausfall von 100.000 €, beim Eintritt der Krise 50.000 € wert", () => {
  const e = rechne(ausfall("beendet-ohne-rueckzahlung"));
  assert.deepEqual(posten(e), { paragraf17: 50_000, paragraf20: 50_000 });
  assert.deepEqual(e.geber.posten.map((p) => p.jahr), [2026, 2026]);
  assert.match(e.geber.text, /Stand der Verlust schon früher fest/);
  assert.equal(e.firma.stand, "unveraendert");
  assert.equal(e.uebernahme, null);
});

test("BMF vom 07.06.2022, Beispiel 2: Verzicht, in der Krise 50.000 €, jetzt 20.000 € wert", () => {
  const e = rechne(verzicht("20000,00"));
  assert.deepEqual(posten(e), { einlage: 20_000, paragraf17: 30_000, paragraf20: 50_000 });
  assert.equal(e.firma.gewinnCent, 8_000_000);
  assert.equal(e.firma.einlageCent, 2_000_000);
  assert.deepEqual(e.firma.buchungen.map((b) => [b.soll, b.haben, b.betragCent]), [["2300", "2010", 2_000_000], ["2300", "4130", 8_000_000]]);
});

test("BMF vom 14.05.2025, Rn. 62: unter 1 % Anteil, 10.000 € werthaltig, später Besserung", () => {
  const d = ohneKrise(verzicht("10000,00", { geldgeber: gesellschafter("0,99") }, { besserungsschein: true, besserungAm: "2026-12-01" }));
  const e = rechne(d);
  assert.deepEqual(posten(e), { einlage: 10_000, paragraf20: 90_000 });
  assert.deepEqual(e.besserung && [e.besserung.aufwandCent, e.besserung.einlageZurueckCent, e.besserung.ertragGeldgeberCent], [9_000_000, 1_000_000, 9_000_000]);
});

test("Ab genau 1 % ist die Krise Pflicht, darunter nicht erlaubt", () => {
  bricht(() => rechne(ohneKrise(verzicht("0,00", { geldgeber: gesellschafter("1") }))), /krise/);
  bricht(() => rechne(verzicht("0,00", { geldgeber: gesellschafter("0,99") })), /krise/);
});

test("Art des Darlehens: in der Krise gegeben zählt ganz zu § 17, sonst nur § 20", () => {
  const mit = (art: string): Record<string, number> => posten(rechne(ausfall("mangels-masse-abgelehnt", { krise: { art, ...(art === "keine" ? {} : { zwischendurchErholt: false }) } })));
  for (const art of ["in-der-krise-gegeben", "fuer-die-krise-zugesagt", "teil-der-gruendungsfinanzierung"]) assert.deepEqual(mit(art), { paragraf17: 100_000 }, art);
  assert.deepEqual(mit("keine"), { paragraf20: 100_000 });
  const unklar = rechne(ausfall("mangels-masse-abgelehnt", { krise: { art: "unklar" } }));
  assert.equal(unklar.geber.stand, "offen");
  assert.deepEqual(unklar.geber.posten, []);
});

test("Darlehen vom 31.12.2008 zählt nicht bei § 20, vom 01.01.2009 schon", () => {
  assert.deepEqual(posten(rechne(ausfall("masseunzulaenglich", { gewaehrtAm: "2008-12-31" }))), { paragraf17: 50_000, "zaehlt-nicht": 50_000 });
  assert.deepEqual(posten(rechne(ausfall("masseunzulaenglich", { gewaehrtAm: "2009-01-01" }))), { paragraf17: 50_000, paragraf20: 50_000 });
});

test("Ausfall zählt erst, wenn er endgültig ist", () => {
  for (const grund of ["insolvenz-eroeffnet", "zahlt-nicht"]) {
    const e = rechne(ausfall(grund));
    assert.equal(e.geber.stand, "noch-nicht", grund);
    assert.deepEqual(e.geber.posten, []);
  }
  bricht(() => rechne(ausfall("beendet-ohne-rueckzahlung", { datum: "2027-01-16" })), /Zukunft/);
  bricht(() => rechne(ausfall("beendet-ohne-rueckzahlung", { betrag: "99999,99" })), /ganzen Rest/);
});

test("Verzicht an den Grenzen: nichts oder alles werthaltig, Wert unbekannt, nur ein Teil", () => {
  const nichts = rechne(verzicht("0,00"));
  assert.deepEqual([nichts.firma.gewinnCent, nichts.firma.einlageCent], [10_000_000, 0]);
  const alles = rechne(verzicht("100000,00", { krise: { ...KRISE, wert: "100000,00" } }));
  assert.deepEqual([alles.firma.gewinnCent, posten(alles)], [0, { einlage: 100_000 }]);
  const offen = rechne(verzicht(null));
  assert.deepEqual([offen.firma.stand, offen.firma.gewinnCent, offen.geber.stand, offen.uebernahme], ["spanne", 10_000_000, "offen", null]);
  // Auf 40.000 verzichtet, davon 15.000 in der Krise und 5.000 jetzt wert
  const teil = rechne(verzicht("5000,00", { betrag: "40000,00", krise: { ...KRISE, wert: "15000,00" } }));
  assert.deepEqual(posten(teil), { einlage: 5_000, paragraf17: 10_000, paragraf20: 25_000 });
  bricht(() => rechne(verzicht("50000,01")), /mehr wert als beim Eintritt/);
  bricht(() => rechne(verzicht("10000,00", {}, { nachweis: null })), /nachweis/);
});

test("Ohne Kapitalrücklage ist in der Handelsbilanz alles Ertrag, und der Abschluss übernimmt es nicht", () => {
  const e = rechne(verzicht("20000,00", {}, { kapitalruecklage: false }));
  assert.deepEqual(e.firma.buchungen.map((b) => [b.haben, b.betragCent]), [["4130", 10_000_000]]);
  assert.equal(e.firma.gewinnCent, 8_000_000);
  assert.ok(e.firma.nurSteuerbilanz);
  assert.equal(e.uebernahme, null);
});

test("Rangrücktritt: Der Wortlaut entscheidet (BMF vom 08.09.2006, Rn. 6 bis 8)", () => {
  for (const art of ["auch-freies-vermoegen", "nur-rang"]) {
    const e = rechne(rang(art));
    assert.deepEqual([e.firma.stand, e.firma.gewinnCent, e.geber.stand], ["unveraendert", 0, "noch-nicht"], art);
  }
  const weg = rechne(rang("nur-gewinne-oder-ueberschuesse", { werthaltig: "30000,00", nachweis: "Planung" }));
  assert.deepEqual([weg.firma.gewinnCent, weg.firma.einlageCent, weg.firma.nurSteuerbilanz, weg.firma.buchungen, weg.uebernahme], [7_000_000, 3_000_000, true, [], null]);
  const unklar = rechne(rang("unklar"));
  assert.deepEqual([unklar.firma.stand, unklar.firma.gewinnCent], ["offen", null]);
});

test("Nahestehende Person: Verlust nach § 20, zinslos kein Betrag", () => {
  const mit = (zinslos: boolean): Krisenergebnis => rechne(ohneKrise(ausfall("mangels-masse-abgelehnt", { geldgeber: { art: "nahestehende-person", name: "Test", zinslos, mittelbar: false } })));
  assert.deepEqual(posten(mit(false)), { paragraf20: 100_000 });
  assert.equal(mit(true).geber.stand, "offen");
});

test("Ausfall ohne Ende der Gesellschaft: Das Jahr für § 17 ist zu klären, für § 20 steht es fest", () => {
  for (const grund of ["mangels-masse-abgelehnt", "masseunzulaenglich"]) {
    const e = rechne(ausfall(grund));
    assert.deepEqual(e.geber.posten.map((p) => [p.teil, p.jahr]), [["paragraf17", null], ["paragraf20", 2026]], grund);
    assert.match(e.geber.text, /kann schon für 2026 zählen.*lass das Jahr jetzt klären/);
    assert.doesNotMatch(e.geber.text, /Anteile verkaufst/);
  }
  const v = rechne(verzicht("20000,00"));
  assert.deepEqual(v.geber.posten.map((p) => p.jahr), [null, null, 2026]);
  assert.match(v.geber.text, /erst, wenn du die Anteile verkaufst/);
});

test("Anteile über die eigene Holding: Gesellschaft gerechnet, Geldgeber ohne Betrag", () => {
  const nurHolding = { art: "nahestehende-person", name: "Test", zinslos: false, mittelbar: true };
  for (const geldgeber of [gesellschafter("0,5", true), gesellschafter("60", true), nurHolding]) {
    const e = rechne(ohneKrise(verzicht("9000,00", { geldgeber })));
    assert.deepEqual([e.firma.gewinnCent, e.firma.einlageCent, e.geber.stand, e.geber.posten], [9_100_000, 900_000, "offen", []]);
    assert.match(e.geber.text, /Ohne Betrag bleiben.*Anteile über eine andere Firma.*Für die Steuerberatung brauchst du/);
    assert.equal(e.uebernahme?.datei, "abschlussdatei");
  }
  assert.equal(rechne(ohneKrise(ausfall("zahlt-nicht", { geldgeber: nurHolding }))).geber.stand, "noch-nicht");
  const { mittelbar: _, ...fehlt } = gesellschafter();
  bricht(() => rechne(verzicht("0,00", { geldgeber: fehlt })), /mittelbar/);
  bricht(() => rechne(ohneKrise(verzicht("0,00", { geldgeber: gesellschafter("0") }))), /nahestehende-person.*mittelbar/);
  bricht(() => rechne(ohneKrise(verzicht("0,00", { geldgeber: gesellschafter("0,5", true) }, { besserungsschein: true, besserungAm: "2027-01-10" }))), /beim Geldgeber ist noch etwas offen/);
});

test("Text beim Geldgeber: wogegen der Verlust zählt, und 60 % nur ab 1 % Anteil", () => {
  const ab1 = rechne(verzicht("20000,00")).geber.text;
  assert.match(ab1, /mindestens 10 % hältst.*Günstigerprüfung/);
  assert.match(ab1, /nur 60 %, mit dem persönlichen Steuersatz/);
  assert.doesNotMatch(rechne(ohneKrise(verzicht("20000,00", { geldgeber: gesellschafter("0,99") }))).geber.text, /60 %/);
  assert.doesNotMatch(rechne(ausfall("mangels-masse-abgelehnt", { krise: { art: "keine" } })).geber.text, /60 %/);
});

test("Nahestehende Person verzichtet: Der werthaltige Teil steht als offen in der Tabelle", () => {
  const e = rechne(ohneKrise(verzicht("9000,00", { geldgeber: { art: "nahestehende-person", name: "Test", zinslos: false, mittelbar: false } })));
  assert.deepEqual(posten(e), { offen: 9_000, paragraf20: 91_000 });
});

test("Hinweise: geplant und geschehen, alter Verzicht, Besserung in der Zukunft, offene Zinsen", () => {
  const hinweise = (d: Datei): string => rechne(d).hinweise.join(" ");
  assert.match(hinweise(verzicht("0,00", { datum: "2027-03-01" })), /Ein Verzicht ist endgültig/);
  assert.doesNotMatch(hinweise(verzicht("0,00", { datum: "2027-03-01" }, { besserungsschein: true })), /endgültig/);
  assert.match(hinweise(verzicht("0,00")), /Beleg für den Verzicht selbst/);
  assert.doesNotMatch(hinweise(verzicht("0,00")), /endgültig/);
  bricht(() => rechne(verzicht("0,00", { datum: "2023-05-01" })), /vor 2025.*Abschlüssen seit 2023.*Steuerberatung/);
  const besserung = (besserungAm: string): boolean | undefined => rechne(ohneKrise(verzicht("0,00", { geldgeber: gesellschafter("0,5") }, { besserungsschein: true, besserungAm }))).besserung?.geplant;
  assert.deepEqual([besserung("2027-01-15"), besserung("2027-01-16")], [false, true]);
  const text = (anteil: Datei): string => rechne(ohneKrise(ausfall("mangels-masse-abgelehnt", { geldgeber: anteil }))).uebernahmeText;
  assert.match(text(holding("30", { gegenbeweis: "nein" })), /Zinsen offen, bricht/);
  assert.doesNotMatch(text(holding("25", { nahestehend: false })), /Zinsen offen/);
});

test("Holding: genau 25 % abziehbar, darüber nur mit Nachweis", () => {
  const mit = (geldgeber: Datei): Krisenergebnis => rechne(ohneKrise(ausfall("mangels-masse-abgelehnt", { geldgeber })));
  assert.deepEqual(posten(mit(holding("25", { nahestehend: false }))), { abziehbar: 100_000 });
  assert.deepEqual(posten(mit(holding("25,01", { gegenbeweis: "nein" }))), { "nicht-abziehbar": 100_000 });
  assert.deepEqual(posten(mit(holding("25,01", { gegenbeweis: "ja" }))), { abziehbar: 100_000 });
  const unklar = mit(holding("25,01", { gegenbeweis: "unklar" }));
  assert.deepEqual(posten(unklar), { "nicht-abziehbar": 100_000 });
  assert.equal(unklar.offeneRechtsfragen.length, 1);
  const nah = mit(holding("10", { nahestehend: true, gegenbeweis: "nein" }));
  assert.deepEqual([posten(nah), nah.uebernahme], [{ "nicht-abziehbar": 100_000 }, null]);
});

test("Jede Ausschlussfrage bricht ab, eine fehlende Antwort auch", () => {
  for (const [frage, text] of Object.entries(DARLEHENSKRISE_AUSSCHLUESSE)) {
    assert.throws(() => rechne({ ...verzicht("0,00"), ausschluss: { ...ausschluss, [frage]: true } }), (f: Error) => f.message.includes(text), frage);
  }
  const { sanierung: _, ...fehlt } = ausschluss;
  bricht(() => rechne({ ...verzicht("0,00"), ausschluss: fehlt }), /sanierung/);
  bricht(() => rechne({ ...verzicht("0,00"), krise: { ...KRISE, zwischendurchErholt: true } }), /zwischendurch erholt/);
  bricht(() => rechne({ ...verzicht("0,00"), datum: "2024-12-31" }), /2024/);
});

test("Der Hinweis zur Insolvenz steht in jedem Ergebnis", () => {
  for (const d of [verzicht("0,00"), rang("nur-rang"), ausfall("zahlt-nicht")]) {
    const e = rechne(d);
    assert.match(e.insolvenz[0] ?? "", /sofort rechtlichen Rat/);
    assert.match(e.insolvenz.join(" "), /3 Wochen.*6 Wochen.*12 Monate.*nie fest, dass keine Insolvenz vorliegt/);
  }
});

const EBILANZ = { steuernummer: "9999012345678", strasse: "Weg", hausnummer: "1", plz: "10115", ort: "Berlin", geschaeftstaetigkeit: "Handel", vorjahrBeginn: "2025-01-01" };
const { buchhaltung: LEER } = leseBuchhaltung(datei(2026, FIRMA, []));

/** Der Eintrag kommt unverändert aus dem Befehl. Bank 30.000, Schuld 60.000, Stammkapital 25.000, Verlustvortrag 55.000 */
function gmbh(d: Datei, rest: Datei = {}): string {
  const eintrag = rechne(d).uebernahme;
  assert.equal(eintrag?.datei, "abschlussdatei");
  return angaben("30000,00", {
    ebilanz: EBILANZ, geldkonten: [{ name: "Bank", jahresende: "30000,00", art: "bank" }],
    darlehen: [{ name: "Darlehen", art: "gesellschafter", vorjahr: "60000,00", jahresende: "0,00", bewegungen: [], zinsen: "0,00", ...eintrag?.werte, ...rest }],
  }, { salden: { "1500": "30000,00", "2000": "25000,00", "2020": "-55000,00", "2300": "60000,00" } });
}

test("GmbH-Abschluss übernimmt den Verzicht: 60.000 €, davon 9.000 € werthaltig", () => {
  const d = verzicht("9000,00", { offenVorher: "60000,00", betrag: "60000,00", krise: { ...KRISE, wert: "24000,00" } }, { besserungsschein: true });
  const a = leseAbschlussangaben(gmbh(d));
  const e = berechneGmbh(LEER, a);
  const haben = (konto: string): number => -(e.saldenliste.find((s) => s.konto === konto)?.saldoCent ?? 0) / 100;
  assert.deepEqual(["2010", "4130"].map(haben), [9_000, 51_000]);
  assert.equal(Math.abs(haben("2300")), 0);
  // 51.000 × 15 % = 7.650, Soli 420,75, Gewerbesteuer 51.000 × 3,5 % × 400 % = 7.140
  assert.equal(e.jahresergebnisCent, 3_578_925);
  assert.match(JSON.stringify(e), /Besserungsschein kann die Schuld wieder aufleben/);
  const w = werte(erstelleGmbhEBilanz(LEER, a, e, tag(2027, 3, 1)));
  const erloese = "is.netIncome.regular.operatingTC.otherOpRevenue";
  assert.deepEqual([w(`${erloese}.releasLiab`), w(erloese), w("is.netIncome")], ["51000.00", "51000.00", "35789.25"]);
  // −30.000 + 9.000 Einlage + 35.789,25
  assert.deepEqual([w("BVV.profitLoss.assetsPreviousYear"), w("BVV.profitLoss.assetsCurrentYear"), w("BVV.profitLoss")], ["-30000.00", "14789.25", "35789.25"]);
});

test("GmbH-Abschluss: falsche Angaben zum Verzicht brechen ab", () => {
  const d = verzicht("9000,00", { offenVorher: "60000,00", betrag: "60000,00", krise: { ...KRISE, wert: "24000,00" } });
  const lese = (rest: Datei) => () => leseAbschlussangaben(gmbh(d, rest));
  const v = rechne(d).uebernahme?.werte["verzicht"] as Datei;
  bricht(lese({ bewegungen: undefined }), /bewegungen/);
  bricht(lese({ jahresende: "100,00" }), /jahresende/);
  bricht(lese({ bewegungen: [{ datum: "2026-06-29", betrag: "-1000,00" }] }), /nur noch 59\.000,00/);
  bricht(lese({ verzicht: { ...v, kapitalruecklage: false } }), /Kapitalrücklage/);
  bricht(lese({ verzicht: { ...v, datum: "2025-12-31" } }), /2026/);
});

/** Bank 70.000, Beteiligung 10.000, Darlehen 20.000 zu `zins` % */
function holdingdatei(anteil: string, zins: string, vorgaenge: Datei[]): Datei {
  const d = lies("holding-2026.json");
  delete d.annahmen;
  d.vorjahr = {
    ...d.vorjahr, salden: { "1010": "10000,00", "1110": "20000,00", "1500": "70000,00", "2000": "25000,00", "2010": "75000,00" },
    verlustvortragKoerperschaftsteuer: "0,00", verlustvortragGewerbesteuer: "0,00", einlagekonto: "75000,00",
  };
  d.beteiligungen = [{ konto: "1010", name: "Probe GmbH", anteilJahresbeginn: anteil, ausstehendeEinlage: "0,00", anzeichenWertminderung: false }];
  d.darlehen = [{ konto: "1110", name: "Darlehen", art: "darlehen", zinssatz: zins, zinsmethode: "30/360", letzterTagZaehlt: false, zinsenJahresbeginn: "0,00" }];
  d.vorgaenge = vorgaenge;
  d.jahresende = { bank: "70000,00", rueckstellungAbschluss: "0,00", wertminderungen: [] };
  return d;
}
const vorgang = (d: Datei): Datei => rechne({ ...ohneKrise(d), offenVorher: "20000,00" }).uebernahme?.werte ?? assert.fail("keine Übernahme");
const schliesse = (d: Datei) => { const h = leseHolding(JSON.stringify(d)); return { h, a: berechneHolding(h) }; };
const euro = (a: ReturnType<typeof berechneHolding>, konto: string): number => (a.saldenliste.find((s) => s.konto === konto)?.saldoCent ?? 0) / 100;

test("Holding-Abschluss übernimmt den Verzicht: 20.000 €, davon 5.000 € werthaltig, 30 % Anteil", () => {
  for (const [gegenbeweis, konto, nichtAbziehbar] of [["nein", "4205", 1_500_000], ["ja", "4206", 0]] as const) {
    const v = vorgang(verzicht("5000,00", { betrag: "20000,00", geldgeber: holding("30", { gegenbeweis }) }));
    const { h, a } = schliesse(holdingdatei("30", "0", [v]));
    assert.deepEqual([euro(a, "1010"), euro(a, "1110"), Math.abs(euro(a, konto))], [15_000, 0, 15_000]);
    assert.equal(a.jahresergebnisCent, -1_500_000);
    assert.equal(a.koerperschaftsteuer.nichtAbziehbareAbschreibung, nichtAbziehbar);
    const w = werte(erstelleEBilanz(h, a, tag(2027, 3, 1)));
    const fin = "is.netIncome.regular.fin.netParticipation.amortFinanc.financialsExcept";
    assert.deepEqual([w(`${fin}.receivCorp25pt`), w(fin), w("is.netIncome")], ["15000.00", "15000.00", "-15000.00"]);
    // Anlagenspiegel: 10.000 + 20.000, Abgang und Abschreibung 15.000
    assert.deepEqual([w("grossCost.beginning"), w("gross.release"), w("gross"), w("accDepr.DeprPeriod.extraordinary"), w("accDepr.release"), w("all")], ["30000.00", "15000.00", "15000.00", "15000.00", "15000.00", "15000.00"]);
  }
});

test("Holding-Abschluss: Ausfall bei höchstens 25 % mit offenen Zinsen", () => {
  const d = ausfall("mangels-masse-abgelehnt", { datum: "2026-07-01", betrag: "20000,00", geldgeber: holding("20", { nahestehend: false }) });
  const { a } = schliesse(holdingdatei("20", "6", [vorgang(d)]));
  // Zinsen 20.000 × 6 % × 6 / 12 = 600, entstanden und ausgebucht
  assert.deepEqual([euro(a, "1110"), euro(a, "1200"), Math.abs(euro(a, "4207")), Math.abs(euro(a, "4150"))], [0, 0, 20_000, 600]);
  assert.equal(a.jahresergebnisCent, -2_000_000);
  assert.equal(a.koerperschaftsteuer.nichtAbziehbareAbschreibung, 0);
});

test("Holding-Abschluss: Teilverzicht, danach Zinsen nur noch auf den Rest", () => {
  const v = vorgang(verzicht("0,00", { datum: "2026-07-01", betrag: "10000,00", geldgeber: holding("20", { nahestehend: false }) }));
  const { a } = schliesse(holdingdatei("20", "6", [v]));
  // 20.000 × 6 % / 2 + 10.000 × 6 % / 2
  assert.deepEqual([euro(a, "1110"), euro(a, "1200")], [10_000, 900]);
});

test("Holding-Abschluss: was nicht sicher geht, bricht ab", () => {
  const v = vorgang(ausfall("mangels-masse-abgelehnt", { datum: "2026-07-01", betrag: "20000,00", geldgeber: holding("30", { gegenbeweis: "nein" }) }));
  bricht(() => schliesse(holdingdatei("30", "6", [v])), /600,00 € Zinsen offen/);
  bricht(() => schliesse(holdingdatei("30", "0", [{ ...v, betrag: "15000,00" }])), /ganzen Rest/);
  bricht(() => schliesse(holdingdatei("30", "0", [{ ...v, betrag: "20000,01" }])), /Offen sind nur noch/);
  bricht(() => schliesse(holdingdatei("40", "0", [v])), /hoechsterAnteil/);
  bricht(() => schliesse(holdingdatei("30", "0", [v, { ...v, datum: "2026-08-01" }])), /Offen sind nur noch/);
  const wandel = holdingdatei("20", "0", [vorgang(verzicht("0,00", { betrag: "20000,00", geldgeber: holding("20", { nahestehend: false }) }))]);
  wandel.darlehen[0].art = "wandeldarlehen";
  bricht(() => schliesse(wandel), /Verzicht auf ein Wandeldarlehen wird nicht unterstützt/);
});

/** 3.000 € Zinsen sind am 30.06.2026 entstanden und offen */
const zinsverzicht = (werthaltig: string | null, rest: Datei = {}, mehr: Datei = {}): Datei => basis("zinsverzicht", {
  offenVorher: "3000,00", betrag: "3000,00",
  zinsverzicht: { von: "2025-07-01", bis: "2026-06-30", werthaltig, nachweis: werthaltig === null ? null : "Zwischenbilanz", kapitalruecklage: true, besserungsschein: false, schonVersteuert: false, ...mehr }, ...rest,
});
const vorher = (von: string, bis: string | null, rest: Datei = {}): Datei => basis("zinsverzicht", { offenVorher: undefined, betrag: undefined, zinsverzicht: { von, bis, besserungsschein: false }, ...rest });

test("Verzicht auf entstandene Zinsen: werthaltiger Teil ist Einlage und gilt als zugeflossen", () => {
  const e = rechne(zinsverzicht("1000,00"));
  assert.deepEqual([e.firma.einlageCent, e.firma.gewinnCent], [100_000, 200_000]);
  assert.deepEqual(posten(e), { zufluss: 1_000, einlage: 1_000, "zaehlt-nicht": 2_000 });
  assert.deepEqual(e.uebernahme?.werte, { zinsverzicht: { datum: "2026-06-30", betrag: "3000,00", werthaltig: "1000,00", kapitalruecklage: true } });
  const nichts = rechne(zinsverzicht("0,00"));
  assert.deepEqual([nichts.firma.gewinnCent, posten(nichts)], [300_000, { "zaehlt-nicht": 3_000 }]);
  const ohne = rechne(zinsverzicht(null));
  assert.deepEqual([ohne.firma.stand, ohne.geber.stand, ohne.uebernahme], ["spanne", "offen", null]);
  assert.match(ohne.offeneRechtsfragen.join(), /Forderung auf Zinsen/);
});

test("Verzicht auf künftige Zinsen: kein Gewinn, keine Einlage, kein Zufluss", () => {
  for (const d of [vorher("2026-06-30", null), vorher("2026-07-01", "2026-12-31")]) {
    const e = rechne(d);
    assert.deepEqual([e.firma.stand, e.firma.gewinnCent, e.firma.einlageCent, posten(e), e.uebernahme], ["unveraendert", 0, 0, {}, null]);
  }
});

test("Verzicht auf Zinsen: Der Tag trennt, gemischte Zeiträume brechen ab", () => {
  for (const mehr of [{ bis: null }, { bis: "2026-07-01" }, { von: "2026-06-29", bis: "2026-07-01" }]) bricht(() => rechne(zinsverzicht("0,00", {}, mehr)), /zwei Dateien/);
  bricht(() => rechne(zinsverzicht("0,00", {}, { bis: "2025-06-30" })), /„bis“ liegt vor „von“/);
  bricht(() => rechne(zinsverzicht("0,00", {}, { bis: undefined })), /„bis“ fehlt/);
  bricht(() => rechne(zinsverzicht("0,00", {}, { besserungsschein: true })), /wieder aufleben/);
  bricht(() => rechne(zinsverzicht("0,00", {}, { schonVersteuert: true })), /VIII R 30\/23/);
  bricht(() => rechne(zinsverzicht("3000,01")), /werthaltig/);
});

test("Verzicht der Holding auf Zinsen: über 25 % bleibt der Verlust offen", () => {
  const mit = (werthaltig: string, g: Datei): Krisenergebnis => rechne(zinsverzicht(werthaltig, { geldgeber: g }, { schonVersteuert: undefined }));
  assert.deepEqual(posten(mit("1000,00", holding("25", { nahestehend: false }))), { einlage: 1_000, abziehbar: 2_000 });
  const ueber = mit("1000,00", holding("25,01", { gegenbeweis: "nein" }));
  assert.deepEqual([ueber.geber.stand, posten(ueber), ueber.uebernahme], ["offen", { einlage: 1_000, offen: 2_000 }, null]);
  // Voll werthaltig gibt es keinen Verlust, also auch nichts Offenes.
  const voll = mit("3000,00", holding("100", { gegenbeweis: "nein" }));
  assert.deepEqual([voll.geber.stand, posten(voll), voll.uebernahme?.werte["art"]], ["gerechnet", { einlage: 3_000 }, "zinsverzicht"]);
});

test("Holding-Abschluss übernimmt den Verzicht auf Zinsen, vor und nach der Entstehung", () => {
  const nah = holding("20", { nahestehend: false });
  // 20.000 × 6 % × 6 / 12 = 600, davon 200 werthaltig. Danach laufen wieder 600 auf.
  const v = rechne(zinsverzicht("200,00", { datum: "2026-07-01", offenVorher: "600,00", betrag: "600,00", geldgeber: nah }, { von: "2026-01-01", schonVersteuert: undefined })).uebernahme?.werte;
  const nachher = schliesse(holdingdatei("20", "6", [v])).a;
  assert.deepEqual([euro(nachher, "1010"), euro(nachher, "1110"), euro(nachher, "1200"), Math.abs(euro(nachher, "4150"))], [10_200, 20_000, 600, 400]);
  bricht(() => schliesse(holdingdatei("20", "6", [{ ...v, betrag: "600,01" }])), /nur 600,00 € Zinsen offen/);
  bricht(() => schliesse(holdingdatei("30", "6", [{ ...v, hoechsterAnteil: "30" }])), /nicht belegt/);
  // Ab dem 01.07. gar keine Zinsen mehr, oder nur drei Monate lang
  for (const [bis, offen] of [[null, 600], ["2026-09-30", 900]] as const) {
    const p = rechne(vorher("2026-07-01", bis, { datum: "2026-07-01", geldgeber: nah })).uebernahme?.werte;
    const a = schliesse(holdingdatei("20", "6", [p])).a;
    assert.deepEqual([euro(a, "1110"), euro(a, "1200"), Math.abs(euro(a, "4150"))], [20_000, offen, 0]);
    assert.equal(a.hinweise.some((h) => /Trag ihn 2027 wieder/.test(h)), bis === null);
    bricht(() => schliesse(holdingdatei("20", "6", [p, { ...p, von: "2026-08-01" }])), /schon einen Verzicht/);
  }
});

test("GmbH-Abschluss übernimmt den Verzicht auf Zinsen: 3.000 €, davon 1.000 € werthaltig", () => {
  const zinsen = (bis: string) => leseBuchhaltung(datei(2026, FIRMA, [
    { art: "ausgabe", kategorie: "schuldzinsenUebrige", steuerfall: "ohne-umsatzsteuer", text: "Zinsen", brutto: "3000,00", rechnungsdatum: bis, leistungsdatum: bis, zahlungsdatum: null },
  ])).buchhaltung;
  const g = JSON.parse(gmbh(zinsverzicht("1000,00"), { jahresende: "60000,00", zinsen: "3000,00", ueber25Prozent: true }));
  // Genug Vermögen, sonst bricht der Abschluss wegen Überschuldung ab
  g.vorjahr.salden = { "1500": "100000,00", "2000": "25000,00", "2020": "15000,00", "2300": "60000,00" };
  g.geldkonten[0].jahresende = "100000,00";
  const a = leseAbschlussangaben(JSON.stringify(g));
  const e = berechneGmbh(zinsen("2026-06-30"), a);
  const haben = (konto: string): number => -(e.saldenliste.find((s) => s.konto === konto)?.saldoCent ?? 0) / 100;
  // Aufwand 3.000, Ertrag 2.000. Die Rücklage steigt um 1.000.
  assert.deepEqual(["2010", "4130", "7010", "2300"].map(haben), [1_000, 2_000, -3_000, 60_000]);
  assert.equal(Math.abs(haben("2200")), 0);
  assert.equal(e.jahresergebnisCent, -100_000);
  bricht(() => berechneGmbh(LEER, a), /nur 0,00 € Zinsen offen/);
  bricht(() => berechneGmbh(zinsen("2026-07-01"), a), /nur 0,00 € Zinsen offen/);
});

test("Texte: je Vorschrift ein Absatz, Besserung und nahestehende Person richtig benannt", () => {
  assert.match(rechne(verzicht("20000,00")).geber.text, /\n\n/);
  const nah = rechne(ohneKrise(ausfall("mangels-masse-abgelehnt", { geldgeber: { art: "nahestehende-person", name: "Test", zinslos: false, mittelbar: false } }))).geber.text;
  assert.match(nah, /wenn dir jemand nahesteht/);
  assert.doesNotMatch(nah, /an der du mindestens/);
});

test("Beispiele von Hand nachgerechnet, siehe beispiel/README.md", () => {
  const v = rechne(lies("darlehenskrise-verzicht-2026.json"));
  assert.deepEqual([v.firma.gewinnCent, posten(v)], [5_100_000, { einlage: 9_000, paragraf17: 15_000, paragraf20: 36_000 }]);
  assert.deepEqual(posten(rechne(lies("darlehenskrise-holding-2026.json"))), { "nicht-abziehbar": 40_000 });
  const z = rechne(lies("darlehenskrise-zinsen-2026.json"));
  assert.deepEqual([z.firma.gewinnCent, z.firma.einlageCent, posten(z)], [200_000, 100_000, { zufluss: 1_000, einlage: 1_000, "zaehlt-nicht": 2_000 }]);
  const r = rechne(lies("darlehenskrise-rangruecktritt-2027.json"));
  assert.deepEqual([r.firma.stand, r.geplant], ["unveraendert", true]);
});
