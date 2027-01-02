import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { DARLEHENSVERTRAG_AUSSCHLUESSE, type Darlehensergebnis, berechneDarlehen, berechneHolding, berechneSchenkung, leseHolding, umfang } from "@steuern/rechenkern";
import { angaben, rechne as rechneGmbh } from "./gmbh-hilfe.ts";
import { ausgabe } from "./hilfe.ts";

type Datei = Record<string, any>;
const HEUTE = "2027-06-15";
const ausschluss = Object.fromEntries(Object.keys(DARLEHENSVERTRAG_AUSSCHLUESSE).map((k) => [k, false]));

/** 12.000 € zu 6 % ab 01.01.2026, zwölf gleiche Monatsraten */
const familie = (rest: Datei = {}): Datei => ({
  format: "steuern-darlehen/1", fall: "familie", name: "Probe", geber: "Ada (erfunden)", nehmer: "Ben (erfunden)",
  zinssatz: "6", zinsmethode: "30/360", letzterTagZaehlt: false,
  auszahlungen: [{ datum: "2026-01-01", betrag: "12000,00" }],
  rueckzahlung: { art: "gleiche-rate", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: "2027-01-01" },
  zahlungen: null, schriftlichAm: "2025-12-20", sicherheit: null, vergleichszins: null, nehmerZiehtZinsenAb: false,
  familie: { unabhaengig: true, fuerAnschaffung: true }, ausschluss, ...rest,
});
/** 50.000 € zu 4 %, Zinsen jeden 31. Dezember, 30/360: 2.000 € im Jahr */
const firma = (fall: string, rest: Datei = {}, anteil = "100"): Datei => familie({
  fall, zinssatz: "4", letzterTagZaehlt: true, auszahlungen: [{ datum: "2026-01-01", betrag: "50000,00" }],
  rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2026-12-31", ende: "2030-12-31" },
  nehmerZiehtZinsenAb: true, familie: undefined, gesellschaft: { person: "gesellschafter", anteil, geschaeftsfuehrer: false }, ...rest,
});
const rechne = (d: Datei, jahr = 2026, heute = HEUTE): Darlehensergebnis => berechneDarlehen(JSON.stringify(d), jahr, heute);
const bricht = (d: Datei, muster: RegExp, jahr = 2026, heute = HEUTE): void => {
  assert.throws(() => rechne(d, jahr, heute), (f: unknown) => { assert.match(String((f as Error).message), muster); return true; });
};
const endfaellig = (datum: string, ende: string | null, rest: Datei = {}) => ({
  auszahlungen: [{ datum, betrag: "100000,00" }], rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende }, ...rest,
});
const stand = (e: Darlehensergebnis, punkt: string) => e.fremdvergleich.find((p) => p.punkt === punkt)?.stand;

test("Gleiche Rate: aus der Laufzeit gerechnet", () => {
  const { plan } = rechne(familie());
  // 12.000 × 0,5 % / (1 − 1,005^−12) = 1.032,797 €, aufgerundet 1.032,80 €
  assert.equal(plan.betragCent, 103280);
  assert.equal(plan.zeilen.length, 12);
  const [erste, zweite] = plan.zeilen;
  assert.deepEqual([erste!.zinsenCent, erste!.tilgungCent, erste!.restCent], [6000, 97280, 1102720]);
  // 11.027,20 × 0,5 % = 55,136
  assert.deepEqual([zweite!.zinsenCent, zweite!.zahlungCent], [5514, 103280]);
  const letzte = plan.zeilen.at(-1)!;
  assert.equal(letzte.restCent, 0);
  assert.ok(letzte.zahlungCent <= 103280 && letzte.zahlungCent > 103260);
  assert.equal(plan.zeilen.reduce((s, z) => s + z.tilgungCent, 0), 1200000);
});

test("Zahlungstag am Wochenende oder Feiertag: nächster Werktag (§ 193 BGB)", () => {
  const { plan } = rechne(familie());
  const bis = Object.fromEntries(plan.zeilen.map((z) => [z.faellig, z.zahlbarBis]));
  assert.equal(bis["2026-02-01"], "2026-02-02"); // Sonntag
  assert.equal(bis["2026-04-01"], "2026-04-01"); // Mittwoch
  assert.equal(bis["2026-05-01"], "2026-05-04"); // Tag der Arbeit, ein Freitag
  assert.equal(bis["2026-08-01"], "2026-08-03"); // Samstag
  assert.equal(bis["2027-01-01"], "2027-01-04"); // Neujahr, ein Freitag
});

test("Feiertag nur in manchen Ländern verschiebt nicht, steht aber als Hinweis da", () => {
  // Der 06.01.2026 ist ein Dienstag.
  const e = rechne(familie({ auszahlungen: [{ datum: "2025-12-06", betrag: "12000,00" }], schriftlichAm: "2025-12-01", rueckzahlung: { art: "gleiche-tilgung", rhythmus: "monat", ersteZahlung: "2026-01-06", ende: null, betrag: "1000,00" } }));
  assert.equal(e.plan.zeilen[0]!.zahlbarBis, "2026-01-06");
  assert.ok(e.hinweise.some((h) => h.includes("Heilige Drei Könige")));
});

test("Gleiche Tilgung: Zinsen sinken mit dem Rest", () => {
  const e = rechne(familie({
    zinssatz: "4", letzterTagZaehlt: true, schriftlichAm: "2025-01-01", auszahlungen: [{ datum: "2025-01-01", betrag: "10000,00" }],
    rueckzahlung: { art: "gleiche-tilgung", rhythmus: "jahr", ersteZahlung: "2025-12-31", ende: "2029-12-31" },
  }));
  assert.equal(e.plan.betragCent, 200000);
  assert.deepEqual(e.plan.zeilen.map((z) => z.zinsenCent), [40000, 32000, 24000, 16000, 8000]);
  assert.equal(e.plan.zinsenCent, 120000);
  assert.deepEqual(e.planjahre.map((j) => [j.jahr, j.zinsenEntstandenCent, j.kapitalEndeCent]), [[2025, 40000, 800000], [2026, 32000, 600000], [2027, 24000, 400000], [2028, 16000, 200000], [2029, 8000, 0]]);
});

test("Gleiche Tilgung: teilt sich der Betrag nicht glatt, ist die letzte Zahlung kleiner", () => {
  const e = rechne(familie({ zinssatz: "0", auszahlungen: [{ datum: "2026-01-01", betrag: "100,00" }], rueckzahlung: { art: "gleiche-tilgung", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: "2026-04-01" } }));
  assert.deepEqual(e.plan.zeilen.map((z) => z.tilgungCent), [3334, 3334, 3332]);
});

test("Vereinbarte Rate mit Ende: der Rest ist am Ende fällig", () => {
  const e = rechne(familie({ rueckzahlung: { art: "gleiche-rate", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: "2026-04-01", betrag: "1060,00" } }));
  // 60 Zinsen; 11.000 × 0,5 % = 55; 9.995 × 0,5 % = 49,975
  assert.deepEqual(e.plan.zeilen.map((z) => [z.zinsenCent, z.tilgungCent]), [[6000, 100000], [5500, 100500], [4998, 999500]]);
});

test("Rate deckt die Zinsen nicht: Abbruch, auch bei genau gleich", () => {
  const plan = (betrag: string) => familie({ rueckzahlung: { art: "gleiche-rate", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: null, betrag } });
  bricht(plan("60,00"), /reicht nicht einmal für die Zinsen/);
  bricht(plan("60,01"), /auch nach 600 Zahlungen nicht/);
});

test("Monatsende: 31., 30. und der Schalter für alle Monatsenden", () => {
  const tage = (ersteZahlung: string, rest: Datei = {}) => rechne(familie({ rueckzahlung: { art: "gleiche-tilgung", rhythmus: "monat", ersteZahlung, ende: null, betrag: "3000,00", ...rest } })).plan.zeilen.map((z) => z.faellig);
  assert.deepEqual(tage("2026-01-31"), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  assert.deepEqual(tage("2026-04-30", { immerMonatsende: true }), ["2026-04-30", "2026-05-31", "2026-06-30", "2026-07-31"]);
  assert.deepEqual(tage("2026-04-30", { immerMonatsende: false }), ["2026-04-30", "2026-05-30", "2026-06-30", "2026-07-30"]);
  bricht(familie({ rueckzahlung: { art: "gleiche-tilgung", rhythmus: "monat", ersteZahlung: "2026-04-30", ende: null, betrag: "3000,00" } }), /immerMonatsende/);
});

test("Zinsmethoden und Schaltjahr", () => {
  const jahre = (zinsmethode: string) => rechne(familie({ ...endfaellig("2027-01-01", "2028-12-31"), zinssatz: "3,65", letzterTagZaehlt: true, zinsmethode, schriftlichAm: null }), 2027).planjahre.map((j) => j.zinsenEntstandenCent);
  // 100.000 × 3,65 % / 365 = 10,00 € je Tag, 2028 hat 366 Tage
  assert.deepEqual(jahre("act/365"), [365000, 366000]);
  assert.deepEqual(jahre("30/360"), [365000, 365000]);
  // 365.000 × 365/360 = 370.069,4 Cent, × 366/360 = 371.083,3 Cent
  assert.deepEqual(jahre("act/360"), [370069, 371083]);
});

test("Erster und letzter Zinstag: nur einer oder beide", () => {
  const tag = (letzterTagZaehlt: boolean) => rechne(familie({ ...endfaellig("2026-04-01", "2026-04-11"), zinssatz: "3,65", zinsmethode: "act/365", letzterTagZaehlt })).plan.zinsenCent;
  assert.deepEqual([tag(false), tag(true)], [10000, 11000]);
});

test("10-Tage-Regel: Zinsen für das alte Jahr, Anfang Januar gezahlt", () => {
  const zahlungen = (datum: string) => [{ datum, zinsen: "2000,00", tilgung: "0,00" }];
  const zinsen = (datum: string, jahr: number) => rechne(firma("an-gesellschaft", { zahlungen: zahlungen(datum) }, "50"), jahr).steuer.zinsenCent;
  // Fällig am 31.12.2026, Zinsen für 2026
  assert.deepEqual([zinsen("2027-01-10", 2026), zinsen("2027-01-10", 2027)], [200000, 0]);
  assert.deepEqual([zinsen("2027-01-11", 2026), zinsen("2027-01-11", 2027)], [0, 200000]);
  assert.deepEqual([zinsen("2026-12-31", 2026), zinsen("2026-12-31", 2027)], [200000, 0]);
});

test("10-Tage-Regel: fällig am 1. Januar im Plan, auch ohne Ende", () => {
  const e = rechne(firma("an-gesellschaft", { letzterTagZaehlt: false, rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2027-01-01", ende: null } }));
  assert.equal(e.steuer.zinsenCent, 200000);
});

test("10-Tage-Regel: nicht bei Zinsen in einer Summe, und offen bei einem Zeitraum über zwei Jahre", () => {
  const summe = rechne(firma("an-gesellschaft", { rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2026-12-31" }, zahlungen: [{ datum: "2027-01-05", zinsen: "2000,00", tilgung: "50000,00" }] }, "50"));
  assert.equal(summe.steuer.zinsenCent, 0);
  const quer = rechne(firma("an-gesellschaft", { rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2027-01-05", ende: null }, zahlungen: [{ datum: "2027-01-05", zinsen: "2000,00", tilgung: "0,00" }] }, "50"), 2027);
  assert.equal(quer.steuer.zinsenCent, 200000);
  assert.ok(quer.hinweise.some((h) => h.startsWith("Offen: Die Zinsen")));
});

const mitAnteil = (anteil: string, zahlungsfaehig?: string, person = "gesellschafter") => ({ gesellschaft: { person, anteil, geschaeftsfuehrer: false, ...(zahlungsfaehig ? { zahlungsfaehig } : {}) }, ...(person === "gesellschafter" ? {} : { beherrschung: "nein" }) });

test("Mehr als die Hälfte der Anteile: fällige Zinsen zählen auch ohne Zahlung (BFH, VIII R 30/23)", () => {
  const zinsen = (jahr: number, rest: Datei, heute = HEUTE) => rechne(firma("an-gesellschaft", { zahlungen: [], ...rest }), jahr, heute).steuer.zinsenCent;
  // 50.000 × 4 % = 2.000 €, fällig am 31.12.2026, nichts gezahlt
  assert.equal(zinsen(2026, mitAnteil("100", "ja")), 200000);
  assert.equal(zinsen(2026, mitAnteil("50,01", "ja")), 200000);
  assert.equal(zinsen(2026, mitAnteil("50", "ja")), 0);
  assert.equal(zinsen(2026, mitAnteil("100", "nein")), 0);
  assert.equal(zinsen(2026, mitAnteil("100", "unklar")), null);
  assert.equal(zinsen(2026, mitAnteil("100")), null);
  // Am Tag der Fälligkeit kann noch gezahlt werden, am Tag danach ist es zu spät.
  assert.equal(zinsen(2026, mitAnteil("100"), "2026-12-31"), 0);
  assert.equal(zinsen(2026, mitAnteil("100"), "2027-01-01"), null);
  // Die Zinsen für 2027 sind am 15.06.2027 noch nicht fällig, die für 2026 zählen nicht noch einmal.
  assert.equal(zinsen(2027, mitAnteil("100")), 0);

  const offen = rechne(firma("an-gesellschaft", { zahlungen: [], ...mitAnteil("100", "unklar") }));
  assert.match(offen.steuer.text, /Offen: Zinsen waren fällig.*„zahlungsfaehig“/);
  bricht(firma("an-gesellschaft", mitAnteil("100", "vielleicht")), /zahlungsfaehig/);
});

test("Mehr als die Hälfte der Anteile: spätere Zahlung zählt nicht doppelt", () => {
  const e = (jahr: number, zahlungsfaehig: string | undefined, datum = "2027-03-01", zinsen = "2000,00") => rechne(firma("an-gesellschaft", { zahlungen: [{ datum, zinsen, tilgung: "0,00" }], ...mitAnteil("100", zahlungsfaehig) }), jahr).steuer.zinsenCent;
  assert.deepEqual([e(2026, "ja"), e(2027, "ja")], [200000, 0]);
  assert.deepEqual([e(2026, "nein"), e(2027, "nein")], [0, 200000]);
  assert.deepEqual([e(2026, undefined), e(2027, undefined)], [null, null]);
  // Bis 10. Januar zählt die Zahlung ohnehin zu 2026: keine Frage nötig.
  assert.deepEqual([e(2026, undefined, "2027-01-10"), e(2027, undefined, "2027-01-10")], [200000, 0]);
  assert.deepEqual([e(2026, undefined, "2027-01-11"), e(2026, "ja", "2027-01-11")], [null, 200000]);
  // 1.500 € pünktlich, 500 € fehlen
  assert.deepEqual([e(2026, "ja", "2026-12-31", "1500,00"), e(2026, "nein", "2026-12-31", "1500,00")], [200000, 150000]);
});

test("Mehr als die Hälfte der Anteile: nichts fällig, kein Hinweis", () => {
  const summe = rechne(firma("an-gesellschaft", { rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2030-12-31" }, zahlungen: [] }));
  assert.equal(summe.steuer.zinsenCent, 0);
  assert.ok(![...summe.hinweise, summe.steuer.text].some((h) => h.startsWith("Offen") || h.includes("VIII R 30/23")));
  // Nahestehende Person: offen, gezählt bei Zahlung
  const nahe = rechne(firma("an-gesellschaft", { zahlungen: [], ...mitAnteil("100", undefined, "nahestehende-person") }));
  assert.equal(nahe.steuer.zinsenCent, 0);
  assert.ok(nahe.hinweise.some((h) => h.includes("auch für eine nahestehende Person")));
  // Nach dem Ende läuft das Darlehen weiter.
  const danach = rechne(firma("an-gesellschaft", { rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2026-06-30" }, zahlungen: [], ...mitAnteil("100", "ja") }));
  // 50.000 × 4 % × 180/360
  assert.equal(danach.steuer.zinsenCent, 100000);
  assert.ok(danach.hinweise.some((h) => h.startsWith("Offen: Nach dem letzten vereinbarten Zahlungstag")));
});

test("Nach einer Sondertilgung gehören Zinsen zum richtigen Jahr", () => {
  const datei = (rest: Datei) => ({
    auszahlungen: [{ datum: "2025-01-01", betrag: "50000,00" }], schriftlichAm: "2024-12-20", rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2025-12-31", ende: "2030-12-31" },
    // 2025: 50.000 × 4 % × 181/360 = 1.005,56 und 10.000 × 4 % × 179/360 = 198,89; gerundet zusammen 1.204,44 €. 2026: 10.000 × 4 % = 400 €
    zahlungen: [{ datum: "2025-07-01", zinsen: "0,00", tilgung: "40000,00" }, { datum: "2025-12-31", zinsen: "1204,44", tilgung: "0,00" }, { datum: "2027-01-05", zinsen: "400,00", tilgung: "0,00" }], ...rest,
  });
  for (const jahre of [
    [2025, 2026, 2027].map((jahr) => rechne(firma("an-gesellschaft", datei({})), jahr).steuer.zinsenCent),
    [2025, 2026, 2027].map((jahr) => rechne(familie({ zinssatz: "4", letzterTagZaehlt: true, ...datei({}) }), jahr).steuer.zinsenCent),
  ]) assert.deepEqual(jahre, [120444, 40000, 0]);
});

test("Wenige Tage vor dem Termin gezahlt: Zinsen bis zum Termin", () => {
  const beispiel: Datei = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../beispiel/darlehen-2026.json"), "utf8"));
  const mit = (tage: string[]) => ({ ...beispiel, zahlungen: beispiel["zahlungen"].map((z: Datei, i: number) => ({ ...z, datum: tage[i] })) });
  const e = rechne(mit(["2026-06-29", "2026-09-29", "2026-12-30"]), 2026, "2027-01-15");
  assert.deepEqual([e.jahreswerte.zinsenEntstandenCent, e.jahreswerte.zinsenOffenEndeCent, e.jahreswerte.kapitalEndeCent, e.steuer.zinsenCent], [82500, 0, 1800000, 82500]);
  assert.deepEqual(e.rueckstaende, []);
  // 2.000 × 5 % / 360 = 0,28 € je Tag, im Juni und im September. Der 30. und der 31. Dezember zählen bei 30/360 als ein Tag.
  assert.ok(e.hinweise.some((h) => h.includes("wenige Tage vor dem Termin") && h.includes("0,56 € weniger")));
  assert.equal(e.holdingdatei, null);
  assert.ok(e.hinweise.some((h) => h.includes("„holding“ rechnet Zinsen nur bis zum Tag der Zahlung")));
  // Fünf Tage gehen, sechs nicht.
  assert.equal(rechne(mit(["2026-06-25", "2026-09-30", "2026-12-31"])).jahreswerte.zinsenEntstandenCent, 82500);
  bricht(mit(["2026-06-24", "2026-09-30", "2026-12-31"]), /mehr Zinsen gezahlt als entstanden\. Prüf Tage und Beträge/);
  // Nach Tagen gezahlte Zinsen bleiben nach Tagen gerechnet: 300 − 0,28
  const genau = mit(["2026-06-29", "2026-09-30", "2026-12-31"]);
  genau["zahlungen"][0].zinsen = "299,72";
  const g = rechne(genau);
  assert.deepEqual([g.jahreswerte.zinsenEntstandenCent, g.jahreswerte.zinsenOffenEndeCent], [82472, 0]);
  assert.notEqual(g.holdingdatei, null);
});

test("Der Eintrag für die Abschlussdatei rechnet durch, auch ohne Zinsen", () => {
  for (const zinslos of [true, false]) {
    const e = rechne(firma("an-gesellschaft", {
      auszahlungen: [{ datum: "2026-01-01", betrag: "50000,00" }], zahlungen: [],
      ...(zinslos ? { zinssatz: "0", rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2030-12-31" } } : {}),
    }));
    const eintrag = e.abschlussdatei!.darlehen;
    assert.equal("ueber25Prozent" in eintrag, !zinslos);
    // 50.000 € neu auf dem Konto, die Zinsen sind am Jahresende noch nicht bezahlt
    const a = rechneGmbh(zinslos ? [] : [ausgabe("ohne-umsatzsteuer", "2026-12-31", { kategorie: "schuldzinsenUebrige", netto: "2000,00", steuer: "0,00", zahlungsdatum: null })], angaben("80000,00", { darlehen: [eintrag] }));
    assert.equal(a.folgejahr.darlehen[0]!["vorjahr"], "50000,00");
    assert.equal(a.jahresergebnisCent, zinslos ? 0 : -200000);
  }
});

test("Steuer in der Familie: 25 % mit Soli, Ausnahme nur bei Abzug und Beherrschung", () => {
  const zahlungen = [{ datum: "2026-12-31", zinsen: "1000,00", tilgung: "0,00" }];
  const basis = { ...endfaellig("2026-01-01", "2030-12-31"), zinssatz: "1", letzterTagZaehlt: true, rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2026-12-31", ende: "2030-12-31" }, zahlungen };
  const privat = rechne(familie(basis)).steuer;
  // 1.000 × 25 % = 250, × 5,5 % = 13,75
  assert.deepEqual([privat.weg, privat.steuerCent, privat.solidaritaetszuschlagCent], ["abgeltungsteuer", 25000, 1375]);
  const weg = (beherrschung: string) => rechne(familie({ ...basis, nehmerZiehtZinsenAb: true, beherrschung })).steuer;
  assert.equal(weg("nein").weg, "abgeltungsteuer");
  assert.deepEqual([weg("ja").weg, weg("ja").steuerCent], ["persoenlicher-satz", null]);
  assert.deepEqual([weg("unklar").weg, weg("unklar").steuerCent], ["offen", null]);
  bricht(familie({ ...basis, nehmerZiehtZinsenAb: true }), /beherrschung/);
});

test("Steuer beim Gesellschafter: Grenze von 10 %", () => {
  const weg = (anteil: string) => rechne(firma("an-gesellschaft", {}, anteil)).steuer.weg;
  assert.equal(weg("9,99"), "abgeltungsteuer");
  assert.equal(weg("9,999999"), "abgeltungsteuer");
  assert.equal(weg("10"), "persoenlicher-satz");
  const nahe = (beherrschung: string, anteil: string) => rechne(firma("an-gesellschaft", { beherrschung, gesellschaft: { person: "nahestehende-person", anteil, geschaeftsfuehrer: false } })).steuer.weg;
  assert.deepEqual([nahe("ja", "10"), nahe("nein", "10"), nahe("unklar", "10"), nahe("ja", "9")], ["persoenlicher-satz", "abgeltungsteuer", "offen", "abgeltungsteuer"]);
  assert.equal(rechne(firma("von-gesellschaft")).steuer.weg, "gesellschaft");
  assert.equal(rechne(firma("von-gesellschaft")).steuer.zinsenCent, 200000);
});

test("Zinsvorteil: Urteil des BFH vom 31.07.2024, II R 20/22", () => {
  const e = rechne(familie({
    zinssatz: "1", vergleichszins: { satz: "2,81", quelle: "Statistik (Urteil)", vom: "2026-01-01" },
    auszahlungen: [{ datum: "2026-01-01", betrag: "1875768,05" }], rueckzahlung: { art: "endfaellig", rhythmus: "jahr", ersteZahlung: "2027-01-01", ende: null },
  })).zinsvorteil!;
  const [gesetz, vergleich] = e.varianten;
  assert.deepEqual([vergleich!.jahresvorteilCent, vergleich!.wertCent], [3395140, 31574802]);
  // So rechnete das Finanzamt: 1.875.768,05 × 4,5 % = 84.409,56 × 9,3
  assert.deepEqual([gesetz!.jahresvorteilCent, gesetz!.wertCent], [8440956, 78500891]);
  assert.deepEqual([e.faktor, e.genau, e.am], [9.3, true, "2026-01-01"]);

  const schenkung = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../beispiel/schenkung-2026.json"), "utf8"));
  const steuer = berechneSchenkung(JSON.stringify({ ...schenkung, am: e.am, verhaeltnis: "geschwister", positionen: [{ was: "Zinsvorteil", betrag: "315748,02" }], fruehere: [] }), HEUTE);
  assert.equal(steuer.steuerCent, 5914000);
});

test("Zinsvorteil: feste Laufzeit, Obergrenze, offene Fälle und keiner", () => {
  const vorteil = (datei: Datei) => rechne(familie({ zinssatz: "0", ...datei })).zinsvorteil;
  // 100.000 × 5,5 % = 5.500 × 4,388 (fünf Jahre)
  const fuenf = vorteil(endfaellig("2026-01-01", "2031-01-01"))!;
  assert.deepEqual([fuenf.varianten[0]!.wertCent, fuenf.genau], [2413400, true]);
  // Ein Tag mehr: sechs Jahre, Obergrenze
  const mehr = vorteil(endfaellig("2026-01-01", "2031-01-02"))!;
  assert.deepEqual([mehr.varianten[0]!.wertCent, mehr.genau], [2823150, false]);
  const ratenweise = vorteil({ rueckzahlung: { art: "gleiche-tilgung", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: "2027-01-01" } })!;
  assert.deepEqual([ratenweise.faktor, ratenweise.genau], [0.974, false]);
  assert.equal(vorteil(endfaellig("2026-01-01", "2056-01-01"))!.faktor, 14.933);
  assert.equal(vorteil(endfaellig("2026-01-01", "2056-01-02"))!.faktor, null);
  assert.equal(vorteil({ ...endfaellig("2026-01-01", null), auszahlungen: [{ datum: "2026-01-01", betrag: "1,00" }, { datum: "2026-02-01", betrag: "1,00" }] })!.faktor, null);
  assert.equal(vorteil({ zinssatz: "5,5" }), null);
  assert.equal(vorteil({ zinssatz: "5,49" })!.varianten.length, 1);
  assert.equal(rechne(firma("an-gesellschaft", { zinssatz: "0", rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: null } })).zinsvorteil, null);
});

test("Pünktlich, zu spät, zu wenig, Sondertilgung", () => {
  const plan = { rueckzahlung: { art: "gleiche-rate", rhythmus: "monat", ersteZahlung: "2026-02-01", ende: "2026-04-01", betrag: "1060,00" } };
  const e = (zahlungen: Datei[], heute = "2026-03-20") => rechne(familie({ ...plan, zahlungen }), 2026, heute);
  const [feb, maerz] = [{ datum: "2026-02-02", zinsen: "60,00", tilgung: "1000,00" }, { datum: "2026-03-02", zinsen: "55,00", tilgung: "1005,00" }];
  // Der 1. Februar und der 1. März 2026 sind Sonntage.
  assert.deepEqual(e([feb, maerz]).rueckstaende, []);
  assert.equal(stand(e([feb, maerz]), "Zahlungen wie vereinbart"), "liegt-vor");
  assert.deepEqual(e([feb]).rueckstaende, [{ faellig: "2026-03-01", zahlbarBis: "2026-03-02", erfuelltAm: null }]);
  assert.deepEqual(e([feb], "2026-03-02").rueckstaende, []);
  assert.deepEqual(e([feb, { ...maerz, datum: "2026-03-03" }]).rueckstaende, [{ faellig: "2026-03-01", zahlbarBis: "2026-03-02", erfuelltAm: "2026-03-03" }]);
  assert.equal(e([{ ...feb, tilgung: "999,90" }, maerz]).rueckstaende.length, 2);
  // Tilgung allein ersetzt keine Zinsen.
  assert.equal(e([{ datum: "2026-02-02", zinsen: "0,00", tilgung: "5000,00" }], "2026-02-20").rueckstaende.length, 1);
  // Alles am 2. Februar zurück: 30 Tage volle Zinsen und ein Tag, danach nichts mehr offen
  const frueh = e([{ datum: "2026-02-02", zinsen: "62,00", tilgung: "12000,00" }]);
  assert.deepEqual([frueh.rueckstaende, frueh.jahreswerte.kapitalEndeCent, frueh.jahreswerte.zinsenOffenEndeCent], [[], 0, 0]);
});

test("Unmögliche Zahlungen brechen ab", () => {
  const mit = (zahlung: Datei, heute = HEUTE) => bricht(firma("an-gesellschaft", { zahlungen: [zahlung] }), muster, 2026, heute);
  let muster = /mehr zurückgezahlt als ausgezahlt/;
  mit({ datum: "2026-12-31", zinsen: "0,00", tilgung: "50000,01" });
  muster = /0,01 € mehr Zinsen gezahlt als entstanden/;
  mit({ datum: "2026-12-31", zinsen: "2000,01", tilgung: "0,00" });
  muster = /liegt in der Zukunft/;
  mit({ datum: "2026-12-31", zinsen: "2000,00", tilgung: "0,00" }, "2026-12-30");
  muster = /hat keinen Betrag/;
  mit({ datum: "2026-12-31", zinsen: "0,00", tilgung: "0,00" });
  muster = /vor der ersten Auszahlung/;
  mit({ datum: "2025-12-31", zinsen: "1,00", tilgung: "0,00" });
});

test("Jahr ohne Darlehen und Jahr ohne Wissen brechen ab", () => {
  bricht(familie(), /beginnt erst am 01\.01\.2026/, 2025);
  bricht(familie({ zahlungen: [{ datum: "2026-02-02", zinsen: "62,00", tilgung: "12000,00" }] }), /lief das Darlehen nicht mehr/, 2027);
  bricht(familie(), /Steuerjahr 2028 wird nicht unterstützt/, 2028);
});

test("Fremdvergleich: Vertrag, Sicherheit und Zins", () => {
  assert.equal(stand(rechne(familie({ schriftlichAm: "2026-01-01" })), "Schriftlicher Vertrag"), "liegt-vor");
  assert.equal(stand(rechne(familie({ schriftlichAm: "2026-01-02" })), "Schriftlicher Vertrag"), "klaeren");
  assert.equal(stand(rechne(familie({ schriftlichAm: null })), "Schriftlicher Vertrag"), "fehlt");
  assert.equal(stand(rechne(familie()), "Sicherheit"), "entfaellt");
  assert.equal(stand(rechne(familie({ familie: { unabhaengig: true, fuerAnschaffung: false } })), "Sicherheit"), "fehlt");
  // Ob der Zins üblich ist, sagt das Programm nie, auch nicht bei gleichem Vergleichszins.
  const gleich = rechne(familie({ vergleichszins: { satz: "6", quelle: "Angebot", vom: "2025-12-15" } }));
  assert.equal(stand(gleich, "Höhe der Zinsen"), "klaeren");
  assert.equal(stand(rechne(familie({ ...endfaellig("2026-01-01", null) })), "Laufzeit und Rückzahlung"), "klaeren");
});

test("Warnungen: verdeckte Gewinnausschüttung, Geschäftsführer, Rangrücktritt", () => {
  const warnt = (d: Datei, muster: RegExp) => rechne(d).warnungen.some((w) => muster.test(w));
  const vergleich = (satz: string) => ({ vergleichszins: { satz, quelle: "Angebot", vom: "2025-12-15" } });
  // 50.000 × 1 % = 500 €
  assert.ok(warnt(firma("an-gesellschaft", vergleich("3")), /über deinem Vergleichszins.*500,00 €/));
  assert.ok(!warnt(firma("an-gesellschaft", vergleich("5")), /Vergleichszins/));
  assert.ok(warnt(firma("von-gesellschaft", vergleich("5")), /unter deinem Vergleichszins.*500,00 €/));
  assert.ok(!warnt(firma("von-gesellschaft", vergleich("4")), /Vergleichszins/));
  assert.ok(warnt(firma("von-gesellschaft", { zinssatz: "0", rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2030-12-31" } }), /kostet keine Zinsen/));
  const spaet = { schriftlichAm: "2026-01-02" };
  assert.ok(warnt(firma("an-gesellschaft", spaet, "50,01"), /vor der Auszahlung geschlossen/));
  assert.ok(!warnt(firma("an-gesellschaft", spaet, "50"), /vor der Auszahlung geschlossen/));
  assert.ok(warnt(firma("an-gesellschaft", { zahlungen: [] }), /nicht so gezahlt wie vereinbart/));
  // Nur Vorsorge, keine Warnung zu diesem Darlehen
  assert.ok(!warnt(firma("an-gesellschaft"), /Rangrücktritt/));
  assert.ok(rechne(firma("an-gesellschaft")).hinweise.some((h) => h.includes("Rangrücktritt")));
  for (const fall of ["an-gesellschaft", "von-gesellschaft"]) assert.ok(rechne(firma(fall, { ...spaet, ...vergleich(fall === "an-gesellschaft" ? "3" : "5"), zahlungen: [] })).warnungen.every((w) => !w.includes("einer verdeckte ")));
  // Zinslos: 50.000 × 5 % = 2.500 €
  const zinslos = { zinssatz: "0", rueckzahlung: { art: "endfaellig", rhythmus: "ende", ende: "2030-12-31" } };
  assert.ok(warnt(firma("von-gesellschaft", { ...zinslos, ...vergleich("5") }), /kostet keine Zinsen.*2\.500,00 €/));
  assert.ok(warnt(firma("an-gesellschaft", vergleich("3")), /eine Ausschüttung und kein Zins/));
  const chef = (fall: string) => firma(fall, { gesellschaft: { person: "gesellschafter", anteil: "100", geschaeftsfuehrer: true } });
  assert.ok(warnt(chef("von-gesellschaft"), /§ 43a GmbHG/));
  assert.ok(!warnt(chef("an-gesellschaft"), /§ 43a GmbHG/));
  assert.ok(rechne(firma("von-gesellschaft")).hinweise.some((h) => h.includes("Prokura")));
  assert.deepEqual(rechne(familie()).warnungen, []);
});

test("Jeder Ausschluss bricht ab, fehlende Antworten auch", () => {
  for (const frage of Object.keys(DARLEHENSVERTRAG_AUSSCHLUESSE)) bricht(familie({ ausschluss: { ...ausschluss, [frage]: true } }), /Nicht unterstützt: /);
  const { verzicht: _, ...ohne } = ausschluss;
  bricht(familie({ ausschluss: ohne }), /„verzicht“ fehlt/);
  for (const feld of ["zahlungen", "schriftlichAm", "sicherheit", "vergleichszins", "letzterTagZaehlt"]) bricht(familie({ [feld]: undefined }), new RegExp(`„${feld}“ fehlt`));
  bricht(familie({ tippfehler: 1 }), /tippfehler/);
  const texte = umfang().find((u) => u.titel.startsWith("Darlehen"))!;
  assert.deepEqual(texte.ausschluesse, Object.values(DARLEHENSVERTRAG_AUSSCHLUESSE));
});

test("Werte für die Holdingdatei: Der Jahresabschluss kommt auf dieselben Zinsen und Salden", () => {
  const faelle: [string, string, string, number][] = [["an-gesellschaft", "2300", "2310", -1], ["von-gesellschaft", "1300", "1310", 1]];
  for (const [fall, konto, zinskonto] of faelle) {
    for (const zinsmethode of ["30/360", "act/365", "act/360"]) {
      for (const letzterTagZaehlt of [true, false]) {
        const e = rechne(firma(fall, {
          zinssatz: "4,37", zinsmethode, letzterTagZaehlt, auszahlungen: [{ datum: "2026-02-17", betrag: "50000,00" }], schriftlichAm: "2026-02-01",
          rueckzahlung: { art: "gleiche-tilgung", rhythmus: "quartal", ersteZahlung: "2026-05-17", ende: null, betrag: "7000,00" },
          zahlungen: [{ datum: "2026-05-18", zinsen: "500,00", tilgung: "7000,00" }, { datum: "2026-08-31", zinsen: "300,00", tilgung: "7000,00" }],
        }));
        const d: Datei = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../beispiel/holding-2026.json"), "utf8"));
        d.vorjahr = { ...d.vorjahr, salden: { "1500": "100000,00", "2000": "25000,00", "2010": "75000,00" }, verlustvortragKoerperschaftsteuer: "0,00", verlustvortragGewerbesteuer: "0,00", einlagekonto: "75000,00" };
        d.beteiligungen = [];
        d.annahmen = {};
        d.darlehen = [{ ...e.holdingdatei!.darlehen, marktueblich: true }];
        d.vorgaenge = e.holdingdatei!.vorgaenge;
        const fluss = (36000 + -800) * (fall === "an-gesellschaft" ? 1 : -1);
        d.jahresende = { bank: `${100000 + fluss},00`, rueckstellungAbschluss: "0,00", wertminderungen: [] };
        const a = berechneHolding(leseHolding(JSON.stringify(d)));
        const saldo = (k: string) => Math.abs(a.saldenliste.find((s) => s.konto === k)?.saldoCent ?? 0);
        assert.deepEqual([saldo(konto), saldo(zinskonto)], [e.jahreswerte.kapitalEndeCent, e.jahreswerte.zinsenOffenEndeCent], `${fall} ${zinsmethode} ${letzterTagZaehlt}`);
      }
    }
  }
});

test("Werte für die Dateien nur, wenn sie passen", () => {
  const gezahlt = { zahlungen: [{ datum: "2026-12-31", zinsen: "1500,00", tilgung: "0,00" }] };
  const e = rechne(firma("an-gesellschaft", gezahlt, "60"));
  assert.equal(e.holdingdatei, null);
  assert.deepEqual(e.abschlussdatei, { darlehen: { name: "Probe", art: "gesellschafter", vorjahr: "0,00", jahresende: "50000,00", zinsen: "2000,00", ueber25Prozent: true }, zinsaufwandCent: 200000, davonOffenCent: 50000 });
  assert.equal(rechne(firma("an-gesellschaft", gezahlt, "25")).abschlussdatei?.darlehen["ueber25Prozent"], false);
  assert.equal(rechne(firma("an-gesellschaft")).holdingdatei, null);
  const voll = rechne(firma("an-gesellschaft", gezahlt));
  assert.ok(!("marktueblich" in voll.holdingdatei!.darlehen));
  assert.ok(voll.hinweise.some((h) => h.includes("marktueblich")));
  assert.equal(rechne(firma("von-gesellschaft", gezahlt)).abschlussdatei, null);
});

test("Zufall: Plan geht auf, Jahreszinsen ergeben zusammen die Zinsen des Plans", () => {
  let x = 7;
  const zufall = (n: number) => (x = (x * 48271) % 2147483647) % n;
  for (let i = 0; i < 150; i++) {
    const betrag = 100000 + zufall(20000000);
    const jahre = 1 + zufall(12);
    const e = rechne(familie({
      zinssatz: `${zufall(12)},${zufall(100)}`, zinsmethode: ["30/360", "act/365", "act/360"][zufall(3)], letzterTagZaehlt: zufall(2) === 1, schriftlichAm: null,
      auszahlungen: [{ datum: `2026-01-${String(1 + zufall(28)).padStart(2, "0")}`, betrag: `${Math.trunc(betrag / 100)},${String(betrag % 100).padStart(2, "0")}` }],
      rueckzahlung: { art: ["gleiche-rate", "gleiche-tilgung"][zufall(2)], rhythmus: ["monat", "quartal", "halbjahr", "jahr"][zufall(4)], ersteZahlung: `2026-02-${String(1 + zufall(27)).padStart(2, "0")}`, ende: `${2026 + jahre}-03-15` },
    }));
    assert.equal(e.plan.zeilen.reduce((s, z) => s + z.tilgungCent, 0), betrag);
    assert.equal(e.plan.zeilen.at(-1)!.restCent, 0);
    assert.ok(e.plan.zeilen.at(-1)!.zahlungCent <= Math.max(...e.plan.zeilen.slice(0, -1).map((z) => z.zahlungCent)));
    assert.equal(e.planjahre.reduce((s, j) => s + j.zinsenEntstandenCent, 0), e.plan.zinsenCent);
    assert.equal(e.planjahre.at(-1)!.zinsenOffenEndeCent, 0);
  }
});

/** Wert am Tag des Verzichts: 5.000 € */
const verzicht = (datum: string, betrag: string): Datei => ({ datum, betrag, werthaltig: "5000,00", kapitalruecklage: true, besserungsschein: false });

test("Verzicht des Gesellschafters: ganz am 30.06., Zinsen nur für ein halbes Jahr", () => {
  // 50.000 × 4 % × 6 / 12 = 1.000 €, beim Verzicht noch offen
  const e = rechne(firma("an-gesellschaft", { zahlungen: [], verzicht: verzicht("2026-06-30", "50000,00") }));
  assert.deepEqual([e.jahreswerte.zinsenEntstandenCent, e.jahreswerte.kapitalEndeCent, e.jahreswerte.zinsenOffenEndeCent], [100_000, 0, 100_000]);
  assert.deepEqual(e.abschlussdatei?.darlehen, {
    name: "Probe", art: "gesellschafter", vorjahr: "0,00", jahresende: "0,00", zinsen: "1000,00", ueber25Prozent: true,
    bewegungen: [{ datum: "2026-01-01", betrag: "50000,00" }], verzicht: verzicht("2026-06-30", "50000,00"),
  });
  assert.match(e.hinweise.join(" "), /1\.000,00 € Zinsen sind noch offen.*zinsverzicht/);
  assert.equal(e.steuer.zinsenCent, null);
  assert.match(e.steuer.text, /Wann das nach einem ganzen Verzicht ist, steht nicht fest/);
});

test("Teilverzicht: danach Zinsen nur noch auf den Rest", () => {
  // 50.000 × 4 % / 2 + 30.000 × 4 % / 2 = 1.600 €
  const e = rechne(firma("an-gesellschaft", { zahlungen: [{ datum: "2026-12-31", zinsen: "1600,00", tilgung: "0,00" }], verzicht: verzicht("2026-06-30", "20000,00") }));
  assert.deepEqual([e.jahreswerte.zinsenEntstandenCent, e.jahreswerte.kapitalEndeCent, e.jahreswerte.zinsenOffenEndeCent], [160_000, 3_000_000, 0]);
  const folge = rechne(firma("an-gesellschaft", { zahlungen: [{ datum: "2026-12-31", zinsen: "1600,00", tilgung: "0,00" }], verzicht: verzicht("2026-06-30", "20000,00") }), 2027);
  assert.deepEqual([folge.jahreswerte.kapitalAnfangCent, folge.abschlussdatei?.darlehen["verzicht"]], [3_000_000, undefined]);
});

test("Verzicht in der Darlehensdatei: was nicht passt, bricht ab", () => {
  const mit = (v: Datei, rest: Datei = {}): Datei => firma("an-gesellschaft", { zahlungen: [], verzicht: v, ...rest });
  bricht(mit(verzicht("2026-06-30", "50000,01")), /nur noch 50\.000,00/);
  bricht(mit(verzicht("2027-06-16", "50000,00")), /Zukunft/);
  bricht(mit(verzicht("2026-06-30", "50000,00"), { zahlungen: null }), /echten Zahlungen/);
  bricht(mit(verzicht("2026-06-30", "20000,00"), { rueckzahlung: { art: "gleiche-tilgung", rhythmus: "jahr", ersteZahlung: "2026-12-31", ende: "2030-12-31" } }), /nur einen Teil/);
  bricht(firma("von-gesellschaft", { zahlungen: [], verzicht: verzicht("2026-06-30", "50000,00") }), /nur, wenn ein Gesellschafter/);
  bricht(familie({ zahlungen: [], verzicht: verzicht("2026-06-30", "12000,00") }), /nur, wenn ein Gesellschafter/);
});
