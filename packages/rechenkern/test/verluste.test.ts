import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  VERLUSTE_AUSSCHLUESSE, VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT, VERLUSTE_AUSSCHLUESSE_PERSON, type Verluste, berechneVerluste, fruehestesFristende, hoechsterAbzug, leseVerlustdatei, verlustabzug, verlustruecktrag,
} from "../src/index.ts";
import { FALSCHER_BESCHEID } from "../src/verluste/bescheid.ts";
import { bricht } from "./hilfe.ts";

// Testdaten werden frei verändert, auch zu ungültigen Dateien.
type Datei = any;

const beispiel = (name: string): Datei => JSON.parse(readFileSync(new URL(`../../../beispiel/${name}`, import.meta.url), "utf8"));
const MIO = 100_000_000;
const rechne = (d: Datei, ...anlagen: Datei[]): Verluste => berechneVerluste(JSON.stringify(d), anlagen.map((a) => JSON.stringify(a)));
const person = (aendern: (r: Datei, d: Datei) => void = () => {}): Datei => { const d = beispiel("verluste-2026.json"); aendern(d.ruecktrag, d); return d; };
const gmbh = (aendern: (r: Datei, d: Datei) => void = () => {}): Datei => { const d = beispiel("verluste-gmbh-2026.json"); aendern(d.ruecktrag, d); return d; };
const vorjahr = (jahr: number, gesamtbetrag: string, zuVersteuern: string, steuer: string, soli = "0,00", rest: Datei = {}): Datei =>
  ({ jahr, bescheidVom: `${jahr + 1}-09-01`, gesamtbetrag, abgezogeneVerluste: "0,00", zuVersteuern, steuer, solidaritaetszuschlag: soli, ermaessigungHaushalt: "0,00", ...rest });
const r = (v: Verluste) => v.ruecktrag ?? assert.fail("ohne Rücktrag");

test("Vortrag: voll bis 1 Mio. €, darüber 70 % oder bei der Gewerbesteuer 60 %", () => {
  for (const [steuer, zusammen, gewinn, hoechstens] of [
    ["einkommensteuer", false, MIO, MIO], ["einkommensteuer", false, 1.5 * MIO, 1.35 * MIO], ["einkommensteuer", true, 2 * MIO, 2 * MIO], ["einkommensteuer", true, 3.3 * MIO, 2.91 * MIO],
    ["koerperschaftsteuer", false, MIO, MIO], ["koerperschaftsteuer", false, 1.5 * MIO, 1.35 * MIO],
    ["gewerbesteuer", false, MIO, MIO], ["gewerbesteuer", false, 1.5 * MIO, 1.3 * MIO],
  ] as const) {
    assert.equal(hoechsterAbzug(steuer, gewinn, 2025, zusammen), hoechstens, `${steuer} ${gewinn}`);
    assert.deepEqual(verlustabzug(steuer, gewinn, 4 * MIO, 2025, zusammen), { abzug: hoechstens, rest: 4 * MIO - hoechstens });
  }
  assert.deepEqual(verlustabzug("einkommensteuer", 5000, 2000, 2025), { abzug: 2000, rest: 0 });
  assert.deepEqual(verlustabzug("einkommensteuer", -5000, 2000, 2025), { abzug: 0, rest: 7000 });
});

test("Rücktrag: erst das Vorjahr, dann das Jahr davor, höchstens 1 Mio. €, bei Paaren 2 Mio. €", () => {
  assert.deepEqual(verlustruecktrag("einkommensteuer", 900_000, [400_000, 300_000], 2026), { abzuege: [400_000, 300_000], rest: 200_000 });
  assert.deepEqual(verlustruecktrag("einkommensteuer", 300_000, [-5, 400_000], 2026), { abzuege: [0, 300_000], rest: 0 });
  assert.deepEqual(verlustruecktrag("einkommensteuer", MIO, [3 * MIO, 0], 2026), { abzuege: [MIO, 0], rest: 0 });
  assert.deepEqual(verlustruecktrag("koerperschaftsteuer", 1.2 * MIO, [0.6 * MIO, 3 * MIO], 2026), { abzuege: [0.6 * MIO, 0.4 * MIO], rest: 0.2 * MIO });
  assert.deepEqual(verlustruecktrag("einkommensteuer", 2.5 * MIO, [1.5 * MIO, 3 * MIO], 2026, true), { abzuege: [1.5 * MIO, 0.5 * MIO], rest: 0.5 * MIO });
});

test("Beispiel Person: Der Verzicht bringt mehr", () => {
  // 2025: z = 1,8557, (176,64 z + 2.397) z + 1.015,13 = 6.071,51. 36.000 - 30.000 liegt unter dem Grundfreibetrag.
  // 2027 nach dem Tarif 2026: 52.000 ergibt 11.344, 22.000 ergibt 2.159
  const v = r(rechne(person()));
  assert.deepEqual(v.jahre.map((j) => [j.jahr, j.abzugCent, j.erstattungCent]), [[2025, 3_000_000, 607_100], [2024, 0, 0]]);
  assert.deepEqual([v.mitRuecktrag.summeCent, v.mitVerzicht.summeCent, v.mehrBringt], [607_100, 918_500, "verzicht"]);
  assert.deepEqual([v.aenderungBis.ende, v.zinsenAb], ["2030-12-31", "2028-04-01"]);
});

test("Zwei Vorjahre mit dem Tarif 2024 und 2023", () => {
  // 2024: 20.000, z = 0,2995: (181,19 z + 2.397) z + 991,21 = 1.725,36. Danach 0
  // 2023: 30.000, z = 1,4001: (192,59 z + 2.397) z + 966,53 = 4.700,10. Danach 15.000, y = 0,4092: (979,18 y + 1.400) y = 736,84
  const d = person((x) => Object.assign(x, { verlustjahr: 2025, verlust: "40000,00", erwartet: [], vorjahre: [vorjahr(2023, "35000,00", "30000,00", "4700,00"), vorjahr(2024, "25000,00", "20000,00", "1725,00")] }));
  const v = rechne(d);
  assert.deepEqual(r(v).jahre.map((j) => [j.jahr, j.abzugCent, j.erstattungCent]), [[2024, 2_500_000, 172_500], [2023, 1_500_000, 396_400]]);
  assert.equal(r(v).mehrBringt, "offen");
  assert.ok(v.hinweise.some((h) => h.includes("40.000,00 € Verlust, die dann zusätzlich übrig bleiben, später mehr als 5.689,00 €")));
  assert.ok(v.hinweise.some((h) => h.includes("Zeile 18, Kennzahl 802")));
});

test("Soli 2024 und 2023 sinkt mit, auch in der Milderungszone, mit Splitting doppelte Grenze", () => {
  // 2024 Paar: 0,42 x 90.000 - 10.636,31 = 27.163,69 je Hälfte, mal 2 = 54.326. Soli 11,9 % von 18.066 = 2.149,85 statt 5,5 % = 2.987,93
  // Danach 2 x 80.000: 22.963,69, mal 2 = 45.926, 11,9 % von 9.666 = 1.150,25
  const d = person((x) => Object.assign(x, {
    veranlagung: "zusammen", verlustjahr: 2025, verlust: "20000,00", erwartet: [],
    vorjahre: [vorjahr(2024, "190000,00", "180000,00", "54326,00", "2149,85"), vorjahr(2023, "0,00", "0,00", "0,00")],
  }));
  assert.equal(r(rechne(d)).jahre[0]?.erstattungCent, 5_432_600 + 214_985 - 4_592_600 - 115_025);
});

test("Beispiel GmbH: 15 % und Soli, Gewerbesteuer ohne Rücktrag", () => {
  const v = r(rechne(gmbh()));
  // 50.000 und 20.000 zu 15,825 %
  assert.deepEqual(v.jahre.map((j) => j.erstattungCent), [791_250, 316_500]);
  // 2027 spart der Rest von 10.000 noch 1.582,50, beim Verzicht 40.000 x 15,825 %
  assert.deepEqual([v.mitRuecktrag.vortragJahresendeCent, v.mitRuecktrag.summeCent, v.mitVerzicht.summeCent, v.mitVerzicht.uebrigCent, v.mehrBringt], [1_000_000, 1_266_000, 633_000, 4_000_000, "offen"]);
  assert.deepEqual(v.gewerbesteuer, { verlustCent: 7_800_000, vortragJahresbeginnCent: 0, vortragJahresendeCent: 7_800_000 });
  // Wird alles verbraucht, sind beide Wege gleich
  const gleich = r(rechne(gmbh((x) => { x.erwartet[0].gesamtbetrag = x.erwartet[0].zuVersteuern = "80000,00"; })));
  assert.deepEqual([gleich.mehrBringt, gleich.mitRuecktrag.summeCent], ["gleich", 1_266_000]);
});

test("GmbH über dem Höchstbetrag", () => {
  // 600.000 + 400.000 zu 15,825 % = 158.250. 200.000 bleiben
  const v = rechne(gmbh((x) => Object.assign(x, { verlust: "1200000,00", erwartet: [], vorjahre: [vorjahr(2025, "600000,00", "600000,00", "90000,00", "4950,00"), vorjahr(2024, "900000,00", "900000,00", "135000,00", "7425,00")].map(({ ermaessigungHaushalt: _, ...x }) => x) })));
  assert.deepEqual([r(v).mitRuecktrag.erstattungCent, r(v).mitRuecktrag.vortragJahresendeCent], [15_825_000, 20_000_000]);
  assert.ok(v.hinweise.some((h) => h.includes("höchstens 1.000.000,00 €")));
});

test("Angerechnete Gewerbesteuer: Die Anrechnung sinkt mit der Steuer", () => {
  const ada = { name: "Ada", gewerblich: "60000,00", andere: [{ einkuenfte: "20000,00" }], betriebe: [{ messbetrag: "1242,00", zuZahlen: "5092,20" }] };
  const mit = (verlust: string, gewerbesteuer: Datei[] = [ada]) => person((x) => Object.assign(x, { verlustjahr: 2025, verlust, erwartet: [], vorjahre: [
    // 2024: 0,42 x 70.000 - 10.636,31 = 18.763. 4 x 1.242 = 4.968, weniger als 5.092,20 und als 60/80 der Steuer
    vorjahr(2024, "80000,00", "70000,00", "13795,00", "0,00", { gewerbesteuer }),
    // 2023: 0,42 x 70.000 - 9.972,98 = 19.427. Zu zahlen sind nur 4.719,60, gerundet 4.720, dazu 300 für Handwerker
    vorjahr(2023, "80000,00", "70000,00", "14407,00", "0,00", { ermaessigungHaushalt: "300,00", gewerbesteuer: [{ ...ada, betriebe: [{ messbetrag: "1242,00", zuZahlen: "4719,60" }] }] }),
  ] }));
  // Zu versteuern 20.000: 1.725, davon höchstens 60/80 = 1.293,75, gerundet 1.294. Es bleiben 431
  assert.deepEqual(r(rechne(mit("50000,00"))).jahre.map((j) => j.erstattungCent), [1_379_500 - 43_100, 0]);
  // 2024 ganz weg. 2023: z = 0,4001, (192,59 z + 2.397) z + 966,53 = 1.956, davon 1.467 und 300 ab, es bleiben 189
  assert.deepEqual(r(rechne(mit("130000,00"))).jahre.map((j) => j.erstattungCent), [1_379_500, 1_440_700 - 18_900]);
  bricht(() => rechne(mit("50000,00", [])), /dann fehlt „gewerbesteuer“/);
  bricht(() => rechne(mit("50000,00", [{ ...ada, andere: [] }])), /Es fehlt eine Einkunftsart/);
  bricht(() => rechne(mit("50000,00", [ada, { ...ada, name: "Ben" }])), /genau eine Person/);
  const erwartet = mit("50000,00");
  erwartet.ruecktrag.erwartet = [{ jahr: 2026, gesamtbetrag: "1,00", zuVersteuern: "1,00" }];
  bricht(() => rechne(erwartet), /„erwartet“ geht nicht zusammen/);
});

test("Angerechnete Gewerbesteuer beim Paar: Der Betrieb mit Verlust zählt nicht", () => {
  const betrieb = (name: string, gewerblich: string, messbetrag: string, zuZahlen: string): Datei => ({ name, gewerblich, andere: [], betriebe: [{ messbetrag, zuZahlen }] });
  // 2 x 18.763 = 37.526, minus 4.000. Danach 2 x 45.000: z = 2,7995, (181,19 z + 2.397) z + 991,21 = 9.121, mal 2 = 18.242, minus 4.000
  const d = person((x) => Object.assign(x, { veranlagung: "zusammen", verlustjahr: 2025, verlust: "50000,00", erwartet: [], vorjahre: [
    vorjahr(2024, "150000,00", "140000,00", "33526,00", "0,00", { gewerbesteuer: [betrieb("Ada", "160000,00", "1000,00", "4000,00"), betrieb("Ben", "-10000,00", "500,00", "2000,00")] }), vorjahr(2023, "0,00", "0,00", "0,00"),
  ] }));
  assert.equal(r(rechne(d)).jahre[0]?.erstattungCent, 3_352_600 - 1_424_200);
});

test("Ein Vortrag bleibt nur übrig, wenn das Vorjahr ganz verrechnet ist", () => {
  const voll = (bau: typeof person, vortragJahresbeginn: string, abgezogeneVerluste: string, rest: Datei): Datei => bau((x) => { x.vortragJahresbeginn = vortragJahresbeginn; x.erwartet = []; Object.assign(x.vorjahre[0], { abgezogeneVerluste, ...rest }); });
  bricht(() => rechne(voll(person, "50000,00", "0,00", {})), /passt nicht zu 2025: Dort sind 0,00 € Verlust abgezogen, möglich waren 42\.000,00 €/);
  bricht(() => rechne(voll(gmbh, "30000,00", "0,00", {})), /passt nicht zu 2025.*50\.000,00 €/);
  // Ganz verrechnet passt es, dann bleibt nur offen, welcher Verlust zuerst zählt. Nach einem Verlust 2025 ist gar nichts zu verrechnen
  bricht(() => rechne(voll(person, "50000,00", "42000,00", { zuVersteuern: "0,00", steuer: "0,00" })), /schon ein anderer Verlust abgezogen/);
  assert.equal(r(rechne(voll(person, "20000,00", "0,00", { gesamtbetrag: "-20000,00", zuVersteuern: "-20000,00", steuer: "0,00" }))).mitRuecktrag.vortragJahresendeCent, 2_000_000);
  // 1.000.000 + 70 % von 500.000 = 1.350.000. Bis 150.000 zu versteuern: 15.825 % als KSt und Soli
  const gross = (abgezogen: string, zuVersteuern: string, steuer: string, solidaritaetszuschlag: string): Datei => voll(gmbh, "9000,00", abgezogen, { gesamtbetrag: "1500000,00", zuVersteuern, steuer, solidaritaetszuschlag });
  assert.equal(r(rechne(gross("1350000,00", "150000,00", "22500,00", "1237,50"))).jahre[0]?.erstattungCent, 1_266_000);
  bricht(() => rechne(gross("1349999,00", "150001,00", "22500,00", "1237,50")), /möglich waren 1\.350\.000,00 €/);
});

test("So kommt das Geld, und was nicht abgezogen wird, steht nicht im Rechenweg", () => {
  const v = rechne(person());
  assert.equal(r(v).soKommtDasGeld, "So kommt das Geld: Gib die Steuererklärung für 2026 mit dem Verlust ab. Ein Antrag auf den Rücktrag ist nicht nötig. Danach ändert das Finanzamt den Bescheid für 2025.");
  assert.ok(!v.rechenweg.some((w) => w.startsWith("2024")));
  assert.match(r(rechne(gmbh())).soKommtDasGeld ?? "", /Körperschaftsteuererklärung für 2026 .* die Bescheide für 2025 und 2024\.$/);
  assert.equal(r(rechne(person((x) => { x.vorjahre = [vorjahr(2025, "0,00", "0,00", "0,00"), vorjahr(2024, "0,00", "0,00", "0,00")]; }))).soKommtDasGeld, null);
  assert.ok(rechne(person((x) => { x.vorjahre[0].bescheidVom = null; })).hinweise.some((h) => h.includes("2025 fehlt noch") && h.includes("nur Lohn")));
});

test("Falscher Bescheid: Einspruch gegen den Steuerbescheid oder Messbescheid, oder Änderung unter Vorbehalt", () => {
  for (const text of [rechne(beispiel("verluste-bescheid-2025.json")).hinweise.join("\n"), FALSCHER_BESCHEID]) {
    assert.match(text, /im Steuerbescheid desselben Jahres, bei der Gewerbesteuer im Messbescheid/);
    assert.match(text, /„Vorbehalt der Nachprüfung“.*Antrag auf Änderung \(§ 164 Abs\. 2 AO\)/);
  }
});

test("Zwei Bescheide zur Gewerbesteuer für dasselbe Jahr", () => {
  const b = { steuer: "gewerbesteuer", zumEnde: 2025, betrag: "100,00", bescheidVom: "2026-09-01" };
  bricht(() => rechne(person((_, d) => { d.festgestellt = [b, { ...b, betrag: "200,00" }]; })), /zu zwei Betrieben, leg für jeden eine eigene Verlustdatei an/);
  const e = { ...b, steuer: "einkommensteuer", person: "Mila Sommer" };
  bricht(() => rechne(person((_, d) => { d.festgestellt = [e, e]; })), /zum 31\.12\.2025 für Mila Sommer\. Wurde einer geändert, zählt nur der neueste\.$/);
});

test("Die Frist endet nicht am Wochenende", () => {
  assert.equal(fruehestesFristende(2026, 4).ende, "2030-12-31"); // Dienstag
  assert.equal(fruehestesFristende(2029, 4).ende, "2034-01-02"); // 31.12.2033 ist Samstag, 1. Januar Sonntag
});

test("Ein Vorjahr mit schon abgezogenem Verlust geht nur, wenn der neue dort ganz Platz hat", () => {
  // 31.000: z = 1,3557, Steuer 4.589,39
  const mit = (verlust: string) => person((x) => { x.verlust = verlust; x.vorjahre[0] = vorjahr(2025, "42000,00", "31000,00", "4589,00", "0,00", { abgezogeneVerluste: "5000,00" }); });
  assert.equal(r(rechne(mit("37000,00"))).jahre[0]?.erstattungCent, 458_900);
  bricht(() => rechne(mit("37000,01")), /2025 ist schon ein anderer Verlust abgezogen/);
});

test("Verlust aus dem Bescheid: fehlt, weicht ab, stimmt", () => {
  const d = beispiel("verluste-bescheid-2025.json");
  const holding = (k: string, g: string) => { const h = beispiel("holding-2026.json"); Object.assign(h.vorjahr, { verlustvortragKoerperschaftsteuer: k, verlustvortragGewerbesteuer: g }); return h; };
  const stand = (...a: Datei[]) => rechne(d, ...a).vergleich.map((v) => v.ergebnis);
  assert.deepEqual(stand(), ["nicht-geprueft", "nicht-geprueft"]);
  assert.deepEqual(stand(holding("14200,00", "14200,00")), ["stimmt", "stimmt"]);
  assert.deepEqual(stand(holding("0,00", "14199,99")), ["fehlt", "weicht-ab"]);
  assert.match(rechne(d, holding("0,00", "14200,00")).warnungen.join(), /Körperschaftsteuer: Der Bescheid vom 14\.09\.2026 stellt zum 31\.12\.2025 einen Verlust von 14\.200,00 € fest\. In den Angaben für 2026 fehlt er/);
  d.festgestellt.pop();
  assert.deepEqual(stand(holding("14200,00", "14200,00")), ["stimmt", "ohne-bescheid"]);
  bricht(() => rechne(d, holding("0,00", "0,00"), holding("0,00", "0,00")), /Bitte nur eine anhängen/);
  bricht(() => rechne(d, { format: "steuern-krypto/1" }), /passt nicht/);
});

test("Einkommensteuer: vergessener Verlust je Person", () => {
  const e = beispiel("maklerin-einkommensteuer-2025.json");
  const name = e.personen[0].name;
  const d = { format: "steuern-verluste/1", name, art: "person", festgestellt: [{ steuer: "einkommensteuer", person: name, zumEnde: 2024, betrag: "3000,00", bescheidVom: "2025-08-04" }], ruecktrag: null };
  assert.equal(rechne(d, e).vergleich[0]?.ergebnis, "fehlt");
  e.verlustabzug = { vortrag: [{ name, festgestellt: "3000,00", bescheidVom: "2025-08-04" }], ruecktrag: null };
  assert.equal(rechne(d, e).vergleich[0]?.ergebnis, "stimmt");
  d.festgestellt[0]!.person = "Jemand";
  bricht(() => rechne(d, e), /„Jemand“ steht nicht in der Einkommensteuerdatei/);
});

test("Der Bescheid zum Ende des Verlustjahres wird mit beiden Wegen verglichen", () => {
  const mit = (betrag: string) => rechne(gmbh((_, d) => { d.festgestellt = [{ steuer: "koerperschaftsteuer", zumEnde: 2026, betrag, bescheidVom: "2027-09-01" }]; })).warnungen;
  assert.deepEqual([mit("10000,00"), mit("80000,00")], [[], []]);
  assert.match(mit("9000,00").join(), /festgestellt, gerechnet sind 10\.000,00 € mit Rücktrag oder 80\.000,00 € mit Verzicht/);
});

test("Was nicht passt, bricht ab", () => {
  for (const [d, muster] of [
    [person((x) => { x.vorjahre[0].steuer = "6072,00"; }), /2025: Aus 36\.000,00 € zu versteuerndem Einkommen ergeben sich 6\.071,00 €/],
    [person((x) => { x.vorjahre.pop(); }), /genau die Jahre 2025 und 2024/],
    [person((x) => { x.verlustjahr = 2024; }), /2024/],
    [person((x) => { x.verlust = "0,00"; }), /verlust/],
    [person((x) => { x.erwartet[0].jahr = 2028; }), /muss mit 2027 beginnen/],
    [person((x) => { x.vorjahre[0].zuVersteuern = "42000,01"; }), /mehr kann es nicht sein/],
    [person((x) => { delete x.vorjahre[0].bescheidVom; }), /„bescheidVom“ fehlt/],
    [person((x) => { delete x.gewerbe; }), /„gewerbe“ fehlt/],
    [person((_, d2) => { d2.ruecktrag = null; }), /nichts zu rechnen/],
    [gmbh((x) => { x.vorjahre[0].zuVersteuern = "49999,00"; }), /„zuVersteuern“ passt nicht/],
    [gmbh((_, d2) => { d2.festgestellt = [{ steuer: "koerperschaftsteuer", zumEnde: 2025, betrag: "5,00", bescheidVom: "2026-09-01" }]; }), /Es zählt der Bescheid/],
    [gmbh((_, d2) => { d2.festgestellt = [{ steuer: "koerperschaftsteuer", zumEnde: 2025, betrag: "0,00", bescheidVom: "2025-12-31" }]; }), /kann nicht den Verlust zum 31\.12\.2025 feststellen/],
  ] as [Datei, RegExp][]) bricht(() => rechne(d), muster);
  for (const [bau, fragen] of [[person, { ...VERLUSTE_AUSSCHLUESSE, ...VERLUSTE_AUSSCHLUESSE_PERSON }], [gmbh, { ...VERLUSTE_AUSSCHLUESSE, ...VERLUSTE_AUSSCHLUESSE_GESELLSCHAFT }]] as const) {
    for (const frage of Object.keys(fragen)) {
      bricht(() => leseVerlustdatei(JSON.stringify(bau((x) => { x.ausschluss[frage] = true; }))), new RegExp(`„${frage}“`));
      bricht(() => leseVerlustdatei(JSON.stringify(bau((x) => { delete x.ausschluss[frage]; }))), new RegExp(`„${frage}“`));
    }
  }
});

test("Über 1 Million € zählt der Vortrag bis 2027 zu 70 %, ab 2028 zu 60 %, bei der Gewerbesteuer immer zu 60 %", () => {
  // 3.000.000 Gewinn: 1.000.000 + 70 % von 2.000.000 = 2.400.000, mit 60 % 2.200.000
  const abzug = (steuer: "einkommensteuer" | "koerperschaftsteuer" | "gewerbesteuer", jahr: number) => verlustabzug(steuer, 300_000_000, 500_000_000, jahr, false, 2027);
  for (const steuer of ["einkommensteuer", "koerperschaftsteuer"] as const) {
    assert.deepEqual(abzug(steuer, 2027), { abzug: 240_000_000, rest: 260_000_000 });
    for (const jahr of [2028, 2040]) assert.deepEqual(abzug(steuer, jahr), { abzug: 220_000_000, rest: 280_000_000 });
  }
  for (const jahr of [2027, 2028]) assert.deepEqual(abzug("gewerbesteuer", jahr), { abzug: 220_000_000, rest: 280_000_000 });
  // Genau 1 Million € und ein kleinerer Vortrag bleiben ganz abziehbar
  assert.equal(hoechsterAbzug("koerperschaftsteuer", 100_000_000, 2028, false, 2027), 100_000_000);
  assert.deepEqual(verlustabzug("koerperschaftsteuer", 300_000_000, 150_000_000, 2028, false, 2027), { abzug: 150_000_000, rest: 0 });
  // Ehepaar: 2.000.000 + 60 % von 1.000.000
  assert.equal(hoechsterAbzug("einkommensteuer", 300_000_000, 2028, true, 2027), 260_000_000);
});
