import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { type Abgabeeingabe, KEINE_ANGABEN, type Kontoauszug, type Kontoangaben, SteuernFehler, berechneEuer, berechneVoranmeldung, gleicheKontoAb, leseBuchhaltung, leseFragen, pruefeAbgabe, trenneSchaetzungen, umfang, wissensdateien } from "../src/index.ts";

const beispiele = resolve(import.meta.dirname, "../../../beispiel");
const lies = (name: string): string => readFileSync(join(beispiele, name), "utf8");

const SCHAETZUNG = { felder: ["netto", "steuer"], grund: "Rechnung fehlt", grundlage: "Rechnung vom letzten Jahr", ersetztDurch: "Rechnung der Druckerei" };
const einnahme = { id: "e01", art: "einnahme", text: "Plakat für das Café", steuerfall: "regel-19", netto: "1000,00", steuer: "190,00", rechnungsdatum: "2026-02-02", leistungsdatum: "2026-02-02", zahlungsdatum: "2026-02-10", beleg: "e01.pdf" };
const ausgabe = { id: "a01", art: "ausgabe", text: "Druckerei", steuerfall: "inland-19", kategorie: "arbeitsmittel", netto: "100,00", steuer: "19,00", rechnungsdatum: "2026-03-10", leistungsdatum: "2026-03-10", zahlungsdatum: "2026-03-12", beleg: "a01.pdf" };
const firma = { name: "Atelier Erfunden", rechtsform: "freiberufler", umsatzsteuer: "ist", voranmeldung: "quartal", dauerfristverlaengerung: false };
type Roh = Record<string, unknown>;
const datei = (buchungen: Roh[], mehr: Roh = {}): string => JSON.stringify({ format: "steuern-buchungen/1", jahr: 2026, firma: { ...firma, ...(mehr["firma"] as Roh | undefined) }, buchungen }, null, 2);
const geschaetzt = (b: Roh, s: Roh = {}): Roh => ({ ...b, schaetzungen: [{ ...SCHAETZUNG, ...s }] });

/** Mit den Werten aus den Bescheiden. Der geschätzte Wert im Beispiel hält die Abgabe auf. */
const mitBescheid = (name = "maklerin-einkommensteuer-2025.json"): string => JSON.stringify(JSON.parse(lies(name), (feld, wert) => (feld === "gewerbesteuer" && wert !== null ? { messbetrag: "1792,00", zuZahlen: "7347,20" } : wert)), null, 2);
const VON_HAND = { art: "ohne", grund: "Konto von Hand verglichen" } as const;
const pruefe = (text: string, mehr: Partial<Abgabeeingabe> = {}) => pruefeAbgabe({
  dateien: [{ name: "buchungen-2026.json", text }], fragen: [], zeitraum: "2026-Q1", jahr: null, konto: VON_HAND, heute: "2026-04-02", ...mehr,
});
const bricht = (f: () => unknown, muster: RegExp): void => assert.throws(f, (e) => e instanceof SteuernFehler && muster.test(e.meldungen.join("\n")));

test("Mit Schätzung wird vorläufig gerechnet, mit dem Beleg ändert sich das Ergebnis", () => {
  // Von Hand: 19 % von 1.000,00 = 190,00. Vorsteuer geschätzt 19,00, also 171,00. Laut Rechnung 22,80, also 167,20.
  const kz83 = (b: Roh): string | undefined => berechneVoranmeldung(leseBuchhaltung(trenneSchaetzungen(datei([einnahme, b])).text).buchhaltung, "2026-Q1").positionen.find((p) => p.kennzahl === "83")?.eingabe;
  assert.equal(kz83(geschaetzt(ausgabe)), "171,00");
  assert.equal(kz83({ ...ausgabe, netto: "120,00", steuer: "22,80" }), "167,20");
});

test("Kein Leser nimmt eine Schätzung still an", () => {
  bricht(() => leseBuchhaltung(datei([geschaetzt(ausgabe)])), /Das Feld „schaetzungen“/);
});

test("Schätzung: Ort, Werte, Grund, Grundlage und Beleg bleiben erhalten", () => {
  const { text, schaetzungen } = trenneSchaetzungen(datei([einnahme, geschaetzt(ausgabe)]));
  assert.deepEqual(schaetzungen, [{ ort: "Buchung „a01“", felder: [{ name: "netto", wert: "100,00" }, { name: "steuer", wert: "19,00" }], grund: "Rechnung fehlt", grundlage: "Rechnung vom letzten Jahr", ersetztDurch: "Rechnung der Druckerei", buchung: "a01", ab: "2026-03-10" }]);
  assert.doesNotMatch(text, /schaetzungen/);
  const ohne = datei([einnahme]);
  assert.equal(trenneSchaetzungen(ohne).text, ohne);
  // Auch tief in anderen Formaten und für Zahlen ohne Anführungszeichen
  const tief = trenneSchaetzungen('{"lohn":{"brutto":"5,00","tage":3,"schaetzungen":[{"felder":["tage"],"grund":"g","grundlage":"h","ersetztDurch":"i"}]}}');
  assert.deepEqual([tief.schaetzungen[0]?.ort, tief.schaetzungen[0]?.felder, tief.schaetzungen[0]?.ab], ["„lohn“", [{ name: "tage", wert: "3" }], null]);
});

test("Unvollständige oder falsche Schätzungen brechen ab", () => {
  const mit = (s: unknown): string => datei([{ ...ausgabe, schaetzungen: s }]);
  for (const feld of ["grund", "grundlage", "ersetztDurch"]) bricht(() => trenneSchaetzungen(mit([{ ...SCHAETZUNG, [feld]: " " }])), new RegExp(`Buchung „a01“, „schaetzungen“ Nr\\. 1: Das Feld „${feld}“ fehlt oder ist leer`));
  bricht(() => trenneSchaetzungen(mit([])), /mindestens einem Eintrag/);
  bricht(() => trenneSchaetzungen(mit({ ...SCHAETZUNG })), /ist eine Liste/);
  bricht(() => trenneSchaetzungen(mit(["netto"])), /braucht „felder“/);
  bricht(() => trenneSchaetzungen(mit([{ ...SCHAETZUNG, felder: [] }])), /nennt die geschätzten Felder/);
  bricht(() => trenneSchaetzungen(mit([{ ...SCHAETZUNG, felder: ["brutto"] }])), /„brutto“ gibt es in diesem Eintrag nicht/);
  bricht(() => trenneSchaetzungen(mit([{ ...SCHAETZUNG, felder: ["zahlungsdatum"] }])), /keine Zahl.*Liste offener Punkte/);
  bricht(() => trenneSchaetzungen(mit([{ ...SCHAETZUNG, beleg: "x" }])), /„beleg“/);
  bricht(() => trenneSchaetzungen(mit([SCHAETZUNG, { ...SCHAETZUNG, felder: ["steuer"] }])), /„steuer“ steht mehrfach/);
});

test("Nichts offen: Ja. Eine Schätzung oder Frage: Nein", () => {
  const ja = pruefe(datei([einnahme, ausgabe]));
  assert.deepEqual([ja.bereit, ja.offen, ja.ohneAuszug], [true, [], "Konto von Hand verglichen"]);
  const nein = pruefe(datei([einnahme, geschaetzt(ausgabe)]));
  assert.deepEqual([nein.bereit, nein.offen.map((o) => o.art)], [false, ["schaetzung"]]);
  assert.match(nein.offen[0]?.text ?? "", /Buchung „a01“: netto 100,00, steuer 19,00\. Grund: Rechnung fehlt\. Grundlage: Rechnung vom letzten Jahr\. Wird ersetzt durch: Rechnung der Druckerei\./);
  const frage = pruefe(datei([einnahme]), { fragen: [{ name: "offene-punkte-2026.md", text: "# Offen\n- [x] erledigt\n- [ ] Wofür war die Abbuchung?\n" }] });
  assert.deepEqual(frage.offen, [{ art: "frage", text: "Wofür war die Abbuchung? (offene-punkte-2026.md)" }]);
});

test("Der Zeitraum muss vorbei sein: am letzten Tag Nein, am Tag danach Ja", () => {
  assert.deepEqual(pruefe(datei([einnahme]), { heute: "2026-03-31" }).offen.map((o) => o.art), ["zeitraum"]);
  assert.equal(pruefe(datei([einnahme]), { heute: "2026-04-01" }).bereit, true);
  const jahr = (heute: string, mehr: Roh = {}) => pruefe(datei([einnahme], mehr), { zeitraum: null, heute }).bereit;
  assert.deepEqual([jahr("2026-12-31"), jahr("2027-01-01")], [false, true]);
});

test("Fristen: Samstag verschiebt auf Montag", () => {
  // 10.04.2026 ist ein Freitag, 10.10.2026 ein Samstag, 10.01.2027 ein Sonntag, 31.07.2027 ein Samstag.
  const frist = (zeitraum: string | null, heute: string) => pruefe(datei([einnahme]), { zeitraum, heute }).frist?.bis;
  assert.equal(frist("2026-Q1", "2026-04-02"), "2026-04-10");
  assert.equal(frist("2026-Q3", "2026-10-02"), "2026-10-12");
  assert.equal(frist("2026-Q4", "2027-01-02"), "2027-01-11");
  assert.equal(frist(null, "2027-01-02"), "2027-08-02");
  const offen = (heute: string) => pruefe(datei([geschaetzt(ausgabe)]), { heute }).hinweise.join("\n");
  assert.match(offen("2026-04-10"), /§ 109 Abs\. 1 AO/);
  assert.match(offen("2026-04-11"), /Der letzte Tag ist vorbei/);
});

test("Nur was sicher nach dem Zeitraum liegt, hält ihn nicht auf", () => {
  const am = (tag: string): Roh => geschaetzt({ ...ausgabe, rechnungsdatum: tag, leistungsdatum: tag, zahlungsdatum: tag });
  assert.equal(pruefe(datei([einnahme, am("2026-03-31")])).bereit, false);
  const spaeter = pruefe(datei([einnahme, am("2026-04-01")]));
  assert.deepEqual([spaeter.bereit, spaeter.spaeter.length, spaeter.schaetzungen[0]?.spaeter], [true, 1, true]);
  assert.equal(pruefe(datei([einnahme, am("2026-04-01")]), { zeitraum: "2026-Q2", heute: "2026-07-01" }).bereit, false);
  // Rechnung im März, Zahlung im April: zählt schon für März.
  assert.equal(pruefe(datei([geschaetzt({ ...ausgabe, zahlungsdatum: "2026-04-01" })])).bereit, false);
  const fragen = (text: string) => pruefe(datei([einnahme]), { fragen: [{ name: "offene-punkte-2026.md", text: `- [ ] ${text}` }] });
  assert.equal(fragen("2026-Q1: Bahnfahrt?").bereit, false);
  assert.equal(fragen("2026-04: Bahnfahrt?").bereit, true);
  assert.equal(fragen("2026-04-02: Bahnfahrt?").bereit, false);
});

test("Ganzes Jahr: Eine Zahlung Anfang Januar zählt mit, bei EÜR, Gewerbesteuer und Einkommensteuer", () => {
  const mitSchaetzung = (name: string, aendere: (b: Roh[]) => Roh[]): string => {
    const roh = JSON.parse(lies(name));
    return JSON.stringify({ ...roh, buchungen: aendere(roh.buchungen) });
  };
  const jahr = (dateien: { name: string; text: string }[], mehr: Partial<Abgabeeingabe> = {}) => pruefeAbgabe({ dateien, fragen: [], zeitraum: null, jahr: null, konto: VON_HAND, heute: "2026-03-01", ...mehr });
  const S = { ...SCHAETZUNG, felder: ["betrag"] };
  const atelier = mitSchaetzung("atelier-2025.json", (b) => b.map((x) => (x["id"] === "u04" ? { ...x, schaetzungen: [S] } : x)));
  const a = jahr([{ name: "atelier-2025.json", text: atelier }]);
  assert.deepEqual([a.bereit, a.offen.map((o) => o.art), a.spaeter, a.schaetzungen[0]?.spaeter], [false, ["schaetzung"], [], false]);
  // Von Hand: 1.000,00 mehr gezahlte Umsatzsteuer am 09.01.2026 sind 1.000,00 weniger Gewinn für 2025.
  const gewinn = (betrag: string): number => berechneEuer(leseBuchhaltung(mitSchaetzung("atelier-2025.json", (b) => b.map((x) => (x["id"] === "u04" ? { ...x, betrag } : x)))).buchhaltung).gewinnCent;
  assert.equal(gewinn("1274,90") - gewinn("2274,90"), 100000);
  // Für das 4. Quartal selbst ist die Zahlung danach ohne Folgen.
  assert.equal(jahr([{ name: "atelier-2025.json", text: atelier }], { zeitraum: "2025-Q4" }).bereit, true);
  const telefon = { id: "tel", art: "ausgabe", text: "Telefon Dezember", steuerfall: "inland-19", kategorie: "telekommunikation", netto: "50,00", steuer: "9,50", rechnungsdatum: "2026-01-02", leistungsdatum: "2026-01-02", zahlungsdatum: "2026-01-05", wiederkehrend: { gehoertZuJahr: 2025, faelligkeit: "2026-01-05" }, schaetzungen: [SCHAETZUNG] };
  const maklerin = { name: "maklerin-2025.json", text: mitSchaetzung("maklerin-2025.json", (b) => [...b, telefon]) };
  for (const dateien of [[maklerin], [maklerin, { name: "g.json", text: lies("gewerbesteuer-2025.json") }], [{ name: "e.json", text: mitBescheid() }, maklerin]]) {
    assert.deepEqual(jahr(dateien).offen.map((o) => o.art), ["schaetzung"], dateien.map((d) => d.name).join());
  }
  const frage = { fragen: [{ name: "offene-punkte-2025.md", text: "- [ ] 2026-01: Gehört die Telefonrechnung zu 2025?" }] };
  assert.equal(jahr([{ name: "atelier-2025.json", text: lies("atelier-2025.json") }], frage).bereit, false);
  assert.equal(jahr([{ name: "atelier-2025.json", text: lies("atelier-2025.json") }], { ...frage, zeitraum: "2025-Q4" }).bereit, true);
});

test("Eine frühere Schätzung hält auch spätere Zeiträume auf, und die Meldung sagt das", () => {
  const a = pruefe(datei([einnahme, geschaetzt(ausgabe)]), { zeitraum: "2026-Q2", heute: "2026-07-01" });
  assert.match(a.offen[0]?.text ?? "", /beginnt schon vor diesem Zeitraum, am 10\.03\.2026/);
  assert.doesNotMatch(pruefe(datei([einnahme, geschaetzt(ausgabe)])).offen[0]?.text ?? "", /schon vor diesem Zeitraum/);
});

test("Spätere Buchungen ändern eine frühere Voranmeldung nicht, in allen Beispielen", () => {
  let verglichen = 0;
  for (const name of readdirSync(beispiele).filter((n) => n.endsWith(".json") && lies(n).includes('"steuern-buchungen/1"'))) {
    const roh = JSON.parse(lies(name));
    for (const q of [1, 2, 3, 4].map((n) => `${roh.jahr}-Q${n}`).concat(roh.firma.voranmeldung === "monat" ? [`${roh.jahr}-01`, `${roh.jahr}-06`] : [])) {
      const rechne = (buchungen: Roh[]): unknown => {
        try {
          return berechneVoranmeldung(leseBuchhaltung(JSON.stringify({ ...roh, buchungen })).buchhaltung, q).positionen.map((p) => [p.kennzahl, p.eingabe]);
        } catch (fehler) {
          if (fehler instanceof SteuernFehler) return null;
          throw fehler;
        }
      };
      const bis = q.includes("Q") ? `${roh.jahr}-${["03-31", "06-30", "09-30", "12-31"][Number(q.at(-1)) - 1]}` : `${q}-31`;
      const frueh = roh.buchungen.filter((b: Roh) => ([...JSON.stringify(b).matchAll(/"(\d{4}-\d\d-\d\d)"/g)].map((m) => m[1] ?? "").sort()[0] ?? "") <= bis);
      const [alle, teil] = [rechne(roh.buchungen), rechne(frueh)];
      if (alle === null || teil === null) continue;
      if (frueh.length < roh.buchungen.length) verglichen++;
      assert.deepEqual(teil, alle, `${name} ${q}`);
    }
  }
  assert.ok(verglichen >= 10, String(verglichen));
});

test("Fragenlisten: anderes Jahr und anderes Thema zählen nicht, ein unbekannter Name schon", () => {
  const liste = (name: string) => pruefe(datei([einnahme]), { fragen: [{ name, text: "- [ ] Was ist das?" }] });
  for (const name of ["offene-punkte.md", "offene-punkte-2026.md", "offene-punkte-umsatz.md", "Offene-Punkte-März.md"]) assert.equal(liste(name).bereit, false, name);
  for (const name of ["offene-punkte-2025.md", "offene-punkte-schenkung.md", "offene-punkte-liquidation.md"]) {
    const a = liste(name);
    assert.equal(a.bereit, true, name);
    assert.match(a.hinweise.join("\n"), /1 offene Frage zu einem anderen Jahr oder Thema/);
  }
  assert.match(pruefe(datei([einnahme])).hinweise.join("\n"), /keine passende Liste offener Punkte/);
  assert.deepEqual(leseFragen("\uFEFF# Titel\n- [ ] Erste\n"), ["Erste"]);
});

test("Nicht markierte Schätzungen: nur ein Hinweis, keine stille Annahme", () => {
  const a = pruefe(datei([{ ...ausgabe, notiz: "Betrag geschätzt, Rechnung kommt noch" }]));
  assert.equal(a.bereit, true);
  assert.match(a.hinweise.join("\n"), /klingt nach einer Schätzung.*Rechnung kommt noch/);
  assert.doesNotMatch(pruefe(datei([{ ...ausgabe, text: "Café Carola" }])).hinweise.join("\n"), /klingt/);
});

// ---------- Konto ----------

const umsatz = (buchungstag: string, betragCent: number, name: string) => ({ buchungstag, wertstellung: null, betragCent, name, zweck: "", gegenkonto: null, storno: false, rueckgabe: false });
/** Von Hand: 500,00 + 1.190,00 − 119,00 = 1.571,00 */
const auszug: Kontoauszug = {
  quelle: "q1.xml", konto: "Geschäft", nummer: 1, von: "2026-01-01", bis: "2026-03-31", zeitraumBekannt: true, anfangCent: 50000, endeCent: 157100, zwischenstand: false, hinweise: [],
  umsaetze: [umsatz("2026-02-10", 119000, "Café"), umsatz("2026-03-12", -11900, "Druckerei")],
};
/** Bestätigt alles, was das Programm vorschlägt. Das tut sonst der Mensch. */
function bestaetige(text: string, auszuege: Kontoauszug[]): Kontoangaben {
  const { vorschlaege } = gleicheKontoAb(leseBuchhaltung(text).buchhaltung, auszuege);
  return { ...KEINE_ANGABEN, bestaetigt: vorschlaege.flatMap((v) => ("buchungen" in v ? [{ umsaetze: v.umsaetze, buchungen: v.buchungen, erklaerung: null, datumGeprueft: false }] : [])) };
}
const mitAuszug = (text: string, auszuege: Kontoauszug[], angaben = bestaetige(text, auszuege)): Partial<Abgabeeingabe> =>
  ({ konto: { art: "auszug", gleicheAb: (b) => gleicheKontoAb(leseBuchhaltung(b).buchhaltung, auszuege, angaben) } });
const konto = (text: string, auszuege: Kontoauszug[], angaben?: Kontoangaben, mehr: Partial<Abgabeeingabe> = {}) => pruefe(text, { ...mitAuszug(text, auszuege, angaben), ...mehr });

test("Konto: ohne Auszug Nein, mit bestätigtem Auszug Ja", () => {
  const text = datei([einnahme, ausgabe]);
  assert.match(pruefe(text, { konto: null }).offen[0]?.text ?? "", /Geschäftskonto ist nicht geprüft/);
  const ja = konto(text, [auszug]);
  assert.deepEqual([ja.bereit, ja.offen, ja.konto], [true, [], { ergebnis: "alles-erklaert", unterschiedCent: 0 }]);
  // Nur vorgeschlagen ist noch nicht erklärt.
  const nein = konto(text, [auszug], KEINE_ANGABEN);
  assert.equal(nein.offen.length, 2);
  assert.match(nein.offen[0]?.text ?? "", /Vorschlag noch nicht bestätigt/);
});

test("Konto: Umsatz ohne Buchung hält auf, ein späterer nicht", () => {
  const text = datei([einnahme, ausgabe]);
  const mehr = (tag: string, bis: string): Kontoauszug => ({ ...auszug, bis, endeCent: 153530, umsaetze: [...auszug.umsaetze, umsatz(tag, -3570, "Unbekannt")] });
  const maerz = konto(text, [mehr("2026-03-31", "2026-03-31")]);
  assert.match(maerz.offen.map((o) => o.text).join(), /Umsatz ohne Buchung: 31\.03\.2026, -35,70 €, „Unbekannt“/);
  const april = konto(text, [mehr("2026-04-01", "2026-04-30")]);
  assert.deepEqual([april.bereit, april.spaeter.length], [true, 1]);
});

test("Konto: Der Auszug muss den ganzen Zeitraum abdecken", () => {
  const text = datei([einnahme, ausgabe]);
  const offen = (a: Partial<Kontoauszug>) => konto(text, [{ ...auszug, ...a }]).offen.map((o) => o.text).join("\n");
  assert.match(offen({ von: "2026-01-02" }), /beginnt erst am 02\.01\.2026/);
  assert.match(offen({ bis: "2026-03-30" }), /endet schon am 30\.03\.2026/);
  assert.match(offen({ zeitraumBekannt: false }), /nicht sicher/);
  assert.match(offen({ anfangCent: null, endeCent: null }), /Ohne Anfangs- und Endstand/);
  // Neues Konto: beginnt mit 0,00 €. 0,00 + 1.190,00 − 119,00 = 1.071,00
  const neu = konto(text, [{ ...auszug, von: "2026-02-01", anfangCent: 0, endeCent: 107100 }]);
  assert.equal(neu.bereit, true);
  assert.match(neu.hinweise.join("\n"), /beginnt erst am 01\.02\.2026 mit 0,00 €/);
});

test("Konto, ganzes Jahr: Die Umsatzsteuer vom Januar danach muss auf einem Auszug stehen", () => {
  const ust = { id: "u04", art: "umsatzsteuer", text: "Umsatzsteuer 2026-Q4", fuer: "2026-Q4", richtung: "gezahlt", betrag: "700,00", zahlungsdatum: "2027-01-08" };
  const text = datei([einnahme, ausgabe, ust]);
  const jahr = { ...auszug, bis: "2026-12-31" };
  const nein = konto(text, [jahr], undefined, { zeitraum: null, heute: "2027-02-01" });
  assert.deepEqual([nein.bereit, nein.offen.length], [false, 1]);
  assert.match(nein.offen[0]?.text ?? "", /Zahlungstag 08\.01\.2027 steht in keinem Auszug: Buchung „u04“/);
  assert.equal(konto(text, [jahr], undefined, { zeitraum: "2026-Q4", heute: "2027-02-01" }).bereit, true);
  // Mit dem Auszug vom Januar: 1.571,00 − 700,00 − 20,00 = 851,00. Die 20,00 gehören zu 2027 und sind nur ein Hinweis.
  const januar = { ...auszug, quelle: "q2.xml", nummer: 2, von: "2027-01-01", bis: "2027-01-31", anfangCent: 157100, endeCent: 85100, umsaetze: [umsatz("2027-01-08", -70000, "Finanzamt"), umsatz("2027-01-20", -2000, "Porto")] };
  const ja = konto(text, [jahr, januar], undefined, { zeitraum: null, heute: "2027-02-01" });
  assert.deepEqual([ja.offen, ja.bereit], [[], true]);
  assert.match(ja.hinweise.join("\n"), /1 Umsatz im Auszug aus einem anderen Jahr als 2026: nicht geprüft\. Regelmäßige Zahlungen/);
});

test("Konto: Ein Abbruch des Abgleichs ist ein Nein mit Grund", () => {
  const a = konto(datei([einnahme, ausgabe]), [{ ...auszug, endeCent: 1 }], KEINE_ANGABEN);
  assert.equal(a.bereit, false);
  assert.match(a.offen[0]?.text ?? "", /Kontoabgleich bricht ab: .*Endstand/);
});

// ---------- Andere Dateien ----------

const holding = (): Abgabeeingabe => ({ dateien: [{ name: "holding-2026.json", text: lies("holding-2026.json") }], fragen: [], zeitraum: null, jahr: null, konto: VON_HAND, heute: "2027-01-02" });

test("Holding: Konto nur mit Begründung, Auszug bricht ab", () => {
  assert.equal(pruefeAbgabe(holding()).bereit, true);
  assert.equal(pruefeAbgabe({ ...holding(), konto: null }).bereit, false);
  bricht(() => pruefeAbgabe({ ...holding(), ...mitAuszug(datei([einnahme]), [auszug]) }), /nicht mit einer Holdingdatei/);
});

test("Alle Formate: Beispiel ohne Offenes geht durch, mit Schätzung nicht", () => {
  const faelle: [string[], Partial<Abgabeeingabe>?][] = [
    [["gmbh-2026.json", "gmbh-abschluss-2026.json"]], [["maklerin-2025.json", "gewerbesteuer-2025.json"]],
    [["maklerin-einkommensteuer-2025.json", "maklerin-2025.json"]], [["ausland-einkommensteuer-2025.json", "maklerin-2025.json", "ausland-vermietungen-2025.json", "ausland-2025.json"]], [["vermietung-2025.json"], { konto: null }], [["vermietungen-2025.json"], { konto: null }], [["anlage-n-2026.json"], { konto: null }], [["anlage-r-2025.json"], { konto: null }], [["anlage-av-2025.json"], { konto: null }],
    [["anlage-kap-2026.json"], { konto: null }], [["krypto-2026.json"], { konto: null, jahr: 2026 }], [["immobilienverkauf-2025.json"], { konto: null }], [["schenkung-2026.json"], { konto: null }], [["anteilstausch-2026.json"], { konto: null }],
  ];
  for (const [namen, mehr] of faelle) {
    const eingabe = { ...holding(), dateien: namen.map((name) => ({ name, text: name.includes("-einkommensteuer-") ? mitBescheid(name) : lies(name) })), ...mehr };
    const a = pruefeAbgabe(eingabe);
    assert.deepEqual(a.offen, [], namen.join());
    const letzte = eingabe.dateien.at(-1)!;
    const text = letzte.text.replace(/^\{/, "{").replace(/("([A-Za-z]+)": "\d+,\d\d")/, (_, feld, name) => `${feld}, "schaetzungen": [{"felder": ["${name}"], "grund": "fehlt", "grundlage": "Vorjahr", "ersetztDurch": "Beleg"}]`);
    assert.notEqual(text, letzte.text, letzte.name);
    const b = pruefeAbgabe({ ...eingabe, dateien: [...eingabe.dateien.slice(0, -1), { ...letzte, text }] });
    assert.deepEqual([b.bereit, b.offen.map((o) => o.art)], [false, ["schaetzung"]], namen.join());
  }
});

test("Steuerfreie Wohnung im Ausland: kein Ja zu einer Anlage V, die es nicht gibt", () => {
  const pruefeMiete = (text: string) => pruefeAbgabe({ ...holding(), konto: null, dateien: [{ name: "vermietung.json", text }] });
  const einzeln = (staat?: string) => pruefeMiete(JSON.stringify({ ...JSON.parse(lies("vermietung-2025.json")), ...(staat ? { staat } : {}) }));
  const keine = (h: readonly string[]): string[] => h.filter((x) => x.includes("gibt es keine Anlage V"));
  for (const staat of [undefined, "Spanien"]) {
    const a = einzeln(staat);
    assert.match(a.was, /^Anlage V 2025: /);
    assert.deepEqual([keine(a.hinweise), a.frist === null], [[], false]);
  }
  // Freigestellt: außerhalb der EU zählt die Miete für den Steuersatz, in der EU gar nicht (§ 32b Abs. 1 Satz 2 Nr. 3 EStG).
  for (const [staat, wohin, ohneFrist] of [["USA", /nur in die Anlage AUS/, false], ["Österreich", /in kein Formular/, true]] as const) {
    const a = einzeln(staat);
    assert.match(a.was, /^Steuerfreie Miete aus dem Ausland, keine Anlage V, 2025: /);
    assert.equal(keine(a.hinweise).length, 1);
    assert.match(keine(a.hinweise)[0] ?? "", wohin);
    assert.equal(a.frist === null, ohneFrist);
  }
  // Wem der Kredit gehört, weiß die Datei für ein Objekt nicht. Das steht auch vor der Abgabe da.
  assert.ok(einzeln().hinweise.some((h) => h.startsWith("Kredit: ")));
  const mehrere = pruefeMiete(lies("ausland-vermietungen-2025.json"));
  assert.equal(mehrere.was, "Anlagen V 2025: Wohnung Valencia (erfunden)");
  assert.match(keine(mehrere.hinweise).join("|"), /^Für „Wohnung Leeds \(erfunden\)“ in „Vereinigtes Königreich“ [^|]+nur in die Anlage AUS[^|]+$/);
});

test("Offenlegung ohne Feststellung und unfertiger Antrag: Nein", () => {
  const off = pruefeAbgabe({ ...holding(), dateien: ["offenlegung-holding-2026.json", "holding-2026.json"].map((name) => ({ name, text: lies(name) })) });
  assert.deepEqual(off.offen.map((o) => o.art), ["angabe", "angabe"]);
  const antrag = JSON.parse(lies("auskunft-2027.json"));
  const pruefeAntrag = (a: unknown) => pruefeAbgabe({ ...holding(), konto: null, dateien: [{ name: "auskunft.json", text: JSON.stringify(a) }] });
  const voll = pruefeAntrag(antrag);
  assert.equal(voll.bereit, voll.offen.length === 0);
  const textfeld = Object.keys(antrag).find((k) => Array.isArray(antrag[k]) && typeof antrag[k][0] === "string" && !["steuerarten"].includes(k));
  assert.ok(textfeld);
  assert.equal(pruefeAntrag({ ...antrag, [textfeld]: [] }).bereit, false);
});

test("Was nicht geht, bricht ab", () => {
  const nur = (name: string, mehr: Partial<Abgabeeingabe> = {}) => () => pruefeAbgabe({ ...holding(), konto: null, dateien: [{ name, text: lies(name) }], ...mehr });
  for (const name of ["aktienvergleich-2027.json", "finanzierungsvergleich-2027.json", "hausuebertragung-2027.json", "auszahlungsvergleich-2027.json", "immobilienvergleich-2027.json", "ferienwohnungsvergleich-2027.json", "projektvergleich-2027.json", "altersvorsorgedepot-2027.json", "zugewinn-2027.json", "einbringung-2027.json", "darlehenskrise-verzicht-2026.json", "wandeldarlehen-2026.json", "bescheid-2025.json", "verspaetet-2024.json", "fristen/wolkenwerk/akte.json", "vorjahr-gmbh-2025.json", "erbfall-2026.json", "lohn-minijob-2027.json", "darlehen-2026.json", "firmenverkauf-2026.json", "beteiligungswechsel-2027.json"]) bricht(nur(name), /nichts abzugeben/);
  for (const name of ["lohnsteuer-2027.json", "ausschuettung-2026.json", "vorauszahlungen-2027.json"]) bricht(nur(name), /noch nicht vor der Abgabe prüfen/);
  bricht(nur("liquidation-2027.json"), /nur Zahlen, auch aus geplanten/);
  bricht(nur("gmbh-abschluss-2026.json"), /Nenn zuerst die Buchungsdatei/);
  bricht(nur("gewerbesteuer-2025.json"), /Nenn zuerst die Buchungsdatei/);
  bricht(nur("ausland-2025.json"), /Nenn zuerst die Einkommensteuerdatei/);
  bricht(nur("krypto-2026.json"), /--jahr 2026/);
  bricht(nur("holding-2026.json", { zeitraum: "2026-Q1" }), /nur zu einer Buchungsdatei/);
  bricht(nur("vermietung-2025.json", { konto: VON_HAND }), /keinen Kontoabgleich/);
  bricht(() => pruefe(datei([einnahme]), { zeitraum: "2025-Q1" }), /gilt für 2026, der Zeitraum für 2025/);
  bricht(() => pruefe('{"format":"anderes"}'), /keine Datei dieses Programms/);
  bricht(() => pruefeAbgabe({ ...holding(), dateien: [] }), /keine Datei angegeben/);
});

test("Feststellungserklärung: genau eine Datei dazu und die Frist", () => {
  const f = { name: "gbr-feststellung-2025.json", text: lies("gbr-feststellung-2025.json") };
  const g = { name: "gbr-2025.json", text: lies("gbr-2025.json") };
  const pruefung = (dateien: { name: string; text: string }[]) => pruefeAbgabe({ dateien, fragen: [], zeitraum: null, jahr: null, konto: VON_HAND, heute: "2026-04-02" });
  const a = pruefung([f, g]);
  assert.match(a.was, /^Feststellungserklärung 2025/);
  assert.equal(a.frist?.bis, "2026-07-31");
  // Dieselben Dateien für die Gewerbesteuererklärung, die Buchungsdatei steht vorn
  const s = { name: "gbr-gewerbesteuer-2025.json", text: lies("gbr-gewerbesteuer-2025.json") };
  assert.match(pruefung([g, s, f]).was, /^Gewerbesteuererklärung 2025/);
  bricht(() => pruefung([g, s]), /fehlt die Feststellungsdatei/);
  bricht(() => pruefung([g, f]), /nenn zuerst die Feststellungsdatei/);
  bricht(() => pruefung([f]), /genau eine Datei hinter --anlage/);
  bricht(() => pruefung([f, { name: "atelier-2025.json", text: lies("atelier-2025.json") }]), /genau eine Datei hinter --anlage/);
});

test("GbR: Mit offenen Punkten gibt es kein Ja, Warnungen bleiben sichtbar", () => {
  const g = { name: "gbr-2025.json", text: lies("gbr-2025.json") };
  const s = { name: "gbr-gewerbesteuer-2025.json", text: lies("gbr-gewerbesteuer-2025.json") };
  const f = (rest: object, ohneVerguetung = false) => {
    const roh = { ...JSON.parse(lies("gbr-feststellung-2025.json")), ...rest };
    if (ohneVerguetung) roh.beteiligte[2].verguetungen = [];
    return { name: "gbr-feststellung-2025.json", text: JSON.stringify(roh) };
  };
  const pruefung = (...dateien: { name: string; text: string }[]) => pruefeAbgabe({ dateien, fragen: [], zeitraum: null, jahr: null, konto: VON_HAND, heute: "2026-04-02" });
  const punkte = (a: ReturnType<typeof pruefung>) => a.offen.map((p) => p.text);
  const OFFEN = { gewerbesteuer: { offen: true } };
  const BESCHEID = { gewerbesteuer: { messbetrag: "1662,00", zuZahlen: "6814,20" } };

  const offen = pruefung(f(OFFEN), g);
  assert.equal(offen.bereit, false);
  assert.match(punkte(offen).join("\n"), /^Messbetrag und Gewerbesteuer sind offen und fehlen/);
  const geschaetzt = pruefung(f({}), g);
  assert.equal(geschaetzt.bereit, false);
  assert.match(punkte(geschaetzt).join("\n"), /^Messbetrag und Gewerbesteuer sind geschätzt/);
  const fertig = pruefung(f(BESCHEID), g);
  assert.deepEqual([fertig.bereit, punkte(fertig)], [true, []]);
  assert.ok(fertig.hinweise.some((h) => h.includes("Tagespauschale ist auf")));

  // Die Gewerbesteuererklärung selbst darf abgegeben werden, solange die Bescheide fehlen.
  const gewerbesteuer = pruefung(g, s, f(OFFEN));
  assert.equal(gewerbesteuer.bereit, true);
  assert.ok(gewerbesteuer.hinweise.some((h) => h.includes("1.662,00 € und 6.814,20 €")));
  for (const a of [pruefung(g, s, f(OFFEN, true)), pruefung(f(BESCHEID, true), g)]) {
    assert.equal(a.bereit, false);
    assert.equal(punkte(a).filter((p) => /^Ausgabe „v0[1-4]“ nennt Mia Muster/.test(p)).length, 4);
  }
  assert.equal(pruefung(g, s, f({ ...OFFEN, keineVerguetung: ["v01", "v02", "v03", "v04"] }, true)).bereit, true);
});

test("Holding: Nicht abgeführte Steuer bleibt vor der Abgabe sichtbar", () => {
  const roh = JSON.parse(lies("holding-gesellschafter-2026.json"));
  roh.vorgaenge.find((v: { art: string }) => v.art === "steuerzahlung").betrag = "3317,63";
  roh.jahresende.bank = "66705,74";
  const a = pruefeAbgabe({ ...holding(), dateien: [{ name: "holding-2026.json", text: JSON.stringify(roh) }] });
  assert.ok(a.hinweise.some((h) => h.startsWith("100,74 € einbehaltene Kapitalertragsteuer mit Soli und Kirchensteuer")));
});

test("Abgabe kennt jedes Format, zu dem es ein Beispiel gibt", () => {
  for (const name of readdirSync(beispiele).filter((n) => n.endsWith(".json"))) {
    try {
      pruefeAbgabe({ ...holding(), konto: null, dateien: [{ name, text: lies(name) }] });
    } catch (fehler) {
      assert.ok(fehler instanceof SteuernFehler, name);
      assert.doesNotMatch(fehler.meldungen.join(), /keine Datei dieses Programms/, name);
    }
  }
});

test("Zusammenfassende Meldung für einen Monat bei Voranmeldung je Quartal: kein falsches Datum", () => {
  const a = pruefe(datei([einnahme]), { zeitraum: "2026-02" });
  assert.equal(a.frist, null);
  assert.match(a.hinweise.join("\n"), /nur für eine Zusammenfassende Meldung/);
});

test("Regeln haben Fundstelle und Link, Offenes steht als offen da", () => {
  const a = pruefe(datei([einnahme]));
  assert.ok(a.regeln.length >= 5 && a.regeln.every((r) => r.fundstelle.length > 5 && r.url.startsWith("https://")));
  assert.equal(a.offeneRechtsfragen.length, 2);
  assert.deepEqual(wissensdateien.filter((d) => d.thema === "abgabe").map((d) => d.jahr), [2025, 2026, 2027]);
  assert.ok(umfang().some((u) => u.titel.startsWith("Prüfung vor der Abgabe")));
});
