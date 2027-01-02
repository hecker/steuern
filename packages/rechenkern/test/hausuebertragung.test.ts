import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SteuernFehler, berechneHausuebertragung } from "../src/index.ts";
import { HAUS_AUSSCHLUESSE } from "../src/hausuebertragung/format.ts";

const beispiel = readFileSync(new URL("../../../beispiel/hausuebertragung-2027.json", import.meta.url), "utf8");
type Daten = Record<string, any>;
const rechne = (aendern: (d: Daten) => void = () => {}) => {
  const d = JSON.parse(beispiel) as Daten;
  aendern(d);
  const e = berechneHausuebertragung(JSON.stringify(d), "2027-01-02");
  const [schenkung, niessbrauch, verkauf, firma, firmaPreis] = e.wege as [(typeof e.wege)[0], (typeof e.wege)[0], (typeof e.wege)[0], (typeof e.wege)[0], (typeof e.wege)[0]];
  return { e, schenkung, niessbrauch, verkauf, firma, firmaPreis };
};
const bricht = (aendern: (d: Daten) => void, muster: RegExp) => assert.throws(() => rechne(aendern), (f) => f instanceof SteuernFehler && muster.test(f.meldungen.join("\n")));
const selbstBewohnt = (d: Daten) => { d["nutzung"] = [{ ab: "2019-05-01", art: "eigen" }]; };

test("Beispiel: Steuern durch die Übertragung", () => {
  const { e, schenkung, niessbrauch, verkauf, firma, firmaPreis } = rechne();
  // je Elternteil 450.000 × 90 % = 405.000 − 400.000 = 5.000 × 7 % = 350
  assert.deepEqual(schenkung.schenkungsteuer, { vonCent: 70000, bisCent: 70000 });
  assert.equal(schenkung.sofortCent, 70000);
  assert.equal(niessbrauch.sofortCent, 0);
  // 500.000 − 542.400 / 2 = 228.800 × 42 %
  assert.equal(verkauf.einkommensteuerSpanne.bisCent, 9609600);
  assert.equal(verkauf.grunderwerbsteuerCent, 0);
  assert.equal(verkauf.schenkungsteuer.bisCent, 0);
  // höchstens 500.000 − 400.000 = 100.000 × 11 % = 11.000, mindestens (900.000 − 58.500) / 2 − 400.000 = 20.750, gerundet 20.700 × 7 % = 1.449
  assert.deepEqual(firma.schenkungsteuer, { vonCent: 289800, bisCent: 2200000 });
  assert.equal(firma.grunderwerbsteuerCent, 5850000);
  // 1.000.000 − 542.400 = 457.600 × 42 %
  assert.equal(firma.einkommensteuerSpanne.bisCent, 19219200);
  assert.equal(firma.sofortCent, 2200000 + 5850000 + 19219200);
  assert.equal(firmaPreis.grunderwerbsteuerCent, 3250000);
  assert.equal(firmaPreis.einkommensteuerSpanne.bisCent, 19219200);
  assert.equal(firmaPreis.schenkungsteuer.bisCent, 0);
  assert.deepEqual(e.antworten.map((a) => a.senkt), ["nein", "nein"]);
  // Firma beschenkt, Klasse III: je 405.000 − 20.000 = 385.000 × 30 % = 115.500; mit Preis je 180.000 − 20.000 = 160.000 × 30 % = 48.000
  // Steuer der Firma auf 1.000.000: 15 % + 5,5 % davon = 158.250; 35.000 × 450 % = 157.500. Mit Preis auf 500.000 die Hälfte
  assert.deepEqual(firma.firmaBeschenkt, { schenkungsteuerCent: 23100000, grunderwerbsteuerCent: 0, koerperschaftsteuerMitSoliCent: 15825000, gewerbesteuerCent: 15750000 });
  assert.deepEqual(firmaPreis.firmaBeschenkt, { schenkungsteuerCent: 9600000, grunderwerbsteuerCent: 3250000, koerperschaftsteuerMitSoliCent: 7912500, gewerbesteuerCent: 7875000 });
});

test("Einkommensteuer in der Firma: Offen ist, ob Eltern oder Kind zahlen. „Höchstens“ nimmt den höheren Betrag", () => {
  const b = rechne();
  // Kind: 457.600 × 35 %. Mit Preis: verkaufte Hälfte 228.800 × 42 % bei den Eltern, geschenkte 228.800 × 35 % beim Kind
  assert.deepEqual(b.firma.einkommensteuerSpanne, { vonCent: 16016000, bisCent: 19219200, elternCent: 19219200, kindCent: 16016000 });
  assert.deepEqual(b.firmaPreis.einkommensteuerSpanne, { vonCent: 17617600, bisCent: 19219200, elternCent: 19219200, kindCent: 17617600 });
  assert.equal(b.verkauf.einkommensteuerSpanne.kindCent, null);
  // Eltern 25 %, Kind 44 %: 114.400 oder 201.344
  const k = rechne((d) => { for (const e of d["eltern"]) e.steuersatz = "25"; d["kind"].steuersatz = "44"; });
  assert.deepEqual(k.firma.einkommensteuerSpanne, { vonCent: 11440000, bisCent: 20134400, elternCent: 11440000, kindCent: 20134400 });
  assert.equal(k.firma.sofortCent, 2200000 + 5850000 + 20134400);
  // 57.200 + 228.800 × 44 % = 157.872
  assert.equal(k.firmaPreis.sofortCent, 3250000 + 15787200);
  assert.match(k.e.antworten[0]!.anDererStelle, /114\.400,00 € bis 201\.344,00 € \(offen, ob Eltern oder Kind sie zahlen\)/);
  assert.doesNotMatch(k.e.antworten[1]!.anDererStelle, /offen, ob/);
});

test("Nießbrauch: Warnung vor einem frühen Tod nur, wenn dadurch Schenkungsteuer nachkommen kann", () => {
  const warnt = (e: ReturnType<typeof rechne>["e"]) => e.termine.filter((t) => t.was.startsWith("Nießbrauch: Stirbt")).length;
  assert.equal(warnt(rechne().e), 2);
  assert.equal(warnt(rechne((d) => { d["haus"].grundbesitzwert = "800000,00"; }).e), 0);
});

test("Beispiel: Miete im ersten vollen Jahr und Rückkauf", () => {
  const { schenkung, niessbrauch, verkauf, firma, firmaPreis } = rechne();
  // Gebäude 360.000 × 2 % = 7.200; 30.000 − 7.200 = 22.800
  assert.deepEqual([schenkung.jahr.gewinnCent, schenkung.jahr.steuerCent], [2280000, 798000]);
  assert.deepEqual([niessbrauch.jahr.gewinnCent, niessbrauch.jahr.steuerCent], [2280000, 957600]);
  // halb geschenkt 3.600, halb gekauft 300.000 × 2 % = 6.000
  assert.deepEqual([verkauf.jahr.abschreibungCent, verkauf.jahr.steuerCent], [960000, 714000]);
  // (600.000 − 57.600) × 2 % = 10.848; 30.000 − 2.500 − 10.848 = 16.652; KSt 2028 14 % von 16.652, Soli 5,5 %
  assert.equal(firma.jahr.gewinnCent, 1665200);
  assert.deepEqual([firma.jahr.koerperschaftsteuerCent, firma.jahr.solidaritaetszuschlagCent, firma.jahr.gewerbesteuerCent], [233100, 12820, 0]);
  // 16.600 × 3,5 % = 581 × 450 %
  assert.equal(firma.jahr.gewerbesteuerOhneKuerzungCent, 261450);
  // (271.200 + 300.000) × 2 % = 11.424
  assert.equal(firmaPreis.jahr.abschreibungCent, 1142400);
  // 1.000.000 − 10 × 10.848 = 891.520; Gewinn 308.480; 2037 10 % KSt; 1.200.000 × 6,5 % = 78.000
  const r = firma.rueckkauf!;
  assert.deepEqual([r.am, r.buchwertCent, r.gewinnCent, r.koerperschaftsteuerCent, r.solidaritaetszuschlagCent, r.grunderwerbsteuerCent, r.steuerCent], ["2037-05-14", 89152000, 30848000, 3084800, 169664, 7800000, 11054464]);
});

test("Ohne erweiterte Kürzung zahlt die Firma Gewerbesteuer, in Bayern ist die Grunderwerbsteuer niedriger", () => {
  const { firma } = rechne((d) => { d["firma"].erweiterteKuerzung = false; d["bundesland"] = "BY"; });
  assert.equal(firma.jahr.gewerbesteuerCent, 261450);
  assert.equal(firma.jahr.steuerCent, 233100 + 12820 + 261450);
  assert.equal(firma.grunderwerbsteuerCent, 3150000); // 3,5 %
});

test("Selbst bewohnt: keine Einkommensteuer, und die Antwort heißt „Nicht sicher“", () => {
  const { e, schenkung, verkauf, firma } = rechne(selbstBewohnt);
  // kein Abschlag: je 450.000 − 400.000 = 50.000 × 7 % = 3.500
  assert.equal(schenkung.schenkungsteuer.bisCent, 700000);
  assert.deepEqual(firma.schenkungsteuer, { vonCent: 289800, bisCent: 2200000 });
  assert.equal(e.antworten[0]!.senkt, "unklar");
  assert.match(e.antworten[0]!.text, /Nicht sicher\. Es können bis zu 4\.102,00 € weniger oder bis zu 15\.000,00 € mehr sein/);
  assert.equal(verkauf.einkommensteuerSpanne.bisCent + firma.einkommensteuerSpanne.bisCent, 0);
  assert.match(schenkung.gehtVerloren.join(), /§ 13 Abs\. 1 Nr\. 4c ErbStG/);
});

test("Ist der Wert für das Finanzamt höher als der Marktwert, kann die Antwort „Ja“ heißen", () => {
  const { e, schenkung, firma } = rechne((d) => { selbstBewohnt(d); d["haus"].grundbesitzwert = "1000000,00"; d["haus"].marktwert = "850000,00"; });
  // je 100.000 × 11 %, über die Firma höchstens je 25.000 × 7 %, mindestens je (850.000 − 65.000) / 2 = 392.500
  assert.equal(schenkung.schenkungsteuer.bisCent, 2200000);
  assert.deepEqual(firma.schenkungsteuer, { vonCent: 0, bisCent: 350000 });
  assert.equal(e.antworten[0]!.senkt, "ja");
  assert.match(e.hinweise.join(), /§ 198 BewG/);
});

test("Unter den Freibeträgen fällt auf keinem Weg Schenkungsteuer an, die anderen Steuern bleiben", () => {
  const { e, firma } = rechne((d) => { d["haus"].marktwert = "800000,00"; d["haus"].grundbesitzwert = "700000,00"; });
  assert.match(e.antworten[0]!.text, /Auf beiden Wegen fällt keine Schenkungsteuer an/);
  assert.equal(firma.grunderwerbsteuerCent, 4550000);
});

test("Stufe bei 75.000 €: gerundet auf volle 100 €, darüber nur die Hälfte des Mehrbetrags", () => {
  const hoechstens = (marktwert: string) => rechne((d) => { d["haus"].marktwert = marktwert; }).firma.schenkungsteuer.bisCent;
  assert.equal(hoechstens("950000,00"), 1050000); // je 75.000 × 7 % = 5.250
  assert.equal(hoechstens("950002,00"), 1050000);
  assert.equal(hoechstens("950200,00"), 1060000); // 11 % wären 8.261, § 19 Abs. 3: 5.250 + 100 / 2
});

test("Ein Elternteil allein mit früherer Schenkung", () => {
  const { schenkung, firma } = rechne((d) => {
    d["eltern"] = [{ ...d["eltern"][0], anteil: "1/1", fruehere: [{ am: "2020-04-01", wert: "100000,00", steuer: "0,00", gleichesVerhaeltnis: true, davorNochMehr: false }] }];
  });
  // 810.000 + 100.000 − 400.000 = 510.000 × 15 %
  assert.equal(schenkung.schenkungsteuer.bisCent, 7650000);
  // (841.500 + 100.000 − 400.000) × 15 %, höchstens 700.000 × 19 %
  assert.deepEqual(firma.schenkungsteuer, { vonCent: 8122500, bisCent: 13300000 });
});

test("Preis gleich Marktwert: nichts geschenkt, und Preis über dem Wert für das Finanzamt", () => {
  const voll = rechne((d) => { d["kaufpreis"] = "1000000,00"; });
  assert.equal(voll.verkauf.einkommensteuerSpanne.bisCent, 19219200);
  assert.deepEqual(voll.firmaPreis.schenkungsteuer, { vonCent: 0, bisCent: 0 });
  assert.equal(voll.firmaPreis.geschenke.length, 0);
  assert.equal(voll.firmaPreis.firmaBeschenkt!.schenkungsteuerCent, 0);
  const dazwischen = rechne((d) => { d["kaufpreis"] = "950000,00"; });
  assert.equal(dazwischen.verkauf.geschenke.length, 0);
  assert.match(dazwischen.verkauf.risiken.join(), /mindestens so hoch wie der Wert für das Finanzamt/);
  assert.equal(dazwischen.firmaPreis.grunderwerbsteuerCent, 6175000);
});

test("Freigrenze von 1.000 € je Elternteil beim Verkauf", () => {
  const steuer = (kosten: string) => rechne((d) => { d["kaufpreis"] = "1000000,00"; d["kauf"].kosten = kosten; d["kauf"].abgeschrieben = "0,00"; }).verkauf.einkommensteuerSpanne.bisCent;
  assert.equal(steuer("998000,02"), 0); // je 999,99
  assert.equal(steuer("998000,00"), 84000); // je 1.000 × 42 %
});

test("Zehn Jahre: Ende am Werktag, am Wochenende vor Pfingsten und am Tag selbst", () => {
  const am = (kauf: string, tag: string) => (d: Daten) => { d["kauf"].vertragAm = kauf; d["nutzung"] = [{ ab: "2017-07-01", art: "vermietet" }]; d["uebertragungAm"] = tag; };
  // 14.05.2027 ist ein Freitag
  assert.equal(rechne(am("2017-05-14", "2027-05-14")).e.verkaufsfrist.steuerpflichtig, true);
  assert.equal(rechne(am("2017-05-14", "2027-05-18")).firma.einkommensteuerSpanne.bisCent, 0);
  // 15.05.2027 ist ein Samstag, 17.05. Pfingstmontag: Ob die Frist erst am 18.05. endet, ist offen
  bricht(am("2017-05-15", "2027-05-18"), /Wochenende|Feiertag|Samstag/);
  assert.equal(rechne(am("2017-05-15", "2027-05-19")).firma.einkommensteuerSpanne.bisCent, 0);
  // Immer selbst bewohnt: Auf die zehn Jahre kommt es nicht an
  assert.equal(rechne((d) => { am("2017-05-15", "2027-05-18")(d); d["nutzung"][0].art = "eigen"; }).firma.einkommensteuerSpanne.bisCent, 0);
});

test("Anzeige der Schenkung über die Firma: drei Monate, Wochenende und Feiertag zählen nicht als Ende", () => {
  const frist = (tag: string) => rechne((d) => { d["uebertragungAm"] = tag; }).firma.geschenke[0]!.anzeigeBis;
  assert.equal(frist("2027-05-12"), "2027-08-12"); // Donnerstag
  assert.equal(frist("2027-05-14"), "2027-08-16"); // Samstag
  assert.equal(frist("2027-02-17"), "2027-05-18"); // Pfingstmontag
  assert.equal(frist("2027-10-01"), "2028-01-03"); // Neujahr, Samstag
});

test("Kind wohnt im Haus der Firma: Miete unter den Kosten wird als mögliche verdeckte Ausschüttung genannt", () => {
  const { schenkung, firma } = rechne((d) => { d["danach"] = { nutzung: "kind-wohnt", miete: "10000,00", kosten: "6000,00" }; });
  assert.equal(schenkung.jahr.steuerCent, 0);
  // 10.000 − 6.000 − 2.500 − 10.848
  assert.equal(firma.jahr.gewinnCent, -934800);
  assert.equal(firma.jahr.steuerCent, 0);
  assert.match(firma.risiken.join(), /es fehlen 9\.348,00 € im Jahr\. Dann ist eine verdeckte Gewinnausschüttung wahrscheinlich/);
});

test("Jede Ausschlussfrage bricht ab, und eine fehlende Antwort auch", () => {
  for (const [frage, text] of Object.entries(HAUS_AUSSCHLUESSE)) {
    assert.throws(() => rechne((d) => { d["ausschluss"][frage] = true; }), (f) => f instanceof SteuernFehler && f.meldungen.join().includes(text), frage);
    assert.throws(() => rechne((d) => { delete d["ausschluss"][frage]; }), SteuernFehler, frage);
  }
});

test("Was nicht sicher geht, bricht ab", () => {
  const gekauft = (tag: string) => (d: Daten) => { d["kauf"] = { vertragAm: tag, kosten: "600000,00", abgeschrieben: "0,00" }; d["nutzung"] = [{ ab: "2024-08-01", art: "vermietet" }]; };
  bricht(gekauft("2024-05-14"), /§ 6 Abs\. 1 Nr\. 5/);
  assert.equal(rechne(gekauft("2024-05-13")).e.verkaufsfrist.steuerpflichtig, true);
  bricht((d) => { d["haus"].fertig = 2024; }, /§ 6 Abs\. 1 Nr\. 5/);
  bricht((d) => { d["kaufpreis"] = "1000000,01"; }, /Kaufpreis ist höher als der Marktwert/);
  bricht((d) => { d["eltern"][1].anteil = "1/3"; }, /nicht das ganze Haus/);
  bricht((d) => { d["nutzung"][0].art = "arbeitszimmer"; }, /Arbeitszimmer/);
  bricht((d) => { d["danach"].kosten = "36000,00"; }, /so hoch wie „miete“/);
  bricht((d) => { d["uebertragungAm"] = "2026-05-14"; }, /2026/);
  bricht((d) => { delete d["rueckkauf"]; }, /„rueckkauf“ fehlt/);
  bricht((d) => { d["zusatz"] = 1; }, /zusatz/);
});

test("Nießbrauch eines Elternteils allein, selbst bewohnt", () => {
  const { niessbrauch } = rechne((d) => { selbstBewohnt(d); d["eltern"] = [{ ...d["eltern"][0], anteil: "1/1" }]; });
  // 30.000 × 11,490 (Frau, 69) = 344.700; 900.000 − 344.700 − 400.000 = 155.300 × 11 %
  assert.equal(niessbrauch.schenkungsteuer.bisCent, 1708300);
});
