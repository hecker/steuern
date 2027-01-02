import assert from "node:assert/strict";
import { test } from "node:test";
import { IMMOBILIEN_AUSSCHLUESSE, KUERZUNG_FRAGEN, type Immobilienvergleich, berechneImmobilienvergleich } from "../src/index.ts";
import { euro, pruefeKippgrenze, vorn } from "./kippgrenze-zweitrechnung.ts";

type Felder = Record<string, unknown>;
const nein = (fragen: object): Record<string, boolean> => Object.fromEntries(Object.keys(fragen).map((k) => [k, false]));
const ausschluss = nein(IMMOBILIEN_AUSSCHLUESSE);
const kuerzung = nein(KUERZUNG_FRAGEN);
const grund = {
  format: "steuern-immobilienvergleich/1", name: "W (erfunden)", startjahr: 2027, jahre: 1,
  kauf: { kaufpreis: "200000,00", vertrag: "2026-11-17", nebenkosten: "10000,00", grunderwerbsteuersatz: "5", gebaeudeanteil: "75", fertigstellungsjahr: 1995 },
  kredit: { betrag: "100000,00", tilgung: "2", zinssatzPrivat: "4", zinssatzFirma: "5" },
  miete: { imErstenJahr: "12000,00", entwicklung: "0" },
  kosten: { imErstenJahr: "2000,00", davonGrundsteuer: "300,00", entwicklung: "0" },
  verkauf: { vertrag: "2027-12-01", wertentwicklung: "20", kosten: "5", uebergangZumJahresende: true },
  privat: { steuersatz: "40", steuersatzVerkauf: "45", steuersatzAusschuettung: "40", solidaritaetszuschlag: false, verlusteVerrechenbar: true, freierPauschbetrag: "0,00" },
  holdingAmEnde: "aufgeloest",
  holding: { hebesatz: 400, kuerzung: { ...kuerzung, andereTaetigkeit: true }, laufendeKosten: "1000,00", gruendungskosten: "0,00" },
  eigeneGmbh: { hebesatz: 400, kuerzung, laufendeKosten: "1000,00", gruendungskosten: "2000,00", holding: { laufendeKosten: "500,00", gruendungskosten: "0,00" } },
  grundbesitzwert: null, eigennutzung: null, ausschluss,
};
/** Abschnitte werden ergänzt, alles andere ersetzt */
const datei = (felder: Felder = {}): string => JSON.stringify({
  ...grund,
  ...Object.fromEntries(Object.entries(felder).map(([k, v]) => {
    const alt = (grund as Felder)[k];
    return [k, alt !== null && typeof alt === "object" && v !== null && typeof v === "object" ? { ...alt, ...v } : v];
  })),
});
const rechne = (felder: Felder = {}): Immobilienvergleich => berechneImmobilienvergleich(datei(felder));
const bricht = (felder: Felder, muster: RegExp): void => assert.throws(() => rechne(felder), (f: Error) => muster.test(f.message) || assert.fail(f.message));

test("Immobilienvergleich: Kauf und privater Verkauf innerhalb von zehn Jahren", () => {
  const v = rechne();
  // 200.000 + 10.000 + 5 % von 200.000 = 220.000. Gebäude 75 % = 165.000, davon 2 % = 3.300
  assert.deepEqual([v.kauf.grunderwerbsteuerCent, v.kauf.anschaffungskostenCent, v.kauf.gebaeudeCent, v.verlauf[0]!.abschreibungCent, v.kauf.eigenesGeldCent], [1_000_000, 22_000_000, 16_500_000, 330_000, 12_000_000]);
  // 12.000 − 2.000 − 4.000 Zinsen − 3.300 = 2.700 × 40 % = 1.080
  assert.deepEqual([v.verlauf[0]!.privat.ueberschussCent, v.privat.steuernLaufendCent], [270_000, 108_000]);
  // Verkauf 240.000 − 12.000 − (220.000 − 3.300) = 11.300 × 45 % = 5.085
  assert.deepEqual([v.privat.verkaufsgewinnCent, v.privat.verkaufSteuerpflichtig, v.privat.steuerVerkaufCent], [1_130_000, true, 508_500]);
  // 12.000 − 2.000 − 4.000 − 2.000 Tilgung − 1.080 = 2.920. Dazu 240.000 − 12.000 − 98.000 − 5.085 = 124.915
  assert.deepEqual([v.privat.amEndePrivatCent, v.privat.eingezahltCent, v.privat.plusCent], [12_783_500, 12_000_000, 783_500]);
});

test("Immobilienvergleich: Holding ohne erweiterte Kürzung", () => {
  const h = rechne().holding;
  const j = rechne().verlauf[0]!.holding;
  // 12.000 − 2.000 − 1.000 − 5.000 Zinsen − 3.300 + 11.300 Verkauf = 12.000. KSt 15 % = 1.800, Soli 99
  // Gewerbeertrag 12.000 − 300 Grundsteuer = 11.700 × 3,5 % = 409,50 → 409 × 400 % = 1.636
  assert.deepEqual([j.einkommenCent, j.koerperschaftsteuerCent, j.solidaritaetszuschlagCent, j.gewerbesteuerCent], [1_200_000, 180_000, 9_900, 163_600]);
  // 12.000 − 2.000 − 1.000 − 5.000 − 2.000 − 3.535 = −1.535. Dazu 240.000 − 12.000 − 98.000 = 130.000 → 128.465
  // Ausschüttung 8.465 × 25 % = 2.116,25, Soli 116,39. 128.465 − 2.232,64 = 126.232,36
  assert.deepEqual([h.kuerzung, h.bleibtInFirmaCent, h.ausschuettungCent, h.steuerAusschuettungCent, h.amEndePrivatCent, h.plusCent], ["keine", 12_846_500, 846_500, 223_264, 12_623_236, 623_236]);
});

test("Immobilienvergleich: eigene GmbH mit erweiterter Kürzung, Ausschüttung über die Holding", () => {
  const g = rechne().eigeneGmbh;
  // Ohne Gewerbesteuer: 2.000 − 1.899 + 130.000 = 130.101. Gewinn 130.101 − 122.000 = 8.101, davon 5 % = 405,05.
  // Die Kosten der Holding von 500 sind höher, also keine Steuer der Holding. Eingezahlt 122.000 + 500
  assert.deepEqual([g.kuerzung, g.steuernVerkaufsjahrCent, g.steuerHoldingCent, g.bleibtInFirmaCent, g.eingezahltCent, g.firmenkostenCent], ["immer", 189_900, 0, 13_010_100, 12_250_000, 350_000]);
  // 7.601 × 25 % = 1.900,25, Soli 104,51. 130.101 − 2.004,76 = 128.096,24
  assert.deepEqual([g.steuerAusschuettungCent, g.amEndePrivatCent, g.plusCent], [200_476, 12_809_624, 559_624]);
  // Ohne Kürzung im Verkaufsjahr 1.636 weniger: 128.465. 5.965 × 25 % = 1.491,25, Soli 82,01. → 126.891,74
  // Auf Antrag: 5.965 × 60 % = 3.579 × 40 % = 1.431,60 → 127.033,40
  for (const fall of ["ohne-verkaufsjahr", "keine"] as const) assert.deepEqual(g.jeKuerzung[fall], { gewerbesteuerCent: 163_600, bleibtInFirmaCent: 12_846_500, amEndePrivatCent: 12_689_174, amEndePrivatTeileinkuenfteCent: 12_703_340, anteilsverlust: null });
});

test("Immobilienvergleich: 5 % der Ausschüttung sind in der Holding steuerpflichtig, mit dem Satz des nächsten Jahres", () => {
  const g = rechne({ eigeneGmbh: { holding: { laufendeKosten: "0,00", gruendungskosten: "0,00" } } }).eigeneGmbh;
  // 405,05 × 14 % (2028) = 56,70 → 56, Soli 3,08. Gewerbesteuer 400 × 3,5 % = 14 × 400 % = 56
  assert.equal(g.steuerHoldingCent, 5_600 + 308 + 5_600);
});

test("Immobilienvergleich: Übergang vor dem Jahresende kostet die Kürzung nur im Verkaufsjahr", () => {
  const ohne = { kredit: { betrag: "0,00" }, jahre: 2, verkauf: { vertrag: "2028-06-01", wertentwicklung: "0", kosten: "0", uebergangZumJahresende: false } };
  const g = rechne(ohne).eigeneGmbh;
  assert.equal(g.kuerzung, "ohne-verkaufsjahr");
  // 2027: 12.000 − 2.000 − 1.000 − 3.300 = 5.700 × 15 % = 855, Soli 47,02. Keine Gewerbesteuer
  assert.equal(g.steuernLaufendCent, 85_500 + 4_702);
  // 2028: 5.700 + 200.000 − (220.000 − 6.600) = −7.700, keine Steuer
  assert.equal(g.steuernVerkaufsjahrCent, 0);
  // Ohne Kürzung 2027: 5.700 − 300 = 5.400 × 3,5 % = 189 × 400 % = 756
  assert.deepEqual([g.jeKuerzung.keine.gewerbesteuerCent, g.jeKuerzung["ohne-verkaufsjahr"].gewerbesteuerCent, g.jeKuerzung.immer.gewerbesteuerCent], [75_600, 0, 0]);
});

test("Immobilienvergleich: Verluste der Firma gehen ins nächste Jahr, privat sparen sie sofort", () => {
  const v = rechne({ jahre: 2, miete: { imErstenJahr: "6000,00" }, verkauf: { vertrag: "2028-12-01", wertentwicklung: "10", kosten: "0" } });
  // Privat 2027: 6.000 − 2.000 − 4.000 − 3.300 = −3.300 × 40 % = 1.320 Ersparnis. Geld: −2.000 Tilgung + 1.320 = −680
  assert.deepEqual([v.verlauf[0]!.privat.steuerCent, v.verlauf[0]!.privat.nachgelegtCent], [-132_000, 68_000]);
  const [erstes, zweites] = v.verlauf.map((j) => j.holding);
  // Firma 2027: 6.000 − 2.000 − 1.000 − 5.000 − 3.300 = −5.300. Geld: −2.000 − 2.000 Tilgung = −4.000
  assert.deepEqual([erstes!.einkommenCent, erstes!.koerperschaftsteuerCent, erstes!.nachgelegtCent], [-530_000, 0, 400_000]);
  // 2028: Zinsen 98.000 × 5 % = 4.900, −5.200. Verkauf 242.000 − 213.400 = 28.600. Zusammen 23.400 − 5.300 = 18.100
  // KSt 14 % = 2.534, Soli 139,37. Gewerbeertrag 23.400 − 300 − 5.600 = 17.500 × 3,5 % = 612,50 → 612 × 400 % = 2.448
  assert.deepEqual([zweites!.zinsenCent, zweites!.tilgungCent, zweites!.einkommenCent], [490_000, 210_000, 2_340_000]);
  assert.deepEqual([zweites!.koerperschaftsteuerCent, zweites!.solidaritaetszuschlagCent, zweites!.gewerbesteuerCent], [253_400, 13_937, 244_800]);
});

test("Immobilienvergleich: ein Viertel der Zinsen über 200.000 € zählt für die Gewerbesteuer", () => {
  const v = rechne({
    kauf: { kaufpreis: "10000000,00", nebenkosten: "0,00" }, kredit: { betrag: "9000000,00" }, miete: { imErstenJahr: "1000000,00" },
    kosten: { imErstenJahr: "0,00", davonGrundsteuer: "0,00" }, verkauf: { wertentwicklung: "0", kosten: "0" },
  });
  // 10.500.000, Gebäude 7.875.000, Abschreibung 157.500. Verkauf 10.000.000 − 10.342.500 = −342.500
  // 1.000.000 − 1.000 − 450.000 − 157.500 − 342.500 = 49.000. Dazu (450.000 − 200.000) ÷ 4 = 62.500 → 111.500 × 3,5 % = 3.902 × 400 %
  assert.deepEqual([v.verlauf[0]!.holding.einkommenCent, v.verlauf[0]!.holding.gewerbesteuerCent], [4_900_000, 1_560_800]);
});

test("Immobilienvergleich: zehn Jahre zählen von Vertrag zu Vertrag", () => {
  const mit = (kauf: string, verkauf: string) => rechne({ jahre: 10, kauf: { vertrag: kauf }, verkauf: { vertrag: verkauf, wertentwicklung: "2" } }).privat;
  // 17.11.2036 ist ein Montag: am letzten Tag noch steuerpflichtig, am Tag danach frei
  assert.equal(mit("2026-11-17", "2036-11-17").verkaufSteuerpflichtig, true);
  assert.deepEqual([mit("2026-11-17", "2036-11-18").verkaufSteuerpflichtig, mit("2026-11-17", "2036-11-18").steuerVerkaufCent], [false, 0]);
  // 16.11.2036 ist ein Sonntag: Ob der Montag noch dazugehört, ist offen
  assert.equal(mit("2026-11-16", "2036-11-16").verkaufSteuerpflichtig, true);
  assert.throws(() => mit("2026-11-16", "2036-11-17"), /16\.11\.2036.*18\.11\.2036/s);
  assert.equal(mit("2026-11-16", "2036-11-18").verkaufSteuerpflichtig, false);
  // 25.12.2036 ist Donnerstag, dann Feiertag und Wochenende: sicher ab Dienstag, 30.12.
  assert.throws(() => mit("2026-12-25", "2036-12-29"), /30\.12\.2036/);
  assert.equal(mit("2026-12-25", "2036-12-30").steuerfreiAb, "2036-12-30");
  // 31.10.2036 ist Freitag und nur in manchen Ländern Feiertag, der 01.11. ein Samstag
  assert.throws(() => mit("2026-10-31", "2036-11-03"), /04\.11\.2036/);
  assert.equal(mit("2026-10-31", "2036-11-04").verkaufSteuerpflichtig, false);
});

test("Immobilienvergleich: Freigrenze von 1.000 € beim privaten Verkauf", () => {
  // 217.700 − 216.700 = 1.000,00: nicht weniger als 1.000, also alles steuerpflichtig, 45 % = 450
  const verkauf = { wertentwicklung: "8,85", kosten: "0" };
  assert.deepEqual([rechne({ verkauf }).privat.verkaufsgewinnCent, rechne({ verkauf }).privat.steuerVerkaufCent], [100_000, 45_000]);
  // Ein Cent mehr Nebenkosten: 999,99 bleiben frei
  const knapp = rechne({ verkauf, kauf: { nebenkosten: "10000,01" } }).privat;
  assert.deepEqual([knapp.verkaufsgewinnCent, knapp.steuerVerkaufCent], [99_999, 0]);
  // Ein Verlust bringt keine Erstattung
  const verlust = rechne({ verkauf: { wertentwicklung: "0" } }).privat;
  assert.deepEqual([verlust.verkaufsgewinnCent < 0, verlust.steuerVerkaufCent], [true, 0]);
});

test("Immobilienvergleich: Solidaritätszuschlag privat", () => {
  const v = rechne({ privat: { solidaritaetszuschlag: true } });
  // 1.080 × 5,5 % = 59,40 und 5.085 × 5,5 % = 279,675 → 279,67
  assert.deepEqual([v.privat.steuernLaufendCent, v.privat.steuerVerkaufCent], [113_940, 536_467]);
});

test("Immobilienvergleich: Abschreibung nach Baujahr und nie mehr als das Gebäude", () => {
  const satz = (fertigstellungsjahr: number) => rechne({ kauf: { fertigstellungsjahr } }).kauf.abschreibungssatz;
  assert.deepEqual([1924, 1925, 2022, 2023].map(satz), [2.5, 2, 2, 3]);
  // 3 % von 165.000 = 4.950. 33 Jahre = 163.350, im 34. Jahr nur noch 1.650, danach nichts. Übrig bleibt der Boden mit 55.000
  const v = rechne({ jahre: 40, kauf: { fertigstellungsjahr: 2024 }, verkauf: { vertrag: "2066-12-01", wertentwicklung: "0" } });
  assert.deepEqual([32, 33, 34].map((i) => v.verlauf[i]!.abschreibungCent), [495_000, 165_000, 0]);
  assert.equal(v.verkauf.buchwertCent, 5_500_000);
  // Rate 6.000 bei 100.000 zu 4 %: Der Kredit ist vor dem Ende abbezahlt
  assert.deepEqual([v.verlauf.at(-1)!.privat.zinsenCent, v.verlauf.reduce((s, j) => s + j.privat.tilgungCent, 0)], [0, 10_000_000]);
});

test("Immobilienvergleich: Körperschaftsteuer sinkt ab 2028 und bleibt ab 2032 bei 10 %", () => {
  assert.deepEqual(rechne({ jahre: 7, verkauf: { vertrag: "2033-12-01" } }).verlauf.map((j) => j.koerperschaftsteuersatz), [15, 14, 13, 12, 11, 10, 10]);
});

test("Immobilienvergleich: Ausschüttung auf Antrag mit 60 % und eigenem Steuersatz", () => {
  // Holding: 8.465 × 60 % = 5.079 × 40 % = 2.031,60. 128.465 − 2.031,60 = 126.433,40, minus 120.000
  assert.deepEqual(rechne().holding.teileinkuenfte, { steuerCent: 203_160, amEndePrivatCent: 12_643_340, plusCent: 643_340 });
  // GmbH: 7.601 × 60 % = 4.560,60 × 40 % = 1.824,24. 130.101 − 1.824,24 = 128.276,76, minus 122.500
  assert.deepEqual(rechne().eigeneGmbh.teileinkuenfte, { steuerCent: 182_424, amEndePrivatCent: 12_827_676, plusCent: 577_676 });
  // Mit Solidaritätszuschlag: 2.031,60 × 5,5 % = 111,738 → 111,73
  assert.equal(rechne({ privat: { solidaritaetszuschlag: true } }).holding.teileinkuenfte.steuerCent, 214_333);
  // Der Pauschbetrag hilft nur ohne Antrag: 7.465 × 25 % = 1.866,25, Soli 102,64
  const frei = rechne({ privat: { freierPauschbetrag: "1000,00" } }).holding;
  assert.deepEqual([frei.steuerAusschuettungCent, frei.teileinkuenfte.steuerCent], [196_889, 203_160]);
});

test("Immobilienvergleich: ein Verlust mit der Firma spart Steuern auf andere Einkünfte (§ 17 Abs. 4, § 3c Abs. 2 EStG)", () => {
  const verkauf = { wertentwicklung: "0" };
  const v = rechne({ verkauf });
  // Holding: 12.000 − 2.000 − 1.000 − 5.000 − 2.000 Tilgung = 2.000. Verkauf 200.000 − 10.000 − 98.000 = 92.000. Eingezahlt 120.000, Verlust 26.000
  // 26.000 × 60 % = 15.600 × 40 % = 6.240. 94.000 + 6.240 = 100.240, minus 120.000
  assert.deepEqual([v.holding.bleibtInFirmaCent, v.holding.anteilsverlust], [9_400_000, { verlustCent: 2_600_000, gespartCent: 624_000 }]);
  assert.deepEqual([v.holding.steuerAusschuettungCent, v.holding.amEndePrivatCent, v.holding.plusCent], [0, 10_024_000, -1_976_000]);
  // Mit Antrag dasselbe, denn es gibt keine Ausschüttung
  assert.deepEqual(v.holding.teileinkuenfte, { steuerCent: 0, amEndePrivatCent: 10_024_000, plusCent: -1_976_000 });
  for (const fall of ["immer", "keine"] as const) assert.deepEqual([v.holding.jeKuerzung[fall].amEndePrivatCent, v.holding.jeKuerzung[fall].amEndePrivatTeileinkuenfteCent], [10_024_000, 10_024_000]);
  // GmbH unter der Holding: Die Holding spart nichts (§ 8b Abs. 3 Satz 3 KStG). Die Person verliert 122.500 − 94.000 = 28.500 × 60 % × 40 % = 6.840
  assert.deepEqual([v.eigeneGmbh.steuerHoldingCent, v.eigeneGmbh.anteilsverlust?.gespartCent, v.eigeneGmbh.amEndePrivatCent, v.eigeneGmbh.plusCent], [0, 684_000, 10_084_000, -2_166_000]);
  assert.ok(v.hinweise.some((h) => /Holding 26\.000,00 €, Eigene GmbH unter der Holding 28\.500,00 €.*eingerechnet: Holding 6\.240,00 €/.test(h)));
  assert.ok(v.quellen.some((q) => q.url.endsWith("/estg/__3c.html")));
  // Mit Solidaritätszuschlag: 6.240 × 5,5 % = 343,20
  assert.equal(rechne({ verkauf, privat: { solidaritaetszuschlag: true } }).holding.anteilsverlust?.gespartCent, 658_320);
  // Ohne andere Einkünfte fehlt die Ersparnis, und das steht da
  const ohne = rechne({ verkauf, privat: { verlusteVerrechenbar: false } });
  assert.deepEqual([ohne.holding.anteilsverlust, ohne.holding.plusCent], [{ verlustCent: 2_600_000, gespartCent: 0 }, -2_600_000]);
  assert.ok(ohne.hinweise.some((h) => /nicht eingerechnet, weil „verlusteVerrechenbar“ false ist/.test(h)));
});

test("Immobilienvergleich: Bleibt die Holding bestehen, spart ein Verlust mit ihr keine Steuern", () => {
  const verkauf = { wertentwicklung: "0" };
  const v = rechne({ verkauf, holdingAmEnde: "bleibt" });
  // Wie oben, aber ohne 6.240 und 6.840: 94.000 − 120.000 und 94.000 − 122.500
  assert.deepEqual([v.holding.anteilsverlust, v.holding.amEndePrivatCent, v.holding.plusCent], [{ verlustCent: 2_600_000, gespartCent: 0 }, 9_400_000, -2_600_000]);
  assert.deepEqual([v.eigeneGmbh.anteilsverlust, v.eigeneGmbh.teileinkuenfte.amEndePrivatCent, v.eigeneGmbh.plusCent], [{ verlustCent: 2_850_000, gespartCent: 0 }, 9_400_000, -2_850_000]);
  assert.ok(v.hinweise.some((h) => /bleibt bestehen, wie angegeben.*keine Ersparnis.*§ 8b/.test(h)));
  // Der private Verlust aus der Vermietung hängt nicht daran: −3.300 × 40 % = 1.320 Ersparnis in beiden Fällen
  for (const holdingAmEnde of ["bleibt", "aufgeloest"]) assert.equal(rechne({ verkauf, holdingAmEnde, miete: { imErstenJahr: "6000,00" } }).privat.steuernLaufendCent, -132_000);
  // Ohne Angabe wird gefragt, aber nur bei einem Verlust
  bricht({ verkauf, holdingAmEnde: undefined }, /26\.000,00 € Verlust.*holdingAmEnde.*aufgeloest.*bleibt/);
  bricht({ holdingAmEnde: "vielleicht" }, /holdingAmEnde/);
  assert.deepEqual(rechne({ holdingAmEnde: undefined }), rechne({ holdingAmEnde: "bleibt" }));
});

test("Immobilienvergleich: Die GmbH macht Gewinn, mit den Kosten der Holding bleibt trotzdem ein Verlust", () => {
  const g = rechne({ eigeneGmbh: { holding: { laufendeKosten: "9000,00", gruendungskosten: "0,00" } } }).eigeneGmbh;
  // GmbH 130.101, eingezahlt 122.000 + 9.000 = 131.000. 899 × 60 % = 539,40 × 40 % = 215,76
  assert.deepEqual([g.bleibtInFirmaCent, g.ausschuettungCent, g.anteilsverlust?.gespartCent, g.amEndePrivatCent], [13_010_100, 0, 21_576, 13_031_676]);
  // Nur ohne Kürzung ein Verlust: mit Kosten der Holding von 7.000 sind 130.101 mehr als 129.000, 128.465 aber 535 weniger. 535 × 60 % × 40 % = 128,40
  const halb = rechne({ eigeneGmbh: { holding: { laufendeKosten: "7000,00", gruendungskosten: "0,00" } } });
  assert.deepEqual([halb.eigeneGmbh.anteilsverlust, halb.eigeneGmbh.jeKuerzung.keine.amEndePrivatCent], [null, 12_859_340]);
  assert.ok(halb.hinweise.some((h) => /In der Tabelle zur Gewerbesteuer.*eingerechnet/.test(h)));
  // Ohne Verlust steht nichts davon da
  const v = rechne();
  assert.deepEqual([v.holding.anteilsverlust, v.eigeneGmbh.anteilsverlust, v.hinweise.some((h) => /Verlust mit der Firma/.test(h)), v.quellen.some((q) => /3c/.test(q.url))], [null, null, false, false]);
});

test("Immobilienvergleich: der Hinweis sagt, ob der Antrag mit dem eigenen Satz hilft", () => {
  const hinweis = (steuersatzAusschuettung: string, mehr: Felder = {}) => rechne({ privat: { steuersatzAusschuettung, ...mehr } }).hinweise.find((h) => /Teileinkünfteverfahren/.test(h))!;
  // Ohne Antrag 26,375 %. Auf Antrag ohne Soli 60 % von 43,95 % = 26,37 % und von 43,96 % = 26,376 %
  assert.match(hinweis("43,95"), /43,95 % ist die Steuer mit Antrag niedriger.*Reihenfolge/);
  assert.match(hinweis("43,96"), /43,96 % ist die Steuer mit Antrag höher/);
  // Mit Soli auf beiden Seiten liegt die Grenze bei 25 % ÷ 60 % = 41,67 %
  assert.match(hinweis("41,66", { solidaritaetszuschlag: true }), /niedriger/);
  assert.match(hinweis("41,67", { solidaritaetszuschlag: true }), /höher/);
});

test("Immobilienvergleich: Anteile, zehn Jahre und die Vereinigung in einer Hand ohne Frist", () => {
  const faelle = rechne({ grundbesitzwert: "280000,00" }).uebertragungen;
  // 280.000 × 5 % = 14.000, in beiden Fällen
  const neue = faelle.find((u) => /innerhalb von 10 Jahren auf neue Gesellschafter/.test(u.fall))!;
  const hand = faelle.find((u) => /kommt auf mindestens 90 %.*egal über wie viele Jahre/.test(u.fall))!;
  assert.deepEqual([neue.grunderwerbsteuerCent, hand.grunderwerbsteuerCent], [1_400_000, 1_400_000]);
});

test("Immobilienvergleich: spätere Übertragungen und Grunderwerbsteuer", () => {
  const steuer = (v: Immobilienvergleich) => v.uebertragungen.map((u) => u.grunderwerbsteuerCent);
  // Verkauf zum angenommenen Wert von 240.000 × 5 % = 12.000. Ohne amtlichen Wert bleibt der Rest offen
  assert.deepEqual(steuer(rechne()), [1_200_000, null, null, null, 0]);
  // 190.010 × 5 % = 9.500,50, abgerundet auf volle Euro
  assert.deepEqual(steuer(rechne({ grundbesitzwert: "190010,00" })), [1_200_000, 950_000, 950_000, 950_000, 0]);
});

test("Immobilienvergleich: Wohnung der Firma selbst nutzen", () => {
  const eigennutzung = { angemesseneMiete: "18000,00", gezahlteMiete: "12000,00" };
  // 6.000: KSt 900, Soli 49,50, Gewerbesteuer 210 × 400 % = 840. Privat 1.500 + 82,50
  const e = rechne({ eigennutzung }).eigennutzung!;
  assert.deepEqual([e.verdeckteAusschuettungCent, e.koerperschaftsteuerCent, e.solidaritaetszuschlagCent, e.gewerbesteuerCent, e.steuerPrivatCent], [600_000, 90_000, 4_950, 84_000, 158_250]);
  // Auf Antrag: 6.000 × 60 % = 3.600 × 40 % = 1.440
  assert.equal(e.steuerPrivatTeileinkuenfteCent, 144_000);
  // Mit erweiterter Kürzung ist die Gewerbesteuer offen, nicht null Euro
  assert.equal(rechne({ eigennutzung, holding: { kuerzung } }).eigennutzung!.gewerbesteuerCent, null);
  assert.equal(rechne({ eigennutzung: { angemesseneMiete: "12000,00", gezahlteMiete: "13000,00" } }).eigennutzung!.verdeckteAusschuettungCent, 0);
});

test("Immobilienvergleich: neutral, mit Geplantem und Offenem getrennt", () => {
  const v = rechne();
  assert.match(v.hinweise[0]!, /keine Empfehlung und keine Prognose/);
  assert.ok(v.geplant.every((g) => /icht eingerechnet/.test(g)));
  // Fragen zum Selbstbewohnen stehen nur da, wenn es darum geht
  assert.ok(!v.offen.some((o) => /^Eigennutzung/.test(o)));
  assert.ok(rechne({ eigennutzung: { angemesseneMiete: "1,00", gezahlteMiete: "0,00" } }).offen.some((o) => /^Eigennutzung/.test(o)));
});

test("Immobilienvergleich: jede Frage zur Kürzung zählt", () => {
  for (const frage of Object.keys(KUERZUNG_FRAGEN)) assert.equal(rechne({ eigeneGmbh: { kuerzung: { ...kuerzung, [frage]: true } } }).eigeneGmbh.kuerzung, "keine");
});

test("Immobilienvergleich: Abbrüche", () => {
  for (const [frage, text] of Object.entries(IMMOBILIEN_AUSSCHLUESSE)) bricht({ ausschluss: { [frage]: true } }, new RegExp(text.slice(0, 20).replace(/[()]/g, "\\$&")));
  bricht({ startjahr: 2026 }, /2026/);
  bricht({ kredit: { betrag: "220000,01" } }, /0,01 € höher/);
  assert.equal(rechne({ kredit: { betrag: "220000,00" } }).kauf.eigenesGeldCent, 0);
  bricht({ miete: { imErstenJahr: "6000,00" }, privat: { verlusteVerrechenbar: false } }, /Verlust aus der Vermietung von 3\.300,00 €/);
  bricht({ privat: { steuersatz: "47" } }, /über 45 %/);
  bricht({ privat: { steuersatzAusschuettung: "47" } }, /steuersatzAusschuettung.*über 45 %/);
  bricht({ privat: { freierPauschbetrag: "1000,01" } }, /höchstens 1\.000,00 €/);
  bricht({ kauf: { grunderwerbsteuersatz: "0" } }, /Bundesland/);
  bricht({ kauf: { gebaeudeanteil: "100" } }, /Boden/);
  bricht({ kauf: { vertrag: "2027-01-02" } }, /01\.01\.2027/);
  bricht({ kauf: { fertigstellungsjahr: 2028 } }, /fertigstellungsjahr/);
  bricht({ kosten: { davonGrundsteuer: "2000,01" } }, /höher als alle Kosten/);
  bricht({ verkauf: { vertrag: "2028-01-01" } }, /letzten Jahr/);
  bricht({ holding: { hebesatz: 279 } }, /280/);
  bricht({ unbekannt: 1 }, /unbekannt/);
  const { grundbesitzwert: _, ...ohneWert } = grund;
  assert.throws(() => berechneImmobilienvergleich(JSON.stringify(ohneWert)), /grundbesitzwert/);
});

test("Immobilienvergleich: Verlust und Gewinn über 1 Million €, 2028 zählen darüber nur 60 %", () => {
  const v = rechne({
    jahre: 2, kauf: { kaufpreis: "10000000,00", nebenkosten: "0,00" }, kredit: { betrag: "0,00" }, miete: { imErstenJahr: "158500,00" }, kosten: { imErstenJahr: "2500000,00" },
    verkauf: { vertrag: "2028-12-01", wertentwicklung: "20", kosten: "0" }, holdingAmEnde: "bleibt",
  });
  const [erstes, zweites] = v.verlauf.map((x) => x.holding);
  // 10.500.000, Gebäude 7.875.000, davon 2 % = 157.500. 158.500 − 2.500.000 − 1.000 − 157.500 = −2.500.000
  assert.equal(erstes!.einkommenCent, -250_000_000);
  // Verkauf 14.400.000 − (10.500.000 − 315.000) = 4.215.000, mit −2.500.000 also 1.715.000
  // Körperschaftsteuer: 1.000.000 + 60 % von 715.000 = 1.429.000. 286.000 × 14 % = 40.040, Soli 2.202,20
  // Gewerbesteuer: 1.714.700, davon ab 1.000.000 + 60 % von 714.700 = 1.428.820, bleiben 285.880 → 285.800 × 3,5 % = 10.003 × 400 % = 40.012
  assert.deepEqual([zweites!.einkommenCent, zweites!.koerperschaftsteuerCent, zweites!.solidaritaetszuschlagCent, zweites!.gewerbesteuerCent], [171_500_000, 4_004_000, 220_220, 4_001_200]);
});

/** Was die Tabelle als Plus zeigt, bei den Firmen das höhere von beiden */
const besterWeg = (v: Immobilienvergleich): string => {
  const firma = (w: Immobilienvergleich["holding"]): number => Math.max(w.plusCent, w.teileinkuenfte.plusCent);
  return vorn({ Privat: v.privat.plusCent, Holding: firma(v.holding), "Eigene GmbH unter der Holding": firma(v.eigeneGmbh) });
};

test("Immobilienvergleich: Ab diesem Kaufpreis lohnt sich die Holding, von Hand und mit einem zweiten Rechenweg", () => {
  // Miete 10 %, Wert +20 %, alles privat mit 45 % besteuert: 0,25 B × 100/80 … je 100.000 € Preis
  const mit = (preis: number, felder: Felder = {}): Immobilienvergleich => rechne({
    kauf: { kaufpreis: euro(preis), nebenkosten: "0,00" }, kredit: { betrag: "0,00" }, miete: { imErstenJahr: euro(preis / 10) }, kosten: { imErstenJahr: "0,00", davonGrundsteuer: "0,00" },
    verkauf: { kosten: "0" }, privat: { steuersatz: "45", steuersatzAusschuettung: "45" }, holding: { kuerzung }, holdingAmEnde: "aufgeloest", ...felder,
  });
  const v = mit(10_000_000);
  // Gewinn vor Steuern P = 10 % + 20 % − 5 % = 25 % vom Preis. Privat 55 % davon.
  // Holding: P − 1.000, ohne Gewerbesteuer × (1 − 0,15825) × (1 − 0,26375) = 0,61974 (P − 1.000)
  // Gleich bei 0,06974 P = 619,74, P = 8.886, Preis 35.546 €, auf 1.000 € genau also ab 36.000 €
  const [, preis] = v.kippgrenzen;
  assert.deepEqual(preis!.abschnitte.slice(-2).map((a) => [a.ab, a.vorn]), [[0, "Privat"], [3_600_000, "Holding"]]);
  pruefeKippgrenze(preis!, 100_000, 30, (x) => (x === 0 ? "Privat" : besterWeg(mit(x))));
});

test("Immobilienvergleich: Die Jahre bis zum Verkauf stimmen mit einzelnen Läufen überein, auch mit mehreren Wechseln", () => {
  const mit = (jahre: number): Immobilienvergleich => rechne({ jahre, miete: { imErstenJahr: "40000,00", entwicklung: "1" }, verkauf: { vertrag: `${2026 + jahre}-12-01`, wertentwicklung: "1" } });
  const [jahre] = mit(10).kippgrenzen;
  assert.ok(jahre!.abschnitte.length > 2, JSON.stringify(jahre!.abschnitte));
  pruefeKippgrenze(jahre!, 1, 39, (x) => besterWeg(mit(x)));
});

test("Immobilienvergleich: Hängt es an „holdingAmEnde“ und fehlt das, steht dort keine Grenze", () => {
  const v = rechne({ jahre: 10, miete: { imErstenJahr: "40000,00" }, verkauf: { vertrag: "2036-12-01", wertentwicklung: "1" }, holdingAmEnde: undefined });
  const mit = (am: string): Immobilienvergleich => rechne({ jahre: 10, miete: { imErstenJahr: "40000,00" }, verkauf: { vertrag: "2036-12-01", wertentwicklung: "1" }, holdingAmEnde: am });
  const bei = (k: Immobilienvergleich, i: number, x: number): string | null => k.kippgrenzen[i]!.abschnitte.findLast((a) => a.ab <= x)!.vorn;
  for (let j = 1; j <= 40; j++) {
    const [a, b, c] = [bei(mit10.aufgeloest ??= mit("aufgeloest"), 0, j), bei(mit10.bleibt ??= mit("bleibt"), 0, j), bei(v, 0, j)];
    assert.equal(c, a === b ? a : null, `${j} Jahre`);
  }
});
const mit10: { aufgeloest?: Immobilienvergleich; bleibt?: Immobilienvergleich } = {};
