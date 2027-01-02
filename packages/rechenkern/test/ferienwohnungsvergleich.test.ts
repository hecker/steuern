import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FEWO_VERGLEICH_AUSSCHLUESSE, type Ferienwohnungsvergleich, type Fewovergleichsweg, KUERZUNG_FRAGEN, type Wegzahlen, berechneFerienwohnungsvergleich } from "../src/index.ts";
import { type Abschnitt, sucheNachEinnahmen } from "../src/ferienwohnungsvergleich/kippgrenze.ts";
import type { Ferienwohnungsvergleichsdatei } from "../src/ferienwohnungsvergleich/format.ts";
import { type Fall, plusPrivatUndFirma, wechselBei } from "./ferienwohnungsvergleich-zweitrechnung.ts";

type Felder = Record<string, unknown>;
const nein = (fragen: object): Record<string, boolean> => Object.fromEntries(Object.keys(fragen).map((k) => [k, false]));
const person = (felder: Felder = {}): Felder => ({ name: "A (erfunden)", anteile: { privat: "100", gbr: "100", firma: "100" }, steuersatz: "40", steuersatzVerkauf: "45", steuersatzAusschuettung: "40", solidaritaetszuschlag: false, freierPauschbetrag: "0,00", ...felder });
const grund: Felder = {
  format: "steuern-ferienwohnungsvergleich/1", name: "F (erfunden)", startjahr: 2027, jahre: 1, ausgangslage: "kauf",
  kauf: { kaufpreis: "200000,00", vertrag: "2026-11-17", nebenkosten: "10000,00", grunderwerbsteuersatz: "5", gebaeudeanteil: "75" },
  gebaeude: { fertigstellungsjahr: 1995, bauantragNachMaerz1985: true },
  moebel: { netto: "10000,00", umsatzsteuer: "1900,00", jahre: 10 },
  kredit: { betrag: "100000,00", tilgung: "2", zinssatzPrivat: "4", zinssatzFirma: "5" },
  einnahmen: { gaeste: "32100,00", davon19: "0,00", entwicklung: "0" },
  kosten: { gaeste: { netto: "5000,00", umsatzsteuer: "950,00" }, wohnung: { netto: "2000,00", umsatzsteuer: "190,00" }, davonGrundsteuer: "300,00", entwicklung: "0" },
  nutzung: { selbstnutzung: "keine", vermietet: 200, selbst: 0, leer: 165 }, eigeneMiete: null,
  einordnung: { art: "vermietung", merkmale: { verpflegung: "nein", service: "nein", rezeption: "nein", wohnanlage: "nein", betrieb: "nein" } },
  umsatzsteuer: { privat: "regelbesteuert", gbr: "regelbesteuert", firma: "regelbesteuert", andererUmsatz: "0,00" },
  verkauf: { vertrag: "2027-12-01", wertentwicklung: "20", kosten: "5", uebergangZumJahresende: true },
  verlusteVerrechenbar: true, personen: [person()], gbr: null,
  ug: { hebesatz: 400, laufendeKosten: "1000,00", gruendungskosten: "500,00" }, gmbh: { hebesatz: 400, laufendeKosten: "1000,00", gruendungskosten: "2000,00" },
  auszahlung: "jaehrlich", kuerzung: nein(KUERZUNG_FRAGEN), ausschluss: nein(FEWO_VERGLEICH_AUSSCHLUESSE),
};
/** Abschnitte werden ergänzt, Listen und alles andere ersetzt, undefined lässt ein Feld weg */
const datei = (felder: Felder = {}): string => JSON.stringify({
  ...grund, ...(felder["ausgangslage"] === "bestand" ? { personen: [person({ steuersatzWechsel: "45" })] } : {}),
  ...Object.fromEntries(Object.entries(felder).map(([k, v]) => {
    const alt = grund[k];
    return [k, alt && typeof alt === "object" && v && typeof v === "object" && !Array.isArray(v) ? { ...alt, ...v } : v];
  })),
});
const rechne = (felder: Felder = {}): Ferienwohnungsvergleich => berechneFerienwohnungsvergleich(datei(felder));
const bricht = (felder: Felder, muster: RegExp): void => assert.throws(() => rechne(felder), (f: Error) => muster.test(f.message) || assert.fail(f.message));
const weg = (v: Ferienwohnungsvergleich, name: Fewovergleichsweg["weg"]): Fewovergleichsweg => v.wege.find((w) => w.weg === name)!;
const zahlen = (v: Ferienwohnungsvergleich, name: Fewovergleichsweg["weg"]): Wegzahlen => weg(v, name).zahlen ?? assert.fail(weg(v, name).gehtNicht ?? "");

const klein = { privat: "kleinunternehmer", gbr: "kleinunternehmer", firma: "kleinunternehmer", andererUmsatz: "0,00" };
const ohneKredit = { betrag: "0,00" };
const uebertragung = { art: "verkauf", vertrag: "2026-12-10", grunderwerbsteuersatz: "5", nebenkosten: "10000,00", kreditkosten: "1000,00" };
const bestand = (felder: Felder = {}): Felder => ({
  ausgangslage: "bestand", kauf: undefined, moebel: { umsatzsteuer: "0,00" },
  bestand: { erwerb: "kauf", vertrag: "2018-05-15", anschaffungskosten: "180000,00", gebaeudekosten: "135000,00", bisherAbgeschrieben: "20000,00", davonAbgezogen: "18000,00", marktwert: "200000,00", gebaeudeanteil: "75", grundbesitzwert: null, uebertragung, ...felder },
});

test("Ferienwohnung kaufen: privat, mit Verkauf in den zehn Jahren", () => {
  const v = rechne();
  const p = zahlen(v, "privat");
  // 32.100 mit 7 % = 30.000 + 2.100 Umsatzsteuer. 200.000 + 10.000 + 5 % = 220.000, Gebäude 165.000, davon 2 % = 3.300
  // 30.000 − 5.000 − 2.000 − 4.000 Zinsen − 1.000 Möbel − 3.300 = 14.700 × 40 % = 5.880
  // Verkauf 240.000 − 12.000 − (220.000 − 3.300) = 11.300 × 45 % = 5.085
  assert.deepEqual([p.gewinnErstesJahrCent, p.verkaufsgewinnCent, p.abzuege.steuernVerkaufsjahr, p.verkauf.steuerpflichtig, p.abschreibungssatz], [1_470_000, 1_130_000, 1_096_500, true, 2]);
  // Gezahlt 220.000 + 10.000 − 100.000 = 130.000. Am Ende 30.000 − 7.000 − 4.000 − 2.000 Tilgung − 5.880 = 11.120
  // dazu 240.000 + 9.000 Möbel − 12.000 − 98.000 − 5.085 = 133.915
  assert.deepEqual([p.eingezahltCent, p.amEndeCent, p.plusCent], [13_000_000, 14_503_500, 1_503_500]);
  // Gemeinsam: 32.100 + 40.000 Wertzuwachs − 12.000 − 1.000 Möbel − 7.000 = 52.100
  assert.equal(v.gemeinsamerErtragCent, 5_210_000);
  assert.equal(v.wege.map((w) => w.name).join(), "Privat,GbR,UG,GmbH");
  assert.match(weg(v, "gbr").gehtNicht!, /mindestens zwei Personen/);
});

test("Ferienwohnung kaufen: GmbH und UG, ohne und mit erweiterter Kürzung", () => {
  const v = rechne();
  const g = zahlen(v, "gmbh");
  // 3 % von 165.000 = 4.950. 30.000 − 7.000 − 1.000 − 5.000 − 4.950 − 1.000 = 11.050
  // Verkauf 228.000 − 220.000 + 4.950 = 12.950, zusammen 24.000. KSt 3.600, Soli 198
  // Gewerbeertrag 24.000 − 300 = 23.700 × 3,5 % = 829,50 → 829 × 400 % = 3.316. Kein Freibetrag
  assert.deepEqual([g.abschreibungssatz, g.gewinnErstesJahrCent, g.verkaufsgewinnCent, g.gewerbesteuerCent, g.abzuege.steuernVerkaufsjahr], [3, 1_105_000, 1_295_000, 331_600, 711_400]);
  // 30.000 − 8.000 − 5.000 − 2.000 − 7.114 = 7.886, dazu 139.000 = 146.886. Gezahlt 132.000, Gewinn 14.886
  // Mit Antrag 14.886 × 60 % × 40 % = 3.572,64, ohne 3.721,50 + 204,68 Soli
  assert.deepEqual([g.eingezahltCent, g.abzuege.steuerAuszahlung, g.antrag, g.plusCent], [13_200_000, 357_264, [{ name: "A (erfunden)", mitAntrag: true }], 1_131_336]);
  // UG: 1.500 weniger Gründung, also Gewinn 16.386 × 24 % = 3.932,64
  assert.equal(zahlen(v, "ug").plusCent, 1_245_336);
  // Ohne Gewerbesteuer: Gewinn 18.202 × 24 % = 4.368,48
  assert.deepEqual(weg(v, "gmbh").mitKuerzung, { kuerzung: "immer", gewerbesteuerCent: 0, plusCent: 1_383_352, mehrAlsPrivatCent: 1_383_352 - 1_503_500 });
  assert.equal(weg(v, "gmbh").mehrAlsPrivatCent, 1_131_336 - 1_503_500);
  // Im Jahr des Verkaufs schadet ein Übergang vor dem 31.12. der Kürzung. Bei nur einem Jahr bleibt dann nichts
  assert.equal(weg(rechne({ verkauf: { uebergangZumJahresende: false } }), "gmbh").mitKuerzung!.gewerbesteuerCent, 331_600);
  const ohne = rechne({ kuerzung: { andereEinnahmen: true } });
  assert.deepEqual([weg(ohne, "ug").mitKuerzung, ohne.kuerzungAusgefallen.length], [null, 1]);
});

test("Ferienwohnung: Der Unterschied steckt immer ganz in den Posten, und der Text nennt die größten", () => {
  const v = rechne();
  for (const { zahlen: z } of v.wege) if (z) assert.equal(v.gemeinsamerErtragCent - Object.values(z.abzuege).reduce((a, b) => a + b, 0), z.plusCent);
  assert.match(v.ergebnis[0]!, /am meisten übrig: Privat, 2\.581,64 € mehr als UG\./);
  assert.match(v.ergebnis[1]!, /Steuern im Verkaufsjahr|Auszahlung/);
  assert.doesNotMatch(v.ergebnis.join(" "), /solltest|empfehl|lohnt/i);
});

test("Ferienwohnung: 19 % auf Extras und Kleinunternehmer bis genau an die Grenzen", () => {
  // 11.900 mit 19 % und 21.400 mit 7 %: 1.900 + 1.400 Umsatzsteuer
  assert.equal(zahlen(rechne({ einnahmen: { gaeste: "33300,00", davon19: "11900,00" } }), "privat").abzuege.umsatzsteuer, 330_000);
  const k = zahlen(rechne({ umsatzsteuer: klein, einnahmen: { gaeste: "25000,00" } }), "privat");
  // 25.000 − 5.950 − 2.190 − 4.000 − 1.190 − 3.300 = 8.370 × 40 % = 3.348, gezahlt 131.900
  // 25.000 − 8.140 − 6.000 − 3.348 = 7.512, dazu 240.000 + 10.710 − 110.000 − 5.085 = 135.625
  assert.deepEqual([k.gewinnErstesJahrCent, k.eingezahltCent, k.plusCent, k.abzuege.umsatzsteuer], [837_000, 13_190_000, 1_123_700, 95_000 + 19_000 + 19_000]);
  bricht({ umsatzsteuer: klein, einnahmen: { gaeste: "25000,01" } }, /25\.000,01 € Umsatz im Jahr 2027 .*25\.000,00 €/);
  // Andere Umsätze zählen nur privat mit
  const mehr = rechne({ umsatzsteuer: { ...klein, andererUmsatz: "0,01" }, einnahmen: { gaeste: "25000,00" } });
  assert.match(weg(mehr, "privat").gehtNicht!, /25\.000,01 €/);
  assert.ok(weg(mehr, "gmbh").zahlen);
  assert.deepEqual([mehr.kippgrenzen, mehr.ergebnis.length > 0], [[], true]);
  // Im letzten Jahr gilt die hohe Grenze, im vorletzten sperrt schon die niedrige
  const waechst = (jahre: number): Felder => ({ jahre, verkauf: { vertrag: `${2026 + jahre}-12-01`, wertentwicklung: "0" }, umsatzsteuer: klein, einnahmen: { gaeste: "25000,00", entwicklung: "10" } });
  assert.ok(weg(rechne(waechst(2)), "privat").zahlen);
  bricht(waechst(3), /27\.500,00 € Umsatz im Jahr 2028/);
});

test("Ferienwohnung: GbR beim Kauf, jeder mit eigenem Satz", () => {
  const personen = [person({ anteile: { privat: "100", gbr: "50", firma: "50" } }), person({ name: "B (erfunden)", anteile: { privat: "0", gbr: "50", firma: "50" }, steuersatz: "20", steuersatzVerkauf: "25", steuersatzAusschuettung: "20" })];
  const v = rechne({ personen, gbr: { laufendeKosten: "300,00", gruendungskosten: "400,00", anteilGeschenkt: false } });
  const z = zahlen(v, "gbr");
  // 14.700 − 300 = 14.400: 7.200 × 40 % + 7.200 × 20 % = 4.320. Verkauf 5.650 × 45 % + 5.650 × 25 % = 3.955
  assert.deepEqual([z.gewinnErstesJahrCent, z.abzuege.steuernVerkaufsjahr, z.abzuege.verwaltung, z.eingezahltCent], [1_440_000, 432_000 + 395_500, 70_000, 13_040_000]);
  // 52.100 − 20.000 − 4.000 − 2.100 − 700 − 8.275
  assert.equal(z.plusCent, 1_702_500);
  assert.match(v.hinweise.join(" "), /Anteile: Sie sind nicht auf jedem Weg gleich/);
  // Unter 25 % gibt es keinen Antrag
  const klein20 = personen.map((p, i) => ({ ...p, anteile: { privat: i ? "0" : "100", gbr: "50", firma: i ? "24,99" : "75,01" } }));
  assert.deepEqual(zahlen(rechne({ personen: klein20, gbr: null }), "gmbh").antrag.map((a) => a.mitAntrag), [true, null]);
});

test("Ferienwohnung als Gewerbe: Freibetrag und Anrechnung", () => {
  const gewerbe = (gaeste: string): Ferienwohnungsvergleich => rechne({ einordnung: { art: "gewerbe", hebesatz: 500, merkmale: undefined }, einnahmen: { gaeste } });
  // 41.750 − 7.000 − 4.000 − 1.000 − 4.950 (3 %) = 24.800, minus 300 Grundsteuer = 24.500: genau der Freibetrag
  assert.deepEqual([zahlen(gewerbe("44672,50"), "privat").gewinnErstesJahrCent, zahlen(gewerbe("44672,50"), "privat").gewerbesteuerCent], [2_480_000, 0]);
  // 24.599 wird auf 24.500 abgerundet
  assert.equal(zahlen(gewerbe("44778,43"), "privat").gewerbesteuerCent, 0);
  const z = zahlen(gewerbe("44779,50"), "privat");
  // 24.600 − 24.500 = 100 × 3,5 % = 3 × 500 % = 15. Einkommensteuer 24.900 × 40 % = 9.960 − 4 × 3
  // Verkauf 12.950 × 45 % = 5.827,50, immer steuerpflichtig, ohne Gewerbesteuer
  assert.deepEqual([z.gewerbesteuerCent, z.abzuege.steuernVerkaufsjahr, z.verkauf], [1_500, 996_000 - 1_200 + 1_500 + 582_750, { steuerpflichtig: true, steuerfreiAb: null }]);
  // Der Messbetrag zählt höchstens bis zur gezahlten Gewerbesteuer: 300 % liegt unter dem Faktor 4
  const niedrig = zahlen(rechne({ einordnung: { art: "gewerbe", hebesatz: 300, merkmale: undefined }, einnahmen: { gaeste: "44779,50" } }), "privat");
  assert.equal(niedrig.abzuege.steuernVerkaufsjahr, 996_000 + 582_750);
  assert.equal(weg(gewerbe("44779,50"), "gmbh").mitKuerzung, null);
  bricht({ ...bestand(), einordnung: { art: "gewerbe", hebesatz: 400, merkmale: undefined } }, /gehört schon zu einem Gewerbe/);
  bricht({ einordnung: { merkmale: { verpflegung: "ja", service: "nein", rezeption: "unklar", wohnanlage: "nein", betrieb: "nein" } } }, /„verpflegung“.*Gewerbe[\s\S]*„rezeption“/);
});

test("Ferienwohnung gehört schon: privat behalten oder an die Firma verkaufen", () => {
  const v = rechne(bestand());
  const [p, g] = [zahlen(v, "privat"), zahlen(v, "gmbh")];
  // Alte Abschreibung läuft weiter: 135.000 × 2 % = 2.700. 30.000 − 7.000 − 4.000 − 1.000 − 2.700 = 15.300 × 40 % = 6.120
  // Verkauf 228.000 − 180.000 + 18.000 abgezogen + 2.700 = 68.700 × 45 % = 30.915. Die nicht abgezogenen 2.000 zählen nicht
  assert.deepEqual([p.gewinnErstesJahrCent, p.verkaufsgewinnCent, p.abzuege.steuernVerkaufsjahr, p.grunderwerbsteuerCent, p.eingezahltCent, p.plusCent], [1_530_000, 6_870_000, 612_000 + 3_091_500, 0, 11_000_000, 896_500]);
  // Wechsel: 200.000 − 180.000 + 18.000 = 38.000 × 45 % = 17.100. Die Firma rechnet ab dann wie beim Kauf: 11.313,36 − 17.100 − 1.000
  assert.deepEqual([g.abzuege.steuerWechsel, g.grunderwerbsteuerCent, g.privatGezahltCent, g.plusCent], [1_710_000, 1_000_000, 1_810_000, -678_664]);
  // Bei mehr als zehn Jahren vor dem Wechsel: keine Steuer darauf
  assert.equal(zahlen(rechne(bestand({ vertrag: "2016-12-09" })), "gmbh").abzuege.steuerWechsel, 0);
  assert.equal(zahlen(rechne(bestand({ vertrag: "2016-12-12", uebertragung: { ...uebertragung, vertrag: "2026-12-11" } })), "gmbh").abzuege.steuerWechsel, 1_710_000);
});

test("Ferienwohnung gehört schon: gegen neue Anteile in die GmbH", () => {
  const einbringung = { uebertragung: { ...uebertragung, art: "einbringung" } };
  const v = rechne({ ...bestand({ ...einbringung, grundbesitzwert: "160000,50" }), kredit: ohneKredit });
  // 5 % vom amtlichen Wert 160.000,50 = 8.000,025, abgerundet auf volle Euro. Der Tausch ist trotzdem ein Verkauf
  assert.deepEqual([zahlen(v, "gmbh").grunderwerbsteuerCent, zahlen(v, "gmbh").abzuege.steuerWechsel], [800_000, 1_710_000]);
  assert.match(weg(v, "ug").gehtNicht!, /§ 5a Abs\. 2 Satz 2 GmbHG/);
  assert.match(weg(rechne({ ...bestand(einbringung), kredit: ohneKredit }), "gmbh").gehtNicht!, /„grundbesitzwert“ ist null/);
  assert.match(weg(rechne(bestand({ ...einbringung, grundbesitzwert: "160000,00" })), "gmbh").gehtNicht!, /Einbringung mit Kredit/);
});

test("Ferienwohnung gehört schon: GbR mit gleichen oder geschenkten Anteilen", () => {
  const zwei = (privat: [string, string]): Felder[] => [person({ steuersatzWechsel: "45", anteile: { privat: privat[0], gbr: "50", firma: privat[0] } }), person({ name: "B (erfunden)", steuersatzWechsel: "45", anteile: { privat: privat[1], gbr: "50", firma: privat[1] } })];
  const gbr = { laufendeKosten: "0,00", gruendungskosten: "0,00", anteilGeschenkt: false };
  const gleich = rechne({ ...bestand(), personen: zwei(["50", "50"]), gbr });
  assert.deepEqual([zahlen(gleich, "gbr").plusCent, zahlen(gleich, "gbr").grunderwerbsteuerCent], [zahlen(gleich, "privat").plusCent, 0]);
  assert.match(gleich.ergebnis[0]!, /gleich viel übrig: Privat, GbR/);
  assert.match(gleich.hinweise.join(" "), /nächsten 10 Jahren/);
  assert.match(weg(rechne({ ...bestand(), personen: zwei(["100", "0"]), gbr }), "gbr").gehtNicht!, /„anteilGeschenkt“: true/);
  const geschenkt = { ...bestand(), personen: zwei(["100", "0"]), gbr: { ...gbr, anteilGeschenkt: true } };
  assert.match(weg(rechne(geschenkt), "gbr").gehtNicht!, /noch ein Kredit/);
  const v = rechne({ ...geschenkt, kredit: ohneKredit });
  assert.ok(weg(v, "gbr").zahlen);
  assert.match(v.hinweise.join(" "), /nur ein Zwischenstand/);
  const verschoben = zwei(["100", "0"]).map((p) => ({ ...p, anteile: { ...(p["anteile"] as Felder), firma: "50" } }));
  assert.match(weg(rechne({ ...bestand(), personen: verschoben, gbr: null }), "gmbh").gehtNicht!, /§ 7 Abs\. 8 ErbStG/);
});

test("Ferienwohnung: zehn Jahre, auch am Wochenende und am Feiertag, und die Freigrenze", () => {
  const verkauf = (gekauft: string, verkauft: string): Fewovergleichsweg => weg(rechne({ ...bestand({ vertrag: gekauft }), verkauf: { vertrag: verkauft } }), "privat");
  // Mittwoch, 01.12.2027: nicht mehr als zehn Jahre, also steuerpflichtig. Am Tag danach frei
  assert.equal(verkauf("2017-12-01", "2027-12-01").zahlen!.verkauf.steuerpflichtig, true);
  assert.deepEqual(verkauf("2017-12-01", "2027-12-02").zahlen!.verkauf, { steuerpflichtig: false, steuerfreiAb: "2027-12-02" });
  assert.equal(verkauf("2017-12-01", "2027-12-02").zahlen!.abzuege.steuernVerkaufsjahr, 612_000);
  // Samstag, 20.11.2027: Am Montag ist offen, ob die Frist noch läuft
  assert.equal(verkauf("2017-11-20", "2027-11-20").zahlen!.verkauf.steuerpflichtig, true);
  assert.match(verkauf("2017-11-20", "2027-11-22").gehtNicht!, /20\.11\.2027.*Wochenende oder Feiertag.*23\.11\.2027/);
  assert.equal(verkauf("2017-11-20", "2027-11-23").zahlen!.verkauf.steuerpflichtig, false);
  // Montag, 01.11.2027: Allerheiligen, nur in manchen Ländern
  assert.match(verkauf("2017-11-01", "2027-11-02").gehtNicht!, /01\.11\.2027/);
  assert.equal(verkauf("2017-11-01", "2027-11-03").zahlen!.verkauf.steuerpflichtig, false);

  // 228.000 + 18.000 + 2.700 − 247.700,01 = 999,99 bleibt frei, 1.000 voll steuerpflichtig: 450
  const gewinn = (ak: string, personen = [person({ steuersatzWechsel: "45" })]): number => zahlen(rechne({ ...bestand({ anschaffungskosten: ak }), personen }), "privat").abzuege.steuernVerkaufsjahr - 612_000;
  assert.deepEqual([gewinn("247700,01"), gewinn("247700,00")], [0, 45_000]);
  // Zu zweit hat jeder seine Grenze: 2 × 999,99 frei, 2 × 1.000 nicht
  const halb = { privat: "50", gbr: "50", firma: "50" };
  const beide = [person({ steuersatzWechsel: "45", anteile: halb }), person({ name: "B (erfunden)", steuersatzWechsel: "45", anteile: halb })];
  assert.deepEqual([gewinn("246700,02", beide), gewinn("246700,00", beide)], [0, 90_000]);
});

test("Ferienwohnung: eigene Nutzung privat geteilt, in der Firma verdeckte Gewinnausschüttung", () => {
  const felder = {
    umsatzsteuer: klein, einnahmen: { gaeste: "20000,00" }, nutzung: { selbstnutzung: "jederzeit", vermietet: 200, selbst: 50, leer: 115 }, gewinnabsicht: "positiv",
    eigeneMiete: { angemessen: "2600,00", gezahlt: "1000,00" },
  };
  const v = rechne(felder);
  const [p, g] = [zahlen(v, "privat"), zahlen(v, "gmbh")];
  // 200 von 250 Tagen = 80 %. 20.000 − 5.950 − 80 % von (2.190 + 4.000 + 1.190 + 3.300) = 5.506 × 40 % = 2.202,40
  // Nur 2.640 Abschreibung abgezogen: Verkauf 10.640 × 45 % = 4.788
  assert.deepEqual([p.gewinnErstesJahrCent, p.verkaufsgewinnCent, p.abzuege.steuernVerkaufsjahr], [550_600, 1_064_000, 220_240 + 478_800]);
  // 21.000 − 5.950 − 2.190 − 1.000 − 5.000 − 4.950 − 1.190 = 720, dazu 1.600 verdeckt und 12.950 Verkauf = 15.270
  // KSt 2.290, Soli 125,95, Gewerbesteuer 14.900 × 3,5 % = 521 × 4 = 2.084
  assert.deepEqual([g.gewinnErstesJahrCent, g.abzuege.steuernVerkaufsjahr], [232_000, 229_000 + 12_595 + 208_400]);
  // Gewinn 7.170,05. Steuer 1.600 × 24 % = 384 und 7.170,05 × 60 % × 40 % = 1.720,81. Dazu 1.000 eigene Miete
  assert.deepEqual([g.abzuege.steuerAuszahlung, g.privatGezahltCent, g.plusCent], [210_481, 100_000, 406_524]);
  assert.deepEqual([weg(v, "gmbh").mitKuerzung, v.kuerzungAusgefallen.length], [null, 1]);
  // Die angemessene Miete zählt für die Umsatzgrenze der Firma: 22.400 + 2.600 = 25.000
  assert.ok(weg(rechne({ ...felder, einnahmen: { gaeste: "22400,00" } }), "gmbh").zahlen);
  assert.match(weg(rechne({ ...felder, einnahmen: { gaeste: "22400,01" } }), "gmbh").gehtNicht!, /25\.000,01 €/);
  // Ohne geklärte Prognose zählt ein Verlust privat nicht
  const offen = rechne({ ...felder, gewinnabsicht: "offen", einnahmen: { gaeste: "10000,00" } });
  assert.match(weg(offen, "privat").gehtNicht!, /Prognose über 30 Jahre/);
  bricht({ ...felder, gewinnabsicht: "negativ" }, /Prognose ist negativ/);
  bricht({ ...felder, umsatzsteuer: (grund["umsatzsteuer"] as Felder) }, /Eigene Nutzung zusammen mit normaler Umsatzsteuer/);
  bricht({ ...felder, eigeneMiete: null }, /„eigeneMiete“ die angemessene/);
});

test("Ferienwohnung: jährliche Auszahlung, die UG behält ein Viertel zurück", () => {
  const zweiJahre = { jahre: 2, kredit: ohneKredit, verkauf: { vertrag: "2028-12-01", wertentwicklung: "0", kosten: "0" }, personen: [person({ steuersatzAusschuettung: "0" })], ug: { gruendungskosten: "0,00" }, gmbh: { gruendungskosten: "0,00" } };
  const v = rechne(zweiJahre);
  // 30.000 − 8.000 − 1.000 − 4.950 = 16.050. KSt 2.407, Soli 132,38, Gewerbesteuer 15.700 × 3,5 % = 549 × 4 = 2.196. Überschuss 11.314,62
  // GmbH zahlt alles aus: × 60 % × 40 % = 2.715,51. UG behält 2.828,66: 8.485,96 × 24 % = 2.036,63. Am Ende ist der Satz hier 0
  assert.deepEqual([zahlen(v, "gmbh").abzuege.steuernLaufend, zahlen(v, "gmbh").abzuege.steuerAuszahlung, zahlen(v, "ug").abzuege.steuerAuszahlung], [473_538, 271_551, 203_663]);
  assert.equal(zahlen(rechne({ ...zweiJahre, auszahlung: "am-ende" }), "gmbh").abzuege.steuerAuszahlung, 0);
});

test("Ferienwohnung: Verluste sparen privat nur mit anderen Einkünften Steuern, in der Firma warten sie", () => {
  const wenig = { einnahmen: { gaeste: "10700,00" } };
  // 10.000 − 7.000 − 4.000 − 1.000 − 3.300 = −5.300 × 40 % = −2.120, Verkauf 5.085
  assert.equal(zahlen(rechne(wenig), "privat").abzuege.steuernVerkaufsjahr, 508_500 - 212_000);
  const v = rechne({ ...wenig, verlusteVerrechenbar: false });
  assert.match(weg(v, "privat").gehtNicht!, /Verlust von 5\.300,00 €/);
  assert.ok(weg(v, "gmbh").zahlen);
});

test("Ferienwohnung: Was nicht geht, bricht ab", () => {
  for (const k of Object.keys(FEWO_VERGLEICH_AUSSCHLUESSE)) bricht({ ausschluss: { [k]: true } }, /Diesen Fall rechnet das Programm nicht: /);
  bricht({ startjahr: 2026 }, /2026/);
  bricht({ jahre: 41 }, /jahre/);
  bricht({ verkauf: { vertrag: "2028-01-01" } }, /im letzten Jahr der Rechnung liegen, also 2027/);
  bricht({ kauf: { vertrag: "2025-12-31" } }, /zwischen dem 01\.01\.2026 und dem 01\.01\.2027/);
  bricht({ kauf: { gebaeudeanteil: "100" } }, /Anteil am Boden/);
  bricht({ bestand: {} }, /gehört der Abschnitt „bestand“ nicht/);
  bricht({ personen: [person({ steuersatz: "45,01" })] }, /über 45 %/);
  bricht({ personen: [person({ anteile: { privat: "100", gbr: "100", firma: "99" } })] }, /zusammen 100 ergeben, hier sind es 99/);
  bricht({ gbr: { laufendeKosten: "0,00", gruendungskosten: "0,00", anteilGeschenkt: false } }, /mindestens zwei Personen/);
  bricht({ unbekannt: 1 }, /unbekannt/);
  bricht({ nutzung: { leer: 164 } }, /Es müssen 365 sein/);
  // Wer mit normaler Umsatzsteuer vermietet, müsste beim Wechsel Vorsteuer prüfen
  const v = rechne({ ...bestand(), umsatzsteuer: { privat: "regelbesteuert", gbr: "regelbesteuert", firma: "kleinunternehmer", andererUmsatz: "0,00" }, einnahmen: { gaeste: "20000,00" } });
  assert.match(weg(v, "gmbh").gehtNicht!, /§ 15a UStG/);
  // Geht kein Weg, gibt es kein Ergebnis
  bricht({ umsatzsteuer: klein }, /Privat: .*\n?.*GbR: /s);
});

/** Ein Fall, den auch die zweite Rechnung kann */
const fall: Fall = {
  jahre: 12, gaeste: 0, kaufpreis: 300_000, nebenkosten: 5_000, gebaeude: 0.8, moebel: 10_000, moebelJahre: 10, kredit: 150_000, rate: 0.02, zinsPrivat: 0.04, zinsFirma: 0.04,
  kostenGaeste: 0, kostenWohnung: 4_000, grundsteuer: 300, wachstum: 1, wert: 1.01, satz: 0.45, hebesatz: 3, firmaLaufend: 1_500, firmaGruendung: 1_000, kuerzung: true, vollNachEinemJahr: 1,
};
const fallDatei = (gaeste: string, jahre = 12, mehr: Felder = {}): Felder => ({
  jahre, kauf: { kaufpreis: "300000,00", nebenkosten: "5000,00", gebaeudeanteil: "80", vertrag: "2026-11-17" }, kredit: { betrag: "150000,00", zinssatzFirma: "4" }, einnahmen: { gaeste },
  kosten: { gaeste: { netto: "0,00", umsatzsteuer: "0,00" }, wohnung: { netto: "4000,00", umsatzsteuer: "0,00" } }, verkauf: { vertrag: `${2026 + jahre}-11-24`, wertentwicklung: "1", kosten: "0" },
  personen: [person({ steuersatz: "45", steuersatzVerkauf: "45", steuersatzAusschuettung: "45" })], gmbh: { hebesatz: 300, laufendeKosten: "1500,00", gruendungskosten: "1000,00" }, auszahlung: "am-ende", ...mehr,
});

test("Ferienwohnung: Die Kippgrenze nach Einnahmen stimmt mit der zweiten Rechnung überein", () => {
  const v = rechne(fallDatei("40000,00"));
  for (const [name, kuerzung] of [["GmbH", false], ["GmbH mit Kürzung", true]] as const) {
    const k = v.kippgrenzen.find((x) => x.name === name)!;
    const bis = k.einnahmen.at(-1)!.bis / 100;
    assert.equal(bis, 160_000);
    const zweite = wechselBei(0, bis, 1, (gaeste) => { const r = plusPrivatUndFirma({ ...fall, kuerzung, gaeste }); return r.firma - r.privat; });
    assert.equal(k.einnahmenGrenzen.length, zweite.length, `${name}: ${zweite.join()}`);
    k.einnahmenGrenzen.forEach((g, i) => assert.ok(Math.abs(g.abCent / 100 - zweite[i]!) <= 25, `${name}: ${g.abCent / 100} statt ${zweite[i]}`));
  }
  assert.ok(v.kippgrenzen.some((k) => k.einnahmenGrenzen.length === 1));
  // An der Grenze selbst: einen Schritt davor liegt noch der andere Weg vorn
  const k = v.kippgrenzen.find((x) => x.einnahmenGrenzen.length === 1)!;
  const ab = k.einnahmenGrenzen[0]!.abCent;
  const mehr = (cent: number): number => {
    const r = rechne(fallDatei((cent / 100).toFixed(2).replace(".", ",")));
    const w = weg(r, k.weg);
    return (k.name.endsWith("Kürzung") ? w.mitKuerzung!.mehrAlsPrivatCent : w.mehrAlsPrivatCent)!;
  };
  assert.ok(mehr(ab) > 0 && mehr(ab - 100) <= 0);
});

test("Ferienwohnung: Die Kippgrenze nach Jahren stimmt mit der zweiten Rechnung überein", () => {
  const mengen = new Set<number>();
  for (const gaeste of [20_000, 40_000, 60_000, 90_000]) {
    const v = rechne(fallDatei(`${gaeste},00`));
    for (const [name, kuerzung] of [["GmbH", false], ["GmbH mit Kürzung", true]] as const) {
      const k = v.kippgrenzen.find((x) => x.name === name)!;
      const abstand = (jahre: number): number => { const r = plusPrivatUndFirma({ ...fall, kuerzung, gaeste, jahre }); return r.firma - r.privat; };
      assert.deepEqual(k.ohneJahre, []);
      assert.deepEqual(k.jahreGrenzen.map((g) => g.ab), wechselBei(1, 40, 1, abstand), `${name} bei ${gaeste}`);
      mengen.add(k.jahreGrenzen.length);
    }
  }
  // keine, und mindestens einmal eine oder mehrere
  assert.ok(mengen.has(0) && mengen.size > 1, [...mengen].join());
});

test("Ferienwohnung: Die zweite Rechnung trifft auch das Ergebnis selbst", () => {
  for (const jahre of [1, 5, 9, 10, 11, 12, 25, 40]) for (const gaeste of [15_000, 40_000, 90_000]) {
    const v = rechne(fallDatei(`${gaeste},00`, jahre));
    const r = plusPrivatUndFirma({ ...fall, gaeste, jahre, kuerzung: false });
    // Die Firma rundet Steuern jedes Jahr ab, das sind höchstens wenige Euro je Jahr
    assert.ok(Math.abs(zahlen(v, "privat").plusCent / 100 - r.privat) < 1, `privat ${jahre}/${gaeste}`);
    assert.ok(Math.abs(zahlen(v, "gmbh").plusCent / 100 - r.firma) < 10 * jahre, `GmbH ${jahre}/${gaeste}: ${zahlen(v, "gmbh").plusCent / 100} statt ${r.firma}`);
  }
});

test("Ferienwohnung: Die Kippgrenze nennt keine, eine und mehrere Grenzen und was fehlt", () => {
  const beispiel = berechneFerienwohnungsvergleich(readFileSync(new URL("../../../beispiel/ferienwohnungsvergleich-2027.json", import.meta.url), "utf8"));
  const text = (name: string): string => beispiel.kippgrenzen.find((k) => k.name === name)!.text.join(" ");
  assert.match(text("GmbH"), /Einnahmen: keine Grenze/);
  assert.match(text("GbR"), /Einnahmen: eine Grenze .* Ab rund 27\.500 €/);
  assert.match(text("UG mit Kürzung"), /3 Grenzen, bei 1 Jahr lässt dieser Weg mehr übrig.*bei 9 bis 10 Jahren lässt dieser Weg mehr übrig/);
  const gehoert = berechneFerienwohnungsvergleich(readFileSync(new URL("../../../beispiel/ferienwohnungsvergleich-bestand-2027.json", import.meta.url), "utf8"));
  assert.match(gehoert.kippgrenzen.find((k) => k.name === "GmbH")!.text.join(" "), /Nicht verglichen: 13 bis 40 Jahre/);
});

test("Ferienwohnung: Kommt am Ende weniger zurück als eingezahlt, zählt der Verlust der Anteile zu 60 %", () => {
  const faellt = { verkauf: { wertentwicklung: "0" } };
  const g = zahlen(rechne(faellt), "gmbh");
  // 11.050 laufend und 190.000 − 220.000 + 4.950 = −25.050 aus dem Verkauf: keine Steuer
  // 30.000 − 8.000 − 5.000 − 2.000 + 190.000 + 9.000 − 98.000 = 116.000, gezahlt 132.000. Verlust 16.000 × 60 % × 40 % = 3.840
  assert.deepEqual([g.anteilsverlust, g.abzuege.verlustAnteile, g.abzuege.steuerAuszahlung, g.plusCent], [{ verlustCent: 1_600_000, gespartCent: 384_000, nichtGerechnetCent: 0 }, -384_000, 0, -1_216_000]);
  assert.match(rechne(faellt).hinweise.join(" "), /Verlust eurer Anteile: .*GmbH 3\.840,00 €/);
  assert.match(rechne(faellt).annahmen.join(" "), /UG und GmbH gründet ihr neu für diese Wohnung und löst sie nach dem Verkauf auf\./);
  // Die Quellen zum Verlust stehen nur da, wenn es einen gibt
  const quellen = (mehr: Felder): number => rechne(mehr).quellen.filter((q) => /^§ (17|3c) EStG|H 17$/.test(q.titel)).length;
  assert.deepEqual([quellen(faellt), quellen({})], [3, 0]);
  // Es zählt der Satz bei der Auszahlung, mit Soli 3.840 + 211,20
  assert.equal(zahlen(rechne({ ...faellt, personen: [person({ steuersatz: "10", steuersatzVerkauf: "10", solidaritaetszuschlag: true })] }), "gmbh").anteilsverlust!.gespartCent, 405_120);
  // Mit Gewinn am Ende gibt es keinen Verlust
  assert.equal(zahlen(rechne(), "gmbh").anteilsverlust, null);
  // Vorher ausgeschüttet: Jahr 1 zahlt 11.314,62 aus. Jahr 2: 16.050 + 162.000 − 220.000 + 9.900 = −32.050, so viel fehlt auch am Ende
  const vorher = zahlen(rechne({ jahre: 2, kredit: ohneKredit, verkauf: { vertrag: "2028-12-01", wertentwicklung: "-10", kosten: "0" }, gmbh: { gruendungskosten: "0,00" } }), "gmbh");
  assert.deepEqual([vorher.abzuege.steuerAuszahlung, vorher.anteilsverlust], [271_551, { verlustCent: 3_205_000, gespartCent: 769_200, nichtGerechnetCent: 0 }]);
});

test("Ferienwohnung: Der Verlust der Anteile zählt ab 1 % und nur mit anderen Einkünften, sonst steht es da", () => {
  const zwei = (a: string, b: string): Felder => ({ verkauf: { wertentwicklung: "0" }, personen: [person({ anteile: { privat: "100", gbr: "100", firma: a } }), person({ name: "B (erfunden)", anteile: { privat: "0", gbr: "0", firma: b }, steuersatzAusschuettung: "20" })] });
  // 1 %: 15.840 × 60 % × 40 % = 3.801,60 und 160 × 60 % × 20 % = 19,20
  assert.deepEqual(zahlen(rechne(zwei("99", "1")), "gmbh").anteilsverlust, { verlustCent: 1_600_000, gespartCent: 382_080, nichtGerechnetCent: 0 });
  // 0,99 %: 15.841,60 × 60 % × 40 % = 3.801,98, und 158,40 fehlen
  const knapp = rechne(zwei("99,01", "0,99"));
  assert.deepEqual(zahlen(knapp, "gmbh").anteilsverlust, { verlustCent: 1_600_000, gespartCent: 380_198, nichtGerechnetCent: 15_840 });
  assert.match(knapp.ergebnis.join(" "), /UG und GmbH: [^.]+ hat weniger als 1 % der Anteile\. Die Regel für größere Anteile \(§ 17 EStG\) gilt dort nicht/);

  const ohne = rechne({ verkauf: { wertentwicklung: "0" }, verlusteVerrechenbar: false });
  assert.deepEqual([zahlen(ohne, "gmbh").anteilsverlust, zahlen(ohne, "gmbh").plusCent], [{ verlustCent: 1_600_000, gespartCent: 0, nichtGerechnetCent: 1_600_000 }, -1_600_000]);
  assert.match(ohne.ergebnis.join(" "), /nicht eingerechnet, weil „verlusteVerrechenbar“ false ist/);
  const k = ohne.kippgrenzen.find((x) => x.name === "GmbH")!;
  assert.ok(k.verlustFehlt.jahre.includes(1) && k.verlustFehlt.einnahmen!.bisCent >= 3_210_000);
  assert.match(k.text.at(-1)!, /Verlust eurer Anteile an Steuern sparen kann: bei Einnahmen zwischen .* und bei 1/);
  assert.doesNotMatch(rechne({ verkauf: { wertentwicklung: "0" } }).kippgrenzen.map((x) => x.text.join(" ")).join(" "), /Nicht eingerechnet ist/);
});

const beispiel = (name: string): Felder => JSON.parse(readFileSync(new URL(`../../../beispiel/${name}.json`, import.meta.url), "utf8")) as Felder;
const mit = (b: Felder, feld: string, neu: Felder): Felder => ({ ...(b[feld] as Felder), ...neu });

test("Ferienwohnung: Der erste Satz nennt Wege, die nicht gerechnet sind", () => {
  const b = beispiel("ferienwohnungsvergleich-bestand-2027");
  // Samstag, 17.05.2036: Privat und GbR fallen aus
  const v = berechneFerienwohnungsvergleich(JSON.stringify({ ...b, kredit: mit(b, "kredit", { betrag: "0.00" }), bestand: mit(b, "bestand", { vertrag: "2026-05-17" }), verkauf: mit(b, "verkauf", { vertrag: "2036-05-18" }) }));
  assert.match(v.ergebnis[0]!, /^Nicht gerechnet und deshalb nicht verglichen: Privat und GbR\. Dort kann auch mehr übrig bleiben/);
  assert.match(v.ergebnis[1]!, /am meisten übrig: UG, .* mehr als GmbH/);
  // Wer allein ist und „gbr“ auf null setzt, vermisst keine GbR
  assert.match(rechne().ergebnis[0]!, /^Mit diesen Zahlen/);
});

test("Ferienwohnung: Das Ergebnis sagt, wenn die offene Kürzung die Reihenfolge dreht", () => {
  const b = beispiel("ferienwohnungsvergleich-2027");
  const eine = { ...(b["personen"] as Felder[])[0], anteile: { privat: "100", gbr: "100", firma: "100" }, steuersatz: "42", steuersatzVerkauf: "42", steuersatzAusschuettung: "42" };
  const v = berechneFerienwohnungsvergleich(JSON.stringify({ ...b, jahre: 8, einnahmen: mit(b, "einnahmen", { gaeste: "60000.00" }), verkauf: mit(b, "verkauf", { vertrag: "2034-11-20" }), personen: [eine], gbr: null, auszahlung: "am-ende" }));
  assert.match(v.ergebnis[0]!, /^Mit diesen Zahlen und ohne erweiterte Kürzung lässt am meisten übrig: Privat/);
  assert.match(v.ergebnis[1]!, /offenen Frage: .*erweiterte Kürzung bei der Gewerbesteuer, liegt UG vorn\./);
  assert.match(v.ergebnis[1]!, /GmbH lässt dann 3\.956,41 € mehr übrig als Privat, ohne sie 23\.830,89 € weniger als Privat\./);
  assert.doesNotMatch(berechneFerienwohnungsvergleich(JSON.stringify(b)).ergebnis.join(" "), /offenen Frage/);
});

test("Ferienwohnung gehört schon: Für den Wechsel zählt der Steuersatz dieses Jahres", () => {
  const saetze = (felder: Felder): Felder => ({ ...bestand(), personen: [person(felder)] });
  const v = rechne(saetze({ steuersatzWechsel: "42", steuersatzVerkauf: "20" }));
  // Wechsel 38.000 × 42 % = 15.960. Der private Verkauf 68.700 × 20 % = 13.740 nimmt den anderen Satz
  assert.deepEqual([zahlen(v, "gmbh").abzuege.steuerWechsel, zahlen(v, "privat").abzuege.steuernVerkaufsjahr], [1_596_000, 612_000 + 1_374_000]);
  bricht(saetze({}), /steuersatzWechsel/);
  bricht(saetze({ steuersatzWechsel: "45,01" }), /„steuersatzWechsel“ liegt über 45 %/);
  bricht({ personen: [person({ steuersatzWechsel: "42" })] }, /„steuersatzWechsel“ gehört nur in die Datei, wenn die Wohnung schon euch gehört/);
});

test("Ferienwohnung ganz geerbt oder geschenkt: Es zählen die Werte des Vorgängers", () => {
  // Kauf der Eltern am 03.03.2001: Die zehn Jahre sind vorbei, der Wechsel und der private Verkauf bleiben frei
  const geerbt = rechne(bestand({ erwerb: "erbschaft", vertrag: "2001-03-03" }));
  assert.deepEqual([zahlen(geerbt, "gmbh").abzuege.steuerWechsel, zahlen(geerbt, "privat").verkauf.steuerpflichtig], [0, false]);
  assert.match(geerbt.hinweise.join(" "), /Die Wohnung ist geerbt: .*zuletzt gekauft hat, nicht der Wert bei der Erbschaft/);
  // Kauf des Vorgängers 2018: dieselbe Steuer, als hätte man selbst gekauft
  const geschenkt = rechne(bestand({ erwerb: "schenkung" }));
  assert.deepEqual([zahlen(geschenkt, "privat"), zahlen(geschenkt, "gmbh")], [zahlen(rechne(bestand()), "privat"), zahlen(rechne(bestand()), "gmbh")]);
  // Beide zusammen schreiben höchstens 135.000 ab: Es bleiben 1.000. 30.000 − 7.000 − 4.000 − 1.000 − 1.000 = 17.000
  assert.equal(zahlen(rechne(bestand({ erwerb: "erbschaft", vertrag: "1976-03-03", bisherAbgeschrieben: "134000,00", davonAbgezogen: "134000,00" })), "privat").gewinnErstesJahrCent, 1_700_000);
  bricht({ ...bestand({ erwerb: "schenkung" }), ausschluss: { teilweiseGeschenktOderGeerbt: true } }, /nur zum Teil geschenkt oder geerbt/);
  bricht(bestand({ erwerb: undefined }), /erwerb/);
});

test("Ferienwohnung: Kleinunternehmer mit eigener Nutzung bekommen keinen Rat, der auch abbricht", () => {
  const felder = { umsatzsteuer: klein, einnahmen: { gaeste: "32000,00" }, nutzung: { selbstnutzung: "jederzeit", vermietet: 200, selbst: 50, leer: 115 }, gewinnabsicht: "positiv", eigeneMiete: { angemessen: "2600,00", gezahlt: "2600,00" } };
  bricht(felder, /32\.000,00 €.*Normale Umsatzsteuer zusammen mit eigener Nutzung rechnet das Programm auch nicht/);
  assert.throws(() => rechne(felder), (f: Error) => !f.message.includes("Trag unter"));
  bricht({ umsatzsteuer: klein, einnahmen: { gaeste: "32000,00" } }, /Trag unter „umsatzsteuer“ für diesen Weg „regelbesteuert“ ein/);
});

test("Ferienwohnung: Die Kippgrenze sagt, warum die Suche endet, und findet einen Wechsel gleich nach einer Lücke", () => {
  const text = rechne({ umsatzsteuer: klein, einnahmen: { gaeste: "20000,00" } }).kippgrenzen[0]!.text.join(" ");
  assert.match(text, /Über 25\.000 € Einnahmen ist nichts verglichen: Privat geht dann nicht\. Mit 25\.001,00 € Umsatz im Jahr 2027 .*Grenze für Kleinunternehmer/);
  assert.doesNotMatch(rechne().kippgrenzen[0]!.text.join(" "), /nichts verglichen/);
  // Schritte von 1.000 €. Bis 1.249 € geht nichts, bis 1.500 € liegt der Weg vorn, danach Privat
  const d = { einnahmen: { gaeste: 4_000_000, davon19: 0, entwicklung: 0 }, kosten: { gaeste: { netto: 0, umsatzsteuer: 0 } } } as unknown as Ferienwohnungsvergleichsdatei;
  const abstand = (x: Ferienwohnungsvergleichsdatei): number | null => (x.einnahmen.gaeste < 125_000 ? null : x.einnahmen.gaeste <= 150_000 ? 1 : -1);
  assert.deepEqual(sucheNachEinnahmen(d, abstand, 1e12), [{ von: 125_000, bis: 150_000, mehrAls: 1 }, { von: 150_100, bis: 16_000_000, mehrAls: -1 }] satisfies Abschnitt[]);
});

test("Ferienwohnung geerbt mit Restschuld: Der Kredit aus dem Erbe ist keine Gegenleistung", () => {
  // BMF vom 14.03.2006, Tz. 1 und 23: dieselben Zahlen wie mit eigenem Kauf und demselben Kredit
  const geerbt = rechne(bestand({ erwerb: "erbschaft" }));
  assert.deepEqual(geerbt.wege.map((w) => w.zahlen), rechne(bestand()).wege.map((w) => w.zahlen));
  assert.match(geerbt.hinweise.join(" "), /Ein Kredit, der zum Erbe gehört, ändert daran nichts/);
  assert.doesNotMatch(rechne({ ...bestand({ erwerb: "erbschaft" }), kredit: ohneKredit }).hinweise.join(" "), /Kredit, der zum Erbe/);
  assert.doesNotMatch(rechne(bestand({ erwerb: "schenkung" })).hinweise.join(" "), /Kredit, der zum Erbe/);
  assert.match(FEWO_VERGLEICH_AUSSCHLUESSE.teilweiseGeschenktOderGeerbt, /bei einer Schenkung einen übernommenen Kredit\. Ein Kredit, der zum Erbe gehört, ist nicht gemeint/);
});

test("Ferienwohnung: Antrag und Verkaufspreis stehen in Hinweisen und Annahmen", () => {
  const v = berechneFerienwohnungsvergleich(JSON.stringify(beispiel("ferienwohnungsvergleich-2027")));
  assert.match(v.hinweise.join(" "), /Für Mia Muster und Ben Muster ist mit dem Antrag auf das Teileinkünfteverfahren gerechnet.*spätestens mit der Steuererklärung/);
  assert.doesNotMatch(v.einzelheiten.join(" "), /spätestens mit der Steuererklärung/);
  // 300.000 € zwölfmal mit 2 %, jedes Jahr auf Cent gerundet
  assert.equal(v.verkaufspreisCent, 38_047_254);
  assert.match(v.annahmen.join(" "), /Verkauft wird für 380\.472,54 €\. Das ist der Kaufpreis mit deiner Annahme/);
  assert.match(v.annahmen.join(" "), /UG und GmbH gründet ihr neu/);
  assert.match(rechne(bestand()).annahmen.join(" "), /Verkauft wird für 240\.000,00 €\. Das ist der heutige Wert/);
});

test("Ferienwohnung: Der Verlust der Anteile steht in einem eigenen Satz", () => {
  // UG: 116.000 zurück, gezahlt 130.500. Verlust 14.500 × 60 % × 40 % = 3.480
  const warum = rechne({ verkauf: { wertentwicklung: "0" } }).ergebnis.at(-1)!;
  assert.match(warum, /^Warum, .*3\.480,00 € Einkommensteuer\.$/);
  assert.doesNotMatch(warum, /Minus: gespart/);
});

test("Ferienwohnung: Beginnt die Kippgrenze erst ab einem Betrag, steht der Grund dabei", () => {
  // Kein Überschuss bis netto E × 5/6 = 2.000 + 4.000 + 1.000 + 3.300 = 10.300, also 12.360, mit 7 % 13.225,20
  for (const { name, text } of rechne({ verlusteVerrechenbar: false }).kippgrenzen) {
    assert.match(text[0]!, /zwischen 13\.200 € und/, name);
    assert.match(text[1]!, /^Unter 13\.200 € Einnahmen ist nichts verglichen: Privat geht dann nicht\. 2027 entsteht ein Verlust von .*„verlusteVerrechenbar“ ist false/, name);
  }
  assert.doesNotMatch(rechne().kippgrenzen.map((k) => k.text.join(" ")).join(" "), /^Unter| Unter /);
});

test("Ferienwohnung geschenkt mit Kredit: Der Hinweis nennt die Gegenleistung, beim Erbe und ohne Kredit nicht", () => {
  const text = (erwerb: string, kredit?: Felder): string => rechne({ ...bestand({ erwerb }), ...(kredit ? { kredit } : {}) }).hinweise.join(" ");
  const satz = /Der Kredit darf nicht mit der Schenkung übernommen sein/;
  assert.match(text("schenkung"), satz);
  assert.doesNotMatch(text("erbschaft"), satz);
  assert.doesNotMatch(text("schenkung", ohneKredit), satz);
});
