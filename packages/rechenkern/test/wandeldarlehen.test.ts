import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { tag } from "../src/gemeinsam/datum.ts";
import { WANDELDARLEHEN_AUSSCHLUESSE, type Wandelergebnis, berechneHolding, berechneWandeldarlehen, erstelleEBilanz, leseHolding } from "../src/index.ts";
import { bricht, werte } from "./hilfe.ts";

// Testdaten werden frei verändert, auch zu ungültigen Dateien.
type Datei = any;

const HEUTE = tag(2027, 1, 15);
const lies = (name: string): Datei => JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../beispiel", name), "utf8"));
const ausschluss = Object.fromEntries(Object.keys(WANDELDARLEHEN_AUSSCHLUESSE).map((k) => [k, false]));
const privat = (hoechsterAnteil = "0", mittelbar = false): Datei => ({ art: "privat", name: "Test", hoechsterAnteil, mittelbar });
const holding = (hoechsterAnteil: string, rest: Datei = {}): Datei => ({ art: "holding", name: "Test", hoechsterAnteil, ...rest });
/** 20.000 € ab 01.01.2026 zu 6 %, am 01.07.2026 sind 600 € Zinsen offen */
const basis = (ereignis: string, abschnitt: Datei, geldgeber: Datei, rest: Datei = {}): Datei => ({
  format: "steuern-wandeldarlehen/1", gesellschaft: "Probe GmbH", darlehen: "Darlehen", art: "wandeldarlehen", gezahltAm: "2026-01-01", gezahlt: "20000,00",
  zinslos: false, zinsenOffen: "600,00", ereignis, datum: "2026-07-01", geldgeber, [ereignis]: abschnitt, ausschluss, ...rest,
});
const SAFE = { art: "safe", zinslos: undefined, zinsenOffen: undefined };
const wandlung = (mehr: Datei = {}, geldgeber = privat(), rest: Datei = {}): Datei =>
  basis("wandlung", { neuerAnteil: "2", zuzahlung: "400,00", zinsen: "gewandelt", zinsenVollWert: true, wertDerAnteile: "25000,00", nachweis: "Preis der Runde", mitAbschlag: false, ...mehr }, geldgeber, rest);
const ohneZinsen = { zinsen: undefined, zinsenVollWert: undefined };
const verkauf = (preis: string, kosten: string, geldgeber: Datei, rest: Datei = {}): Datei => basis("verkauf", { preis, kosten }, geldgeber, rest);
const ausfall = (geldgeber: Datei, rest: Datei = {}, mehr: Datei = {}): Datei => basis("ausfall", { grund: "mangels-masse-abgelehnt", ...mehr }, geldgeber, rest);
const rechne = (d: Datei): Wandelergebnis => berechneWandeldarlehen(JSON.stringify(d), HEUTE);
/** Je Ansicht: Name, Stand und Teil mit Euro */
const kurz = (e: Wandelergebnis): unknown[] => e.sichten.map((s) => [s.name, s.stand, Object.fromEntries(s.posten.map((p) => [p.teil, p.betragCent / 100]))]);

test("Umwandlung mit Zinsen: beide Ansichten, 20.000 + 600 + 400 = 21.000 € gegen 25.000 €", () => {
  const e = rechne(wandlung());
  assert.deepEqual(kurz(e), [
    ["Ohne Gewinn", "gerechnet", { zinsen: 600, anschaffungskosten: 21_000 }],
    ["Tausch", "gerechnet", { zinsen: 600, gewinn: 4_000, anschaffungskosten: 25_000 }],
  ]);
  assert.match(e.offeneRechtsfragen.join(), /§ 20 Abs. 4a Satz 3 EStG/);
  assert.equal(e.uebernahme, null);
  assert.deepEqual(e.insolvenz, []);
});

test("Umwandlung: bar gezahlte Zinsen gehören nicht zu den Anschaffungskosten", () => {
  assert.deepEqual(kurz(rechne(wandlung({ zinsen: "bar" })))[0], ["Ohne Gewinn", "gerechnet", { zinsen: 600, anschaffungskosten: 20_400 }]);
});

test("Umwandlung: gleich viel wert nur ein Ergebnis, 1 Cent mehr oder weniger zwei, ohne Wert kein Betrag", () => {
  const gleich = rechne(wandlung({ wertDerAnteile: "21000,00" }));
  assert.deepEqual(kurz(gleich), [["Ergebnis", "gerechnet", { zinsen: 600, anschaffungskosten: 21_000 }]]);
  assert.deepEqual(gleich.offeneRechtsfragen, []);
  assert.deepEqual(kurz(rechne(wandlung({ wertDerAnteile: "21000,01" })))[1], ["Tausch", "gerechnet", { zinsen: 600, gewinn: 0.01, anschaffungskosten: 21_000.01 }]);
  assert.deepEqual(kurz(rechne(wandlung({ wertDerAnteile: "20999,99" })))[1], ["Tausch", "offen", { zinsen: 600, offen: 0.01, anschaffungskosten: 20_999.99 }]);
  assert.deepEqual(kurz(rechne(wandlung({ wertDerAnteile: null, nachweis: null })))[1], ["Tausch", "offen", { zinsen: 600 }]);
  bricht(() => rechne(wandlung({ nachweis: null })), /nachweis/);
});

test("Umwandlung eines SAFE der Holding: Der Tauschgewinn bleibt offen", () => {
  const e = rechne(wandlung(ohneZinsen, holding("0"), SAFE));
  assert.deepEqual(kurz(e), [["Ohne Gewinn", "gerechnet", { anschaffungskosten: 20_400 }], ["Tausch", "offen", { offen: 4_600, anschaffungskosten: 25_000 }]]);
  assert.match(e.sichten[1]?.text ?? "", /95 % frei/);
  // Gewinn, Zuzahlung und SAFE
  assert.equal(e.offeneRechtsfragen.length, 3);
});

test("Umwandlung einer Holding: eigene Gründe, § 20 Abs. 4a EStG gilt dort nicht", () => {
  // 80.000 + 3.200 = 83.200 gegen 104.000
  const e = rechne(wandlung({ zuzahlung: "0,00", wertDerAnteile: "104000,00" }, holding("0"), { gezahlt: "80000,00", zinsenOffen: "3200,00" }));
  assert.deepEqual(kurz(e), [["Ohne Gewinn", "gerechnet", { zinsen: 3_200, anschaffungskosten: 83_200 }], ["Tausch", "gerechnet", { zinsen: 3_200, gewinn: 20_800, anschaffungskosten: 104_000 }]]);
  assert.match(e.offeneRechtsfragen.join(), /I R 37\/18.*§ 6 Abs. 6 EStG.*gilt für eine Holding nicht \(§ 20 Abs. 8 EStG\)/);
  assert.match(e.sichten[0]?.text ?? "", /§ 255 Abs. 1 HGB/);
  assert.match(e.sichten[1]?.text ?? "", /§ 6 Abs. 6 Satz 1 EStG.*§ 8b Abs. 2 KStG/);
  assert.doesNotMatch(rechne(wandlung()).offeneRechtsfragen.join(), /Holding/);
});

test("Umwandlung durch eine Privatperson ab 1 %: § 20 oder § 17 EStG bleibt offen", () => {
  assert.equal(rechne(wandlung({}, privat("0,99"))).sichten[1]?.stand, "gerechnet");
  for (const g of [privat("1"), privat("0", true)]) assert.deepEqual(kurz(rechne(wandlung({}, g)))[1], ["Tausch", "offen", { zinsen: 600, offen: 4_000, anschaffungskosten: 25_000 }]);
});

test("Verkauf durch eine Privatperson: § 20 EStG unter 1 %, ab 1 % oder mit Anteilen über eine andere Firma kein Betrag", () => {
  // 23.000 − 500 − 20.000. Mitbezahlte Zinsen stecken im Preis.
  for (const anteil of ["0", "0,99"]) assert.deepEqual(kurz(rechne(verkauf("23000,00", "500,00", privat(anteil)))), [["Ergebnis", "gerechnet", { gewinn: 2_500 }]]);
  assert.deepEqual(kurz(rechne(verkauf("15000,00", "0,00", privat()))), [["Ergebnis", "gerechnet", { verlust: 5_000 }]]);
  for (const g of [privat("1"), privat("0", true)]) assert.deepEqual(kurz(rechne(verkauf("23000,00", "500,00", g))), [["Ergebnis", "offen", {}]]);
});

test("Zinslos: Ein Gewinn zählt, ein Verlust bleibt ohne Betrag", () => {
  const ohne = { zinslos: true, zinsenOffen: "0,00" };
  assert.deepEqual(kurz(rechne(verkauf("21000,00", "0,00", privat(), ohne))), [["Ergebnis", "gerechnet", { gewinn: 1_000 }]]);
  assert.deepEqual(kurz(rechne(verkauf("19000,00", "0,00", privat(), ohne))), [["Ergebnis", "offen", {}]]);
  assert.deepEqual(kurz(rechne(ausfall(privat(), ohne))), [["Ergebnis", "offen", {}]]);
  // § 17 EStG hängt nicht an den Zinsen: ganz bei der Gründungsfinanzierung, sonst der Wert beim Eintritt der Krise
  const krise = (k: Datei): unknown => kurz(rechne(ausfall(privat("5"), ohne, { krise: { zwischendurchErholt: false, ...k } })));
  assert.deepEqual(krise({ art: "teil-der-gruendungsfinanzierung" }), [["Ergebnis", "gerechnet", { "verlust-paragraf17": 20_000 }]]);
  assert.deepEqual(krise({ art: "stehen-gelassen", wert: "8000,00" }), [["Ergebnis", "offen", { "verlust-paragraf17": 8_000 }]]);
});

test("Verkauf durch die Holding: Verlust bis 25 % abziehbar, darüber nur mit Nachweis", () => {
  // 18.000 − 20.000 − 600 Zinsen, die schon Ertrag waren
  const mit = (g: Datei): unknown => kurz(rechne(verkauf("18000,00", "0,00", g)))[0];
  assert.deepEqual(mit(holding("25", { nahestehend: false })), ["Ergebnis", "gerechnet", { verlust: 2_600 }]);
  assert.deepEqual(mit(holding("25,01", { gegenbeweis: "nein" })), ["Ergebnis", "offen", { "nicht-abziehbar": 2_000, offen: 600 }]);
  assert.deepEqual(mit(holding("25,01", { gegenbeweis: "unklar" })), ["Ergebnis", "offen", { "nicht-abziehbar": 2_000, offen: 600 }]);
  assert.deepEqual(mit(holding("25,01", { gegenbeweis: "ja" })), ["Ergebnis", "offen", { verlust: 2_000, offen: 600 }]);
  assert.deepEqual(mit(holding("10", { nahestehend: true, gegenbeweis: "nein" })), ["Ergebnis", "offen", { "nicht-abziehbar": 2_000, offen: 600 }]);
  bricht(() => mit(holding("25", {})), /nahestehend/);
  bricht(() => mit(holding("25,01", {})), /gegenbeweis/);
});

test("SAFE der Holding: Verkauf und Ausfall mit zwei Ergebnissen, außer wenn beide gleich sind", () => {
  const nah = { nahestehend: false };
  assert.deepEqual(kurz(rechne(verkauf("30000,00", "0,00", holding("0", nah), SAFE))), [
    ["SAFE als Forderung", "gerechnet", { gewinn: 10_000 }], ["SAFE wie ein Anteil", "gerechnet", { "gewinn-frei": 10_000 }],
  ]);
  const e = rechne(ausfall(holding("0", nah), SAFE));
  assert.deepEqual(kurz(e), [["SAFE als Forderung", "gerechnet", { verlust: 20_000 }], ["SAFE wie ein Anteil", "gerechnet", { "nicht-abziehbar": 20_000 }]]);
  assert.equal(e.uebernahme, null);
  const klar = rechne(ausfall(holding("30", { gegenbeweis: "nein" }), SAFE));
  assert.deepEqual(kurz(klar), [["Ergebnis", "gerechnet", { "nicht-abziehbar": 20_000 }]]);
  assert.equal(klar.uebernahme?.vorgaenge[0]?.["gegenbeweis"], false);
  assert.deepEqual(kurz(rechne(ausfall(privat(), SAFE))), [["Ergebnis", "offen", {}]]);
});

test("Ausfall bei einer Privatperson: unter 1 % nur § 20, ab 1 % auch § 17 EStG, offene Zinsen zählen nicht", () => {
  const e = rechne(ausfall(privat("0,99")));
  assert.deepEqual(kurz(e), [["Ergebnis", "gerechnet", { verlust: 20_000 }]]);
  assert.match(e.hinweise.join(), /nie bekommen und nie versteuert/);
  assert.ok(e.insolvenz.length > 0);
  // 20.000 €, beim Eintritt der Krise noch 8.000 € wert
  const krise = { krise: { art: "stehen-gelassen", wert: "8000,00", zwischendurchErholt: false } };
  assert.deepEqual(kurz(rechne(ausfall(privat("1"), {}, krise))), [["Ergebnis", "gerechnet", { "verlust-paragraf17": 8_000, verlust: 12_000 }]]);
  bricht(() => rechne(ausfall(privat("1"))), /krise/);
});

test("Ausfall zählt erst, wenn er endgültig ist, und nie in der Zukunft", () => {
  for (const grund of ["insolvenz-eroeffnet", "zahlt-nicht"]) {
    const e = rechne(ausfall(holding("0", { nahestehend: false }), {}, { grund }));
    assert.deepEqual([kurz(e), e.uebernahme], [[["Ergebnis", "noch-nicht", {}]], null], grund);
  }
  bricht(() => rechne(ausfall(privat(), { datum: "2027-01-16" })), /Zukunft/);
  assert.equal(rechne(verkauf("20000,00", "0,00", privat(), { datum: "2027-01-16" })).geplant, true);
});

test("Ausfall der Holding über 25 %: offene Zinsen bleiben offen, keine Übernahme", () => {
  const e = rechne(ausfall(holding("30", { gegenbeweis: "nein" })));
  assert.deepEqual(kurz(e), [["Ergebnis", "offen", { "nicht-abziehbar": 20_000, offen: 600 }]]);
  assert.equal(e.uebernahme, null);
});

test("Alle Ausschlüsse und unpassende Angaben brechen ab", () => {
  for (const frage of Object.keys(WANDELDARLEHEN_AUSSCHLUESSE)) {
    bricht(() => rechne(wandlung({}, privat(), { ausschluss: { ...ausschluss, [frage]: true } })), /Nicht unterstützt/);
    bricht(() => rechne(wandlung({}, privat(), { ausschluss: { ...ausschluss, [frage]: undefined } })), new RegExp(frage));
  }
  bricht(() => rechne(wandlung({ zinsenVollWert: false })), /Zinsen an diesem Tag nicht voll/);
  bricht(() => rechne(wandlung({}, privat(), { gezahltAm: "2008-12-31" })), /vor 2009/);
  bricht(() => rechne(wandlung({}, privat(), { gezahltAm: "2026-07-02" })), /gezahltAm/);
  bricht(() => rechne(wandlung({}, privat(), { zinslos: true })), /zinslos/);
  bricht(() => rechne(wandlung({}, privat(), { ...SAFE, zinsenOffen: "1,00" })), /SAFE mit Zinsen/);
  bricht(() => rechne(wandlung({}, privat(), { datum: "2024-07-01" })), /2024/);
  bricht(() => rechne(wandlung({ neuerAnteil: "0" })), /neuerAnteil/);
});

/** Bank 70.000, Beteiligung 10.000, Darlehen 20.000 zu 6 % */
function abschluss(form: string, anteil: string, zins: string, vorgaenge: Datei[], bank: string) {
  const d = lies("holding-2026.json");
  d.annahmen = { wandlung: "ohne-gewinn", ...(form === "safe" ? { safe: "wie-forderung" } : {}) };
  if (!vorgaenge.some((v) => v.art === "wandlung")) delete d.annahmen.wandlung;
  if (Object.keys(d.annahmen).length === 0) delete d.annahmen;
  d.vorjahr = {
    ...d.vorjahr, salden: { "1010": "10000,00", "1110": "20000,00", "1500": "70000,00", "2000": "25000,00", "2010": "75000,00" },
    verlustvortragKoerperschaftsteuer: "0,00", verlustvortragGewerbesteuer: "0,00", einlagekonto: "75000,00",
  };
  d.beteiligungen = [{ konto: "1010", name: "Probe GmbH", anteilJahresbeginn: anteil, ausstehendeEinlage: "0,00", anzeichenWertminderung: false }];
  d.darlehen = [{ konto: "1110", name: "Darlehen", art: form, zinssatz: zins, ...(form === "safe" ? {} : { zinsmethode: "30/360", letzterTagZaehlt: false }), zinsenJahresbeginn: "0,00" }];
  d.vorgaenge = vorgaenge;
  d.jahresende = { bank, rueckstellungAbschluss: "0,00", wertminderungen: [] };
  const h = leseHolding(JSON.stringify(d));
  const a = berechneHolding(h);
  const euro = (konto: string): number => Math.abs(a.saldenliste.find((s) => s.konto === konto)?.saldoCent ?? 0) / 100;
  return { a, euro, w: werte(erstelleEBilanz(h, a, tag(2027, 3, 1))) };
}
const vorgaenge = (d: Datei): Datei[] => rechne(d).uebernahme?.vorgaenge ?? assert.fail("keine Übernahme");

test("Holding-Abschluss übernimmt die Umwandlung: Anteile 10.000 + 20.000 + 600 + 400", () => {
  const { a, euro } = abschluss("wandeldarlehen", "5", "6", vorgaenge(wandlung({}, holding("5"))), "69600,00");
  assert.deepEqual([euro("1010"), euro("1110"), euro("1200"), euro("1500")], [31_000, 0, 0, 69_600]);
  // Die Forderung war 25.000 − 400 wert, gebucht sind 20.600.
  assert.match(a.annahmen[0]?.text ?? "", /amtlich nicht geklärt.*§ 6 Abs. 6 EStG.*4\.000,00 € mehr Gewinn.*voll zu versteuern.*24\.600,00 € statt 20\.600,00 €/);
  // Zu versteuern sind nur die 600 € Zinsen, 15 % davon.
  assert.equal(a.koerperschaftsteuer.koerperschaftsteuer, 9_000);
});

test("Holding-Abschluss: andere Ansicht ohne Wert, mit gleichem Wert, mit Verlust und beim SAFE", () => {
  const text = (form: string, mehr: Datei): string => {
    const [v] = vorgaenge(form === "safe" ? wandlung({ ...ohneZinsen, zuzahlung: "0,00", ...mehr }, holding("5"), SAFE) : wandlung({ zuzahlung: "0,00", ...mehr }, holding("5")));
    return abschluss(form, "5", form === "safe" ? "0" : "6", [v], "70000,00").a.annahmen[0]?.text ?? "";
  };
  assert.match(text("wandeldarlehen", { wertDerAnteile: null, nachweis: null }), /„wertDerForderung“ fehlt/);
  assert.match(text("wandeldarlehen", { wertDerAnteile: "20600,00" }), /auch danach kein Gewinn/);
  assert.match(text("wandeldarlehen", { wertDerAnteile: "20000,00" }), /600,00 € Verlust/);
  assert.match(text("safe", {}), /5\.000,00 € mehr Gewinn.*blieben 95 % frei/);
});

test("Holding-Abschluss übernimmt die Umwandlung mit bar gezahlten Zinsen", () => {
  const { euro } = abschluss("wandeldarlehen", "5", "6", vorgaenge(wandlung({ zinsen: "bar" }, holding("5"))), "70200,00");
  assert.deepEqual([euro("1010"), euro("1110"), euro("1200"), euro("1500")], [30_400, 0, 0, 70_200]);
});

test("Holding-Abschluss übernimmt den Ausfall eines Wandeldarlehens ohne Anteile, mit E-Bilanz", () => {
  const { a, euro, w } = abschluss("wandeldarlehen", "5", "6", vorgaenge(ausfall(holding("0", { nahestehend: false }))), "70000,00");
  assert.deepEqual([euro("1110"), euro("1200"), euro("4207"), euro("4150")], [0, 0, 20_000, 600]);
  // 600 Ertrag − 600 − 20.000
  assert.deepEqual([a.jahresergebnisCent, a.koerperschaftsteuer.nichtAbziehbareAbschreibung], [-2_000_000, 0]);
  assert.equal(w("is.netIncome"), "-20000.00");
});

test("Holding-Abschluss übernimmt den Ausfall eines SAFE nur über 25 % ohne Nachweis", () => {
  const { a } = abschluss("safe", "30", "0", vorgaenge(ausfall(holding("30", { gegenbeweis: "nein" }), SAFE)), "70000,00");
  assert.deepEqual([a.jahresergebnisCent, a.koerperschaftsteuer.nichtAbziehbareAbschreibung], [-2_000_000, 2_000_000]);
  const [v] = vorgaenge(ausfall(holding("30", { gegenbeweis: "ja" }), { zinsenOffen: "0,00" }));
  bricht(() => abschluss("safe", "30", "0", [v], "70000,00"), /Bei einem SAFE geht nur/);
});

test("Holding-Abschluss übernimmt den Verkauf mit Verlust und mit Gewinn", () => {
  const nah = { nahestehend: false };
  // 18.000 − 300 − 20.000 − 600 = −2.900, dazu 600 € Zinsertrag
  const v = abschluss("wandeldarlehen", "5", "6", vorgaenge(verkauf("18000,00", "300,00", holding("5", nah))), "87700,00");
  assert.deepEqual([v.euro("1110"), v.euro("1200"), v.euro("4015"), v.euro("1500"), v.a.jahresergebnisCent], [0, 0, 2_900, 87_700, -230_000]);
  assert.equal(v.w("is.netIncome"), "-2300.00");
  // 26.000 − 300 − 20.000 − 600 = 5.100, voll zu versteuern, auch über 25 %
  const g = abschluss("wandeldarlehen", "30", "6", vorgaenge(verkauf("26000,00", "300,00", holding("30", { gegenbeweis: "nein" }))), "95700,00");
  assert.deepEqual([g.euro("3105"), g.euro("4015"), g.euro("1500"), g.a.koerperschaftsteuer.nichtAbziehbareAbschreibung], [5_100, 0, 95_700, 0]);
  // 5.700 × 15 % = 855
  assert.equal(g.a.koerperschaftsteuer.koerperschaftsteuer, 85_500);
});

test("Holding-Abschluss: Verkauf mit Verlust über 25 % oder eines SAFE bricht ab", () => {
  const e = rechne(verkauf("18000,00", "0,00", holding("30", { gegenbeweis: "ja" })));
  assert.equal(e.uebernahme, null);
  const [v] = vorgaenge(verkauf("18000,00", "0,00", holding("25", { nahestehend: false })));
  bricht(() => abschluss("wandeldarlehen", "30", "6", [{ ...v, hoechsterAnteil: "30" }], "88000,00"), /meist nicht abziehbar/);
  bricht(() => abschluss("safe", "5", "0", [v], "88000,00"), /Beim SAFE ist offen/);
});

test("Beispiele von Hand nachgerechnet, siehe beispiel/README.md", () => {
  assert.deepEqual(kurz(rechne(lies("wandeldarlehen-2026.json"))), [
    ["Ohne Gewinn", "gerechnet", { zinsen: 4_500, anschaffungskosten: 55_125 }], ["Tausch", "gerechnet", { zinsen: 4_500, gewinn: 13_625, anschaffungskosten: 68_750 }],
  ]);
  assert.deepEqual(kurz(rechne(lies("wandeldarlehen-verkauf-2026.json"))), [["Ergebnis", "gerechnet", { gewinn: 6_000 }]]);
  const h = rechne(lies("wandeldarlehen-holding-2026.json"));
  assert.deepEqual(h.sichten[0]?.posten.map((p) => [p.teil, p.betragCent]), [["verlust", 4_000_000], ["verlust", 120_000]]);
});
