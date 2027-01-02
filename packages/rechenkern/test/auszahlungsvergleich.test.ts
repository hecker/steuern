import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ladeWissen } from "../src/gemeinsam/wissen.ts";
import { AUSZAHLUNG_AUSSCHLUESSE, type Auszahlungsvergleich, type Auszahlungsweg, berechneAuszahlungsvergleich, monatsbeitraege } from "../src/index.ts";
import { euro, pruefeKippgrenze, vorn } from "./kippgrenze-zweitrechnung.ts";

type Felder = Record<string, unknown>;
type Teile = { firma?: Felder; person?: Felder; gehalt?: Felder; holding?: Felder | null; ausschluss?: Felder };
const BEISPIEL = JSON.parse(readFileSync(new URL("../../../beispiel/auszahlungsvergleich-2027.json", import.meta.url), "utf8"));
/** Das Beispiel mit einzelnen anderen Angaben. undefined entfernt ein Feld. */
const datei = (teile: Teile = {}, oben: Felder = {}): string => JSON.stringify({
  ...BEISPIEL, firma: { ...BEISPIEL.firma, ...teile.firma }, person: { ...BEISPIEL.person, ...teile.person }, gehalt: { ...BEISPIEL.gehalt, ...teile.gehalt },
  holding: teile.holding === null ? null : { ...BEISPIEL.holding, gibtEsSchon: teile.firma?.inhaber === "meine-holding", ...teile.holding }, ausschluss: { ...BEISPIEL.ausschluss, ...teile.ausschluss }, ...oben,
});
const rechne = (teile: Teile = {}, oben: Felder = {}): Auszahlungsvergleich => berechneAuszahlungsvergleich(datei(teile, oben));
const wege = (a: Auszahlungsvergleich, art: string): Auszahlungsweg[] => a.gruppen.find((g) => g.art === art)?.wege ?? [];
const bricht = (inhalt: string, muster: RegExp): void => assert.throws(() => berechneAuszahlungsvergleich(inhalt), (f: Error) => muster.test(f.message) || assert.fail(f.message));

const VERSICHERT = { zusatzbeitrag: "2,9", kinderlosZuschlag: true, kinderUnter25: 0, sachsen: false, gesetzlichKrankenversichert: true, weitereAnstellung: false };
const PFLICHTIG: Teile = { firma: { anteil: "30", gewinn: "300000,00" }, gehalt: { sperrminoritaet: "keine", befreiung181: undefined, versicherung: VERSICHERT }, person: { zuVersteuerndesEinkommen: "0,00" } };
const w = ladeWissen("auszahlungsvergleich", 2027);
const angaben = { zusatzbeitrag: 2_900_000, kinderlosZuschlag: true, kinderUnter25: 0, sachsen: false };

test("Auszahlungsvergleich: Gehalt ohne Versicherungspflicht", () => {
  const [g] = wege(rechne(), "gehalt");
  // 60.000 / 12 = 5.000. Einkommen 10.000 + 60.000 − 1.230 = 68.770.
  // z = 5,0971: (173,10 z + 2.397) z + 1.034,87 = 17.749,8 → 17.749. Auf 10.000 allein fällt nichts an. Unter der Freigrenze für den Soli.
  assert.match(g!.name, /5\.000,00/);
  assert.deepEqual([g!.zahlen!.firmensteuernCent, g!.zahlen!.privateSteuerCent, g!.zahlen!.privatCent, g!.zahlen!.bleibtInFirmaCent], [0, 1_774_900, 4_225_100, 0]);
  // Eine andere Anstellung hat den Pauschbetrag verbraucht: 70.000 liegt in der Zone mit 42 %: 29.400 − 11.135,63 = 18.264,37
  assert.equal(wege(rechne({ person: { andererLohn: "ich" } }), "gehalt")[0]!.zahlen!.privateSteuerCent, 1_826_400);
});

test("Auszahlungsvergleich: Ausschüttung mit 25 % und mit Teileinkünfteverfahren", () => {
  const [abgeltung, persoenlich, teil] = wege(rechne(), "ausschuettung");
  // Firma: 60.000 × 15 % = 9.000, Soli 495, Gewerbesteuer 2.100 × 400 % = 8.400 → 17.895. Es bleiben 42.105.
  assert.equal(abgeltung!.zahlen!.firmensteuernCent, 1_789_500);
  // 41.105 × 25 % = 10.276,25, Soli 565,19
  assert.deepEqual([abgeltung!.zahlen!.privateSteuerCent, abgeltung!.zahlen!.privatCent], [1_084_144, 3_126_356]);
  // 60 % sind 25.263, mit 10.000 also 35.263: z = 1,7464 → 5.748,9
  assert.deepEqual([teil!.zahlen!.privateSteuerCent, teil!.zahlen!.privatCent, teil!.gehtNicht], [574_800, 3_635_700, null]);
  // 10.000 + 41.105 = 51.105: z = 3,3306 → 10.938,5, mehr als 10.841,44
  assert.equal(persoenlich!.zahlen!.privateSteuerCent, 1_093_800);
  assert.match(persoenlich!.gehtNicht ?? "", /nicht günstiger/);
});

test("Auszahlungsvergleich: Teileinkünfteverfahren erst ab 25 %, mit Tätigkeit ab 1 %", () => {
  const teil = (anteil: string, taetigMitEinfluss: boolean) => wege(rechne({ firma: { anteil, gewinn: "9000000,00" }, person: { taetigMitEinfluss }, gehalt: { befreiung181: undefined, status: "festgestellt-frei" } }), "ausschuettung")[2]!.gehtNicht;
  assert.equal(teil("25", false), null);
  assert.match(teil("24,999999", false) ?? "", /mindestens 25 %/);
  assert.equal(teil("1", true), null);
});

test("Auszahlungsvergleich: UG legt ein Viertel zurück, ab 25.000 € Stammkapital nicht mehr", () => {
  const ug = (stammkapital: string) => wege(rechne({ firma: { rechtsform: "ug", stammkapital } }), "ausschuettung")[0]!.zahlen!;
  // 42.105 / 4 = 10.526,25. Ausgeschüttet 31.578,75: 30.578,75 × 25 % = 7.644,69, Soli 420,45
  assert.deepEqual([ug("24999,00").bleibtInFirmaCent, ug("24999,00").privateSteuerCent, ug("24999,00").privatCent], [1_052_625, 806_514, 2_351_361]);
  assert.deepEqual([ug("25000,00").bleibtInFirmaCent, ug("25000,00").privatCent], [0, 3_126_356]);
});

test("Auszahlungsvergleich: Einlage kommt steuerfrei zurück, aber erst nach dem Gewinn des Vorjahres", () => {
  const einlage = (firma: Felder, person: Felder = {}) => wege(rechne({ firma, person }), "einlage")[0]!;
  assert.deepEqual([einlage({}).zahlen!.privatCent, einlage({}).zahlen!.privateSteuerCent, einlage({}).zahlen!.bleibtInFirmaCent], [3_000_000, 0, 1_210_500]);
  // 5.000 zählen als Gewinn: 4.000 × 25 % = 1.000, Soli 55
  const mitGewinn = { ausschuettbarerGewinn: "5000,00", einlagekonto: "25000,00" };
  assert.deepEqual([einlage(mitGewinn).zahlen!.privateSteuerCent, einlage(mitGewinn).zahlen!.privatCent], [105_500, 2_894_500]);
  // Ein Cent zu wenig im Einlagekonto oder bei den Anschaffungskosten: nicht gerechnet
  assert.match(einlage({ ...mitGewinn, einlagekonto: "24999,99" }).gehtNicht ?? "", /§ 27 Abs\. 2 KStG/);
  assert.equal(einlage({ ...mitGewinn, einlagekonto: "24999,99" }).zahlen, null);
  assert.notEqual(einlage({}, { anschaffungskosten: "30000,00" }).zahlen, null);
  assert.match(einlage({}, { anschaffungskosten: "29999,99" }).gehtNicht ?? "", /§ 17 Abs\. 4 EStG/);
  assert.match(einlage({ kapitalruecklage: "0,00" }).gehtNicht ?? "", /keine Kapitalrücklage/);
  // Halber Anteil: nur die Hälfte von Rücklage und Einlagekonto
  const halb = wege(rechne({ firma: { anteil: "50" }, gehalt: { befreiung181: undefined } }), "einlage")[0]!;
  assert.equal(halb.zahlen!.privatCent, 1_500_000);
});

test("Auszahlungsvergleich: Darlehen in beide Richtungen", () => {
  const a = rechne();
  assert.deepEqual([wege(a, "darlehen-zurueck")[0]!.zahlen!.privatCent, wege(a, "darlehen-zurueck")[0]!.zahlen!.bleibtInFirmaCent], [2_000_000, 2_210_500]);
  // Schuldet die Firma mehr, als nach Steuern da ist, kommt nur das zurück.
  assert.equal(wege(rechne({ person: { darlehenAnFirma: "90000,00" } }), "darlehen-zurueck")[0]!.zahlen!.privatCent, 4_210_500);
  const anMich = a.gruppen.find((g) => g.art === "darlehen-an-mich")!;
  assert.deepEqual([anMich.wege[0]!.zahlen!.privatCent, anMich.wege[0]!.zahlen!.schuldenCent], [4_210_500, 4_210_500]);
  // 42.105 × 5 % = 2.105,25
  assert.match(anMich.bedingungen.join(" "), /2\.105,25/);
  assert.match(anMich.risiken.join(" "), /verdeckte Gewinnausschüttung.*§ 43a GmbHG/);
  assert.match(rechne({}, { zinssatz: "0" }).gruppen.find((g) => g.art === "darlehen-an-mich")!.bedingungen.join(" "), /ohne Zinsen.*verdeckte/);
  assert.match(rechne({}, { zinssatz: "0,1" }).gruppen.find((g) => g.art === "darlehen-an-mich")!.risiken.join(" "), /außergewöhnlich niedriger Zins/);
});

test("Auszahlungsvergleich: über die Holding", () => {
  const [bleibt, abgeltung, , teil] = wege(rechne({ firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined } }), "holding");
  // 42.105 × 5 % = 2.105,25 − 2.000 Kosten = 105,25. KSt 15, Soli 0,82, Gewerbesteuer 3 × 400 % = 12. Mit Kosten 2.027,82
  assert.deepEqual([bleibt!.zahlen!.holdingCent, bleibt!.zahlen!.bleibtInHoldingCent, bleibt!.zahlen!.privatCent, bleibt!.gehtNicht], [202_782, 4_007_718, 0, null]);
  // 39.077,18 × 25 % = 9.769,30 (gerundet), Soli 537,31
  assert.deepEqual([abgeltung!.zahlen!.privateSteuerCent, abgeltung!.zahlen!.privatCent], [1_030_661, 2_977_057]);
  // 60 % sind 24.046,31, mit 10.000 also 34.046: z = 1,6247 → 5.386,2
  assert.equal(teil!.zahlen!.privateSteuerCent, 538_600);
  // Gehören die Anteile der Person, steht das dabei.
  assert.match(wege(rechne(), "holding")[0]!.gehtNicht ?? "", /anteilstausch/);
  assert.match(wege(rechne({ holding: null }), "holding")[0]!.gehtNicht ?? "", /keine Holding/);
  assert.match(wege(rechne({ holding: { laufendeKosten: "50000,00" } }), "holding")[0]!.gehtNicht ?? "", /deckt Kosten/);
});

test("Auszahlungsvergleich: Anteil der Holding an den Grenzen 10 % und 15 %", () => {
  const holdingCent = (anteil: string) => wege(rechne({ firma: { inhaber: "meine-holding", anteil, gewinn: "200000,00" }, gehalt: { befreiung181: undefined }, holding: { laufendeKosten: "0,00" } }, { betrag: "12000,00" }), "holding")[0]!.zahlen!.holdingCent;
  // Firma: 1.800 + 99 + 1.680 = 3.579, es kommen 8.421 an. 5 % sind 421,05: KSt 63, Soli 3,46.
  // Ab 15 %: Gewerbesteuer auf 400: 14 × 400 % = 56. Darunter auf 8.400: 294 × 400 % = 1.176
  assert.deepEqual([holdingCent("15"), holdingCent("14,999999"), holdingCent("10")], [12_246, 124_246, 124_246]);
  // Unter 10 %: KSt auf alles 1.263, Soli 69,46
  assert.equal(holdingCent("9,999999"), 250_846);
});

test("Auszahlungsvergleich: Mischung aus Gehalt und Ausschüttung", () => {
  const [abgeltung, , teil] = wege(rechne(), "mischung");
  // Gehalt 30.000: Einkommen 38.770, z = 2,0971 → 6.822. Rest 30.000: Steuern der Firma 4.500 + 247,50 + 4.200 = 8.947,50, ausgeschüttet 21.052,50.
  // 20.052,50 × 25 % = 5.013,13, Soli 275,72
  assert.deepEqual([abgeltung!.zahlen!.firmensteuernCent, abgeltung!.zahlen!.privateSteuerCent, abgeltung!.zahlen!.privatCent], [894_750, 1_211_085, 3_894_165]);
  // 60 % sind 12.631,50, mit 38.770 also 51.401: z = 3,3602 → 11.043
  assert.equal(teil!.zahlen!.privateSteuerCent, 1_104_300);
  const zuHoch = wege(rechne({}, { mischungen: [{ monatsgehalt: "5000,00" }] }), "mischung");
  assert.deepEqual([zuHoch.length, zuHoch[0]!.zahlen], [1, null]);
});

test("Sozialabgaben: Hand gerechnet, an den Grenzen und in Sachsen", () => {
  // 4.000: Kranken 292 + 58, Pflege 72 und 36 allein, Rente 372, Arbeitslosigkeit 52
  const b = monatsbeitraege(400_000, angaben, w);
  assert.deepEqual([b.kranken.person, b.pflege.person, b.pflege.firma, b.rente.firma, b.arbeitslos.firma], [35_000, 10_800, 7_200, 37_200, 5_200]);
  assert.deepEqual([b.firmaCent, b.personCent], [84_600, 88_200]);
  // Sachsen: 1,3 % = 52 beide, die Person allein 1 % + 0,9 % = 76
  assert.deepEqual(monatsbeitraege(400_000, { ...angaben, sachsen: true }, w).pflege, { person: 12_800, firma: 5_200 });
  // Über allen Grenzen: 6.375 × 7,3 % = 465,38, × 1,45 % = 92,44, × 1,8 % = 114,75, × 0,9 % = 57,38. 8.850 × 9,3 % = 823,05, × 1,3 % = 115,05
  const hoch = monatsbeitraege(1_000_000, angaben, w);
  assert.deepEqual([hoch.firmaCent, hoch.personCent], [161_067, 166_805]);
  assert.deepEqual(monatsbeitraege(885_000, angaben, w), hoch);
  assert.deepEqual(monatsbeitraege(637_500, angaben, w).kranken, hoch.kranken);
  assert.ok(monatsbeitraege(637_400, angaben, w).kranken.person < hoch.kranken.person);
  assert.ok(monatsbeitraege(884_900, angaben, w).rente.person < hoch.rente.person);
});

test("Auszahlungsvergleich: Gehalt mit Versicherungspflicht und Rest als Ausschüttung", () => {
  const [m] = wege(rechne(PFLICHTIG, { mischungen: [{ monatsgehalt: "4000,00" }] }), "mischung");
  // Einkommen: 46.770 − Rente 4.464 − Kranken (4.200 − 168) − Pflege 1.296 = 36.978. z = 1,9179 → 6.268. Netto 48.000 − 10.584 − 6.268 = 31.148.
  // Die Firma zahlt 58.152, Rest 1.848. Steuern darauf: 277 + 15,23 + 252 = 544,23. Ausgeschüttet 1.303,77: 75,94 + 4,17 = 80,11.
  assert.deepEqual(
    [m!.zahlen!.sozialabgabenFirmaCent, m!.zahlen!.sozialabgabenPersonCent, m!.zahlen!.firmensteuernCent, m!.zahlen!.privateSteuerCent, m!.zahlen!.privatCent],
    [1_015_200, 1_058_400, 54_423, 634_811, 3_237_166],
  );
});

test("Auszahlungsvergleich: Umlagen stehen beim Gehalt mit Versicherungspflicht", () => {
  assert.match(rechne(PFLICHTIG).gruppen[0]!.risiken.join(" "), /Umlagen.*Berufsgenossenschaft.*fehlen hier/);
  assert.doesNotMatch(rechne().gruppen[0]!.risiken.join(" "), /Umlagen/);
});

test("Auszahlungsvergleich: höchstes Gehalt, das mit dem Anteil der Firma in den Betrag passt", () => {
  const gehalt = (betrag: string) => wege(rechne(PFLICHTIG, { betrag, mischungen: [] }), "gehalt")[0]!;
  // 12 × (4.000 + 846) = 58.152
  assert.match(gehalt("58152,00").name, /4\.000,00/);
  assert.equal(gehalt("58152,00").zahlen!.bleibtInFirmaCent, 0);
  assert.match(gehalt("58151,99").name, /3\.999,99/);
});

test("Auszahlungsvergleich: Übergangsbereich und Minijob werden nicht gerechnet", () => {
  const mit = (monatsgehalt: string, teile: Teile = PFLICHTIG) => wege(rechne(teile, { mischungen: [{ monatsgehalt }] }), "mischung")[0]!;
  assert.equal(mit("2000,00").zahlen, null);
  assert.match(mit("2000,00").gehtNicht ?? "", /Übergangsbereich/);
  assert.notEqual(mit("2000,01").zahlen, null);
  // Ohne Versicherungspflicht gibt es die Grenze nicht.
  assert.notEqual(mit("500,00", {}).zahlen, null);
});

test("Auszahlungsvergleich: Status in der Sozialversicherung", () => {
  const text = (teile: Teile) => rechne(teile).gruppen[0]!.bedingungen.join(" ");
  const anteil = (a: string, gehalt: Felder): Teile => ({ firma: { anteil: a, gewinn: "900000,00" }, gehalt: { befreiung181: undefined, sperrminoritaet: "keine", ...gehalt } });
  assert.match(text(anteil("50", {})), /in der Regel keine Pflicht/);
  bricht(datei(anteil("49,999999", {})), /Versicherungspflicht.*„versicherung“/);
  bricht(datei(anteil("50", { versicherung: VERSICHERT })), /keine Versicherungspflicht/);
  assert.match(text(anteil("49,999999", { versicherung: VERSICHERT })), /in der Regel Pflicht/);
  // Der Bescheid geht vor, auch bei einem kleinen Gehalt, das nach dem Anteil ein Minijob wäre.
  const frei = { ...anteil("30", { status: "festgestellt-frei" }) };
  assert.match(berechneAuszahlungsvergleich(datei(frei, { betrag: "6000,00", mischungen: [] })).gruppen[0]!.bedingungen.join(" "), /festgestellt, dass keine Pflicht/);
  assert.match(text(anteil("60", { status: "festgestellt-pflichtig", versicherung: VERSICHERT })), /festgestellt, dass Pflicht/);
  // Anteile in der Holding: ohne Bescheid kein Gehalt
  const holding: Teile = { firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined } };
  assert.match(wege(rechne(holding), "gehalt")[0]!.gehtNicht ?? "", /Bescheid/);
  assert.notEqual(wege(rechne({ ...holding, gehalt: { ...holding.gehalt, status: "festgestellt-frei" } }), "gehalt")[0]!.zahlen, null);
});

test("Auszahlungsvergleich: Bedingungen für das Gehalt", () => {
  const bedingungen = (firma: Felder, gehalt: Felder = {}) => rechne({ firma, gehalt }).gruppen[0]!.bedingungen.join(" ");
  // Nach 60.000 Gehalt bleiben genau 60.000: Faustregel erfüllt. Ein Cent weniger: nicht.
  assert.match(bedingungen({ gewinn: "120000,00" }), /mindestens genauso viel/);
  assert.match(bedingungen({ gewinn: "119999,99" }), /weniger als die Gehälter/);
  // Andere Gehälter zählen mit: 72.000 + 60.000 = 132.000, es bleiben 130.000
  assert.match(bedingungen({ gewinn: "190000,00" }, { weitereGehaelter: "6000,00" }), /132\.000,00 €\. Danach bleiben 130\.000,00 €.*weniger als die Gehälter/);
  assert.match(bedingungen({}), /vorher klar vereinbart.*genau so gezahlt/);
  const ohne = rechne({ gehalt: { befreiung181: false } });
  for (const art of ["gehalt", "darlehen-an-mich", "mischung"]) assert.match(wege(ohne, art)[0]!.gehtNicht ?? "", /§ 181 BGB/);
});

test("Auszahlungsvergleich: nicht mehr als der eigene Anteil am Gewinn", () => {
  const erster = (gewinn: string) => wege(rechne({ firma: { anteil: "50", gewinn }, gehalt: { befreiung181: undefined } }), "ausschuettung")[0]!.gehtNicht;
  assert.equal(erster("120000,00"), null);
  assert.match(erster("119999,00") ?? "", /höchstens 59\.999,50/);
});

test("Auszahlungsvergleich: auf jedem Weg ergeben alle Teile den Betrag", () => {
  const faelle: [Teile, Felder][] = [
    [{}, {}], [PFLICHTIG, {}], [PFLICHTIG, { betrag: "187654,32", mischungen: [{ monatsgehalt: "2000,01" }, { monatsgehalt: "9123,45" }] }],
    [{ firma: { rechtsform: "ug", stammkapital: "1000,00", ausschuettbarerGewinn: "7777,77" }, holding: { rechtsform: "ug", stammkapital: "500,00" } }, { betrag: "98765,43" }],
    [{ firma: { inhaber: "meine-holding", anteil: "12", gewinn: "5000000,00" }, gehalt: { befreiung181: undefined, status: "festgestellt-frei" } }, { betrag: "123456,78" }],
    [{ firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined, status: "festgestellt-frei" } }, { betrag: "2100,00", mischungen: [{ monatsgehalt: "50,00" }] }],
    [{ holding: { gibtEsSchon: true }, person: { kinder: [{ freibetraege: "halb" }, { freibetraege: "voll" }] } }, {}],
    [{ person: { zusammenveranlagung: true, zuVersteuerndesEinkommen: "180000,00", freierPauschbetrag: "2000,00" } }, { betrag: "139999,99" }],
  ];
  for (const [teile, oben] of faelle) {
    const a = rechne(teile, oben);
    for (const { zahlen: z, rechenweg, name } of a.gruppen.flatMap((g) => g.wege)) {
      if (!z) continue;
      const { schuldenCent, ...rest } = z;
      assert.equal(Object.values(rest).reduce((x, y) => x + y, 0), a.betragCent, name);
      assert.ok(Object.values(z).every((x) => Number.isSafeInteger(x)), name);
      assert.ok(Object.values({ ...z, privatCent: 0 }).every((x) => x >= 0), name);
      assert.ok(schuldenCent <= a.betragCent);
      assert.equal(a.betragCent + rechenweg.slice(0, -1).reduce((x, y) => x + y.cent, 0), rechenweg.at(-1)!.cent, name);
    }
  }
});

test("Auszahlungsvergleich: Kosten einer vorhandenen Holding auf jedem Weg, einer geplanten nur über sie", () => {
  const privat = (a: Auszahlungsvergleich) => a.gruppen.flatMap((g) => g.wege).map((x) => x.zahlen?.privatCent ?? null);
  const geplant = rechne();
  const vorhanden = rechne({ holding: { gibtEsSchon: true } });
  // Wege an dich: je 2.000 weniger. Wege über die Holding haben die Kosten in beiden Fällen schon, auch in der Steuer der Holding.
  const ueberHolding = geplant.gruppen.flatMap((g) => g.wege.map(() => g.art === "holding"));
  assert.deepEqual(privat(vorhanden), privat(geplant).map((x, i) => (x === null || ueberHolding[i] ? x : x - 200_000)));
  assert.match(vorhanden.annahmen.join(" "), /2\.000,00 € hast du auf jedem Weg, deshalb sind sie überall abgezogen/);
  assert.match(geplant.annahmen.join(" "), /nur geplant.*2\.000,00 € sind nur bei den Wegen über sie abgezogen/);
  assert.doesNotMatch(rechne({ holding: null }).annahmen.join(" "), /Holding/);
  // Anteile in der Holding: Gehalt 42.251 − 2.000. Die Mischung geht über die Holding und zieht die Kosten nur einmal ab.
  const a = rechne({ firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined, status: "festgestellt-frei" } });
  assert.deepEqual([wege(a, "gehalt")[0]!.zahlen!.privatCent, wege(a, "gehalt")[0]!.zahlen!.holdingCent], [4_025_100, 200_000]);
  // 21.052,50 × 5 % = 1.052,63 − 2.000 ist unter null: keine Steuer der Holding
  assert.equal(wege(a, "mischung")[0]!.zahlen!.holdingCent, 200_000);
  // Höhere Kosten als Geld auf dem Weg: 42.105 − 50.000
  assert.equal(wege(rechne({ holding: { gibtEsSchon: true, laufendeKosten: "50000,00" } }), "darlehen-an-mich")[0]!.zahlen!.privatCent, -789_500);
  bricht(datei({ firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined }, holding: { gibtEsSchon: false } }), /„gibtEsSchon“ true/);
  bricht(datei({ holding: { gibtEsSchon: undefined } }), /„gibtEsSchon“ fehlt/);
});

test("Auszahlungsvergleich: der Pauschbetrag hängt am eigenen Lohn, nicht an dem des Ehepartners", () => {
  const steuer = (andererLohn: string) => wege(rechne({ person: { zusammenveranlagung: true, zuVersteuerndesEinkommen: "50000,00", andererLohn } }), "gehalt")[0]!.zahlen!.privateSteuerCent;
  // Auf 50.000: 2 × 2.850 = 5.700. Mit Pauschbetrag 108.770: 2 × 12.121 = 24.242. Ohne 110.000: 2 × 12.347 = 24.694, also 452 mehr.
  assert.deepEqual([steuer("nein"), steuer("ehepartner"), steuer("ich"), steuer("beide")], [1_854_200, 1_854_200, 1_899_400, 1_899_400]);
  for (const alt of [true, false, undefined]) bricht(datei({ person: { zusammenveranlagung: true, andererLohn: alt } }), /Wer bekommt schon anderen Lohn.*"ehepartner" oder "beide"/);
  for (const partner of ["ehepartner", "beide"]) bricht(datei({ person: { andererLohn: partner } }), /zählt nur bei „zusammenveranlagung“ true/);
});

test("Auszahlungsvergleich: Vertrag mit sich selbst auch unter 100 % und mit Holding", () => {
  const bedingungen = (teile: Teile, art: string) => rechne(teile).gruppen.find((g) => g.art === art)!.bedingungen.join(" ");
  const sechzig: Teile = { firma: { anteil: "60" }, gehalt: { befreiung181: undefined } };
  const holding: Teile = { firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined, status: "festgestellt-frei" } };
  for (const art of ["gehalt", "darlehen-an-mich"]) {
    assert.match(bedingungen(sechzig, art), /Satzung sie davon befreit.*§ 181 BGB/, art);
    assert.doesNotMatch(bedingungen(sechzig, art), /Für deine Holding/);
    assert.match(bedingungen(holding, art), /§ 181 BGB.*Für deine Holding unterschreibst du auch selbst/, art);
  }
});

test("Auszahlungsvergleich: Kinder, Freibetrag oder Kindergeld auf jedem Weg neu geprüft", () => {
  const steuer = (person: Felder) => wege(rechne({ person }), "gehalt")[0]!.zahlen!.privateSteuerCent;
  const voll = { freibetraege: "voll" };
  // Je Kind 9.756 Freibetrag oder 3.108 Kindergeld. Auf 50.000 spart der Freibetrag 5.700 − 3.202 = 2.498: Kindergeld.
  // Auf 108.770: 24.242 − 20.750 = 3.492, dann 20.750 − 17.424 = 3.326: beide Male Freibetrag. 17.424 + 2 × 3.108 = 23.640, minus 5.700.
  assert.equal(steuer({ zusammenveranlagung: true, zuVersteuerndesEinkommen: "50000,00", kinder: [voll, voll] }), 1_794_000);
  // Halb: 4.878 oder 1.554. Auf 80.000: 75.122 → 20.415, Soli 65 × 11,9 % = 7,73. Auf 138.770: 133.892 → 45.099, Soli 2.480,44. Kindergeld hebt sich auf.
  assert.equal(steuer({ zuVersteuerndesEinkommen: "80000,00", kinder: [{ freibetraege: "halb" }] }), 2_468_400 + 247_271);
  // Teileinkünfte: 80.000 + 25.263 = 105.263, mit Freibetrag 100.385 → 42.161,7 − 11.135,63 = 31.026. Soli 31.026 × 5,5 % = 1.706,43, höchstens 10.676 × 11,9 % = 1.270,44
  const teil = wege(rechne({ person: { zuVersteuerndesEinkommen: "80000,00", kinder: [{ freibetraege: "halb" }] } }), "ausschuettung")[2]!;
  assert.equal(teil.zahlen!.privateSteuerCent, 3_102_600 + 127_044 - 2_041_500 - 773);
  bricht(datei({ person: { kinder: undefined } }), /„kinder“ fehlt/);
});

test("Sozialabgaben: Abschlag für das zweite bis fünfte Kind, nur für die Person", () => {
  const pflege = (kinderUnter25: number, sachsen = false) => monatsbeitraege(400_000, { ...angaben, kinderlosZuschlag: false, kinderUnter25, sachsen }, w).pflege;
  // 4.000 × 1,8 % = 72. Je Kind ab dem zweiten 0,25 % = 10 weniger, höchstens 40
  assert.deepEqual([1, 2, 3, 5, 6].map((n) => pflege(n).person), [7_200, 6_200, 5_200, 3_200, 3_200]);
  assert.equal(pflege(5).firma, 7_200);
  // Sachsen: 52 + (1 − 0,25) % = 30
  assert.deepEqual(pflege(2, true), { person: 8_200, firma: 5_200 });
  bricht(datei({ ...PFLICHTIG, gehalt: { ...PFLICHTIG.gehalt, versicherung: { ...VERSICHERT, kinderUnter25: 1 } } }), /passen nicht zusammen/);
  bricht(datei({ ...PFLICHTIG, person: { kinder: [{ freibetraege: "halb" }] } }), /Mit Kindergeld für ein eigenes Kind/);
});

test("Auszahlungsvergleich: ohne Zuschlag und ohne Kinder unter 25 kommt eine Rückfrage", () => {
  const text = (v: object) => rechne({ ...PFLICHTIG, gehalt: { ...PFLICHTIG.gehalt, versicherung: { ...VERSICHERT, ...v } } }).hinweise.join("\n");
  assert.match(text({ kinderlosZuschlag: false }), /alle deine Kinder 25 oder älter.*§ 55 Abs\. 3 SGB XI/);
  assert.doesNotMatch(text({}), /alle deine Kinder 25/);
  assert.doesNotMatch(text({ kinderlosZuschlag: false, kinderUnter25: 1 }), /alle deine Kinder 25/);
});

test("Auszahlungsvergleich: feste Reihenfolge und keine Empfehlung", () => {
  const arten = ["gehalt", "ausschuettung", "einlage", "darlehen-zurueck", "darlehen-an-mich", "holding", "mischung"];
  for (const person of [{}, { zuVersteuerndesEinkommen: "300000,00" }]) {
    const a = rechne({ person });
    assert.deepEqual(a.gruppen.map((g) => g.art), arten);
    const text = JSON.stringify({ ...a, nichtUnterstuetzt: [] });
    assert.doesNotMatch(text, /am besten|beste[rn]? Weg|lohnt sich|wir empfehlen|solltest|vorteilhaft|am meisten/i);
    for (const g of a.gruppen) assert.ok(g.bedingungen.length > 0 && g.risiken.length > 0, g.art);
  }
});

test("Auszahlungsvergleich: der Tarif von 2026 rechnet mit denselben Regeln zur Ausschüttung wie 2027", () => {
  for (const wert of ["kapitalertragsteuer", "soliSatz", "teileinkuenfteSteuerfrei", "teileinkuenfteKosten", "teileinkuenfteBeteiligung", "teileinkuenfteMitTaetigkeit"]) {
    assert.equal(ladeWissen("ausschuettung", 2026).wert(wert), ladeWissen("ausschuettung", 2027).wert(wert), wert);
  }
  // 130.800 × 24,7 % = 32.307,60, aufgerundet
  assert.equal(w.wert("altersvorsorgeHoechstens"), Math.ceil(130_800 * 247 / 1000) * 100);
});

test("Auszahlungsvergleich: Abbrüche", () => {
  for (const [frage, text] of Object.entries(AUSZAHLUNG_AUSSCHLUESSE)) {
    assert.throws(() => rechne({ ausschluss: { [frage]: true } }), (f: Error) => f.message.includes(text), frage);
    bricht(datei({ ausschluss: { [frage]: undefined } }), new RegExp(`„${frage}“ fehlt`));
  }
  bricht(datei({}, { jahr: 2026 }), /Auszahlungsvergleich: Das Steuerjahr 2026 wird nicht unterstützt/);
  bricht(datei({}, { betrag: "140000,01" }), /höher als der Gewinn/);
  bricht(datei({ firma: { anteil: "0,999999" }, gehalt: { befreiung181: undefined } }), /mindestens 1 %/);
  bricht(datei({ firma: { stammkapital: "24999,99" } }), /mindestens 25\.000,00/);
  bricht(datei({ firma: { hebesatz: 279 } }), /hebesatz/);
  bricht(datei({ person: { freierPauschbetrag: "1000,01" } }), /höchstens 1\.000,00/);
  bricht(datei({ firma: { inhaber: "meine-holding" }, gehalt: { befreiung181: undefined }, holding: null }), /braucht es den Abschnitt „holding“/);
  bricht(datei({ gehalt: { befreiung181: undefined } }), /„befreiung181“ fehlt/);
  bricht(datei({ ...PFLICHTIG, gehalt: { ...PFLICHTIG.gehalt, versicherung: { ...VERSICHERT, gesetzlichKrankenversichert: false } } }), /privater Krankenversicherung/);
  bricht(datei({ ...PFLICHTIG, gehalt: { ...PFLICHTIG.gehalt, versicherung: { ...VERSICHERT, weitereAnstellung: true } } }), /zweite Anstellung/);
  bricht(datei({}, { unbekannt: 1 }), /unbekannt/);
});

test("Auszahlungsvergleich: Die Kippgrenze von Hand und mit einem zweiten Rechenweg", () => {
  const teile: Teile = { firma: { gewinn: "5000,00" }, person: { zuVersteuerndesEinkommen: "70000,00", andererLohn: "ich" }, holding: null };
  const oben = (betrag: number): Felder => ({ betrag: euro(betrag), mischungen: [] });
  const zahlen = (betrag: number): number[] => {
    const a = rechne(teile, oben(betrag));
    const beste = (art: string): number => Math.max(...wege(a, art).filter((x) => x.gehtNicht === null).map((x) => x.zahlen!.privatCent));
    return [beste("gehalt"), beste("ausschuettung")];
  };
  // 4.100: Gehalt 341,66 im Monat = 4.099,92, davon 42 % gerundet 1.721 → 2.378,92. Ausschüttung: 1.224,83 Steuer der Firma und 494,57 eigene → 2.380,60
  // 4.200: Gehalt 4.200 − 1.764 = 2.436,00. Ausschüttung 4.200 − 1.252,65 − 513,61 = 2.433,74
  assert.deepEqual([zahlen(410_000), zahlen(420_000)], [[237_892, 238_060], [243_600, 243_374]]);
  const k = rechne(teile, oben(300_000)).kippgrenze!;
  assert.deepEqual([k.abschnitte.at(-1), k.jetzt, k.bis], [{ ab: 420_000, vorn: "Gehalt" }, 300_000, 500_000]);
  pruefeKippgrenze({ ...k, abschnitte: k.abschnitte }, 10_000, 1, (x) => vorn({ Gehalt: zahlen(x)[0]!, Ausschüttung: zahlen(x)[1]! }));
});

test("Auszahlungsvergleich: Mit Mischungen stimmt die Kippgrenze mit einzelnen Läufen überein", () => {
  const k = rechne().kippgrenze!;
  assert.ok(k.abschnitte.length > 1);
  pruefeKippgrenze(k, 10_000, 30, (x) => {
    const a = rechne({}, { betrag: euro(x) });
    const beste = (liste: Auszahlungsweg[]): number => Math.max(...liste.filter((y) => y.gehtNicht === null && y.zahlen?.bleibtInHoldingCent === 0).map((y) => y.zahlen!.privatCent));
    const gemischt = new Map<string, number>();
    for (const y of wege(a, "mischung")) {
      if (y.gehtNicht !== null || !y.zahlen) continue;
      const name = `${y.name.split("Rest: ")[0]}Rest: Ausschüttung`;
      gemischt.set(name, Math.max(gemischt.get(name) ?? -Infinity, y.zahlen.privatCent));
    }
    return vorn({ Gehalt: beste(wege(a, "gehalt")), Ausschüttung: beste(wege(a, "ausschuettung")), ...Object.fromEntries(gemischt) });
  });
});

test("Auszahlungsvergleich: Wo nichts zu vergleichen ist, steht der Grund", () => {
  const ug = rechne({ firma: { rechtsform: "ug", stammkapital: "1000,00" } });
  assert.equal(ug.kippgrenze, null);
  assert.match(ug.kippgrenzeFehlt!, /Die UG behält .* ein Viertel als Rücklage/);
  // Pflichtig: bis 2.000 € im Monat rechnet das Programm nicht. Bei 30 % Anteil gibt es höchstens 30 % vom Gewinn.
  const gruende = rechne(PFLICHTIG).kippgrenze!;
  assert.equal(gruende.abschnitte[0]!.vorn, null);
  assert.match(gruende.nichtVerglichen.join(" "), /Versicherungspflicht ist bis 2\.000,00 € im Monat nicht gerechnet/);
  assert.match(gruende.nichtVerglichen.join(" "), /Nach deinem Anteil/);
});

test("Auszahlungsvergleich: Auch ein kurzes Stück mit einer Mischung fehlt nicht, egal welcher Betrag in der Datei steht", () => {
  const mit = (betrag: number, gewinn = "480000,00"): Auszahlungsvergleich => rechne({ firma: { gewinn } }, { betrag: euro(betrag), mischungen: [{ monatsgehalt: "5000,00" }] });
  const MISCHUNG = "Gehalt 5.000,00 € im Monat, Rest: Ausschüttung";
  const erwartet = [{ ab: 10_000, vorn: "Gehalt" }, { ab: 6_010_000, vorn: MISCHUNG }, { ab: 6_420_000, vorn: "Gehalt" }];
  for (const betrag of [6_000_000, 6_160_000]) assert.deepEqual(mit(betrag).kippgrenze!.abschnitte, erwartet);
  // Bei 61.600 € bleiben mit der Mischung 160,46 € mehr
  const a = mit(6_160_000);
  const beste = (art: string): number => Math.max(...wege(a, art).filter((x) => x.gehtNicht === null).map((x) => x.zahlen!.privatCent));
  assert.deepEqual([beste("gehalt"), beste("mischung")], [4_318_096, 4_334_142]);
  // Auch beim höchsten erlaubten Gewinn
  assert.deepEqual(mit(6_000_000, "10000000,00").kippgrenze!.abschnitte.map((x) => x.vorn), ["Gehalt", MISCHUNG, "Gehalt"]);
});
