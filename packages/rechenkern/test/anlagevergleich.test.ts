import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { AKTIEN_AUSSCHLUESSE, ANLAGE_AUSSCHLUESSE, type Anlageart, berechneAktienvergleich } from "../src/index.ts";
import { bricht } from "./hilfe.ts";

type Felder = Record<string, unknown>;
const { fonds: _f, auslaendischeAktien: _a, keineAktien: _k, ...gemeinsam } = AKTIEN_AUSSCHLUESSE;
const fragen = (art: Anlageart): Felder => Object.fromEntries(Object.keys(art === "aktien" ? AKTIEN_AUSSCHLUESSE : { ...gemeinsam, ...ANLAGE_AUSSCHLUESSE[art] }).map((k) => [k, false]));
const EXTRA: Record<Anlageart, Felder> = {
  aktien: {}, "auslaendische-aktien": { quellensteuer: "30", anrechenbar: "15" }, aktienfonds: { basiszins: "3" }, mischfonds: { basiszins: "3" }, bitcoin: { steuersatz: "42" },
};

/** 100.000 €, 3 % Ausschüttung, 10 % Kursanstieg, Hebesatz 400, 1.000 € Kosten, ein Jahr */
function datei(art: Anlageart, felder: Felder = {}, holding: Felder = {}, anlage: Felder = {}): string {
  const fonds = art === "aktienfonds" || art === "mischfonds";
  return JSON.stringify({
    format: "steuern-aktienvergleich/1", name: "A (erfunden)", startjahr: 2027, jahre: 1, anlage: { art, ...EXTRA[art], ...anlage }, anlagebetrag: "100000,00",
    ...(fonds || art === "bitcoin" ? {} : { hoechsteBeteiligung: "0,1" }), ...(art === "bitcoin" ? {} : { dividende: "3" }), kursentwicklung: "10",
    holding: { hebesatz: 400, laufendeKosten: "1000,00", gruendungskosten: "0,00", ...(fonds ? { davonFuerFonds: "0,00" } : {}), ...holding },
    freierPauschbetrag: "1000,00", ausschluss: fragen(art), ...felder,
  });
}
const rechne = (...x: Parameters<typeof datei>) => berechneAktienvergleich(datei(...x));

test("Deutsche Aktien: mit und ohne den Abschnitt „anlage“ dasselbe", () => {
  const ohne = JSON.parse(datei("aktien"));
  delete ohne.anlage;
  assert.deepEqual(berechneAktienvergleich(JSON.stringify(ohne)), rechne("aktien"));
});

test("Aktienfonds ohne Ausschüttung: Vorabpauschale und Verrechnung beim Verkauf", () => {
  const a = rechne("aktienfonds", { jahre: 2, dividende: "0" }, { laufendeKosten: "0,00" });
  // 100.000 × 70 % × 3 % = 2.100, zugeflossen 2028. Gewinn 21.000 − 2.100 = 18.900, zusammen wieder 21.000
  assert.deepEqual(a.verlauf.map((v) => [v.privat.vorabpauschaleCent, v.holding.vorabpauschaleCent]), [[0, 0], [210_000, 210_000]]);
  // Privat: 70 % = 14.700 − 1.000 = 13.700 × 25 % = 3.425, Soli 188,37. 121.000 − 3.613,37
  assert.deepEqual([a.privat.steuernCent, a.privat.nachVerkaufCent], [361_337, 11_738_663]);
  // Holding: 20 % = 4.200 × 14 % = 588, Soli 32,34. Gewerbesteuer: 21.000 − 8.400 = 12.600 × 3,5 % = 441 × 4 = 1.764
  const h = a.verlauf[1]!.holding;
  assert.deepEqual([h.einkommenCent, h.koerperschaftsteuerCent, h.solidaritaetszuschlagCent, h.gewerbesteuerCent], [420_000, 58_800, 3_234, 176_400]);
  // 121.000 − 2.384,34 = 118.615,66. Ausschüttung 18.615,66 − 1.000 = 17.615,66 × 25 % = 4.403,92, Soli 242,21
  assert.deepEqual([a.holding.bleibtInHoldingCent, a.holding.steuerAusschuettungCent, a.holding.privatAusgeschuettetCent], [11_861_566, 464_613, 11_396_953]);
});

test("Mischfonds: halbe Teilfreistellung, Kosten am Fonds zählen nur zum Teil", () => {
  const a = rechne("mischfonds", {}, { davonFuerFonds: "200,00" });
  // Privat: 13.000 × 85 % = 11.050 − 1.000 = 10.050 × 25 % = 2.512,50, Soli 138,18
  assert.equal(a.privat.steuernCent, 265_068);
  // Holding: (13.000 − 200) × 60 % − 800 = 6.880 × 15 % = 1.032, Soli 56,76. Gewerbesteuer: 12.800 × 80 % − 800 = 9.440 → 9.400 × 3,5 % = 329 × 4
  const h = a.verlauf[0]!.holding;
  assert.deepEqual([h.einkommenCent, h.koerperschaftsteuerCent, h.solidaritaetszuschlagCent, h.gewerbesteuerCent], [688_000, 103_200, 5_676, 131_600]);
});

test("Vorabpauschale: begrenzt auf den Zuwachs, Ausschüttung geht ab, nie unter null", () => {
  const vorab = (kursentwicklung: string, dividende: string, basiszins = "3") => rechne("aktienfonds", { jahre: 2, kursentwicklung, dividende, steuersatzVerlust: "42" }, {}, { basiszins }).verlauf[1]!.privat.vorabpauschaleCent;
  assert.equal(vorab("1", "1"), 100_000); // höchstens 1.000 + 1.000, davon 1.000 ausgeschüttet
  assert.equal(vorab("10", "1"), 110_000); // 2.100 − 1.000
  assert.deepEqual([vorab("10", "2,1"), vorab("10", "2,09"), vorab("0", "0"), vorab("-5", "1"), vorab("10", "0", "0"), vorab("10", "0", "-0,5")], [0, 1_000, 0, 0, 0, 0]);
});

test("Fehlt Geld für Steuern, kommt auf beiden Wegen gleich viel dazu", () => {
  const a = rechne("aktienfonds", { jahre: 3, dividende: "0", freierPauschbetrag: "0,00" }, { laufendeKosten: "0,00" });
  const { privat: p, holding: h } = a.verlauf[1]!;
  // Privat: 2.100 × 70 % × 25 % = 367,50, Soli 20,21. Holding: 420 × 14 % = 58, Soli 3,19, Gewerbesteuer 1.260 → 1.200 × 3,5 % = 42 × 4 = 168
  assert.deepEqual([p.steuerCent, p.nachgelegtCent, h.nachgelegtCent], [38_771, 38_771, 38_771]);
  // 121.000 − 229,19 + 387,71
  assert.deepEqual([p.wertEndeCent, h.wertEndeCent, a.eingezahltCent], [12_100_000, 12_115_852, 10_038_771]);
});

test("Fonds mit Verlust: mindert die Ausschüttung, privat zu 70 %", () => {
  const a = rechne("aktienfonds", { kursentwicklung: "-2", freierPauschbetrag: "0,00", steuersatzVerlust: "42" });
  // 3.000 − 2.000 = 1.000 × 70 % = 700 × 25 % = 175, Soli 9,62
  assert.deepEqual([a.privat.steuernCent, a.privat.verlustCent], [18_462, 0]);
  // 3.000 − 10.000 = −7.000 × 70 %
  assert.equal(rechne("aktienfonds", { kursentwicklung: "-10", steuersatzVerlust: "42" }).privat.verlustCent, 490_000);
});

test("Ausländische Aktien: Anrechnung privat auf 25 %, in der Holding nur auf die Körperschaftsteuer", () => {
  const a = rechne("auslaendische-aktien");
  const { privat: p, holding: h } = a.verlauf[0]!;
  // Privat: 12.000 × 25 % = 3.000 − 450 = 2.550, Soli 140,25. 113.000 − 900 − 2.690,25
  assert.deepEqual([p.quellensteuerCent, p.angerechnetCent, p.steuerCent, p.wertEndeCent], [90_000, 45_000, 269_025, 10_940_975]);
  // Holding: Einkommen 2.500 × 15 % = 375. Davon entfallen auf die Dividende nach Kosten 375 × 2.000 ÷ 2.500 = 300. Rest 75, Soli 4,12.
  // Gewerbesteuer 87 × 4 = 348. 113.000 − 900 − 1.000 − 75 − 4,12 − 348
  assert.deepEqual([h.angerechnetCent, h.koerperschaftsteuerCent, h.solidaritaetszuschlagCent, h.gewerbesteuerCent, h.wertEndeCent], [30_000, 7_500, 412, 34_800, 11_067_288]);
  // Unter dem Pauschbetrag gibt es keine deutsche Steuer und damit keine Anrechnung.
  assert.equal(rechne("auslaendische-aktien", { dividende: "1", kursentwicklung: "0", steuersatzVerlust: "42" }).verlauf[0]!.privat.angerechnetCent, 0);
  // Ohne Quellensteuer wie deutsche Aktien
  assert.deepEqual(rechne("auslaendische-aktien", { jahre: 5 }, {}, { quellensteuer: "0", anrechenbar: "0" }).holding, rechne("aktien", { jahre: 5 }).holding);
});

test("Ausländische Aktien in der Holding: Kosten mindern den Höchstbetrag (§ 34c Abs. 1 Satz 4 EStG)", () => {
  const jahre = (laufendeKosten: string, felder: Felder = {}) => rechne("auslaendische-aktien", { kursentwicklung: "20", ...felder }, { laufendeKosten }, { quellensteuer: "15" }).verlauf;
  // 3.000 + 5 % von 20.000 − 2.000 = 2.000 × 15 % = 300. Höchstens 300 × (3.000 − 2.000) ÷ 2.000 = 150. Rest 150, Soli 8,25
  const h = jahre("2000,00")[0]!.holding;
  assert.deepEqual([h.einkommenCent, h.angerechnetCent, h.koerperschaftsteuerCent, h.solidaritaetszuschlagCent], [200_000, 15_000, 15_000, 825]);
  // Kosten über der Dividende: 500 × 15 % = 75, nichts angerechnet
  const teuer = jahre("3500,00")[0]!.holding;
  assert.deepEqual([teuer.einkommenCent, teuer.angerechnetCent, teuer.koerperschaftsteuerCent], [50_000, 0, 7_500]);
  // Ohne Verkauf ist alles Einkommen ausländisch: 1.000 × 15 % = 150, ganz angerechnet
  const ohneVerkauf = jahre("2000,00", { jahre: 2 })[0]!.holding;
  assert.deepEqual([ohneVerkauf.angerechnetCent, ohneVerkauf.koerperschaftsteuerCent], [15_000, 0]);
  // Zurück eingelegt: 73.888,75. Dividende 2.216,66, 5 % von 14.777,75 = 738,89. 2.216,66 + 738,89 − 2.000 = 955,55 × 15 % = 143. 143 × 216,66 ÷ 955,55 = 32,42
  const e = jahre("2000,00", { herkunft: "holding" })[0]!.einlage!;
  assert.deepEqual([e.einkommenCent, e.angerechnetCent, e.koerperschaftsteuerCent], [95_555, 3_242, 11_000]);
});

test("Bitcoin: nach einem Jahr Laufzeit zu versteuern, danach frei, in der Holding immer voll", () => {
  const a = rechne("bitcoin");
  // 10.000 × 42 %. Nach dem Entwurf: 9.000 × 25 % = 2.250, Soli 123,75
  assert.deepEqual([a.privat.nachVerkaufCent, a.geplant], [10_580_000, { steuernCent: 237_375, nachVerkaufCent: 10_762_625 }]);
  // Holding: 9.000 × 15 % = 1.350, Soli 74,25, Gewerbesteuer 315 × 4 = 1.260. 109.000 − 2.684,25
  assert.equal(a.holding.bleibtInHoldingCent, 10_631_575);
  assert.ok(a.annahmen.some((x) => /Steuersatz von 42 %.*Solidaritätszuschlag/.test(x)));
  // Mit Zuschlag eingetragen: 10.000 × 44,31 %
  assert.equal(rechne("bitcoin", {}, {}, { steuersatz: "44,31" }).privat.steuernCent, 443_100);
  const b = rechne("bitcoin", { jahre: 2 }, { laufendeKosten: "0,00" });
  // Privat frei. Der Entwurf steht nur daneben: 20.000 × 25 % = 5.000, Soli 275
  assert.deepEqual([b.privat.steuernCent, b.privat.nachVerkaufCent, b.geplant], [0, 12_100_000, { steuernCent: 527_500, nachVerkaufCent: 11_572_500 }]);
  assert.ok(b.hinweise.some((h) => /nicht beschlossen.*geltendes Recht/.test(h)));
});

test("Bitcoin: Freigrenze und Haltefrist auf den Cent und auf den Tag", () => {
  const steuer = (kursentwicklung: string) => rechne("bitcoin", { anlagebetrag: "10000,00", kursentwicklung, steuersatzVerlust: "42" }, { laufendeKosten: "0,00" }).privat.steuernCent;
  assert.deepEqual([steuer("9,99"), steuer("10"), steuer("-10")], [0, 42_000, 0]);
  // Nachgelegt am 31.12.2027, verkauft am 31.12.2028: genau ein Jahr, also noch nicht frei. 5.000 × 20 % = 1.000 × 42 %
  const nachgelegt = (laufendeKosten: string) => rechne("bitcoin", { jahre: 2, kursentwicklung: "20" }, { laufendeKosten }).privat.steuernCent;
  assert.deepEqual([nachgelegt("5000,00"), nachgelegt("4999,95")], [42_000, 0]);
});

test("Geld schon in der Holding: drei Wege aus demselben Betrag", () => {
  const a = rechne("aktien", { herkunft: "holding" });
  // 99.000 × 25 % = 24.750, Soli 1.361,25
  assert.deepEqual(a.ausschuettungAmAnfang, { betragCent: 10_000_000, steuerCent: 2_611_125, bleibtCent: 7_388_875 });
  // Privat, Pauschbetrag schon verbraucht: 2.216,66 + 7.388,88 = 9.605,54 × 25 % = 2.401,39, Soli 132,07
  assert.deepEqual([a.privat.steuernCent, a.privat.nachVerkaufCent], [253_346, 8_096_083]);
  // Holding: 111.256,38 sind ganz Gewinn. 110.256,38 × 25 % = 27.564,10, Soli 1.516,02
  assert.deepEqual([a.holding.bleibtInHoldingCent, a.holding.einlagenrueckzahlungCent, a.holding.privatAusgeschuettetCent], [11_125_638, 0, 8_217_626]);
  // Zurück eingelegt: 2.216,66 + 369,44 − 1.000 = 1.586,10. KSt 237, Soli 13,03, Gewerbesteuer 52 × 4 = 208. 82.036,26, davon 73.888,75 Einlage
  assert.deepEqual([a.einlage?.bleibtInHoldingCent, a.einlage?.einlagenrueckzahlungCent, a.einlage?.privatAusgeschuettetCent], [8_203_626, 7_388_875, 8_015_111]);
  assert.equal(a.eingezahltCent, 0);
  // Fällt der Kurs, ist die Einlage zum Teil weg. Die Holding besteht aber weiter, deshalb zählt der Verlust noch nicht
  const verlust = rechne("aktien", { herkunft: "holding", kursentwicklung: "-10" });
  // 73.888,75 × 90 % = 66.499,88. Einkommen 2.216,66 − 1.000 = 1.216,66: KSt 182, Soli 10,01, Gewerbesteuer 42 × 4 = 168 → 67.356,53
  assert.deepEqual([verlust.holding.anteilsverlust, verlust.einlage?.privatAusgeschuettetCent, verlust.einlage?.anteilsverlust], [null, 6_735_653, { verlustCent: 653_222, gespartCent: 0 }]);
  assert.ok(verlust.hinweise.some((h) => /besteht sie weiter/.test(h)));
  bricht(() => rechne("aktien", { herkunft: "holding" }, { gruendungskosten: "1,00" }), /gibt es sie schon/);
});

test("Gewürfelt: kein Absturz, auf allen Wegen gleich viel eigenes Geld, Anrechnung nie zu hoch", () => {
  let z = 147;
  const w = (bis: number): number => (z = (z * 48_271) % 2_147_483_647) % bis;
  const komma = (hundertstel: number): string => `${Math.trunc(hundertstel / 100)},${String(hundertstel % 100).padStart(2, "0")}`;
  for (let i = 0; i < 1_000; i++) {
    const art = (["auslaendische-aktien", "aktienfonds", "mischfonds", "bitcoin"] as const)[i % 4]!;
    const fonds = art === "aktienfonds" || art === "mischfonds";
    const anrechenbar = w(1_501);
    const ausHolding = w(2) === 0;
    const betrag = 5_000_000 + w(20_000_000);
    const eingaben: Parameters<typeof datei> = [art, {
      jahre: 1 + w(40), anlagebetrag: komma(betrag), kursentwicklung: (w(4) ? "" : "-") + komma(1 + w(900)), freierPauschbetrag: komma(w(100_001)), steuersatzVerlust: "42", herkunft: ausHolding ? "holding" : "privat",
      ...(art === "bitcoin" ? {} : { dividende: komma(w(700)) }),
    }, { laufendeKosten: komma(20_000 + w(200_000)), ...(fonds ? { davonFuerFonds: komma(w(20_000)) } : {}) },
    art === "auslaendische-aktien" ? { quellensteuer: komma(anrechenbar + w(1_500)), anrechenbar: komma(anrechenbar) } : fonds ? { basiszins: komma(w(600)) } : {}];
    const a = rechne(...eingaben);
    const nachgelegt = a.verlauf.reduce((s, v) => s + v.privat.nachgelegtCent, 0);
    for (const v of a.verlauf) {
      for (const weg of [v.privat, v.holding, ...(v.einlage ? [v.einlage] : [])]) {
        assert.equal(weg.nachgelegtCent, v.privat.nachgelegtCent, `Fall ${i}`);
        assert.ok((weg.angerechnetCent ?? 0) <= (weg.quellensteuerCent ?? 0), `Fall ${i}`);
      }
      assert.ok(v.privat.steuerCent >= 0 && v.holding.koerperschaftsteuerCent >= 0, `Fall ${i}`);
    }
    assert.equal(a.eingezahltCent, nachgelegt + (ausHolding ? 0 : betrag), `Fall ${i}`);
    assert.equal(a.einlage !== undefined, ausHolding);
    assert.equal(a.geplant !== undefined, art === "bitcoin");
  }
});

test("Abbrüche je Anlage", () => {
  for (const art of ["auslaendische-aktien", "aktienfonds", "mischfonds", "bitcoin"] as const) {
    for (const [frage, text] of Object.entries({ ...gemeinsam, ...ANLAGE_AUSSCHLUESSE[art] })) bricht(() => rechne(art, { ausschluss: { ...fragen(art), [frage]: true } }), new RegExp(text.slice(0, 20).replace(/[()]/g, "\\$&")));
    bricht(() => rechne(art, { ausschluss: { ...fragen(art), fonds: false } }), /fonds/);
  }
  bricht(() => rechne("aktienfonds", { ausschluss: {} }), /besondererFonds/);
  bricht(() => rechne("aktienfonds", { hoechsteBeteiligung: "0,1" }), /nur bei Aktien/);
  bricht(() => rechne("aktienfonds", {}, { davonFuerFonds: "1000,01" }), /Teil von/);
  bricht(() => rechne("aktienfonds", {}, { davonFuerFonds: undefined }), /davonFuerFonds/);
  bricht(() => rechne("aktienfonds", {}, {}, { basiszins: undefined }), /basiszins/);
  bricht(() => rechne("bitcoin", { dividende: "1" }), /gibt es bei Bitcoin nicht/);
  bricht(() => rechne("bitcoin", {}, {}, { steuersatz: undefined }), /steuersatz/);
  bricht(() => rechne("auslaendische-aktien", { hoechsteBeteiligung: "1" }), /§ 17/);
  bricht(() => rechne("auslaendische-aktien", {}, {}, { anrechenbar: "15,01" }), /höher als 15 %/);
  bricht(() => rechne("auslaendische-aktien", {}, {}, { quellensteuer: "10" }), /höher als „quellensteuer“/);
  bricht(() => rechne("aktien", { anlage: { art: "gold" } }), /art/);
  bricht(() => rechne("aktien", { herkunft: "bank" }), /herkunft/);
});

test("Beispiele: Bitcoin von Hand gerechnet", () => {
  const a = berechneAktienvergleich(readFileSync(join(resolve(import.meta.dirname, "../../.."), "beispiel/aktienvergleich-bitcoin-2027.json"), "utf8"));
  // Privat: (50.000 × 1,1 + 1.500) × 1,1 + 1.500 = 63.650, × 1,1 = 70.015. Die 150 € Gewinn aus dem letzten Nachlegen liegen unter der Freigrenze.
  assert.deepEqual([a.privat.nachVerkaufCent, a.privat.steuernCent, a.eingezahltCent], [7_001_500, 0, 5_300_000]);
  // Holding: 48.500 → 53.350 → 58.685 → 64.553,50. Gewinn 16.053,50 − 1.500 − 3.000 alte Verluste = 11.553,50.
  // 13 % = 1.501, Soli 82,55, Gewerbesteuer 11.500 × 3,5 % = 402 × 410 % = 1.648,20
  assert.equal(a.holding.steuernCent, 323_175);
  assert.equal(a.holding.bleibtInHoldingCent, 5_982_175);
});

test("Bitcoin: Gewinn über 1 Million € mit alten Verlusten, 2028 mit 60 %", () => {
  const a = rechne("bitcoin", { jahre: 2, anlagebetrag: "5000000,00", kursentwicklung: "20" });
  const h = a.verlauf[1]!.holding;
  // 2027: 1.000 € Kosten sind der Verlust. 2028: 7.200.000 − 5.000.000 − 1.000 = 2.199.000, der Abzug von 1.000 liegt unter der Grenze
  // 2.198.000 × 14 % = 307.720, Soli 16.924,60. Gewerbesteuer 2.198.000 × 3,5 % = 76.930 × 400 % = 307.720
  assert.deepEqual([h.einkommenCent, h.koerperschaftsteuerCent, h.solidaritaetszuschlagCent, h.gewerbesteuerCent], [219_900_000, 30_772_000, 1_692_460, 30_772_000]);
});
