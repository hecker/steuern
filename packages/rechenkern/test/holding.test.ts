import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import {
  AUSSCHLUESSE, EIN_PROZENT, type Holdingabschluss, ausschuettung, berechneHolding, dividendeSteuerfrei, dividendensteuer, gewerbesteuer,
  hinzurechnungFinanzierung, koerperschaftsteuer, leseBetrag, leseHolding, pruefeOffenlegung, saldenlisteCsv, ugRuecklage, verlustabzug,
} from "../src/index.ts";
import { tageszahl, zinsen } from "../src/holding/zinsen.ts";
import { bricht } from "./hilfe.ts";

// Testdaten werden frei verändert, auch zu ungültigen Dateien.
type Datei = any;

const wurzel = resolve(import.meta.dirname, "../../..");
const lies = (pfad: string): string => readFileSync(join(wurzel, pfad), "utf8");
const json = (pfad: string): Datei => JSON.parse(lies(pfad));
const csv = (pfad: string): string[][] => lies(pfad).trim().split("\n").slice(1).map((z) => z.split(";"));
const cent = (text: string): number => leseBetrag(text) ?? assert.fail(text);

const beispiel = (): Datei => json("beispiel/holding-2026.json");
const rechne = (d: Datei): Holdingabschluss => berechneHolding(leseHolding(JSON.stringify(d)));

/** Kleine GmbH mit 100.000 € auf der Bank und sonst nichts */
function leer(aendern: (d: Datei) => void = () => {}): Datei {
  const d = beispiel();
  delete d.annahmen;
  delete d.ebilanz;
  d.vorjahr = {
    ...d.vorjahr, salden: { "1500": "100000,00", "2000": "25000,00", "2010": "75000,00" },
    verlustvortragKoerperschaftsteuer: "0,00", verlustvortragGewerbesteuer: "0,00", einlagekonto: "75000,00",
  };
  d.beteiligungen = [];
  d.darlehen = [];
  d.vorgaenge = [];
  d.jahresende = { bank: "100000,00", rueckstellungAbschluss: "0,00", wertminderungen: [] };
  aendern(d);
  return d;
}

const posten = (p: { posten: string; text: string; betragCent: number }[]) => Object.fromEntries(p.map((x) => [`${x.posten} ${x.text}`, x.betragCent]));
const saldo = (a: Holdingabschluss, konto: string): number => a.saldenliste.find((s) => s.konto === konto)?.saldoCent ?? 0;
const kauf = (datum: string, anteil: string, betrag: string) => ({ art: "anteilskauf", datum, text: "Kauf", beteiligung: "Probe GmbH", anteil, betrag });
const dividende = (datum: string, rest: Datei = {}) => ({
  art: "dividende", datum, text: "Dividende", beteiligung: "Probe GmbH", betrag: "1000,00", kapitalertragsteuer: "250,00", solidaritaetszuschlag: "13,75",
  ausEinlagekonto: "0,00", steuerbescheinigung: true, ...rest,
});
const verkauf = (datum: string, preis: string, rest: Datei = {}) => ({
  art: "anteilsverkauf", datum, text: "Verkauf", beteiligung: "Probe GmbH", verkaufteAnteile: 100, anteileVorher: 100, preis,
  vollstaendigBezahlt: true, eingebracht: false, frueherSteuerwirksamAbgeschrieben: false, ...rest,
});
const darlehen = (art: string, konto: string, rest: Datei = {}) => ({
  konto, name: "Darlehen", art, zinssatz: "6", zinsmethode: "30/360", zinsenJahresbeginn: "0,00",
  ...(art.includes("gesellschafter") ? { vorherSchriftlich: true, marktueblich: true } : {}), ...rest,
});
const mitBeteiligung = (d: Datei, anteil: string, buchwert = "10000,00"): void => {
  d.beteiligungen = [{ konto: "1010", name: "Probe GmbH", anteilJahresbeginn: anteil, ausstehendeEinlage: "0,00", anzeichenWertminderung: false }];
  if (anteil === "0") return;
  d.vorjahr.salden["1010"] = buchwert;
  d.vorjahr.salden["1500"] = `${100000 - Number.parseInt(buchwert, 10)},00`;
};

test("Musterlösung: Bilanz, GuV und Steuern genau wie in holding/beispiel/loesung.json", () => {
  const soll = json("holding/beispiel/loesung.json");
  const a = rechne(beispiel());
  assert.deepEqual(posten(a.bilanz.aktiva), soll.bilanz.aktiva);
  assert.deepEqual(posten(a.bilanz.passiva), soll.bilanz.passiva);
  assert.equal(a.bilanz.summeCent, soll.bilanz.summe);
  assert.equal(a.bilanz.davonForderungenGegenGesellschafterCent, soll.bilanz.davonForderungenGegenGesellschafter);
  assert.equal(a.bilanz.davonVerbindlichkeitenGegenueberGesellschafterCent, soll.bilanz.davonVerbindlichkeitenGegenueberGesellschafter);
  assert.deepEqual({ ...posten(a.guv), ergebnisVorSteuern: a.ergebnisVorSteuernCent, "17 Jahresüberschuss": a.jahresergebnisCent }, soll.guv);
  for (const steuer of ["koerperschaftsteuer", "gewerbesteuer"] as const) {
    const ist: Record<string, number> = { ...a[steuer] };
    assert.deepEqual(Object.fromEntries(Object.keys(soll[steuer]).map((k) => [k, ist[k]])), soll[steuer]);
  }
  assert.equal(a.offenlegung.groessenklasse, soll.groessenklasse);
  assert.equal(a.steuerlichesEinlagekontoCent, soll.steuerlichesEinlagekonto);
  assert.equal(a.ausschuettbarerGewinnFolgejahrCent, soll.ausschuettbarerGewinnFuer2027);
});

test("Musterlösung: jedes Konto wie in buchungen.csv, Bank wie im Kontoauszug", () => {
  const { eroeffnungsbilanz: anfang } = json("holding/beispiel/stammdaten.json");
  const soll = new Map<string, number>();
  const dazu = (konto: string, betrag: number) => soll.set(konto, (soll.get(konto) ?? 0) + betrag);
  for (const [konto, betrag] of Object.entries(anfang.aktiva)) dazu(konto, betrag as number);
  for (const [konto, betrag] of Object.entries(anfang.passiva)) dazu(konto, -(betrag as number));
  for (const [, , s = "", h = "", betrag = ""] of csv("holding/beispiel/buchungen.csv")) {
    dazu(s, cent(betrag));
    dazu(h, -cent(betrag));
  }
  const a = rechne(beispiel());
  assert.deepEqual(Object.fromEntries(a.saldenliste.map((s) => [s.konto, s.saldoCent])), Object.fromEntries([...soll].filter(([, b]) => b !== 0)));

  const jeTag = (paare: [string, number][]) => {
    const summen: Record<string, number> = {};
    for (const [tag, betrag] of paare) summen[tag] = (summen[tag] ?? 0) + betrag;
    return summen;
  };
  const bank = a.buchungen.flatMap((b): [string, number][] => (b.soll === "1500" ? [[b.datum, b.betragCent]] : b.haben === "1500" ? [[b.datum, -b.betragCent]] : []));
  assert.deepEqual(jeTag(bank), jeTag(csv("holding/beispiel/kontoumsaetze.csv").map(([tag = "", betrag = ""]) => [tag, cent(betrag)])));
});

test("Prüffälle aus holding/beispiel/pruefaelle.json in beiden Jahren", () => {
  const p = json("holding/beispiel/pruefaelle.json");
  for (const jahr of [2025, 2026]) {
    for (const f of p.dividenden) {
      const anteil = Math.round(f.anteilJahresbeginn * EIN_PROZENT);
      const frei = dividendeSteuerfrei(anteil, f.zukaufProzent > 0 ? [{ anteil: f.zukaufProzent * EIN_PROZENT, wandlung: false }] : [], jahr);
      const d = dividendensteuer(f.dividende, frei, anteil, jahr);
      const einkommen = f.dividende - d.steuerfrei + d.nichtAbziehbar;
      assert.equal(einkommen, f.einkommen, f.fall);
      assert.equal(einkommen + d.hinzurechnungGewerbesteuer, f.gewerbeertrag, f.fall);
    }
    for (const { zuVersteuerndesEinkommen, ...soll } of p.steuerbetraege) assert.deepEqual(koerperschaftsteuer(zuVersteuerndesEinkommen, jahr), soll);
    for (const v of p.verlustvortrag) assert.deepEqual(verlustabzug(v.steuer, v.gewinn, v.vortrag, jahr), { abzug: v.abzug, rest: v.rest });
    for (const f of p.finanzierungskosten) assert.equal(hinzurechnungFinanzierung(f.zinsen, jahr), f.hinzurechnung);
    for (const f of p.ausschuettungen) {
      assert.deepEqual(ausschuettung(f.betrag, f.ausschuettbarerGewinn, jahr), {
        ausEinlagekonto: f.ausEinlagekonto, kapitalertragsteuer: f.kapitalertragsteuer, solidaritaetszuschlag: f.soli, auszahlung: f.auszahlung,
      }, f.fall);
    }
    for (const f of p.ugRuecklage) assert.equal(ugRuecklage(f.jahresueberschuss, f.verlustvortrag, jahr), f.ruecklage);
  }
});

test("Steuerregeln an den Grenzen", () => {
  assert.deepEqual(gewerbesteuer(9_999, 400, 2026), { gewerbeertragAbgerundet: 0, messbetrag: 0, gewerbesteuer: 0 });
  assert.deepEqual(gewerbesteuer(-500_000, 400, 2026), { gewerbeertragAbgerundet: 0, messbetrag: 0, gewerbesteuer: 0 });
  assert.deepEqual(verlustabzug("gewerbesteuer", -5_000, 1_000, 2026), { abzug: 0, rest: 6_000 });
  assert.deepEqual(verlustabzug("koerperschaftsteuer", 100_000_000, 200_000_000, 2026), { abzug: 100_000_000, rest: 100_000_000 });
  assert.equal(dividendeSteuerfrei(9_999_999, [], 2026), false); // 9,999999 %
  assert.equal(ugRuecklage(100, 200, 2026), 0);
  // Zukauf ab 10 % bei schon vorhandenen Anteilen, zusammen mit weiterem Kauf oder durch Wandlung
  const zehn = { anteil: 10 * EIN_PROZENT, wandlung: false };
  bricht(() => dividendeSteuerfrei(5 * EIN_PROZENT, [zehn], 2026), /nicht eindeutig/);
  bricht(() => dividendeSteuerfrei(0, [zehn, { ...zehn, anteil: 1 }], 2026), /nicht eindeutig/);
  bricht(() => dividendeSteuerfrei(0, [{ ...zehn, wandlung: true }], 2026), /nicht eindeutig/);
});

test("Zinsen: Tage und Rundung", () => {
  assert.equal(tageszahl("2026-02-28", "30/360") - tageszahl("2026-01-31", "30/360"), 30);
  const d = { zinssatz: 4 * EIN_PROZENT, zinsmethode: "30/360" } as const;
  const aenderungen = [{ nach: "2025-12-31", betrag: 6_000_000 }, { nach: "2026-09-30", betrag: -2_000_000 }];
  assert.equal(zinsen(d, aenderungen, 2026, "2026-12-31"), 220_000);
  assert.equal(zinsen({ ...d, zinsmethode: "act/365" }, [{ nach: "2020-05-01", betrag: 100_000 }], 2026, "2026-12-31"), 4_000);
  assert.equal(zinsen({ ...d, zinsmethode: "act/360" }, [{ nach: "2025-12-31", betrag: 360_000 }], 2026, "2026-12-31"), 14_600);
});

test("Jeder Ausschluss bricht ab, jede Frage muss beantwortet sein", () => {
  for (const [feld, text] of Object.entries(AUSSCHLUESSE)) {
    const d = beispiel();
    d.ausschluss[feld] = true;
    bricht(() => rechne(d), new RegExp(text.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    delete d.ausschluss[feld];
    bricht(() => rechne(d), new RegExp(`„${feld}“ fehlt`));
  }
});

test("SAFE und Wandlung nur mit gewählter Annahme, die im Ergebnis steht", () => {
  for (const [feld, muster] of [["safe", /SAFE.*nicht geklärt/], ["wandlung", /Wandeldarlehen wurde gewandelt/]] as const) {
    const d = beispiel();
    delete d.annahmen[feld];
    bricht(() => rechne(d), muster);
  }
  const falsch = beispiel();
  falsch.annahmen.safe = "egal";
  bricht(() => rechne(falsch), /wie-forderung, wie-anteil/);

  const anteil = beispiel();
  anteil.annahmen.safe = "wie-anteil";
  anteil.vorgaenge.find((v: Datei) => v.art === "wandlung").mitAbschlag = true;
  const [wandlung, safe] = rechne(anteil).annahmen;
  assert.match(wandlung?.text ?? "", /amtlich nicht geklärt[\s\S]*§ 6 Abs\. 6 EStG[\s\S]*Abschlag/);
  assert.equal(safe?.gewaehlt, "wie-anteil");
  assert.deepEqual(rechne(anteil).koerperschaftsteuer, rechne(beispiel()).koerperschaftsteuer);
  assert.deepEqual(rechne(leer()).annahmen, []);
});

test("SAFE: Rückzahlung, Verkauf und Zinsen brechen ab, Wandlung geht zum gezahlten Betrag", () => {
  const safe = (d: Datei): void => {
    d.annahmen = { safe: "wie-forderung", wandlung: "ohne-gewinn" };
    d.darlehen = [{ konto: "1110", name: "Darlehen", art: "safe", zinssatz: "0", zinsenJahresbeginn: "0,00" }];
    d.vorjahr.salden["1110"] = "10000,00";
    d.vorjahr.salden["1500"] = "90000,00";
    d.jahresende.bank = "90000,00";
  };
  bricht(() => rechne(leer((d) => {
    safe(d);
    d.vorgaenge = [{ art: "darlehen-rueckzahlung", datum: "2026-05-01", text: "Zurück", darlehen: "Darlehen", betrag: "5000,00" }];
  })), /SAFE wird nicht unterstützt/);
  bricht(() => rechne(leer((d) => {
    safe(d);
    d.darlehen[0].zinssatz = "3";
  })), /SAFE mit Zinsen/);
  const a = rechne(leer((d) => {
    safe(d);
    mitBeteiligung(d, "0");
    d.vorgaenge = [{ art: "wandlung", datum: "2026-05-01", text: "Wandlung", darlehen: "Darlehen", beteiligung: "Probe GmbH", anteil: "2", zinsen: "gewandelt", mitAbschlag: true }];
  }));
  assert.equal(saldo(a, "1010"), 1_000_000);
  assert.equal(a.jahresergebnisCent, 0);
  assert.equal(a.annahmen.length, 2);
});

test("Dividende: Stichtag, Belege und Einlagekonto", () => {
  const mit = (anteil: string, vorgaenge: Datei[], bank: string) => rechne(leer((d) => {
    mitBeteiligung(d, anteil);
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  }));
  // 12 % im Februar gekauft, danach Dividende: frei bei der Körperschaftsteuer, voll bei der Gewerbesteuer
  const neu = mit("0", [kauf("2026-02-01", "12", "5000,00"), dividende("2026-06-01")], "95736,25");
  assert.equal(neu.koerperschaftsteuer.einkommenVorVerlustabzug, 5_000);
  assert.equal(neu.gewerbesteuer.ertragVorVerlustabzug, 100_000);
  bricht(() => mit("0", [dividende("2026-01-15"), kauf("2026-02-01", "12", "5000,00")], "0,00"), /keine Anteile/);
  bricht(() => mit("8", [dividende("2026-01-15"), kauf("2026-02-01", "12", "5000,00")], "0,00"), /Steuerberatung/);
  bricht(() => mit("8", [dividende("2026-01-15", { steuerbescheinigung: false })], "0,00"), /Steuerbescheinigung/);
  bricht(() => mit("8", [dividende("2026-01-15", { ausEinlagekonto: "10,00" })], "0,00"), /Einlagekonto/);
  bricht(() => mit("8", [dividende("2026-01-15", { kapitalertragsteuer: "25,00" })], "0,00"), /passt nicht/);
  // Zuzahlung ohne neue Anteile ändert den Stichtag nicht
  const zuzahlung = mit("0", [kauf("2026-02-01", "12", "5000,00"), kauf("2026-03-01", "0", "1000,00"), dividende("2026-06-01")], "94736,25");
  assert.equal(zuzahlung.koerperschaftsteuer.einkommenVorVerlustabzug, 5_000);
  assert.equal(saldo(zuzahlung, "1010"), 600_000);
});

test("Anteilsverkauf: Kosten mindern den Gewinn, Teilverkauf und Ausschlüsse", () => {
  const mit = (vorgaenge: Datei[], bank: string) => rechne(leer((d) => {
    mitBeteiligung(d, "5");
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  }));
  const kosten = { art: "verkaufskosten", datum: "2026-01-10", text: "Notar", beteiligung: "Probe GmbH", betrag: "3000,00" };
  // Preis 12.000 − Buchwert 10.000 − Kosten 3.000: aus dem Gewinn wird ein nicht abziehbarer Verlust
  const verlust = mit([kosten, verkauf("2026-02-01", "12000,00")], "99000,00");
  assert.equal(verlust.koerperschaftsteuer.nichtAbziehbarerVerkaufsverlust, 100_000);
  assert.equal(verlust.koerperschaftsteuer.einkommenVorVerlustabzug, 0);
  // 25 von 100 Anteilen: Buchwert 2.500
  const teil = mit([verkauf("2026-02-01", "3500,00", { verkaufteAnteile: 25 })], "93500,00");
  assert.equal(teil.koerperschaftsteuer.steuerfreierVerkaufsgewinn, -100_000);
  assert.equal(saldo(teil, "1010"), 750_000);
  assert.ok(teil.hinweise.some((h) => h.startsWith("Teilverkauf")));
  bricht(() => mit([kosten], "0,00"), /keinen Verkauf/);
  bricht(() => mit([kauf("2026-01-05", "1", "100,00"), verkauf("2026-02-01", "1,00", { verkaufteAnteile: 25 })], "0,00"), /Teilverkauf nach einem Zugang/);
  bricht(() => mit([verkauf("2026-02-01", "1,00", { eingebracht: true })], "0,00"), /§ 22 UmwStG/);
  bricht(() => mit([verkauf("2026-02-01", "1,00", { frueherSteuerwirksamAbgeschrieben: true })], "0,00"), /§ 8b Abs. 2 Satz 4/);
  bricht(() => mit([verkauf("2026-02-01", "1,00", { vollstaendigBezahlt: false })], "0,00"), /nicht vollständig/);
  bricht(() => mit([verkauf("2026-02-01", "1,00", { verkaufteAnteile: 101 })], "0,00"), /mehr Anteile verkauft/);
});

test("Mehrheitsbeteiligung am 31.12. steht unter verbundenen Unternehmen", () => {
  const mit = (anteil: string, vorgaenge: Datei[], bank: string) => posten(rechne(leer((d) => {
    mitBeteiligung(d, anteil);
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  })).bilanz.aktiva);
  const verbunden = "A.III.1 Anteile an verbundenen Unternehmen";
  const beteiligung = "A.III.3 Beteiligungen";
  assert.equal(mit("50", [], "90000,00")[beteiligung], 1000000);
  assert.equal(mit("50,000001", [], "90000,00")[verbunden], 1000000);
  assert.equal(mit("40", [kauf("2026-03-02", "20", "3000,00")], "87000,00")[verbunden], 1300000);
  // Drei Viertel von 80 % verkauft, es bleiben 20 % mit einem Viertel des Buchwerts.
  const nachVerkauf = mit("80", [verkauf("2026-03-02", "7500,00", { verkaufteAnteile: 75 })], "97500,00");
  assert.equal(nachVerkauf[beteiligung], 250000);
  assert.equal(nachVerkauf[verbunden], undefined);
});

test("Darlehen mit dem Gesellschafter: nur vorher vereinbart und marktüblich", () => {
  const mit = (rest: Datei, art = "an-gesellschafter", konto = "1300") => rechne(leer((d) => {
    d.darlehen = [darlehen(art, konto, rest)];
  }));
  bricht(() => mit({ marktueblich: false }), /verdeckte Gewinnausschüttung/);
  bricht(() => mit({ vorherSchriftlich: false }, "vom-gesellschafter", "2300"), /verdeckte Gewinnausschüttung/);
  bricht(() => mit({ zinssatz: "0" }), /nicht marktüblich/);
  bricht(() => mit({}, "an-gesellschafter", "2300"), /1300 und 1309/);
  // Ohne Zins kann ein Darlehen vom Gesellschafter keine verdeckte Gewinnausschüttung sein.
  for (const rest of [{ vorherSchriftlich: false, marktueblich: false }, { vorherSchriftlich: undefined, marktueblich: undefined }]) {
    const zinslos = rechne(leer((d) => {
      d.darlehen = [darlehen("vom-gesellschafter", "2300", { zinssatz: "0", ...rest })];
      d.vorgaenge = [{ art: "darlehen-auszahlung", datum: "2026-04-01", text: "Kredit", darlehen: "Darlehen", betrag: "7000,00" }];
      d.jahresende.bank = "107000,00";
    }));
    assert.equal(zinslos.jahresergebnisCent, 0);
    assert.equal(zinslos.bilanz.davonVerbindlichkeitenGegenueberGesellschafterCent, 700000);
  }
  // Kredit an den Gesellschafter über das freie Kapital hinaus
  const zuHoch = rechne(leer((d) => {
    d.darlehen = [darlehen("an-gesellschafter", "1300")];
    d.vorgaenge = [{ art: "darlehen-auszahlung", datum: "2026-12-31", text: "Kredit", darlehen: "Darlehen", betrag: "80000,00" }];
    d.jahresende.bank = "20000,00";
  }));
  assert.ok(zuHoch.hinweise.some((h) => h.includes("§ 43a GmbHG")));
});

test("Darlehen: Rückzahlung, letzter Zinstag, zu viel gezahlte Zinsen", () => {
  const mit = (rest: Datei, vorgaenge: Datei[], bank: string) => rechne(leer((d) => {
    d.darlehen = [darlehen("darlehen", "1110", rest)];
    d.vorjahr.salden["1110"] = "36000,00";
    d.vorjahr.salden["1500"] = "64000,00";
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  }));
  const zurueck = { art: "darlehen-rueckzahlung", datum: "2026-04-15", text: "Zurück", darlehen: "Darlehen", betrag: "36000,00" };
  const zins = (betrag: string) => ({ art: "zinszahlung", datum: "2026-04-15", text: "Zinsen", darlehen: "Darlehen", betrag });
  // 36.000 × 6 % = 6 € je Tag, 105 oder 104 Tage
  assert.equal(saldo(mit({}, [zurueck, zins("630,00")], "100630,00"), "3200"), -63_000);
  assert.equal(saldo(mit({ letzterTagZaehlt: false }, [zurueck, zins("624,00")], "100624,00"), "1200"), 0);
  bricht(() => mit({ letzterTagZaehlt: false }, [zurueck, zins("630,00")], "100630,00"), /6,00 € mehr Zinsen/);
  bricht(() => mit({}, [{ ...zurueck, betrag: "36000,01" }], "0,00"), /Offen sind nur noch/);
});

test("Kosten: Abgrenzung, offene Rechnungen, nicht abziehbare Kosten", () => {
  const kosten = (rest: Datei) => ({ art: "kosten", datum: "2026-12-01", text: "Kosten", kategorie: "sonstige", betrag: "1200,00", zahlungsdatum: "2026-12-01", ...rest });
  const mit = (rest: Datei, bank = "98800,00") => rechne(leer((d) => {
    d.vorgaenge = [kosten(rest)];
    d.jahresende.bank = bank;
  }));
  const zeitraum = { von: "2026-12-01", bis: "2027-11-30" };
  assert.equal(saldo(mit({ zeitraum }), "1600"), 110_000);
  assert.equal(saldo(mit({ zahlungsdatum: "2027-01-08" }, "100000,00"), "2200"), -120_000);
  bricht(() => mit({ zeitraum, zahlungsdatum: null }), /auch das nächste Jahr/);
  const nichtAbziehbar = mit({ kategorie: "nicht-abziehbar" });
  assert.equal(nichtAbziehbar.jahresergebnisCent, -120_000);
  assert.equal(nichtAbziehbar.koerperschaftsteuer.einkommenVorVerlustabzug, 0);
  const verlust = mit({});
  assert.equal(verlust.koerperschaftsteuer.verlustvortragJahresende, 120_000);
  assert.equal(verlust.gewerbesteuer.verlustvortragJahresende, 120_000);
  assert.ok(verlust.hinweise.some((h) => h.includes("Verlustrücktrag")));
  assert.ok(verlust.bilanz.passiva.some((p) => p.text === "Jahresfehlbetrag" && p.betragCent === -120_000));
});

test("Steuerzahlungen: Vorauszahlung, Bescheid für das Vorjahr", () => {
  const steuer = (rest: Datei) => ({ art: "steuerzahlung", datum: "2026-08-01", text: "Finanzamt", steuer: "gewerbesteuer", fuerJahr: 2025, betrag: "500,00", ...rest });
  const mit = (salden: Datei, vorgaenge: Datei[], bank: string) => rechne(leer((d) => {
    Object.assign(d.vorjahr.salden, salden);
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  }));
  const rueckstellung = { "2100": "500,00", "2010": "74500,00" };
  assert.equal(saldo(mit(rueckstellung, [steuer({})], "99500,00"), "2100"), 0);
  bricht(() => mit(rueckstellung, [steuer({ betrag: "520,00" })], "99480,00"), /erledigt/);
  const mehr = mit(rueckstellung, [steuer({ betrag: "520,00", erledigt: true })], "99480,00");
  assert.equal(saldo(mehr, "4430"), 2_000);
  assert.equal(mehr.koerperschaftsteuer.einkommenVorVerlustabzug, 0);
  // Erstattung 80 statt 100
  const forderung = mit({ "1400": "100,00", "2010": "75100,00" }, [steuer({ steuer: "koerperschaftsteuer", betrag: "-80,00", erledigt: true })], "100080,00");
  assert.equal(saldo(forderung, "1400"), 0);
  assert.equal(saldo(forderung, "4430"), 2_000);
  // Vorauszahlung ohne Gewinn: ganz als Forderung
  const voraus = mit({}, [steuer({ fuerJahr: 2026 })], "99500,00");
  assert.equal(saldo(voraus, "1420"), 50_000);
  assert.equal(voraus.gewerbesteuer.nachzahlung, -50_000);
});

test("Bankzinsen, Einlage und Ausschüttung aus dem Vortrag", () => {
  const a = rechne(leer((d) => {
    d.vorjahr.salden = { "1500": "100000,00", "2000": "25000,00", "2010": "55000,00", "2030": "20000,00" };
    d.vorjahr.einlagekonto = "60000,00";
    d.vorgaenge = [
      { art: "bankzinsen", datum: "2026-03-31", text: "Tagesgeld", betrag: "1000,00", kapitalertragsteuer: "250,00", solidaritaetszuschlag: "13,75", steuerbescheinigung: true },
      { art: "einlage", datum: "2026-04-01", text: "Zuzahlung", betrag: "5000,00" },
      { art: "ausschuettung", datum: "2026-06-15", text: "Ausschüttung", betrag: "20000,00" },
      { art: "steuerzahlung", datum: "2026-06-15", text: "Kapitalertragsteuer", steuer: "kapitalertragsteuer", fuerJahr: 2026, betrag: "3956,25" },
    ];
    // 100.000 + 736,25 + 5.000 − 20.000
    d.jahresende.bank = "85736,25";
  }));
  // Ausschüttbar sind 75.000 − 60.000 = 15.000, also 5.000 aus dem Einlagekonto: 60.000 + 5.000 − 5.000
  assert.equal(a.steuerlichesEinlagekontoCent, 6_000_000);
  assert.ok(a.hinweise.some((h) => h.includes("5.000,00 € der Ausschüttung")));
  assert.equal(a.koerperschaftsteuer.koerperschaftsteuer, 15_000);
  assert.equal(a.koerperschaftsteuer.erstattungKoerperschaftsteuer, 10_000);
  assert.equal(saldo(a, "2400"), 0);

  const aus = (rest: Datei, aendern: (d: Datei) => void = () => {}) => rechne(leer((d) => {
    d.vorgaenge = [{ art: "ausschuettung", datum: "2026-06-20", text: "Ausschüttung", betrag: "100,00", ...rest }];
    aendern(d);
  }));
  bricht(() => aus({}), /Verfügbar sind nur 0,00/);
  // Zwei Ausschüttungen im Jahr: Vortrag 10.000 + 50.000, nach den ersten 10.000 sind noch 50.000 frei, die Kapitalrücklage nicht
  bricht(() => aus({}, (d) => {
    d.vorjahr.salden = { "1500": "100000,00", "2000": "25000,00", "2010": "15000,00", "2020": "10000,00", "2030": "50000,00" };
    d.vorgaenge = ["10000,00", "50000,01"].map((betrag) => ({ art: "ausschuettung", datum: "2026-06-20", text: "Ausschüttung", betrag }));
  }), /Verfügbar sind nur 50\.000,00 €/);
  bricht(() => aus({ datum: "2026-06-01" }), /Feststellung/);
  bricht(() => aus({}, (d) => { d.gesellschaft.kirchensteuer = true; }), /Kirchensteuer/);
});

test("Krise: Überschuldung und halber Verlust des Stammkapitals brechen ab", () => {
  const verlust = (betrag: string, bank: string) => () => rechne(leer((d) => {
    d.vorjahr.salden = { "1500": "25000,00", "2000": "25000,00" };
    d.vorjahr.einlagekonto = "0,00";
    d.vorgaenge = [{ art: "kosten", datum: "2026-05-01", text: "Kosten", kategorie: "sonstige", betrag, zahlungsdatum: bank === "25000,00" ? null : "2026-05-01" }];
    d.jahresende.bank = bank;
  }));
  bricht(verlust("12500,00", "12500,00"), /Hälfte des Stammkapitals/);
  bricht(verlust("25000,01", "25000,00"), /Überschuldung/);
  assert.equal(verlust("12499,99", "12500,01")().jahresergebnisCent, -1_249_999);
});

test("UG: halber Verlust des Stammkapitals bricht erst ab 25.000 € ab, Stammkapital passt zur Rechtsform", () => {
  const mit = (rechtsform: string, kapital: string, betrag: string, bank: string, rest: Datei = {}) => () => rechne(leer((d) => {
    d.gesellschaft.rechtsform = rechtsform;
    Object.assign(d.vorjahr, { salden: { "1500": kapital, "2000": kapital, ...rest }, stammkapitalLautVertrag: kapital });
    d.vorjahr.einlagekonto = "0,00";
    d.vorgaenge = [{ art: "kosten", datum: "2026-05-01", text: "Kosten", kategorie: "sonstige", betrag, zahlungsdatum: "2026-05-01" }];
    d.jahresende.bank = bank;
  }));
  const klein = mit("ug", "1000,00", "600,00", "400,00")();
  assert.equal(klein.jahresergebnisCent, -60_000);
  assert.ok(klein.hinweise.some((h) => h.includes("§ 5a Abs. 4 GmbHG")));
  bricht(mit("ug", "25000,00", "12500,00", "12500,00"), /§ 49 Abs\. 3 GmbHG/);
  bricht(mit("gmbh", "24999,99", "1,00", "24998,99"), /mindestens 25\.000,00 €.*§ 5 Abs\. 1 GmbHG/);
  // Halb eingezahlte GmbH: Auf 2000 gehört der Nennbetrag, die Rechtsform bleibt.
  bricht(mit("gmbh", "12500,00", "1,00", "12499,00"), /ganze Stammkapital laut Gesellschaftsvertrag, nicht der eingezahlte Teil.*Ändere dann nicht die Rechtsform/);
  // Eine frühere UG behält ihre alte Rücklage auch als GmbH.
  const frueher = mit("gmbh", "25000,00", "100,00", "25400,00", { "1500": "25500,00", "2015": "500,00" })();
  assert.equal(posten(frueher.bilanz.passiva)["A.III Gesetzliche Rücklage"], 50_000);
});

test("Zinsen und Zuschläge des Finanzamts: abziehbar je nach Steuer, sonst Nachfrage", () => {
  const mit = (rest: Datei) => rechne(leer((d) => {
    d.vorgaenge = [
      { art: "bankzinsen", datum: "2026-06-01", text: "Zinsen", betrag: "100000,00", kapitalertragsteuer: "0,00", solidaritaetszuschlag: "0,00" },
      { art: "kosten", datum: "2026-05-01", text: "Verspätungszuschlag", kategorie: "sonstige", betrag: "1000,00", zahlungsdatum: "2026-05-01", ...rest },
    ];
    d.jahresende.bank = "199000,00";
  }));
  const kst = (rest: Datei) => mit(rest).koerperschaftsteuer;
  // 15 % von 100.000 und von 99.000
  assert.equal(kst({ nebenleistung: { steuer: "koerperschaftsteuer", art: "zuschlag" } }).koerperschaftsteuer, 1_500_000);
  assert.equal(kst({ nebenleistung: { steuer: "umsatzsteuer", art: "zuschlag" } }).koerperschaftsteuer, 1_485_000);
  assert.equal(kst({ nebenleistung: { steuer: "keine" } }).koerperschaftsteuer, 1_485_000);
  bricht(() => mit({}), /Zu welcher Steuer gehört „Verspätungszuschlag“/);
  bricht(() => mit({ text: "Ordnungsgeld" }), /„nicht-abziehbar“/);
  bricht(() => mit({ text: "Gewerbesteuer 2025", kategorie: "nicht-abziehbar" }), /gehört sie zu „steuerzahlung“/);
  bricht(() => mit({ text: "Gewerbesteuervorauszahlung Q2" }), /gehört sie zu „steuerzahlung“/);
  bricht(() => mit({ text: "Zahlung Finanzamt" }), /Wofür ging „Zahlung Finanzamt“ an das Finanzamt/);
  assert.ok(mit({ text: "Überweisung Mai" }).hinweise.some((h) => h.includes("nur am Text und findet nicht alle")));
  const schon = mit({ kategorie: "nicht-abziehbar" });
  assert.equal(schon.koerperschaftsteuer.koerperschaftsteuer, 1_500_000);
  assert.ok(schon.hinweise.some((h) => h.includes("nebenleistung")));
  bricht(() => mit({ nebenleistung: { steuer: "umsatzsteuer", art: "zuschlag" }, zeitraum: { von: "2026-05-01", bis: "2026-06-30" } }), /zusammen werden nicht unterstützt/);
});

test("UG: gesetzliche Rücklage und Bilanzgewinn", () => {
  const d = beispiel();
  d.gesellschaft.rechtsform = "ug";
  // Ab 25.000 € Stammkapital gibt es keine Pflicht mehr (§ 5a Abs. 5 GmbHG).
  assert.equal(d.vorjahr.salden["2000"], "25000,00");
  const gross = rechne(d);
  assert.equal(gross.einstellungRuecklageCent, 0);
  assert.ok(gross.hinweise.some((h) => h.includes("§ 5a Abs. 5 GmbHG")));
  d.vorjahr.salden["2000"] = d.vorjahr.stammkapitalLautVertrag = "24999,00";
  d.vorjahr.salden["2010"] = `${Number.parseInt(d.vorjahr.salden["2010"] ?? "0", 10) + 1},00`;
  const a = rechne(d);
  assert.equal(a.einstellungRuecklageCent, 1_650_710);
  const passiva = posten(a.bilanz.passiva);
  assert.equal(passiva["A.III Gesetzliche Rücklage"], 1_650_710);
  assert.equal(passiva["A.IV Bilanzgewinn"], 8_052_837 - 1_450_000 - 1_650_710);
  assert.equal(a.bilanz.davonVortragCent, -1_450_000);
  assert.equal(a.bilanz.summeCent, 33_725_937);
  assert.equal(a.ausschuettbarerGewinnFolgejahrCent, 4_952_127);
});

const OFFEN = (lautVertrag: string, tatsaechlich: string, imJahrGeaendert = false, aendern: (d: Datei) => void = () => {}) => rechne(leer((d) => {
  d.zweck = { lautVertrag, tatsaechlich, imJahrGeaendert };
  aendern(d);
})).offenlegung;

test("Offenlegen oder hinterlegen: Zweck laut Vertrag und Tätigkeit getrennt", () => {
  const rein = OFFEN("nur-beteiligungen", "nur-beteiligungen");
  assert.deepEqual([rein.ergebnis, rein.anhang, rein.frist, rein.groessenklasse], ["offenlegen", "noetig", "2027-12-31", "klein"]);
  assert.deepEqual(rein.wege.map((w) => w.gebuehrCent), [2_500]);

  const anderes = OFFEN("auch-anderes", "auch-anderes");
  assert.deepEqual([anderes.ergebnis, anderes.groessenklasse], ["hinterlegen-moeglich", "kleinst"]);
  // 18,50 € auf beiden Wegen: Nr. 1420 KV JVKostG fragt nur nach der Größe.
  assert.deepEqual(anderes.wege.map((w) => [w.weg, w.gebuehrCent]), [["hinterlegen", 1_850], ["offenlegen", 1_850]]);
  assert.doesNotMatch(anderes.wege.flatMap((w) => w.folgen).join(), /Bilanz und Anhang|Anhang ist nötig/);

  const unklar: [string, string, boolean, RegExp][] = [
    ["auch-anderes", "nur-beteiligungen", false, /Widerspruch/],
    ["nur-beteiligungen", "auch-anderes", false, /Widerspruch/],
    ["nur-beteiligungen", "nur-beteiligungen", true, /im Jahr geändert/],
    ["auch-anderes", "auch-anderes", true, /im Jahr geändert/],
    ["mit-eingriff", "mit-eingriff", false, /Einzelfall/],
    ["unklar", "unklar", false, /unklar/],
  ];
  for (const [vertrag, tatsaechlich, geaendert, grund] of unklar) {
    const o = OFFEN(vertrag, tatsaechlich, geaendert);
    assert.equal(o.ergebnis, "nicht-eindeutig", `${vertrag} ${tatsaechlich}`);
    assert.equal(o.anhang, "nicht-eindeutig");
    assert.match(o.gruende.join(), grund);
    // Beide Wege mit ihren Folgen
    assert.deepEqual(o.wege.map((w) => [w.weg, w.gebuehrCent]), [["offenlegen", 2_500], ["hinterlegen", 1_850]]);
    assert.match(o.wege.flatMap((w) => w.folgen).join(), /öffentlich[\s\S]*auch dieser Weg nur 18,50 €[\s\S]*2\.500,00 € bis 25\.000,00 €/);
  }
});

test("Größe: zwei Stichtage zählen", () => {
  const h = { jahr: 2026, zweck: { lautVertrag: "auch-anderes", tatsaechlich: "auch-anderes", imJahrGeaendert: false } } as const;
  const kleinst = { bilanzsummeCent: 45_000_000, umsatzCent: 90_000_000, arbeitnehmer: 11 };
  const drueber = { ...kleinst, bilanzsummeCent: 45_000_001 };
  assert.equal(pruefeOffenlegung(h, kleinst, kleinst).ergebnis, "hinterlegen-moeglich");
  assert.equal(pruefeOffenlegung(h, kleinst, drueber).ergebnis, "nicht-eindeutig");
  assert.equal(pruefeOffenlegung(h, drueber, drueber).ergebnis, "offenlegen");
  bricht(() => pruefeOffenlegung(h, { bilanzsummeCent: 750_000_001, umsatzCent: 1_500_000_001, arbeitnehmer: 0 }, kleinst), /kleine Gesellschaften/);
});

test("Fehler in der Datei brechen ab", () => {
  const faelle: [(d: Datei) => void, RegExp][] = [
    [(d) => { d.format = "steuern-buchungen/1"; }, /Unbekanntes Format/],
    [(d) => { d.jahr = 2028; }, /2028 wird nicht unterstützt/],
    [(d) => { d.jahresende.bank = "94579,51"; }, /Unterschied: 0,01 €/],
    [(d) => { d.vorjahr.salden["1500"] = "41500,01"; }, /gehen nicht auf/],
    [(d) => { d.vorjahr.salden["9999"] = "1,00"; }, /Konto 9999/],
    [(d) => { d.vorgaenge[0].tippfehler = 1; }, /„tippfehler“ gibt es hier nicht/],
    [(d) => { d.vorgaenge[0].datum = "2025-02-12"; }, /nicht in 2026/],
    [(d) => { d.beteiligungen[1].konto = "1010"; }, /mehrfach vergeben/],
    [(d) => { d.beteiligungen.shift(); }, /Algenwerk GmbH“ fehlt/],
    [(d) => { d.darlehen[0].zinsenJahresbeginn = "0,00"; }, /Konto 1200/],
    [(d) => { d.gesellschaft.hebesatz = 199; }, /200 bis 2000/],
    [(d) => { d.jahresende.wertminderungen[0].dauerhaft = false; }, /nur vorübergehend/],
    [(d) => { d.jahresende.wertminderungen[0].wert = "25000,00"; }, /nicht niedriger/],
    [(d) => { delete d.zweck.tatsaechlich; }, /tatsaechlich/],
    [(d) => { delete d.vorgaenge; }, /„vorgaenge“ fehlt/],
  ];
  for (const [aendern, muster] of faelle) {
    const d = beispiel();
    aendern(d);
    bricht(() => rechne(d), muster);
  }
});

test("Werte für das nächste Jahr passen wieder in eine Datei", () => {
  const erstes = beispiel();
  // Dasselbe Beispiel ein Jahr früher, damit das Folgejahr im Wissen steht
  const d2025 = JSON.parse(JSON.stringify(erstes).replaceAll("2027-", "#-").replaceAll("2026-", "2025-").replaceAll("#-", "2026-"));
  d2025.jahr = 2025;
  d2025.ebilanz.vorjahrBeginn = "2024-01-01";
  const a = rechne(d2025);
  const naechstes = leer((d) => {
    d.annahmen = { safe: "wie-forderung" };
    d.vorjahr = { ...a.folgejahr.vorjahr, feststellung: "2026-06-15" };
    d.beteiligungen = erstes.beteiligungen.filter((b: Datei) => d.vorjahr.salden[b.konto]).map((b: Datei) => ({ ...b, anteilJahresbeginn: b.name.startsWith("Gez") ? "7" : b.anteilJahresbeginn }));
    d.darlehen = erstes.darlehen.filter((x: Datei) => x.konto !== "1110").map((x: Datei) => ({ ...x, zinsenJahresbeginn: a.folgejahr.zinsenJahresbeginn[x.name] }));
    d.vorgaenge = [
      { art: "abgrenzung-aufloesung", datum: "2026-06-30", text: "Programm", kategorie: "software", betrag: "240,00" },
      { art: "offene-rechnung-bezahlt", datum: "2026-01-10", text: "Kanzlei", betrag: "595,00" },
      { art: "steuerzahlung", datum: "2026-09-01", text: "Erstattung", steuer: "koerperschaftsteuer", fuerJahr: 2025, betrag: "-12834,00", erledigt: true },
    ];
    d.jahresende.bank = "106818,50"; // 94.579,50 − 595 + 12.834
  });
  const b = rechne(naechstes);
  assert.equal(saldo(b, "2020"), -6_602_837);
  assert.equal(saldo(b, "1600") + saldo(b, "2200") + saldo(b, "1400"), 0);
  // Hafenlicht 2.400, Kim an Holding −1.600, Kim als Schuldner 600, Programm −240
  assert.equal(b.ergebnisVorSteuernCent, 116_000);
});

test("Saldenliste: drei Spalten, Summe null, keine Sonderzeichen in Namen", () => {
  const d = beispiel();
  d.beteiligungen[0].name = "Algen; „Werk“ – GmbH\n";
  for (const v of d.vorgaenge) if (v.beteiligung === "Algenwerk GmbH") v.beteiligung = "Algen; „Werk“ – GmbH";
  const zeilen = saldenlisteCsv(rechne(d).saldenliste).trimEnd().split("\n").map((z) => z.split(";"));
  assert.deepEqual(zeilen[0], ["1010", "30000,00", "Beteiligung Algen Werk GmbH"]);
  assert.ok(zeilen.every((z) => z.length === 3));
  assert.equal(zeilen.reduce((s, z) => s + cent(z[1] ?? ""), 0), 0);
});

test("Ausfüllhilfe: Zeilen nur, wenn sie für das Jahr belegt sind", () => {
  assert.ok(rechne(beispiel()).ausfuellhilfe.every((e) => e.zeile === null));
  const a = rechne(leer((d) => {
    d.jahr = 2025;
    d.vorjahr.feststellung = "2025-06-01";
    d.vorgaenge = [{ art: "kosten", datum: "2025-05-01", text: "Kosten", kategorie: "sonstige", betrag: "10,00", zahlungsdatum: "2025-05-01" }];
    d.jahresende.bank = "99990,00";
  }));
  assert.equal(a.ausfuellhilfe.find((e) => e.was === "Gewinn aus Gewerbebetrieb")?.zeile, "39");
  assert.equal(a.ausfuellhilfe.find((e) => e.was.startsWith("Jahresüberschuss"))?.zeile, null);
  assert.deepEqual(a.fristen.map((f) => f.bis), ["2026-06-30", "2026-07-31", "2026-11-30", "2026-12-31"]);
});

/** Kosten aus dem Ausland in einer sonst leeren Holding. `ust` ändert den Abschnitt „umsatzsteuer“. */
const auslandskosten = (rest: Datei = {}, ausland: Datei = {}) => ({
  art: "kosten", datum: "2026-02-10", text: "Dienst", kategorie: "software", betrag: "200,00", zahlungsdatum: "2026-02-10", anbieter: "eu", ...rest,
  ausland: { leistung: "digital", leistungsdatum: "2026-02-28", steuersatz: 19, rechnungssteuer: "keine", ...ausland },
});
const mitUst = (ust: Datei, vorgaenge: Datei[], bank: string, aendern: (d: Datei) => void = () => {}) => leer((d) => {
  d.umsatzsteuer = { status: "nicht-unternehmer", ustIdNr: true, voranmeldung: "quartal", auslandsrechnungen: true, ...ust };
  d.vorgaenge = vorgaenge;
  d.jahresende.bank = bank;
  aendern(d);
});
const meldung = (a: Holdingabschluss) => a.umsatzsteuer.voranmeldungen.map((m) => [m.zeitraum, m.frist, Object.fromEntries(m.positionen.map((p) => [p.kennzahl, p.eingabe]))]);

test("§ 13b: Holding ohne Unternehmen, mit USt-IdNr., schuldet die Steuer und hat keine Vorsteuer", () => {
  const a = rechne(mitUst({}, [auslandskosten()], "99800,00"));
  assert.equal(saldo(a, "4110"), 23800); // 200,00 + 19 %
  assert.equal(saldo(a, "2410"), -3800);
  assert.equal(posten(a.bilanz.passiva)["C.8 Sonstige Verbindlichkeiten"], 3800);
  assert.equal(a.koerperschaftsteuer.einkommenVorVerlustabzug, -23800);
  assert.deepEqual(meldung(a), [["1. Quartal 2026", "2026-04-10", { 46: "200", 47: "38,00", 83: "38,00" }]]);
  assert.ok(a.fristen.some((f) => f.was.startsWith("Umsatzsteuererklärung") && f.bis === "2027-08-02"));
  assert.equal((a.folgejahr.vorjahr["salden"] as Datei)["2410"], "38,00");
});

test("§ 13b: Kleinunternehmer, Drittland, Fremdwährung, Rechnung im Monat nach der Leistung", () => {
  const vorgang = auslandskosten(
    { datum: "2026-04-05", betrag: "107,40", zahlungsdatum: "2026-04-20", anbieter: "drittland" }, { leistungsdatum: "2026-03-20", entgelt: "100,00" },
  );
  const a = rechne(mitUst({ status: "kleinunternehmer", ustIdNr: false }, [vorgang], "99892,60"));
  assert.equal(saldo(a, "4110"), 12640); // 107,40 + 19,00
  assert.deepEqual(meldung(a), [["2. Quartal 2026", "2026-07-10", { 84: "100", 85: "19,00", 83: "19,00" }]]);
  const monat = rechne(mitUst({ status: "kleinunternehmer", voranmeldung: "monat" }, [vorgang], "99892,60"));
  assert.deepEqual(meldung(monat).map((m) => m[0]), ["April 2026"]);
  assert.match(a.hinweise.join(), /als Unternehmer eingetragen/);
});

test("§ 13b: mit Vorsteuerabzug nur die Steuer, die zusteht", () => {
  const inland = { art: "kosten", datum: "2026-05-04", text: "Beratung", kategorie: "rechtsberatung", betrag: "1190,00", zahlungsdatum: "2026-05-04", anbieter: "inland", vorsteuer: "190,00", leistungsdatum: "2026-05-02" };
  const mit = (vorsteuerabzug: boolean) => rechne(mitUst({ status: "vorsteuerabzug" }, [auslandskosten({}, { vorsteuerabzug }), inland], "98610,00"));
  const voll = mit(true);
  assert.equal(saldo(voll, "4110"), 20000);
  assert.equal(saldo(voll, "4100"), 100000);
  assert.equal(saldo(voll, "2410"), 0);
  assert.equal(saldo(voll, "1430"), 19000); // 38 + 190 Vorsteuer minus 38 geschuldet
  assert.deepEqual(meldung(voll).slice(0, 3).map((m) => m[2]), [{ 46: "200", 47: "38,00", 67: "38,00", 83: "0,00" }, { 66: "190,00", 83: "-190,00" }, { 83: "0,00" }]);
  assert.equal(voll.umsatzsteuer.voranmeldungen.length, 4);
  const ohne = mit(false);
  assert.equal(saldo(ohne, "4110"), 23800);
  assert.equal(saldo(ohne, "1430"), 15200); // 190 minus 38
  bricht(() => rechne(mitUst({}, [inland], "98810,00")), /Vorsteuer darf nur abziehen/);
  bricht(() => rechne(mitUst({ status: "vorsteuerabzug" }, [{ ...inland, vorsteuer: "191,00" }], "98810,00")), /passt nicht zum Betrag/);
});

test("Ausland: wer schuldet, je nach Status, Leistung und Steuer auf der Rechnung", () => {
  // [Status, USt-IdNr., Leistung, Steuer auf der Rechnung, Ergebnis, Steuer in Cent bei 100,00 Entgelt]
  const faelle: [string, boolean, string, string, string, number][] = [
    ["nicht-unternehmer", false, "andere", "keine", "keine-deutsche-steuer", 0],
    ["nicht-unternehmer", false, "andere", "auslaendisch", "keine-deutsche-steuer", 0],
    ["nicht-unternehmer", false, "andere", "deutsch", "offen", 0],
    ["nicht-unternehmer", false, "digital", "keine", "steuer-nach-13b", 1900],
    ["nicht-unternehmer", false, "digital", "auslaendisch", "offen", 0],
    ["nicht-unternehmer", false, "digital", "deutsch", "offen", 0],
    ["nicht-unternehmer", true, "andere", "keine", "steuer-nach-13b", 1900],
    ["nicht-unternehmer", true, "digital", "auslaendisch", "steuer-nach-13b", 1900],
    ["kleinunternehmer", false, "andere", "deutsch", "steuer-nach-13b", 1900],
    ["kleinunternehmer", false, "steuerfreie-finanzleistung", "keine", "keine-deutsche-steuer", 0],
    ["unklar", false, "steuerfreie-finanzleistung", "keine", "keine-deutsche-steuer", 0],
    ["nicht-unternehmer", true, "steuerfreie-finanzleistung", "auslaendisch", "offen", 0],
    ["kleinunternehmer", true, "vor-ort-im-ausland", "auslaendisch", "keine-deutsche-steuer", 0],
    ["kleinunternehmer", true, "vor-ort-im-ausland", "deutsch", "offen", 0],
    ["kleinunternehmer", true, "unklar", "keine", "offen", 0],
    ["unklar", true, "andere", "keine", "offen", 0],
  ];
  for (const [status, ustIdNr, leistung, rechnungssteuer, ergebnis, steuer] of faelle) {
    const ohne = rechnungssteuer === "keine";
    const a = rechne(mitUst({ status, ustIdNr }, [auslandskosten({ betrag: ohne ? "100,00" : "121,00" }, { leistung, rechnungssteuer, ...(ohne ? {} : { steuerbetrag: "21,00" }) })], ohne ? "99900,00" : "99879,00"));
    const fall = [status, ustIdNr, leistung, rechnungssteuer].join(" ");
    const [r] = a.umsatzsteuer.auslandsrechnungen;
    assert.equal(r?.ergebnis, ergebnis, fall);
    assert.equal(r?.steuerCent, steuer, fall);
    assert.equal(r?.moeglicheSteuerCent, ergebnis === "offen" ? 1900 : 0, fall);
    // Zu Unrecht berechnete Steuer bleibt Aufwand, bis der Anbieter sie erstattet.
    assert.equal(saldo(a, "4110"), (ohne ? 10000 : 12100) + steuer, fall);
    assert.equal(0 - saldo(a, "2410"), steuer, fall);
    assert.equal(a.hinweise.some((h) => h.startsWith("Vorläufiges Ergebnis")), ergebnis === "offen", fall);
    // Ohne USt-IdNr. gilt § 13b Abs. 2 Nr. 1, das sind die Kennzahlen 84 und 85, auch bei einem Anbieter aus der EU.
    if (steuer > 0) assert.ok(a.umsatzsteuer.voranmeldungen[0]?.positionen.some((p) => p.kennzahl === (status === "nicht-unternehmer" && !ustIdNr ? "84" : "46")), fall);
  }
});

test("§ 13b: Abgrenzung mit Steuer, offene Rechnung, Leistung im Vorjahr, Erstattung", () => {
  const jahresabo = auslandskosten({ datum: "2026-07-01", betrag: "1200,00", zahlungsdatum: "2026-07-01", zeitraum: { von: "2026-07-01", bis: "2027-06-30" } }, { leistungsdatum: "2027-06-30" });
  const abo = rechne(mitUst({}, [jahresabo], "98800,00"));
  assert.equal(saldo(abo, "2410"), -22800); // mit der Zahlung entsteht die ganze Steuer
  assert.equal(saldo(abo, "1600"), 71400); // die Hälfte von 1.428,00
  assert.equal(saldo(abo, "4110"), 71400);
  assert.equal(meldung(abo)[0]?.[0], "3. Quartal 2026");
  bricht(() => rechne(mitUst({}, [{ ...jahresabo, zeitraum: undefined }], "98800,00")), /„zeitraum“ angeben/);

  const offen = rechne(mitUst({}, [auslandskosten({ zahlungsdatum: null })], "100000,00"));
  assert.equal(saldo(offen, "2200"), -20000);
  assert.equal(saldo(offen, "2410"), -3800);

  const vorjahr = rechne(mitUst({}, [auslandskosten({ datum: "2026-01-02", zahlungsdatum: "2026-01-02" }, { leistungsdatum: "2025-12-31" })], "99800,00"));
  assert.equal(saldo(vorjahr, "2410"), -3800);
  assert.equal(vorjahr.umsatzsteuer.voranmeldungen.length, 0);
  assert.match(vorjahr.hinweise.join(), /38,00 € Umsatzsteuer nach § 13b UStG gehören in eine Voranmeldung des Jahres 2025/);

  const falsch = auslandskosten({ betrag: "121,00" }, { rechnungssteuer: "auslaendisch", steuerbetrag: "21,00" });
  const erstattet = rechne(mitUst({}, [falsch, { art: "kostenerstattung", datum: "2026-06-01", text: "Steuer zurück", kategorie: "software", betrag: "21,00" }], "99900,00"));
  assert.equal(saldo(erstattet, "4110"), 11900);
  // Ob die Erstattung auch die § 13b-Steuer senkt, rechnet das Programm nicht, es fragt aber.
  assert.match(erstattet.hinweise.join(), /Bitte klären: „Steuer zurück“[\s\S]*§ 13b-Steuer, auch aus einem früheren Jahr, kann auch diese Steuer sinken[\s\S]*ausländische Steuer zurück, bleibt die § 13b-Steuer gleich/);
  assert.doesNotMatch(rechne(mitUst({}, [falsch], "99879,00")).hinweise.join(), /Bitte klären: „/);
  // Die Rechnung war aus dem Vorjahr: Dieses Jahr fällt keine § 13b-Steuer an, der Hinweis kommt trotzdem.
  const spaeter = rechne(mitUst({}, [{ art: "kostenerstattung", datum: "2026-06-01", text: "Gutschrift für 2025", kategorie: "software", betrag: "50,00" }], "100050,00"));
  assert.match(spaeter.hinweise.join(), /Bitte klären: „Gutschrift für 2025“/);
});

test("Umsatzsteuer zahlen: laufendes Jahr und Vorjahr", () => {
  const zahlung = (fuerJahr: number, betrag: string, erledigt: boolean) => ({ art: "steuerzahlung", datum: "2026-04-10", text: "Finanzamt", steuer: "umsatzsteuer", fuerJahr, betrag, erledigt });
  const laufend = rechne(mitUst({}, [auslandskosten(), zahlung(2026, "38,00", false)], "99762,00"));
  assert.equal(saldo(laufend, "2410"), 0);
  const zuViel = rechne(mitUst({}, [auslandskosten(), zahlung(2026, "40,00", false)], "99760,00"));
  assert.equal(saldo(zuViel, "1430"), 200);
  const vorjahr = (betrag: string, erledigt: boolean, bank: string) => rechne(mitUst({}, [zahlung(2025, betrag, erledigt)], bank, (d) => {
    d.vorjahr.salden = { "1500": "100000,00", "2000": "25000,00", "2010": "74950,00", "2410": "50,00" };
    d.vorjahr.einlagekonto = "74950,00";
  }));
  assert.equal(vorjahr("50,00", false, "99950,00").ergebnisVorSteuernCent, 0);
  const mehr = vorjahr("55,00", true, "99945,00");
  assert.equal(saldo(mehr, "4160"), 500);
  // Umsatzsteuer ist, anders als Körperschaft- und Gewerbesteuer, abziehbar.
  assert.equal(mehr.koerperschaftsteuer.einkommenVorVerlustabzug, -500);
  assert.equal(mehr.steueraufwand.hinzurechnung, 0);
  bricht(() => vorjahr("55,00", false, "99945,00"), /höher als im Vorjahresabschluss/);
});

test("Ausland: fehlende oder widersprüchliche Angaben brechen ab", () => {
  const ohneAnbieter: Datei = auslandskosten();
  delete ohneAnbieter.anbieter;
  bricht(() => rechne(mitUst({}, [ohneAnbieter], "99800,00")), /„anbieter“ ist nicht angegeben/);
  bricht(() => rechne(mitUst({ auslandsrechnungen: false }, [auslandskosten()], "99800,00")), /auslandsrechnungen ist false/);
  bricht(() => rechne(mitUst({}, [auslandskosten({}, { steuersatz: 21 })], "99800,00")), /19 oder 7/);
  bricht(() => rechne(mitUst({ status: "vorsteuerabzug" }, [auslandskosten()], "99800,00")), /„vorsteuerabzug“ fehlt/);
  bricht(() => rechne(mitUst({}, [auslandskosten({ zahlungsdatum: null }, { leistungsdatum: "2027-01-31" })], "100000,00")), /gehört in das nächste Jahr/);
  bricht(() => rechne(leer((d) => { delete d.umsatzsteuer; })), /„umsatzsteuer“ fehlt/);
});

test("Ausstehende Einlage: eingefordert als Schuld, der Rest als Anhangspunkt", () => {
  const mit = (offen: string, eingefordert: string | undefined, vorgaenge: Datei[] = [], bank = "90000,00", aendern: (d: Datei) => void = () => {}, anteil = "50") => rechne(leer((d) => {
    mitBeteiligung(d, anteil);
    Object.assign(d.beteiligungen[0], { ausstehendeEinlage: offen, davonEingefordert: eingefordert });
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
    aendern(d);
  }));
  const schuld = "C.7 Verbindlichkeiten gegenüber Unternehmen, mit denen ein Beteiligungsverhältnis besteht";
  const a = mit("5000,00", "2000,00");
  assert.equal(posten(a.bilanz.aktiva)["A.III.3 Beteiligungen"], 1200000);
  assert.equal(posten(a.bilanz.passiva)[schuld], 200000);
  assert.deepEqual(a.ausstehendeEinlagen, [{ beteiligung: "Probe GmbH", offenCent: 500000, eingefordertCent: 200000, nichtEingefordertCent: 300000 }]);
  assert.match(a.anhang.join("\n"), /Eingeforderte.*2\.000,00 €[\s\S]*Noch nicht eingeforderte.*3\.000,00 €.*§ 285 Nr\. 3a HGB/);
  assert.equal(posten(mit("5000,00", "2000,00", [], "90000,00", undefined, "60").bilanz.passiva)["C.6 Verbindlichkeiten gegenüber verbundenen Unternehmen"], 200000);

  const nichtEingefordert = mit("5000,00", "0,00");
  assert.equal(posten(nichtEingefordert.bilanz.aktiva)["A.III.3 Beteiligungen"], 1000000);
  assert.equal(nichtEingefordert.bilanz.summeCent, 10000000);

  // Im Folgejahr wird die eingeforderte Einlage gezahlt: Der Buchwert bleibt gleich, die Schuld ist weg.
  const vorjahr = (d: Datei): void => { Object.assign(d.vorjahr.salden, { "1010": "12000,00", "2510": "2000,00" }); };
  const zahlung = kauf("2026-03-02", "0", "2000,00");
  const gezahlt = mit("3000,00", "0,00", [zahlung], "88000,00", vorjahr);
  assert.equal(saldo(gezahlt, "1010"), 1200000);
  assert.equal(saldo(gezahlt, "2510"), 0);
  bricht(() => mit("3000,00", "0,00", [], "90000,00", vorjahr), /um 2\.000,00 € gesunken/);

  bricht(() => mit("5000,00", undefined), /davonEingefordert/);
  bricht(() => mit("5000,00", "6000,00"), /höher als „ausstehendeEinlage“/);
  bricht(() => mit("5000,00", "0,00", [verkauf("2026-03-02", "10000,00")], "100000,00"), /offener Einlage/);
  bricht(() => rechne(leer((d) => { mitBeteiligung(d, "50"); delete d.beteiligungen[0].ausstehendeEinlage; })), /ausstehendeEinlage/);
});

test("Steuern für Vorjahre werden hinzugerechnet und eigens ausgewiesen", () => {
  const zahlung = (steuer: string, betrag: string) => ({ art: "steuerzahlung", datum: "2026-05-04", text: "Bescheid 2025", steuer, fuerJahr: 2025, betrag, erledigt: true });
  const a = rechne(leer((d) => {
    // Rückstellung Körperschaftsteuer 100,00, gezahlt 400,00. Soli 22,00 und Gewerbesteuer 500,00 ohne Rückstellung.
    d.vorjahr.salden = { "1500": "100100,00", "2000": "25000,00", "2010": "75000,00", "2120": "100,00" };
    d.vorgaenge = [
      zahlung("koerperschaftsteuer", "400,00"), zahlung("solidaritaetszuschlag", "22,00"), zahlung("gewerbesteuer", "500,00"),
      { art: "bankzinsen", datum: "2026-06-30", text: "Zinsen", betrag: "1000,00", kapitalertragsteuer: "0,00", solidaritaetszuschlag: "0,00" },
    ];
    d.jahresende.bank = "100178,00";
  }));
  assert.deepEqual(a.steueraufwand.vorjahre, { koerperschaftsteuer: 30000, solidaritaetszuschlag: 2200, gewerbesteuer: 50000 });
  // Nur die 1.000 € Zinsen sind Einkommen: 150,00 + 8,25 + 35,00 * 400 % = 298,25
  assert.equal(a.koerperschaftsteuer.einkommenVorVerlustabzug, 100000);
  assert.equal(a.gewerbesteuer.gewinn, 100000);
  assert.equal(a.steueraufwand.laufendesJahr, 29825);
  assert.equal(a.steueraufwand.hinzurechnung, 112025);
  assert.equal(a.jahresergebnisCent, -12025); // 1.000,00 - 298,25 - 822,00
  assert.equal(a.ausfuellhilfe.find((e) => e.was.includes("für Vorjahre"))?.betragCent, 82200);

  const erstattung = rechne(leer((d) => {
    d.vorgaenge = [zahlung("gewerbesteuer", "-60,00")];
    d.jahresende.bank = "100060,00";
  }));
  assert.equal(erstattung.jahresergebnisCent, 6000);
  assert.equal(erstattung.koerperschaftsteuer.einkommenVorVerlustabzug, 0);
  assert.equal(erstattung.steueraufwand.vorjahre.gewerbesteuer, -6000);
});

test("Anzeichen für Wertminderung: Hinweis, bei zu kleinem Eigenkapital mit Rat an Fachleute", () => {
  const hinweise = (anzeichen: boolean, buchwert: string, schulden = "0,00") => rechne(leer((d) => {
    mitBeteiligung(d, "50", buchwert);
    d.beteiligungen[0].anzeichenWertminderung = anzeichen;
    if (schulden !== "0,00") {
      d.darlehen = [darlehen("vom-gesellschafter", "2300", { zinssatz: "0" })];
      Object.assign(d.vorjahr.salden, { "2300": schulden, "2010": "15000,00" });
      d.vorjahr.einlagekonto = "15000,00";
    }
    d.jahresende.bank = d.vorjahr.salden["1500"];
  })).hinweise.join("\n");
  // Eigenkapital 40.000, Buchwert 50.000
  assert.match(hinweise(true, "50000,00", "60000,00"), /50\.000,00 €[\s\S]*Eigenkapital der Holding \(40\.000,00 €\) ist kleiner[\s\S]*Fachleuten/);
  const genug = hinweise(true, "50000,00");
  assert.match(genug, /Anzeichen für einen niedrigeren Wert/);
  assert.doesNotMatch(genug, /ist kleiner/);
  assert.doesNotMatch(hinweise(false, "50000,00", "60000,00"), /niedrigeren Wert/);
  bricht(() => rechne(leer((d) => { mitBeteiligung(d, "50"); delete d.beteiligungen[0].anzeichenWertminderung; })), /anzeichenWertminderung/);
});

test("Eine Rechnung in mehreren Zahlungen zählt als eine Rechnung", () => {
  const teile = (zahlungen: [string | null, string][], rest: Datei = {}, ausland: Datei = {}) =>
    auslandskosten({ betrag: "120,00", zahlungsdatum: undefined, zahlungen: zahlungen.map(([datum, betrag]) => ({ datum, betrag })), ...rest }, ausland);
  const ganz = rechne(mitUst({}, [auslandskosten({ betrag: "120,00" })], "99880,00"));
  const a = rechne(mitUst({}, [teile([["2026-06-10", "50,00"], ["2026-07-10", "70,00"]])], "99880,00"));
  assert.deepEqual(a.umsatzsteuer, ganz.umsatzsteuer);
  assert.equal(a.umsatzsteuer.auslandsrechnungen.length, 1);
  assert.equal(a.umsatzsteuer.auslandsrechnungen[0]?.betragCent, 12000);
  assert.equal(a.umsatzsteuer.geschuldetCent, 2280); // 19 % von 120,00
  assert.deepEqual(a.buchungen.filter((b) => b.haben === "1500").map((b) => [b.datum, b.betragCent]), [["2026-06-10", 5000], ["2026-07-10", 7000]]);

  const offen = rechne(mitUst({}, [teile([["2026-06-10", "50,00"], [null, "70,00"]])], "99950,00"));
  assert.equal(saldo(offen, "2200"), -7000);
  assert.equal(saldo(offen, "2410"), -2280);
  assert.equal(offen.umsatzsteuer.auslandsrechnungen.length, 1);

  // Anzahlung vor der Leistung: Ihre Steuer gehört schon in das 1. Quartal (50 * 19 % = 9,50 und 70 * 19 % = 13,30).
  const anzahlung = rechne(mitUst({}, [teile([["2026-03-10", "50,00"], ["2026-07-10", "70,00"]], { datum: "2026-06-30" }, { leistungsdatum: "2026-06-30" })], "99880,00"));
  assert.deepEqual(meldung(anzahlung).map(([zeitraum, , werte]) => [zeitraum, (werte as Datei)[47]]), [["1. Quartal 2026", "9,50"], ["2. Quartal 2026", "13,30"]]);
  assert.equal(anzahlung.umsatzsteuer.auslandsrechnungen.length, 1);

  // Vorsteuer einer deutschen Rechnung: 38,00 auf 100,00 und 138,00 verteilt
  const deutsch = rechne(mitUst({ status: "vorsteuerabzug" }, [{
    art: "kosten", datum: "2026-05-04", text: "Beratung", kategorie: "rechtsberatung", betrag: "238,00", vorsteuer: "38,00", leistungsdatum: "2026-05-04", anbieter: "inland",
    zahlungen: [{ datum: "2026-05-10", betrag: "100,00" }, { datum: "2026-06-10", betrag: "138,00" }],
  }], "99762,00"));
  assert.equal(saldo(deutsch, "4100"), 20000);
  assert.equal(saldo(deutsch, "1430"), 3800);

  bricht(() => rechne(mitUst({}, [teile([["2026-06-10", "50,00"], ["2026-07-10", "60,00"]])], "99890,00")), /ergeben zusammen 110,00 €, die Rechnung lautet über 120,00 €/);
  bricht(() => rechne(mitUst({}, [teile([["2026-06-10", "120,00"]], { zahlungsdatum: "2026-06-10" })], "99880,00")), /nur „zahlungsdatum“ oder nur „zahlungen“/);
  bricht(() => rechne(mitUst({}, [teile([["2026-07-01", "50,00"], [null, "70,00"]], { zeitraum: { von: "2026-07-01", bis: "2027-06-30" } })], "99950,00")), /teilweise offen/);
  const doppelt = rechne(mitUst({}, [auslandskosten({ betrag: "50,00" }), auslandskosten({ betrag: "70,00" })], "99880,00"));
  assert.match(doppelt.hinweise.join(), /in einen Vorgang mit „zahlungen“/);
});

test("Wahlrecht für kleine Abgrenzung: Handelsbilanz bleibt gleich, Steuer zieht sofort ab", () => {
  const abo = (betrag: string, rest: Datei = {}) => ({ art: "kosten", datum: "2026-07-01", text: "Programm", kategorie: "software", betrag, zahlungsdatum: "2026-07-01", zeitraum: { von: "2026-07-01", bis: "2027-06-30" }, ...rest });
  const zinsen = { art: "bankzinsen", datum: "2026-06-30", text: "Zinsen", betrag: "10000,00", kapitalertragsteuer: "0,00", solidaritaetszuschlag: "0,00" };
  const mit = (wahl: string | null, vorgaenge: Datei[], bank: string) => rechne(leer((d) => {
    d.wahlrechte = wahl === null ? undefined : { kleineAbgrenzung: wahl };
    d.vorgaenge = [zinsen, ...vorgaenge];
    d.jahresende.bank = bank;
  }));
  const verteilt = mit("verteilen", [abo("480,00")], "109520,00");
  const sofort = mit("sofort-abziehen", [abo("480,00")], "109520,00");
  for (const a of [verteilt, sofort]) {
    assert.equal(saldo(a, "1600"), 24000);
    assert.equal(a.ergebnisVorSteuernCent, 976000); // 10.000 − 240
  }
  assert.equal(verteilt.koerperschaftsteuer.einkommenVorVerlustabzug, 976000);
  assert.equal(verteilt.steuerbilanz.ergebnisCent, 0);
  assert.equal(sofort.koerperschaftsteuer.einkommenVorVerlustabzug, 952000); // 10.000 − 480
  assert.equal(sofort.koerperschaftsteuer.koerperschaftsteuer, 142800);
  assert.equal(sofort.gewerbesteuer.gewinn, 952000);
  assert.deepEqual([sofort.steuerbilanz.abgrenzungHandelsbilanzCent, sofort.steuerbilanz.abgrenzungSteuerbilanzCent, sofort.steuerbilanz.ergebnisCent], [24000, 0, -24000]);
  assert.equal(sofort.folgejahr.vorjahr["abgrenzungNurHandelsbilanz"], "240,00");
  assert.match(sofort.hinweise.join(), /Überleitungsrechnung.*§ 60 Abs\. 2 EStDV/);
  assert.equal(sofort.ausfuellhilfe.find((e) => e.was.startsWith("Andere Abgrenzung"))?.betragCent, -24000);

  // Grenze 800,00 €, einheitlich für alle kleinen Rechnungen. Größere bleiben verteilt.
  const gemischt = mit("sofort-abziehen", [abo("800,00"), abo("480,00", { text: "Zweites" }), abo("2000,00", { text: "Großes" })], "106720,00");
  assert.deepEqual(gemischt.steuerbilanz.rechnungen.map((r) => r.steuerlichSofort), [true, true, false]);
  assert.equal(gemischt.steuerbilanz.ergebnisCent, -64000);
  const knapp = mit("sofort-abziehen", [abo("800,01")], "109199,99");
  assert.equal(knapp.steuerbilanz.ergebnisCent, 0);
  assert.match(knapp.hinweise.join(), /nur ohne Umsatzsteuer unter 800,00 €/);
  // Nicht abziehbare Kosten und Rechnungen ohne Jahreswechsel brauchen keine Wahl.
  mit(null, [abo("480,00", { kategorie: "nicht-abziehbar" }), abo("120,00", { zeitraum: undefined }), abo("2000,00")], "107400,00");
  bricht(() => mit(null, [abo("480,00")], "109520,00"), /Wahlrecht[\s\S]*„wahlrechte“ ergänzen/);
  bricht(() => mit("egal", [abo("480,00")], "109520,00"), /verteilen, sofort-abziehen/);

  // Ausland: 600,00 + 114,00 Steuer nach § 13b = 714,00, davon die Hälfte später. 700,00 + 133,00 liegen mit Steuer über der Grenze.
  const ausland = (betrag: string, bank: string) => rechne(mitUst({}, [auslandskosten({ ...abo(betrag) }, { leistungsdatum: "2027-06-30" })], bank, (d) => { d.wahlrechte = { kleineAbgrenzung: "sofort-abziehen" }; }));
  assert.equal(ausland("600,00", "99400,00").steuerbilanz.ergebnisCent, -35700);
  const darueber = ausland("700,00", "99300,00");
  assert.equal(darueber.steuerbilanz.ergebnisCent, 0);
  assert.match(darueber.hinweise.join(), /nur ohne Umsatzsteuer/);
});

test("Wahlrecht für kleine Abgrenzung: Umkehr im nächsten Jahr und Ausschüttung nach Steuerbilanz", () => {
  const mit = (nur: string | undefined, vorgaenge: Datei[], bank = "100000,00") => rechne(leer((d) => {
    d.vorjahr.salden = { "1500": "100000,00", "1600": "240,00", "2000": "25000,00", "2010": "75000,00", "2020": "240,00" };
    d.vorjahr.abgrenzungNurHandelsbilanz = nur;
    d.vorgaenge = vorgaenge;
    d.jahresende.bank = bank;
  }));
  const aufloesung = (schon?: boolean) => ({ art: "abgrenzung-aufloesung", datum: "2026-06-30", text: "Programm", kategorie: "software", betrag: "240,00", steuerlichSchonAbgezogen: schon });
  const a = mit("240,00", [aufloesung(true)]);
  assert.equal(a.ergebnisVorSteuernCent, -24000);
  assert.equal(a.koerperschaftsteuer.einkommenVorVerlustabzug, 0); // war schon im Vorjahr abgezogen
  assert.equal(a.folgejahr.vorjahr["abgrenzungNurHandelsbilanz"], "0,00");
  assert.equal(mit("0,00", [aufloesung()]).koerperschaftsteuer.einkommenVorVerlustabzug, -24000);
  bricht(() => mit("240,00", [aufloesung()]), /fehlt "steuerlichSchonAbgezogen"/);
  bricht(() => mit("100,00", [aufloesung(true)]), /nur noch 100,00 €/);
  bricht(() => mit(undefined, [aufloesung()]), /„abgrenzungNurHandelsbilanz“ fehlt/);
  bricht(() => mit("241,00", [aufloesung(true)]), /höher als der Saldo/);
  // § 27 Abs. 1 KStG: In der Steuerbilanz gibt es die 240,00 nicht. Die Ausschüttung kommt dann aus dem Einlagekonto.
  const aus = { art: "ausschuettung", datum: "2026-07-01", text: "Ausschüttung", betrag: "240,00" };
  assert.equal(mit("240,00", [aus], "99760,00").steuerlichesEinlagekontoCent, 7476000);
  assert.equal(mit("0,00", [aus], "99823,30").steuerlichesEinlagekontoCent, 7500000); // 25 % und 5,5 % darauf einbehalten: 63,30
});

test("notiz ist freiwillig: null heißt dasselbe wie weglassen", () => {
  const mit = (notiz: unknown): Datei => { const d = beispiel(); d.vorgaenge[0].notiz = notiz; return d; };
  assert.deepEqual(rechne(mit(null)), rechne(mit(undefined)));
  bricht(() => rechne(mit("")), /„notiz“ fehlt oder ist leer/);
});

test("Steuern für frühere Jahre erhöhen den Verlust nicht (§ 10 Nr. 2 KStG, § 4 Abs. 5b EStG)", () => {
  // 1.000 Kosten, dazu 800 Körperschaftsteuer und 700 Gewerbesteuer für 2025, die in keiner Rückstellung stehen
  const zahlung = (steuer: string, betrag: string) => ({ art: "steuerzahlung", datum: "2026-05-04", text: "Bescheid 2025", steuer, fuerJahr: 2025, betrag, erledigt: true });
  const a = rechne(leer((d) => {
    d.vorgaenge = [
      { art: "kosten", datum: "2026-03-02", text: "Beratung", kategorie: "rechtsberatung", betrag: "1000,00", zahlungsdatum: "2026-03-02" },
      zahlung("koerperschaftsteuer", "800,00"), zahlung("gewerbesteuer", "700,00"),
    ];
    d.jahresende.bank = "97500,00";
  }));
  assert.equal(a.jahresergebnisCent, -250_000);
  assert.equal(a.koerperschaftsteuer.verlustvortragJahresende, 100_000);
  assert.equal(a.gewerbesteuer.verlustvortragJahresende, 100_000);
});
