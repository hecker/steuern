import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leseProjektvergleich } from "../src/projektvergleich/lesen.ts";
import { Person } from "../src/projektvergleich/person.ts";
import { type Projektlauf, bleibt, laufe } from "../src/projektvergleich/wege.ts";
import { PROJEKT_AUSSCHLUESSE, type Projektvergleich, type Projektweg, type Projektwegname, VORHANDENE_AUSSCHLUESSE, berechneProjektvergleich } from "../src/index.ts";

type Felder = Record<string, unknown>;
type Teile = { projekt?: Felder; person?: Felder; eigeneFirma?: Felder | null; tochter?: Felder | null; holding?: Felder | null; vorhandeneGmbh?: Felder | null } & Felder;
const lies = (name: string): string => readFileSync(new URL(`../../../beispiel/${name}`, import.meta.url), "utf8");
const nein = (fragen: object): Felder => Object.fromEntries(Object.keys(fragen).map((k) => [k, false]));
const GMBH = { rechtsform: "gmbh", stammkapital: "25000,00", hebesatz: 410 };
const FIRMA = { ...GMBH, gruendungskosten: "0,00", laufendeKosten: "0,00" };
const HOLDING = { ...GMBH, gibtEsSchon: false, gruendungskosten: "0,00", mehrkosten: "0,00" };
const nullen = (n: number): string[] => Array.from({ length: n }, () => "0,00");

/** Alle vier Wege ohne Kosten. Ohne das Projekt: 60.000 Einkünfte, 10.000 Abzüge, zu versteuern 50.000. */
function datei(gewinne: string[], t: Teile = {}): string {
  const { projekt, person, eigeneFirma, tochter, holding, vorhandeneGmbh, ...oben } = t;
  const oderNull = (basis: Felder, x: Felder | null | undefined): Felder | null => (x === null ? null : { ...basis, ...x });
  return JSON.stringify({
    format: "steuern-projektvergleich/1", name: "Test", startjahr: 2027,
    projekt: { art: "gewerbe", hebesatz: 410, gewinne, verkauf: null, ...projekt },
    person: { zusammenveranlagung: false, einkuenfte: "60000,00", abzuege: "10000,00", eigenerLohn: true, kinder: [], freierPauschbetrag: "1000,00", teileinkuenfte: false, krankenversicherung: "pflichtversichert", ...person }, krankenkasse: null, vorhandenerBetrieb: null,
    einzelunternehmen: { laufendeKosten: "0,00" }, privatAnteil: "0", gehalt: { jeJahr: nullen(gewinne.length), ohneSozialversicherung: true },
    eigeneFirma: oderNull(FIRMA, eigeneFirma), tochter: oderNull(FIRMA, tochter), holding: oderNull(HOLDING, holding),
    vorhandeneGmbh: oderNull({
      ...GMBH, anteil: "100", inhaber: "ich", gewinneOhneProjekt: nullen(gewinne.length), verlustvortragKoerperschaftsteuer: "0,00", verlustvortragGewerbesteuer: "0,00", verlustInBilanz: "0,00", eigenesDarlehen: null, mehrkosten: "0,00", ausschluss: nein(VORHANDENE_AUSSCHLUESSE),
    }, vorhandeneGmbh),
    ausschluss: nein(PROJEKT_AUSSCHLUESSE), ...oben,
  });
}
const rechne = (gewinne: string[], t: Teile = {}): Projektvergleich => berechneProjektvergleich(datei(gewinne, t));
const weg = (v: Projektvergleich, name: Projektwegname): Projektweg => v.wege.find((w) => w.weg === name)!;
/** Nur ein Weg, ohne die Suche nach Kippgrenzen */
function lauf(inhalt: string, name: Projektwegname, allesPrivat = false): Projektlauf {
  const d = leseProjektvergleich(inhalt);
  return laufe(d, name, new Person(d), { allesPrivat })!;
}
const bricht = (inhalt: string, muster: RegExp): void => assert.throws(() => berechneProjektvergleich(inhalt), (f: Error) => muster.test(f.message) || assert.fail(f.message));

test("Projektvergleich: Anlaufverlust neben dem Gehalt", () => {
  const v = rechne(["-20000,00"]);
  // z = (50.000 − 17.799) / 10.000 = 3,2201: (173,10 z + 2.397) z + 1.034,87 = 10.548,3. Mit 30.000: z = 1,2201 → 4.217,1. Gespart 6.331.
  const e = weg(v, "einzelunternehmen");
  assert.deepEqual([e.summe.privateSteuerCent, e.bleibtCent, e.verlustEinkommenCent, e.verlustGewerbesteuerCent], [-633_100, -1_366_900, 0, 2_000_000]);
  // In jeder Firma bleibt der Verlust liegen.
  for (const name of ["eigene-firma", "tochter", "vorhandene-gmbh"] as const) {
    assert.deepEqual([weg(v, name).bleibtCent, weg(v, name).summe.privateSteuerCent, weg(v, name).verlustEinkommenCent], [-2_000_000, 0, 2_000_000], name);
  }
  assert.equal(v.raenge[0]!.vorn, "einzelunternehmen");
  assert.match(v.kippgrenzeFehlt!, /keinem Jahr/);
  assert.ok(v.hinweise.some((h) => h.includes("H 15.3 EStH")));
});

test("Projektvergleich: Verlust höher als das Gehalt geht in das nächste Jahr", () => {
  // 2027: 60.000 − 80.000 = −20.000, Steuer 0, gespart 10.548. Die Abzüge von 10.000 wirken nicht mehr.
  // 2028: 60.000 + 30.000 − 20.000 − 10.000 = 60.000: z = 4,2201 → 14.233,2. Dazu 3.685. Gewerbeverlust 80.000 − 30.000 = 50.000.
  const e = weg(rechne(["-80000,00", "30000,00"]), "einzelunternehmen");
  assert.deepEqual(e.jahre.map((j) => j.privateSteuerCent), [-1_054_800, 368_500]);
  assert.deepEqual([e.summe.betriebssteuernCent, e.verlustEinkommenCent, e.verlustGewerbesteuerCent], [0, 0, 5_000_000]);
});

test("Projektvergleich: Gewinn mit Freibetrag, Anrechnung und Ausschüttung auf jedem Weg", () => {
  const v = rechne(["50000,00"], { privatAnteil: "100" });
  // Gewerbesteuer: 25.500 × 3,5 % = 892,50 → 892 × 410 % = 3.657,20. ESt auf 100.000: 30.864 − 4 × 892 = 27.296. Soli 6.946 × 11,9 % = 826,57.
  // 27.296 + 826,57 − 10.548 = 17.574,57
  const e = weg(v, "einzelunternehmen");
  assert.deepEqual([e.summe.betriebssteuernCent, e.summe.privateSteuerCent, e.bleibtCent], [365_720, 1_757_457, 2_876_823]);
  // GmbH: 7.500 + 412,50 + 1.750 × 410 % = 15.087,50. Ausschüttung 34.912,50, nach Pauschbetrag 33.912,50 × 25 % = 8.478,13, Soli 466,29.
  const g = weg(v, "eigene-firma");
  assert.deepEqual([g.summe.betriebssteuernCent, g.summe.privateSteuerCent, g.summe.privatCent, g.spaetereSteuerCent], [1_508_750, 894_442, 2_596_808, 0]);
  // Holding: 5 % von 34.912,50 = 1.745,63. 261 + 14,35 + 59 × 410 % (241,90) = 517,25. Es bleiben 34.395,25, darauf 8.348,81 + 459,18.
  const t = weg(v, "tochter");
  assert.deepEqual([t.summe.betriebssteuernCent, t.summe.privateSteuerCent, t.summe.privatCent], [1_560_475, 880_799, 2_558_726]);
  assert.equal(weg(v, "vorhandene-gmbh").bleibtCent, g.bleibtCent);
  // Bleibt alles in der Firma, fehlt dieselbe Steuer erst am Ende.
  const spaeter = weg(rechne(["50000,00"]), "eigene-firma");
  assert.deepEqual([spaeter.bleibtCent, spaeter.spaetereSteuerCent, spaeter.allesPrivatCent], [3_491_250, 894_442, 2_596_808]);
});

test("Projektvergleich: Freibetrag der Gewerbesteuer genau an der Grenze", () => {
  // 24.599 wird auf 24.500 abgerundet, 24.600 lässt 100 übrig: 3,50 → 3 × 410 % = 12,30
  assert.equal(weg(rechne(["24599,00"]), "einzelunternehmen").summe.betriebssteuernCent, 0);
  assert.equal(weg(rechne(["24600,00"]), "einzelunternehmen").summe.betriebssteuernCent, 1_230);
  // Ein freier Beruf zahlt keine, die GmbH mit derselben Arbeit schon.
  const frei = rechne(["50000,00"], { projekt: { art: "freier-beruf", hebesatz: null } });
  assert.deepEqual([weg(frei, "einzelunternehmen").summe.betriebssteuernCent, weg(frei, "eigene-firma").summe.betriebssteuernCent], [0, 1_508_750]);
});

test("Projektvergleich: Ehepaar mit Kind, Freibetrag statt Kindergeld", () => {
  // Ohne: 90.000 − 9.756 = 80.244, je 40.122 → 7.248, zusammen 14.496 + 3.108 Kindergeld = 17.604. Mit 50.000 mehr: je 65.122 → 16.254, 32.508 + 3.108 = 35.616.
  const v = rechne(["50000,00"], { projekt: { art: "freier-beruf", hebesatz: null }, person: { zusammenveranlagung: true, einkuenfte: "100000,00", kinder: [{ freibetraege: "voll" }] } });
  assert.deepEqual([weg(v, "einzelunternehmen").summe.privateSteuerCent, weg(v, "einzelunternehmen").bleibtCent], [1_801_200, 3_198_800]);
});

test("Projektvergleich: Gehalt aus der Firma", () => {
  // 12.000 − 1.230 = 10.770. ESt auf 60.770: z = 4,2971 → 14.531,3. Dazu 3.983. Mit anderem eigenen Lohn ist der Pauschbetrag weg: 62.000, z = 4,4201 → 15.011,7, dazu 4.463.
  const gehalt = { jeJahr: ["12000,00"], ohneSozialversicherung: true };
  const ohneLohn = weg(rechne(["12000,00"], { gehalt, person: { eigenerLohn: false } }), "eigene-firma").summe;
  assert.deepEqual([ohneLohn.betriebssteuernCent, ohneLohn.privateSteuerCent, ohneLohn.privatCent], [0, 398_300, 801_700]);
  assert.equal(weg(rechne(["12000,00"], { gehalt }), "eigene-firma").summe.privateSteuerCent, 446_300);
  bricht(datei(["12000,00"], { gehalt: { ...gehalt, ohneSozialversicherung: false } }), /Sozialversicherung anfällt/);
  bricht(datei(["12000,00"], { gehalt, vorhandeneGmbh: { anteil: "49" } }), /unter 50 %/);
});

test("Projektvergleich: UG legt ein Viertel zurück, erst nach einem alten Verlust", () => {
  // 34.912,50 × 25 % = 8.728,13 bleiben in der Firma
  const ug = { rechtsform: "ug", stammkapital: "1000,00" };
  assert.deepEqual([weg(rechne(["50000,00"], { privatAnteil: "100", eigeneFirma: ug }), "eigene-firma").summe.inFirmaCent], [872_813]);
  // Verlust 20.000, dann 50.000: zu versteuern 30.000 mit 14 %: 4.200 + 231 + 1.050 × 410 % (4.305) = 8.736. Überschuss 41.264 − 20.000 = 21.264, Rücklage 5.316, ausgeschüttet 15.948.
  const v = weg(rechne(["-20000,00", "50000,00"], { privatAnteil: "100", eigeneFirma: ug }), "eigene-firma");
  assert.deepEqual([v.jahre[1]!.betriebssteuernCent, v.summe.inFirmaCent, v.zuschussCent], [873_600, 531_600, 1_900_000]);
  assert.equal(v.summe.privatCent + v.summe.privateSteuerCent, 1_594_800);
});

test("Projektvergleich: Verkauf am Ende", () => {
  const v = rechne(["0,00"], { projekt: { verkauf: { preis: "100000,00", ab55OderBerufsunfaehig: false } } });
  // Fünftelregelung: 5 × (18.264 auf 70.000 − 10.548) = 38.580. Soli auf 49.128: 5,5 % = 2.702,04. Keine Gewerbesteuer.
  assert.deepEqual([weg(v, "einzelunternehmen").summe.betriebssteuernCent, weg(v, "einzelunternehmen").bleibtCent], [0, 5_871_796]);
  // § 17: 60.000, kein Freibetrag mehr. ESt auf 110.000 = 35.064, dazu 24.516. Soli 14.714 × 11,9 % = 1.750,96.
  assert.deepEqual([weg(v, "eigene-firma").bleibtCent, weg(v, "eigene-firma").spaetereSteuerCent], [7_373_304, 0]);
  // Holding: 5.000 × 15 % = 750 + 41,25 + 175 × 410 % (717,50) = 1.508,75
  assert.equal(weg(v, "tochter").bleibtCent, 9_849_125);
  // GmbH verkauft selbst: 15.000 + 825 + 14.350 = 30.175
  assert.equal(weg(v, "vorhandene-gmbh").bleibtCent, 6_982_500);
  bricht(datei(["0,00"], { projekt: { verkauf: { preis: "100000,00", ab55OderBerufsunfaehig: true } } }), /ab 55 Jahren/);
});

test("Projektvergleich: Alter Verlust mit Mindestbesteuerung, 70 % bis 2027 und 60 % ab 2028", () => {
  const alt = { verlustvortragKoerperschaftsteuer: "2000000,00", verlustvortragGewerbesteuer: "2000000,00", verlustInBilanz: "0,00", hebesatz: 400 };
  const steuern = (gewinne: string[]): number => weg(rechne(gewinne, { vorhandeneGmbh: alt }), "vorhandene-gmbh").summe.betriebssteuernCent;
  assert.equal(steuern(["1000000,00"]), 0);
  // 2027: 300.000 × 15 % = 45.000 + 2.475. Gewerbesteuer 400.000 × 3,5 % × 400 % = 56.000
  assert.equal(steuern(["2000000,00"]), 10_347_500);
  // 2028: 400.000 × 14 % = 56.000 + 3.080 + 56.000
  assert.equal(steuern(["0,00", "2000000,00"]), 11_508_000);
});

test("Projektvergleich: Beispiel mit altem Verlust, Mitgesellschafter und wegfallendem Verlust", () => {
  const v = berechneProjektvergleich(lies("projektvergleich-verlust-2027.json"));
  const g = weg(v, "vorhandene-gmbh");
  // 2029: 89.000. Körperschaftsteuer nach 12.000 Restverlust: 77.000 × 13 % = 10.010 + 550,55. Gewerbesteuer nach 2.000: 3.045 × 400 % = 12.180.
  assert.deepEqual(g.jahre.map((j) => j.betriebssteuernCent), [0, 0, 2_274_055]);
  // 29.000 + 59.000 + 66.259,45 = 154.259,45. Das Loch ist 75.000 − 25.000 = 50.000: 20.000 für andere Gläubiger, 30.000 für das eigene Darlehen. Vom Rest 80 % = 83.407,56.
  assert.deepEqual([g.summe.glaeubigerCent, g.summe.darlehenCent, g.summe.inFirmaCent, g.summe.andereCent, g.bleibtCent], [2_000_000, 3_000_000, 8_340_756, 2_085_189, 11_340_756]);
  // B: 79.259,45 Gewinn × 80 % = 63.407,56, darauf 15.851,89 + 871,85. Das Stammkapital ist wieder da, 20.000 × 60 % Verlust fehlen: 4.787 − 1.570 = 3.217.
  assert.deepEqual([g.spaetereSteuerCent, g.allesPrivatCent], [1_994_074, 9_346_682]);
  // Ohne alten Verlust: 2027 4.350 + 239,25 + 1.015 × 4 = 8.649,25. 2028 8.260 + 454,30 + 2.065 × 4 = 16.974,30. 2029 11.570 + 636,35 + 3.115 × 4 = 24.666,35. Zusammen 50.289,90.
  assert.equal(v.alterVerlust!.ersparnisCent, 5_028_990 - 2_274_055);
  // 30.000 + (177.000 − 50.289,90 − 50.000) × 80 %
  assert.equal(v.alterVerlust!.ohneVerlust.bleibtCent, 9_136_808);
  assert.deepEqual(g.ohneProjekt, { verlustEinkommenCent: 10_000_000, verlustGewerbesteuerCent: 9_000_000 });
  assert.equal(weg(v, "eigene-firma").bleibtCent, 11_889_590);
});

test("Projektvergleich: Verlust in der Bilanz sperrt die Ausschüttung, fremde Gewinne zählen nicht als eigene", () => {
  const v = weg(rechne(["50000,00"], { privatAnteil: "100", vorhandeneGmbh: { verlustInBilanz: "40000,00", fortfuehrungGeprueft: true } }), "vorhandene-gmbh");
  // 40.000 − 25.000 = 15.000 füllen erst das Loch bei den Gläubigern.
  assert.deepEqual([v.summe.privatCent, v.summe.glaeubigerCent, v.summe.inFirmaCent], [0, 1_500_000, 1_991_250]);
  // Mit 20.000 Verlust sind 14.912,50 frei.
  assert.equal(weg(rechne(["50000,00"], { privatAnteil: "100", vorhandeneGmbh: { verlustInBilanz: "20000,00" } }), "vorhandene-gmbh").summe.inFirmaCent, 2_000_000);
  // Verdient die GmbH ohnehin 100.000, ist nur der Unterschied gezeigt: wieder 15.087,50 Steuern.
  assert.equal(weg(rechne(["50000,00"], { vorhandeneGmbh: { gewinneOhneProjekt: ["100000,00"] } }), "vorhandene-gmbh").summe.betriebssteuernCent, 1_508_750);
});

test("Projektvergleich: Jeder Euro ist auf jedem Weg und in jedem Jahr verteilt", () => {
  const faelle: string[] = [
    lies("projektvergleich-2027.json"), lies("projektvergleich-verlust-2027.json"),
    datei(["-30000,00", "20000,00", "90000,33"], {
      privatAnteil: "60", gehalt: { jeJahr: ["0,00", "5000,00", "12000,00"], ohneSozialversicherung: true }, person: { teileinkuenfte: true }, projekt: { verkauf: { preis: "250000,00", ab55OderBerufsunfaehig: false } },
      eigeneFirma: { rechtsform: "ug", stammkapital: "500,00", gruendungskosten: "900,00", laufendeKosten: "2000,00" }, holding: { rechtsform: "ug", stammkapital: "1000,00", gibtEsSchon: true, mehrkosten: "700,00" },
      vorhandeneGmbh: { inhaber: "meine-holding", anteil: "66,67", verlustInBilanz: "10000,00", verlustvortragKoerperschaftsteuer: "12000,00", verlustvortragGewerbesteuer: "9000,00", mehrkosten: "500,00", gewinneOhneProjekt: ["5000,00", "-3000,00", "8000,00"] },
    }),
  ];
  for (const f of faelle) for (const w of berechneProjektvergleich(f).wege) for (const x of [...w.jahre, w.summe]) {
    assert.equal(x.kostenCent + x.betriebssteuernCent + x.privateSteuerCent + x.krankenkasseCent + x.glaeubigerCent + x.andereCent + x.privatCent + x.darlehenCent + x.inFirmaCent + x.inHoldingCent, x.projektCent, w.weg);
  }
});

/** Zweiter Rechenweg für die Kippgrenze, in Euro und ohne den Rechenkern: ein Jahr Verlust von 20.000, danach gleiche Gewinne. */
const est = (zvE: number): number => {
  const x = Math.floor(zvE);
  if (x <= 12_348) return 0;
  if (x <= 17_799) { const y = (x - 12_348) / 1e4; return Math.floor((914.51 * y + 1400) * y); }
  if (x <= 69_878) { const z = (x - 17_799) / 1e4; return Math.floor((173.1 * z + 2397) * z + 1034.87); }
  return Math.floor(x <= 277_825 ? 0.42 * x - 11_135.63 : 0.45 * x - 19_470.38);
};
const SAETZE = [0.14, 0.13, 0.12, 0.11, 0.1, 0.1, 0.1, 0.1, 0.1];
const mitSoli = (steuer: number): number => steuer + Math.max(0, Math.min(steuer * 0.055, (steuer - 20_350) * 0.119));
function selbststaendig(g: number, jahre: number, hebesatz: number): number {
  const heute = mitSoli(est(50_000));
  let rest = -20_000 + heute - mitSoli(est(30_000));
  let verlust = 20_000;
  for (let i = 0; i < jahre; i++) {
    const abzug = Math.min(verlust, g);
    verlust -= abzug;
    const mess = Math.floor(Math.max(Math.floor((g - abzug) / 100) * 100 - 24_500, 0) * 0.035 + 1e-9);
    const gewst = mess * hebesatz / 100;
    const tarif = est(50_000 + g);
    const anrechnung = Math.min(4 * mess, Math.ceil(gewst - 1e-9), Math.ceil(tarif * g / (60_000 + g)));
    rest += g - gewst - (mitSoli(tarif - (gewst > 0 ? anrechnung : 0)) - heute);
  }
  return rest;
}
function gmbh(g: number, jahre: number, hebesatz: number, auszahlen: boolean): number {
  let gewinn = -23_000;
  let verlust = 23_000;
  for (const satz of SAETZE.slice(0, jahre)) {
    const ergebnis = g - 3000;
    const abzug = Math.min(verlust, Math.max(ergebnis, 0));
    verlust += Math.max(-ergebnis, 0) - abzug;
    const zu = Math.max(ergebnis, 0) - abzug;
    gewinn += ergebnis - Math.floor(zu * satz + 1e-9) * 1.055 - Math.floor(Math.floor(zu / 100) * 3.5 + 1e-9) * hebesatz / 100;
  }
  // Auf so hohe Einkommen ist der persönliche Steuersatz nie günstiger als 26,375 %.
  return auszahlen ? gewinn - Math.max(gewinn - 1000, 0) * 0.26375 : gewinn;
}

test("Projektvergleich: Die Kippgrenze stimmt mit einem zweiten Rechenweg überein", () => {
  // Nach vier Gewinnjahren kippt es nur, wenn das Geld in der Firma bleibt, nach neun und mit dem niedrigsten Hebesatz auch mit Auszahlung.
  for (const [jahre, hebesatz, kippt] of [[4, 410, [true, false]], [9, 280, [true, true]]] as const) {
    const v = rechne(["-20000,00", ...Array.from({ length: jahre }, () => "60000,00")], { projekt: { hebesatz }, eigeneFirma: { laufendeKosten: "3000,00", hebesatz }, tochter: null, holding: null, vorhandeneGmbh: null });
    // Erst stimmen die Werte selbst, bis auf Rundung in Cent.
    assert.ok(Math.abs(weg(v, "einzelunternehmen").bleibtCent / 100 - selbststaendig(60_000, jahre, hebesatz)) < 0.2);
    assert.ok(Math.abs(weg(v, "eigene-firma").bleibtCent / 100 - gmbh(60_000, jahre, hebesatz, false)) < 0.2);
    assert.ok(Math.abs(weg(v, "eigene-firma").allesPrivatCent / 100 - gmbh(60_000, jahre, hebesatz, true)) < 0.2);
    for (const i of [0, 1] as const) {
      // Jeder Schritt von 100 € bis 500.000 €, der letzte Wechsel zählt.
      const vorn = Array.from({ length: 5001 }, (_, k) => gmbh(k * 100, jahre, hebesatz, i === 1) > selbststaendig(k * 100, jahre, hebesatz));
      const grenzen = vorn.flatMap((x, k) => (k > 0 && x !== vorn[k - 1] ? [k * 10_000] : []));
      const { abschnitte } = v.kippgrenzen[i]!;
      assert.equal(grenzen.length > 0, kippt[i]);
      assert.deepEqual(abschnitte, [{ ab: 0, vorn: "einzelunternehmen" }, ...(kippt[i] ? [{ ab: grenzen.at(-1), vorn: "eigene-firma" }] : [])]);
    }
  }
});

/** Zweiter Rechenweg für eine Firma mit 400 % Hebesatz ab 2027, `ergebnisse` nach Kosten, mit alten Verlusten */
const firmensteuer = (kst: number, gewst: number, satz: number): number => Math.floor(kst * satz + 1e-9) * 1.055 + Math.floor(Math.floor(gewst / 100) * 3.5 + 1e-9) * 4;
const firma = (ergebnisse: number[], kst: number, gewst: number): number => ergebnisse.reduce((summe, x, i) => {
  const [abzugK, abzugG] = [Math.min(kst, Math.max(x, 0)), Math.min(gewst, Math.max(x, 0))];
  kst += Math.max(-x, 0) - abzugK;
  gewst += Math.max(-x, 0) - abzugG;
  return summe + x - firmensteuer(Math.max(x, 0) - abzugK, Math.max(x, 0) - abzugG, [0.15, 0.14, 0.13][i]!);
}, 0);

test("Projektvergleich: Auch mit altem Verlust stimmt die Kippgrenze mit einem zweiten Rechenweg überein", () => {
  // Gewinne im Verhältnis 1 : 2 : 3, im Durchschnitt g. Alles bleibt in der Firma, 400 % Hebesatz.
  const allein = (g: number): number => [0.5, 1, 1.5].reduce((summe, teil) => {
    const x = g * teil;
    const mess = Math.floor(Math.max(Math.floor(x / 100) * 100 - 24_500, 0) * 0.035 + 1e-9);
    const tarif = est(32_000 + x);
    return summe + x - mess * 4 - (mitSoli(tarif - Math.min(mess * 4, Math.ceil(tarif * x / (40_000 + x)))) - est(32_000));
  }, 0);
  // Erst 20.000 für andere Gläubiger, dann 30.000 eigenes Darlehen, dann 80 %.
  const gedeckt = (x: number): number => (x <= 0 ? 0.8 * x : Math.min(Math.max(x - 20_000, 0), 30_000) + 0.8 * Math.max(x - 50_000, 0));
  const wege = (g: number): [string, number][] => [["einzelunternehmen", allein(g)], ["eigene-firma", firma([0.5 * g - 6000, g - 4000, 1.5 * g - 4000], 0, 0)], ["vorhandene-gmbh", gedeckt(firma([0.5 * g - 1000, g - 1000, 1.5 * g - 1000], 100_000, 90_000))]];
  const v = berechneProjektvergleich(lies("projektvergleich-verlust-2027.json"));
  for (const [name, wert] of wege(60_000)) assert.ok(Math.abs(weg(v, name as Projektwegname).bleibtCent / 100 - wert) < 0.1, name);
  const vorn = Array.from({ length: 5001 }, (_, k) => wege(k * 100).reduce((a, b) => (b[1] > a[1] ? b : a))[0]);
  const wechsel = vorn.flatMap((x, k) => (k === 0 || x !== vorn[k - 1] ? [{ ab: k * 10_000, vorn: x }] : []));
  assert.deepEqual(v.kippgrenzen[0]!.abschnitte, wechsel);
});

/** Das Beispiel mit altem Verlust, aber mit Anlaufverlust: 50 % Anteil, 10.000 Loch, eigenes Darlehen 50.000 */
function anlaufverlust(gewinne: string[], gmbh: Felder = {}): string {
  const d = JSON.parse(lies("projektvergleich-verlust-2027.json"));
  return JSON.stringify({ ...d, projekt: { ...d.projekt, gewinne }, person: { ...d.person, einkuenfte: "90000,00" }, vorhandeneGmbh: { ...d.vorhandeneGmbh, anteil: "50", verlustInBilanz: "35000,00", eigenesDarlehen: { betrag: "50000,00", rangruecktritt: true }, ...gmbh } });
}

test("Projektvergleich: Ein Verlust des Projekts trifft das eigene Darlehen ganz, nicht nur mit dem Anteil", () => {
  const gmbh = (gewinne: string[], x: Felder = {}): Projektlauf => lauf(anlaufverlust(gewinne, x), "vorhandene-gmbh");
  // −41.000 + 4.000 + 14.000 = −23.000. Kapital ist keins mehr da, vom Darlehen sind ohne das Projekt noch 40.000 gedeckt.
  const gewinne = ["-40000,00", "5000,00", "15000,00"];
  const v = berechneProjektvergleich(anlaufverlust(gewinne));
  const g = weg(v, "vorhandene-gmbh");
  assert.deepEqual([g.summe.darlehenCent, g.summe.andereCent, g.summe.inFirmaCent, g.bleibtCent, g.allesPrivatCent], [-2_300_000, 0, 0, -2_300_000, -2_300_000]);
  // 2027 sind 41.000 mehr als 40.000 gedeckt: 1.000 zählen nach Anteil, bis spätere Gewinne sie ausgleichen.
  assert.deepEqual(g.jahre.map((j) => [j.darlehenCent, j.andereCent]), [[-4_000_000, -50_000], [300_000, 50_000], [1_400_000, 0]]);
  assert.match(v.ergebnis[0]!, /liegt „Selbstständig“ vorn: -13\.593,08/);
  assert.match(v.minusInBilanz.join(" "), /sind 23\.000,00 € von deinem Darlehen nicht mehr gedeckt.*Zeitweise decken weder das Kapital der GmbH noch dein Darlehen bis zu 1\.000,00 € Verlust des Projekts\. Spätere Gewinne gleichen das aus/);
  // Ende 2027: 35.000 + 41.000 − 25.000 = 51.000
  assert.match(v.minusInBilanz.join(" "), /Mit dem Projekt fehlen ihr Ende 2027 51\.000,00 €.*überschuldet/);
  assert.doesNotMatch([...v.ergebnis, ...v.minusInBilanz].join(" "), /nachzahl/i);
  // Spiegelbild: Vom Loch aus gerechnet nimmt ein Verlust genau das wieder weg, was der gleiche Gewinn gedeckt hat.
  // Mit Gewinn 8.000 (9.000 − 1.000) deckt das Projekt 8.000 vom Darlehen, mit −7.000 sind 8.000 weniger gedeckt.
  for (const [x, cent] of [["9000,00", 800_000], ["-7000,00", -800_000]] as const) assert.deepEqual([gmbh([x, "1000,00", "1000,00"]).summe.darlehenCent, gmbh([x, "1000,00", "1000,00"]).summe.andereCent], [cent, 0]);
  // Ohne Loch trägt zuerst das Kapital aller: 15.000 zur Hälfte, die übrigen 8.000 das Darlehen.
  const kapital = gmbh(gewinne, { verlustInBilanz: "10000,00" }).summe;
  assert.deepEqual([kapital.darlehenCent, kapital.inFirmaCent, kapital.andereCent, bleibt(kapital)], [-800_000, -750_000, -750_000, -1_550_000]);
  // Darlehen 20.000, davon ohne das Projekt 10.000 gedeckt: 10.000 ganz, 13.000 zur Hälfte.
  const klein = gmbh(gewinne, { eigenesDarlehen: { betrag: "20000,00", rangruecktritt: true } }).summe;
  assert.deepEqual([klein.darlehenCent, bleibt(klein)], [-1_000_000, -1_650_000]);
});

test("Projektvergleich: Nachzahlen ist eine Annahme. Kann sie den ersten Platz drehen, steht das gleich bei der Antwort", () => {
  // 3 × −1.000 Mehrkosten und −57.000: 60.000 Verlust, 25.000 Kapital, 35.000 darüber. Ohne Nachzahlen wären es −25.000, das liegt vor „Selbstständig“.
  const mit = (gmbh: Felder): Projektvergleich => rechne(["-57000,00", "0,00", "0,00"], { eigeneFirma: null, tochter: null, holding: null, vorhandeneGmbh: { mehrkosten: "1000,00", ...gmbh } });
  const ganz = mit({});
  assert.equal(weg(ganz, "vorhandene-gmbh").bleibtCent, -6_000_000);
  assert.ok(weg(ganz, "einzelunternehmen").bleibtCent > -6_000_000 && weg(ganz, "einzelunternehmen").bleibtCent < -2_500_000);
  assert.equal(ganz.raenge[0]!.vorn, "einzelunternehmen");
  assert.match(ganz.ergebnis[2]!, /^Achtung: Bei „Vorhandene GmbH“ ist gerechnet, dass du nachzahlst.*Pflicht ist das meist nicht.*dieser Weg kann vorn liegen/);
  const text = ganz.minusInBilanz.join(" ");
  assert.match(text, /^Mit dem Projekt fehlen ihr Ende 2029 35\.000,00 €, um alle Schulden zu decken\. Dann kann sie überschuldet sein/);
  assert.match(text, /Das Kapital der GmbH deckt am Ende 35\.000,00 € Verlust des Projekts nicht\. Gerechnet ist, dass du nachzahlst.*§ 26 GmbHG.*Zahlt niemand nach, ist dein Verlust kleiner/);
  assert.doesNotMatch(text, /weder|Darlehen|andere Gesellschafter|Zahlst du allein/);

  // 50 %: −30.000, ohne Nachzahlen −12.500. Die GmbH liegt schon vorn, es dreht nichts.
  const halb = mit({ anteil: "50" });
  assert.deepEqual([weg(halb, "vorhandene-gmbh").bleibtCent, halb.raenge[0]!.vorn], [-3_000_000, "vorhandene-gmbh"]);
  assert.doesNotMatch(halb.ergebnis.join(" "), /Achtung/);
  assert.match(halb.minusInBilanz.join(" "), /alle Gesellschafter nach Anteilen nachzahlen.*Zahlt niemand nach.*Zahlst du allein, ist er höher.*andere Gesellschafter geliehen/);

  // Mit 10.000 Darlehen: 25.000 Kapital, 10.000 Darlehen, 25.000 darüber.
  assert.match(mit({ eigenesDarlehen: { betrag: "10000,00", rangruecktritt: true } }).minusInBilanz.join(" "), /Weder das Kapital der GmbH noch dein Darlehen decken am Ende 25\.000,00 € Verlust/);
  // Deckt das Kapital alles, steht nichts da.
  assert.deepEqual(rechne(["-20000,00"]).minusInBilanz, []);
});

test("Projektvergleich: Schon ausgeschüttetes Geld deckt einen späteren Verlust nicht", () => {
  // 2027: 30.000 Gewinn, alles ausgeschüttet, die Hälfte an die Person: 15.000, in der GmbH bleiben 0 und 25.000 Stammkapital. 2028: −40.000, also 25.000 Kapital (zur Hälfte) und 15.000 Darlehen.
  const s = lauf(datei(["30000,00", "-40000,00"], { privatAnteil: "100", vorhandeneGmbh: { anteil: "50", verlustvortragKoerperschaftsteuer: "30000,00", verlustvortragGewerbesteuer: "30000,00", eigenesDarlehen: { betrag: "50000,00", rangruecktritt: true } } }), "vorhandene-gmbh").summe;
  assert.deepEqual([s.darlehenCent, s.inFirmaCent, s.privatCent + s.privateSteuerCent], [-1_500_000, -1_250_000, 1_500_000]);
});

test("Projektvergleich: Mit Anlaufverlust, Mitgesellschafter und Darlehen stimmt die Kippgrenze mit einem zweiten Rechenweg überein", () => {
  // Ein Jahr −40.000, dann Gewinne im Verhältnis 1 : 3, im Durchschnitt g. Ohne das Projekt: 90.000 Einkünfte, 82.000 zu versteuern.
  const heute = mitSoli(est(82_000));
  // Der Verlust mindert das Einkommen sofort, bei der Gewerbesteuer erst die Gewinne danach.
  const allein = (g: number): number => [0.5, 1.5].reduce((summe, teil, i) => {
    const x = g * teil;
    const gewerbe = x - Math.min(x, i === 0 ? 40_000 : Math.max(40_000 - g * 0.5, 0));
    const mess = Math.floor(Math.max(Math.floor(gewerbe / 100) * 100 - 24_500, 0) * 0.035 + 1e-9);
    const tarif = est(82_000 + x);
    return summe + x - mess * 4 - (mitSoli(tarif - Math.min(mess * 4, Math.ceil(tarif * x / (90_000 + x)))) - heute);
  }, -40_000 + heute - mitSoli(est(42_000)));
  // Gewinn: 10.000 für das Darlehen, der Rest zur Hälfte. Verlust: bis 40.000 das Darlehen, der Rest zur Hälfte.
  const meins = (x: number): number => (x > 0 ? Math.min(x, 10_000) + Math.max(x - 10_000, 0) / 2 : Math.max(x, -40_000) + Math.min(x + 40_000, 0) / 2);
  const wege = (g: number): [string, number][] => [["einzelunternehmen", allein(g)], ["eigene-firma", firma([-46_000, 0.5 * g - 4000, 1.5 * g - 4000], 0, 0)], ["vorhandene-gmbh", meins(firma([-41_000, 0.5 * g - 1000, 1.5 * g - 1000], 100_000, 90_000))]];
  const v = berechneProjektvergleich(anlaufverlust(["-40000,00", "5000,00", "15000,00"]));
  for (const [name, wert] of wege(10_000)) assert.ok(Math.abs(weg(v, name as Projektwegname).bleibtCent / 100 - wert) < 0.1, name);
  const vorn = Array.from({ length: 5001 }, (_, k) => wege(k * 100).reduce((a, b) => (b[1] > a[1] ? b : a))[0]);
  const wechsel = vorn.flatMap((x, k) => (k === 0 || x !== vorn[k - 1] ? [{ ab: k * 10_000, vorn: x }] : []));
  assert.deepEqual(v.kippgrenzen[0]!.abschnitte, wechsel);
  assert.deepEqual(wechsel.map((w) => w.vorn), ["einzelunternehmen", "vorhandene-gmbh", "eigene-firma"]);
});

test("Projektvergleich: Ein Loch, das erst durch das übrige Geschäft entsteht, steht in der Ausgabe", () => {
  // Dreimal −40.000 bei 25.000 Stammkapital: Ende 2029 fehlen 95.000.
  const v = rechne(["100000,00", "0,00", "0,00"], { vorhandeneGmbh: { gewinneOhneProjekt: ["-40000,00", "-40000,00", "-40000,00"] } });
  assert.match(v.minusInBilanz.join(" "), /fehlen ihr Ende 2029 auch ohne das Projekt 95\.000,00 €.*überschuldet.*anderen Gläubigern zugute/);
  assert.doesNotMatch(v.minusInBilanz.join(" "), /Heute fehlen/);
  assert.deepEqual(rechne(["50000,00"]).minusInBilanz, []);
});

test("Projektvergleich: Die Grenze beim privaten Anteil stimmt mit einzelnen Läufen überein", () => {
  const d = JSON.parse(lies("projektvergleich-2027.json"));
  const [, , k] = berechneProjektvergleich(JSON.stringify(d)).kippgrenzen;
  assert.equal(k!.was, "privat-anteil");
  for (let i = 1; i < k!.abschnitte.length; i++) {
    const vornBei = (p: number): string => berechneProjektvergleich(JSON.stringify({ ...d, privatAnteil: String(p) })).raenge[0]!.vorn;
    const a = k!.abschnitte[i]!;
    assert.deepEqual([vornBei(a.ab - 1), vornBei(a.ab)], [k!.abschnitte[i - 1]!.vorn, a.vorn]);
  }
  assert.equal(k!.abschnitte.length, 2);
});

test("Projektvergleich: Unsichere Fälle brechen ab", () => {
  for (const [frage, text] of Object.entries(PROJEKT_AUSSCHLUESSE)) bricht(datei(["1000,00"], { ausschluss: { ...nein(PROJEKT_AUSSCHLUESSE), [frage]: true } }), new RegExp(text.slice(0, 20)));
  for (const frage of Object.keys(VORHANDENE_AUSSCHLUESSE)) bricht(datei(["1000,00"], { vorhandeneGmbh: { ausschluss: { ...nein(VORHANDENE_AUSSCHLUESSE), [frage]: true } } }), /Nicht unterstützt/);
  bricht(datei(["1000,00"], { startjahr: 2026 }), /2026/);
  bricht(datei(Array.from({ length: 11 }, () => "1,00")), /Höchstens 10 Jahre/);
  bricht(datei(["1000,00"], { gehalt: { jeJahr: ["0,00", "0,00"], ohneSozialversicherung: true } }), /gleich viele Jahre/);
  bricht(datei(["1000,00"], { eigeneFirma: null, tochter: null, holding: null, vorhandeneGmbh: null }), /fehlt ein Weg mit Firma/);
  bricht(datei(["1000,00"], { holding: null }), /Abschnitt „holding“/);
  bricht(datei(["1000,00"], { tochter: null }), /für keinen Weg gebraucht/);
  bricht(datei(["1000,00"], { vorhandeneGmbh: { inhaber: "meine-holding" } }), /gibtEsSchon/);
  bricht(datei(["1000,00"], { projekt: { art: "freier-beruf" } }), /keine Gewerbesteuer/);
  bricht(datei(["1000,00"], { projekt: { hebesatz: null } }), /braucht den „hebesatz“/);
  bricht(datei(["1000,00"], { person: { teileinkuenfte: true }, vorhandeneGmbh: { anteil: "24,99" } }), /unter 25 %/);
  bricht(datei(["1000,00"], { person: { abzuege: "60000,01" } }), /höher als „einkuenfte“/);
  bricht(datei(["1000,00"], { eigeneFirma: { stammkapital: "24999,99" } }), /mindestens 25\.000/);
});

test("Projektvergleich: Ein Minus in der Bilanz füllt der Gewinn zuerst, das eigene Darlehen zählt extra", () => {
  // Verlust 60.000, Stammkapital 25.000: Loch 35.000. Der Gewinn nach Steuern ist 34.912,50, alles hilft den Gläubigern.
  const gmbh = (x: Felder): string => datei(["50000,00"], { vorhandeneGmbh: { verlustInBilanz: "60000,00", fortfuehrungGeprueft: true, ...x } });
  const fremd = lauf(gmbh({}), "vorhandene-gmbh");
  assert.deepEqual([fremd.summe.glaeubigerCent, bleibt(fremd.summe), bleibt(lauf(gmbh({}), "vorhandene-gmbh", true).summe)], [3_491_250, 0, 0]);
  // 10.000 davon hat die Person geliehen: 25.000 für andere, dann 9.912,50 für sie. Das gehört ihr ganz, auch bei 50 % Anteil.
  const darlehen = (rangruecktritt: boolean): Felder => ({ anteil: "50", eigenesDarlehen: { betrag: "10000,00", rangruecktritt } });
  for (const r of [true, false]) assert.deepEqual([lauf(gmbh(darlehen(r)), "vorhandene-gmbh").summe.glaeubigerCent, bleibt(lauf(gmbh(darlehen(r)), "vorhandene-gmbh").summe)], [2_500_000, 991_250]);
  // Ohne Rangrücktritt kann sie das Geld vorher holen: 10.000 − 9.912,50 = 87,50 mehr.
  const text = (r: boolean): string => berechneProjektvergleich(gmbh(darlehen(r))).minusInBilanz.join(" ");
  assert.match(text(false), /keinen Rangrücktritt.*bis zu 87,50 €.*zählt es als Schuld mit/);
  assert.match(text(true), /nach allen anderen Schulden.*zählt es nicht mit/);
  // Füllt die GmbH das Loch auch ohne das Projekt (40.000 − 12.070), sind nur noch 7.070 offen.
  // Mit 90.000 Gewinn: 13.500 + 742,50 + 3.150 × 4,1 = 27.157,50, allein 40.000: 6.000 + 330 + 1.400 × 4,1 = 12.070. Dazu 34.912,50.
  const eigen = lauf(gmbh({ gewinneOhneProjekt: ["40000,00"] }), "vorhandene-gmbh").summe;
  assert.deepEqual([eigen.glaeubigerCent, bleibt(eigen)], [707_000, 2_784_250]);
  // Ein Verlust des Projekts zählt ganz.
  assert.equal(bleibt(lauf(datei(["-10000,00"], { vorhandeneGmbh: { verlustInBilanz: "60000,00", fortfuehrungGeprueft: true } }), "vorhandene-gmbh").summe), -1_000_000);
  bricht(gmbh({ fortfuehrungGeprueft: false }), /35\.000,00 €.*überschuldet/);
  bricht(datei(["50000,00"], { vorhandeneGmbh: { verlustInBilanz: "60000,00" } }), /fortfuehrungGeprueft/);
  // Nur ein Darlehen mit Rangrücktritt deckt die Lücke bei der Überschuldung.
  const ganz = (rangruecktritt: boolean): string => datei(["50000,00"], { vorhandeneGmbh: { verlustInBilanz: "60000,00", eigenesDarlehen: { betrag: "35000,00", rangruecktritt } } });
  assert.equal(bleibt(lauf(ganz(true), "vorhandene-gmbh").summe), 3_491_250);
  bricht(ganz(false), /fortfuehrungGeprueft/);
});

test("Projektvergleich: Verlust der Anteile spart bei der Auflösung Steuern", () => {
  // 20.000 × 60 % = 12.000. ESt auf 38.000: z = 2,0201 → 6.583,4. Gespart 10.548 − 6.583 = 3.965.
  const inhalt = datei(["-20000,00"]);
  for (const name of ["eigene-firma", "tochter", "vorhandene-gmbh"] as const) {
    const b = lauf(inhalt, name, true);
    assert.deepEqual([bleibt(lauf(inhalt, name).summe), bleibt(b.summe), b.anteilsverlust], [-2_000_000, -1_603_500, { verlustCent: 2_000_000, gespartCent: 396_500 }], name);
  }
  // Verkauf für 5.000: 15.000 Verlust × 60 % = 9.000. ESt auf 41.000: z = 2,3201 → 7.527,9. Gespart 3.021, schon in A.
  assert.equal(bleibt(lauf(datei(["-20000,00"], { projekt: { verkauf: { preis: "5000,00", ab55OderBerufsunfaehig: false } } }), "eigene-firma").summe), -1_197_900);
});

test("Projektvergleich: Betrieb neben dem Projekt, ein Freibetrag oder zwei", () => {
  const betrieb = (gewinn: string, mitProjektEinBetrieb: boolean): Felder => ({ vorhandenerBetrieb: { art: "gewerbe", hebesatz: 410, gewinn, mitProjektEinBetrieb } });
  const summe = (projekt: string, b: Teile): number[] => { const s = lauf(datei([projekt], b), "einzelunternehmen").summe; return [s.betriebssteuernCent, s.privateSteuerCent]; };
  // Zweimal 20.000, zwei Betriebe: keine Gewerbesteuer. ESt auf 70.000: 18.264 − 10.548 = 7.716.
  assert.deepEqual(summe("20000,00", betrieb("20000,00", false)), [0, 771_600]);
  // Ein Betrieb: 15.500 × 3,5 % = 542 × 410 % = 2.222,20. Angerechnet 4 × 542 = 2.168: 16.096 − 10.548 = 5.548.
  assert.deepEqual(summe("20000,00", betrieb("20000,00", true)), [222_220, 554_800]);
  // Der Betrieb macht 40.000, das Projekt 20.000 Verlust. Heute: 2.222,20 Gewerbesteuer und 10.548 − 2.168 = 8.380 ESt.
  // Ein Betrieb: keine Gewerbesteuer mehr, ESt auf 30.000 = 4.217, also 4.163 weniger.
  assert.deepEqual(summe("-20000,00", betrieb("40000,00", true)), [-222_220, -416_300]);
  // Zwei Betriebe: Gewerbesteuer bleibt. Angerechnet höchstens 4.217 × 20.000 / 40.000 = 2.109: 2.108 statt 8.380.
  assert.deepEqual(summe("-20000,00", betrieb("40000,00", false)), [0, -627_200]);
  // In der Firma ändert der andere Betrieb nichts.
  assert.equal(lauf(datei(["50000,00"], betrieb("20000,00", true)), "eigene-firma").summe.betriebssteuernCent, 1_508_750);
  bricht(datei(["1,00"], betrieb("60000,01", false)), /höher als „einkuenfte“/);
  bricht(datei(["1,00"], { ...betrieb("1,00", true), projekt: { hebesatz: 400 } }), /verschiedenem Hebesatz/);
  bricht(datei(["1,00"], { ...betrieb("1,00", true), projekt: { art: "freier-beruf", hebesatz: null } }), /freier Beruf und Gewerbe/);
  bricht(datei(["1,00"], { ...betrieb("1,00", true), projekt: { verkauf: { preis: "5000,00", ab55OderBerufsunfaehig: false } } }), /Teilbetrieb/);
});

const KASSE = { beitragssatzKranken: "17,00", mitKrankengeld: false, beitragssatzPflege: "4,00", grenzeImJahr: "76500,00", ausschuettungenZaehlen: true, einnahmenOhneProjekt: "60000,00" };
const FREI = { projekt: { art: "freier-beruf", hebesatz: null }, person: { krankenversicherung: "freiwillig" } };

test("Projektvergleich: Krankenkasse für freiwillig Versicherte, mit Grenze und Abzug", () => {
  // Bis zur Grenze fehlen 16.500: × 21 % = 3.465. ESt auf 96.535: 29.409, Soli 9.059 × 11,9 % = 1.078,02. Minus 10.548 = 19.939,02.
  const s = lauf(datei(["50000,00"], { ...FREI, krankenkasse: KASSE }), "einzelunternehmen").summe;
  assert.deepEqual([s.krankenkasseCent, s.privateSteuerCent, s.privatCent], [346_500, 1_993_902, 2_659_598]);
  // Bleibt das Geld in der Firma, kostet es keinen Beitrag.
  assert.equal(lauf(datei(["50000,00"], { ...FREI, krankenkasse: KASSE }), "eigene-firma").summe.krankenkasseCent, 0);
  // Ohne anderes Einkommen zählt der Mindestbetrag von 16.520 schon heute, auch bei Verlust.
  const ohne = (g: string): number => lauf(datei([g], { ...FREI, krankenkasse: { ...KASSE, einnahmenOhneProjekt: "0,00" } }), "einzelunternehmen").summe.krankenkasseCent;
  assert.deepEqual([ohne("-5000,00"), ohne("16520,00"), ohne("26520,00")], [0, 0, 210_000]);
  const mit = rechne(["50000,00"], { ...FREI, krankenkasse: KASSE });
  assert.match(mit.ergebnis[2]!, /geschätzt und eingerechnet/);
  assert.ok(mit.annahmen.some((a) => a.startsWith("Mindestbeitrag") && a.includes("16.520,00 €")));
  for (const krankenversicherung of ["freiwillig", "familienversichert"]) assert.match(rechne(["50000,00"], { person: { krankenversicherung } }).ergebnis[2]!, /können die Reihenfolge drehen/);
  assert.equal(rechne(["50000,00"]).ergebnis.length, 2);
  bricht(datei(["1,00"], { krankenkasse: KASSE }), /nur für freiwillig/);
  bricht(datei(["1,00"], { ...FREI, krankenkasse: { ...KASSE, grenzeImJahr: "6375,00" } }), /ein ganzes Jahr/);
  bricht(datei(["1,00"], { ...FREI, person: { ...FREI.person, zusammenveranlagung: true }, krankenkasse: { ...KASSE, ehepartnerPrivatVersichert: true } }), /auch sein Einkommen/);
});

test("Projektvergleich: Die Krankenkasse stimmt mit einem zweiten Rechenweg überein", () => {
  // In Euro und ohne den Rechenkern. Ein Jahr, freier Beruf, Einkünfte und Einnahmen für die Kasse gleich, Abzüge 0.
  const beitrag = (x: number): [number, number] => { const y = Math.min(Math.max(x, 16_520), 76_500); return [y * 0.17, y * 0.04]; };
  const mehr = (vorher: number, dazu: number, krankengeld: boolean): { beitrag: number; abzug: number } => {
    const [[k1, p1], [k0, p0]] = [beitrag(vorher + dazu), beitrag(vorher)];
    return { beitrag: k1 + p1 - k0 - p0, abzug: (k1 - k0) * (krankengeld ? 0.96 : 1) + p1 - p0 };
  };
  let faelle = 0;
  for (const basis of [0, 10_000, 30_000, 60_000, 80_000]) for (const gewinn of [-8_000, 5_000, 20_000, 45_000, 90_000, 200_000]) for (const krankengeld of [true, false]) for (const zaehlt of [true, false]) {
    const inhalt = datei([`${gewinn},00`], {
      ...FREI, privatAnteil: "100", person: { ...FREI.person, einkuenfte: `${basis},00`, abzuege: "0,00" },
      krankenkasse: { ...KASSE, mitKrankengeld: krankengeld, ausschuettungenZaehlen: zaehlt, einnahmenOhneProjekt: `${basis},00` },
    });
    const heute = mitSoli(est(basis));
    const a = mehr(basis, Math.max(gewinn, 0), krankengeld);
    const allein = gewinn - a.beitrag - (mitSoli(est(Math.max(basis + gewinn - a.abzug, 0))) - heute);
    assert.ok(Math.abs(bleibt(lauf(inhalt, "einzelunternehmen").summe) / 100 - allein) < 1, `allein ${basis} ${gewinn}`);
    if (gewinn > 0) {
      // Ausschüttung: 25 % mit Soli nach 1.000 Pauschbetrag, oder mit dem eigenen Satz, wenn es weniger ist.
      const aus = gewinn - Math.floor(gewinn * 0.15 + 1e-9) * 1.055 - Math.floor(Math.floor(gewinn / 100) * 3.5 + 1e-9) * 4.1;
      const b = mehr(basis, zaehlt ? Math.max(aus - 51, 0) : 0, krankengeld);
      const fest = mitSoli(est(Math.max(basis - b.abzug, 0))) + Math.max(aus - 1000, 0) * 0.26375;
      const tarif = mitSoli(est(Math.max(basis + Math.floor(Math.max(aus - 1000, 0)) - b.abzug, 0)));
      assert.ok(Math.abs(bleibt(lauf(inhalt, "eigene-firma").summe) / 100 - (aus - b.beitrag - (Math.min(fest, tarif) - heute))) < 1, `firma ${basis} ${gewinn}`);
    }
    faelle++;
  }
  assert.equal(faelle, 120);
});

test("Projektvergleich: Mit Krankenkasse kann ein anderer Weg vorn liegen, auch bei der Kippgrenze", () => {
  // Kein anderer Job, fünf Jahre je 60.000, nichts ausgeschüttet
  const t = { person: { einkuenfte: "0,00", abzuege: "0,00", eigenerLohn: false, krankenversicherung: "freiwillig" }, eigeneFirma: { rechtsform: "ug", stammkapital: "1000,00" }, tochter: null, holding: null, vorhandeneGmbh: null };
  const gewinne = Array.from({ length: 5 }, () => "60000,00");
  const [ohne, mit] = [rechne(gewinne, t), rechne(gewinne, { ...t, krankenkasse: { ...KASSE, einnahmenOhneProjekt: "0,00" } })];
  assert.deepEqual([ohne.raenge[0]!.vorn, mit.raenge[0]!.vorn], ["einzelunternehmen", "eigene-firma"]);
  // (60.000 − 16.520) × 21 % = 9.130,80 je Jahr
  assert.equal(weg(mit, "einzelunternehmen").summe.krankenkasseCent, 5 * 913_080);
  assert.ok(mit.kippgrenzen[0]!.abschnitte[1]!.ab < ohne.kippgrenzen[0]!.abschnitte[1]!.ab);
});

test("Projektvergleich: Auch bei einer neuen Firma ist Nachzahlen eine Annahme, die den ersten Platz drehen kann", () => {
  // 57.000 Verlust und 3 × 1.000 Kosten: 60.000, das Stammkapital deckt 25.000. Ohne Nachzahlen −25.000, das liegt vor „Selbstständig“.
  const mit = (t: Teile): Projektvergleich => rechne(["-57000,00", "0,00", "0,00"], { eigeneFirma: null, tochter: null, holding: null, vorhandeneGmbh: null, ...t });
  const eigene = mit({ eigeneFirma: { laufendeKosten: "1000,00" } });
  assert.deepEqual([weg(eigene, "eigene-firma").bleibtCent, weg(eigene, "eigene-firma").ungedecktCent, eigene.raenge[0]!.vorn], [-6_000_000, 3_500_000, "einzelunternehmen"]);
  assert.match(eigene.ergebnis.join(" "), /Achtung: Bei „Eigene GmbH“ ist gerechnet, dass du nachzahlst, was der Firma am Ende für ihre Schulden fehlt\..*Mehr dazu steht bei den Hinweisen/);
  assert.match(eigene.hinweise.join(" "), /Eigene GmbH: .*Am Ende fehlen ihr 35\.000,00 € für Schulden, so viel ist der Verlust höher als das Stammkapital\. Gerechnet ist, dass du nachzahlst\..*§ 26 GmbHG.*Zahlt niemand nach, ist dein Verlust kleiner/);
  // Sind beide Beträge gleich, steht der Verlust nur einmal da
  assert.doesNotMatch(eigene.hinweise.join(" "), /Der Verlust am Anfang ist/);
  // Unter einer neuen Holding mit 1.000 € Kosten im Jahr deckt deren Stammkapital die 3.000
  const tochter = mit({ tochter: { laufendeKosten: "1000,00" }, holding: { mehrkosten: "1000,00" } });
  assert.equal(weg(tochter, "tochter").ungedecktCent, 3_500_000);
  assert.match(tochter.hinweise.join(" "), /Am Ende fehlen Firma und Holding 35\.000,00 € für Schulden, so viel ist der Verlust höher als das Stammkapital\. Gerechnet ist, dass du oder deine Holding nachzahlt/);
  // 25.000 Verlust deckt das Kapital genau, ein Euro mehr nicht
  const verlust = (x: string): Projektvergleich => rechne([x], { tochter: null, holding: null, vorhandeneGmbh: null });
  assert.doesNotMatch([...verlust("-25000,00").ergebnis, ...verlust("-25000,00").hinweise].join(" "), /nachzahl/);
  assert.equal(weg(verlust("-25001,00"), "eigene-firma").ungedecktCent, 100);
});

test("Projektvergleich: Bei Gleichstand heißt es „genauso viel wie bei“", () => {
  // Ohne Kosten lassen die eigene GmbH und die Firma unter der Holding gleich viel übrig, solange das Geld in der Firma bleibt.
  const text = JSON.stringify(rechne(["300000,00"], { vorhandeneGmbh: null }));
  assert.match(text, /genauso viel wie bei /);
  assert.doesNotMatch(text, /genauso viel als/);
});
