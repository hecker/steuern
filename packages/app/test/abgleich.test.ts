/** Jede Zahl und jeder Hinweis der App muss aus der Ausgabe des Kommandozeilenwerkzeugs stammen. Beide Vergleiche stehen in einer Datei, damit jeder Befehl nur einmal läuft. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFileSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { berechneAnteilstausch, leseBuchhaltung, unterstuetzteJahre, voranmeldungszeitraeume } from "@steuern/rechenkern";
import { alleSeiten, ausApp, nebeneinander, neuerOrdner, starte, wurzel } from "./hilfe.ts";

const BEISPIELE = join(wurzel, "beispiel");
type Felder = Map<string, number>;
type Position = { kennzahl: string; schluessel: string; betragCent: number; steuerCent: number | null; summeAnteileCent: number; anteile: { id: string; betragCent: number }[] };

/** So viele Befehle laufen höchstens zugleich */
const ZUGLEICH = 4;
const ausgaben = new Map<string, any>();

/** Startet die Befehle wie im Terminal und merkt sich ihre Ausgabe. Was schon gelaufen ist, läuft nicht noch einmal. */
async function starteBefehle(befehle: readonly (readonly string[])[]): Promise<void> {
  const neu = new Map(befehle.map((b) => [b.join(" "), b] as const).filter(([name]) => !ausgaben.has(name)));
  await nebeneinander([...neu], ZUGLEICH, async ([name, befehl]) => {
    const { stdout } = await promisify(execFile)(process.execPath, [join(wurzel, "packages/cli/src/main.ts"), ...befehl, "--json"], { encoding: "utf8", cwd: wurzel, maxBuffer: 2 ** 24 });
    ausgaben.set(name, JSON.parse(stdout));
  });
}

function cli(...befehl: string[]) {
  const ausgabe = ausgaben.get(befehl.join(" "));
  assert.ok(ausgabe, `Nicht gestartet: ${befehl.join(" ")}`);
  return ausgabe;
}

const cent = (text: string): number => Number(text.replace(",", ""));

function position(felder: Felder, name: string, p: Position): void {
  felder.set(name, p.betragCent);
  if (typeof p.steuerCent === "number") felder.set(`${name}.steuer`, p.steuerCent);
  felder.set(`${name}.summeAnteileCent`, p.summeAnteileCent);
  for (const a of p.anteile) felder.set(`${name}.anteil.${a.id}`, a.betragCent);
}

function euerFelder(felder: Felder, voll: string, roh: { jahr: number; buchungen: Record<string, string>[] }): void {
  const e = cli("euer", voll);
  felder.set("euer.gewinnCent", e.gewinnCent);
  for (const p of [...e.einnahmen, ...e.ausgaben, ...e.nachrichtlich, ...e.aveuer, e.summeEinnahmen, e.summeAusgaben]) position(felder, `euer.${p.schluessel}`, p);
  for (const a of e.anlageverzeichnis) for (const f of ["anschaffungskostenCent", "afaCent", "buchwertEndeCent"]) felder.set(`anlage.${a.id}.${f}`, a[f]);
  for (const g of e.gemischteGeraete) for (const f of ["aufwandCent", "privatCent", "umsatzsteuerPrivatCent"]) felder.set(`gemischt.${g.id}.${f}`, g[f]);
  for (const a of e.fahrzeuge) for (const f of ["privatCent", "wegeCent", "pauschaleCent", "umsatzsteuerCent"]) felder.set(`auto.${a.id}.${f}`, a[f]);
  if (e.arbeitszimmer) felder.set("arbeitszimmer.abziehbarCent", e.arbeitszimmer.abziehbarCent);
  verlauf(felder, e, roh);
}

const mitEuer = (roh: { jahr: number; firma: { rechtsform: string } }): boolean => unterstuetzteJahre("euer").includes(roh.jahr) && !["ug", "gmbh", "vermieter"].includes(roh.firma.rechtsform);

/** Die Befehle, deren Ausgabe `erwartet` braucht */
function befehleZu(pfad: string): string[][] {
  const voll = join(BEISPIELE, pfad);
  const inhalt = readFileSync(voll, "utf8");
  const roh = JSON.parse(inhalt);
  if (roh.format.startsWith("steuern-anteilstausch")) return [];
  for (const art of ["schenkung", "holding"]) if (roh.format.startsWith(`steuern-${art}`)) return [[art, voll]];
  return [...voranmeldungszeitraeume(leseBuchhaltung(inhalt).buchhaltung.firma, roh.jahr).map((z) => ["ustva", voll, "--zeitraum", z.schluessel]), ...(mitEuer(roh) ? [["euer", voll]] : [])];
}

/** Alles, was die Befehle und die Buchungsdatei zu dieser Firma hergeben */
function erwartet(pfad: string): Felder {
  const felder: Felder = new Map();
  const voll = join(BEISPIELE, pfad);
  const inhalt = readFileSync(voll, "utf8");
  const roh = JSON.parse(inhalt);
  if (roh.format.startsWith("steuern-anteilstausch")) {
    // Hängt am heutigen Tag. Der Befehl kennt nur den echten, die App im Test einen festen.
    const t = berechneAnteilstausch(inhalt, "2026-10-05");
    for (const j of t.jahre) if (j.gewinn) felder.set(`tausch.jahr.${j.nr}.gewinnCent`, j.gewinn.gewinnCent).set(`tausch.jahr.${j.nr}.steuerpflichtigCent`, j.gewinn.steuerpflichtigCent);
    t.schritte.forEach((s, i) => {
      if (s.gewinn) felder.set(`tausch.schritt.${i}.gewinnCent`, s.gewinn.gewinnCent).set(`tausch.schritt.${i}.steuerpflichtigCent`, s.gewinn.steuerpflichtigCent);
      if (s.hoechstens) felder.set(`tausch.schritt.${i}.hoechstens.gewinnCent`, s.hoechstens.gewinnCent).set(`tausch.schritt.${i}.hoechstens.steuerpflichtigCent`, s.hoechstens.steuerpflichtigCent);
    });
    return felder;
  }
  if (roh.format.startsWith("steuern-schenkung")) {
    const s = cli("schenkung", voll);
    for (const f of ["steuerCent", "freibetragCent", "freibetragRestCent"]) felder.set(`schenkung.${f}`, s[f]);
    s.rechnung.forEach((r: { schritte: { betragCent: number }[] }, i: number) => r.schritte.forEach((z, j) => felder.set(`schenkung.rechnung.${i}.${j}`, z.betragCent)));
    if (s.firmenanteil) {
      const { ueberwachung: u } = s.firmenanteil;
      for (const teil of [s.firmenanteil, u?.ausschuettung, u?.lohnsumme]) for (const [f, wert] of Object.entries(teil ?? {})) if (f.endsWith("Cent") && typeof wert === "number") felder.set(`schenkung.firma.${f}`, wert);
    }
    if (s.nachsteuer) {
      for (const [f, wert] of Object.entries(s.nachsteuer)) if (f.endsWith("Cent") && typeof wert === "number") felder.set(`schenkung.nachsteuer.${f}`, wert);
      s.nachsteuer.rechnung.forEach((r: { schritte: { betragCent: number }[] }, i: number) => r.schritte.forEach((z, j) => felder.set(`schenkung.nachsteuer.rechnung.${i}.${j}`, z.betragCent)));
    }
    s.zaehltNichtMehr.forEach((z: { wertCent: number }, i: number) => felder.set(`schenkung.zaehlt.${i}`, z.wertCent));
    s.ausfuellhilfe?.eintraege.forEach((e: { wertCent: number | null }, i: number) => { if (e.wertCent !== null) felder.set(`schenkung.zeile.${i}`, e.wertCent); });
    return felder;
  }
  if (roh.format.startsWith("steuern-holding")) {
    const h = cli("holding", voll);
    felder.set("holding.jahresergebnisCent", h.jahresergebnisCent).set("holding.bilanz.summeCent", h.bilanz.summeCent);
    for (const [name, liste] of [["aktiva", h.bilanz.aktiva], ["passiva", h.bilanz.passiva], ["guv", h.guv]]) for (const p of liste) felder.set(`holding.${name}.${p.posten}`, p.betragCent);
    for (const steuer of ["koerperschaftsteuer", "gewerbesteuer"]) for (const [k, v] of Object.entries(h[steuer])) felder.set(`holding.${steuer}.${k}`, v as number).set(`holding.${steuer}.-${k}`, 0 - (v as number));
    for (const v of h.umsatzsteuer.voranmeldungen) felder.set(`holding.umsatzsteuer.Umsatzsteuer-Voranmeldung ${v.zeitraum}`, v.zahlungCent);
    // Das Depot nennt jede Zahl mit ihrer Stelle in der Ausgabe, z. B. „depot.wertpapiere.0.summe.verkauf“.
    const sammle = (name: string, wert: unknown): void => {
      if (typeof wert === "number") felder.set(name, wert);
      else if (typeof wert === "object" && wert !== null) for (const [k, v] of Object.entries(wert)) sammle(`${name}.${k}`, v);
    };
    sammle("depot", h.depot);
    return felder;
  }
  for (const { schluessel: zeitraum } of voranmeldungszeitraeume(leseBuchhaltung(inhalt).buchhaltung.firma, roh.jahr)) {
    const v = cli("ustva", voll, "--zeitraum", zeitraum);
    for (const f of ["vorauszahlungCent", "umsatzsteuerCent", "vorsteuerCent"]) felder.set(`ustva.${zeitraum}.${f}`, v[f]);
    for (const p of v.positionen) position(felder, `ustva.${zeitraum}.${p.kennzahl}`, p);
  }
  // UG und GmbH haben keine EÜR, ihre Bücher vergleicht buecherFelder.
  if (mitEuer(roh)) euerFelder(felder, voll, roh);
  // Eine Übernachtung steht in der App als zwei Buchungen. Die Aufteilung prüft uebernachtung.test.ts von Hand.
  for (const b of leseBuchhaltung(inhalt).buchhaltung.buchungen) {
    if (b.art === "einnahme" && !roh.buchungen.some((r: { id: string; netto?: string }) => r.id === b.id && r.netto)) felder.set(`buchung.${b.id}.betrag`, b.netto).set(`buchung.${b.id}.steuer`, b.steuer);
  }
  for (const b of roh.buchungen) {
    if (b.netto ?? b.betrag) felder.set(`buchung.${b.id}.betrag`, cent(b.netto ?? b.betrag));
    if (b.steuer) felder.set(`buchung.${b.id}.steuer`, cent(b.steuer));
    if (b.zahlbetrag) felder.set(`buchung.${b.id}.zahlbetrag`, cent(b.zahlbetrag));
    if (b.zahlungsdatum === null) felder.set(`offen.${b.id}`, cent(b.netto) + cent(b.steuer ?? "0,00"));
    if (b.art === "umsatzsteuer") felder.set(`gebucht.${b.fuer}`, (felder.get(`gebucht.${b.fuer}`) ?? 0) + (b.richtung === "gezahlt" ? 1 : -1) * cent(b.betrag));
  }
  return felder;
}

function buecherBefehl(datei: string, stand: string): string[] {
  const jahr = Number(stand.slice(0, 4));
  const moorlicht = "gesamtbild-steuern/moorlicht/";
  if (datei.startsWith(moorlicht)) return ["buecher", join(BEISPIELE, datei), "--angaben", join(BEISPIELE, moorlicht, `abschluss-${jahr}.json`), ...(stand.length > 4 ? ["--stand", stand] : [])];
  const gmbh = datei.startsWith("gmbh");
  return ["buecher", join(BEISPIELE, datei), ...(gmbh ? ["--angaben", join(BEISPIELE, `gmbh-abschluss-${jahr}.json`)] : []),
    ...(gmbh && jahr === 2026 ? ["--vorjahr", join(BEISPIELE, "gmbh-2025.json"), "--vorjahr", join(BEISPIELE, "gmbh-abschluss-2025.json")] : []), ...(stand.length > 4 ? ["--stand", stand] : [])];
}

/** Zahlen der Bücher zu einem Stand, so wie `buecher` sie ausgibt */
function buecherFelder(datei: string, stand: string): Felder {
  const felder: Felder = new Map();
  const b = cli(...buecherBefehl(datei, stand));
  const setze = (name: string, wert: number | null) => wert !== null && felder.set(`buecher.${stand}.${name}`, wert);
  for (const f of ["summeCent", "ergebnisCent"]) setze(f, b[f]);
  setze("summeCent.vorjahrCent", b.summeVorjahrCent);
  setze("ergebnisCent.vorjahrCent", b.ergebnisVorjahrCent);
  for (const z of [...b.aktiva, ...b.passiva, ...b.guv]) {
    for (const f of ["betragCent", "vorjahrCent", "ausGuvCent"]) setze(`zeile.${z.schluessel}.${f}`, z[f]);
    for (const k of z.konten) setze(`zeile.${z.schluessel}.konto.${k.konto}`, k.betragCent);
  }
  for (const z of b.journal) setze(`journal.${z.nr}`, z.betragCent);
  for (const f of ["anfangCent", "sollCent", "habenCent", "endeCent"]) {
    setze(`summe.${f}`, b.konten.reduce((summe: number, k: Record<string, number>) => summe + (k[f] ?? 0), 0));
    for (const k of b.konten) setze(`konto.${k.konto}.${f}`, k[f]);
  }
  for (const k of b.konten) for (const z of k.zeilen) { setze(`konto.${k.konto}.${z.nr}.betragCent`, z.sollCent - z.habenCent); setze(`konto.${k.konto}.${z.nr}.saldoCent`, z.saldoCent); }
  for (const z of b.umsatzsteuer) {
    for (const f of ["kontoCent", "berechnetCent", "gemeldetCent", "ungeklaertCent"]) setze(`umsatzsteuer.${z.zeitraum}.${f}`, z[f]);
    for (const seite of ["steuer", "vorsteuer"]) for (const f of ["berechnetCent", "gemeldetCent"]) setze(`umsatzsteuer.${z.zeitraum}.${seite}.${f}`, z.getrennt?.[seite][f] ?? null);
    for (const f of ["erklaert", "moeglich"]) z[f].forEach((p: { betragCent: number }, i: number) => setze(`umsatzsteuer.${z.zeitraum}.${f}.${i}`, p.betragCent));
  }
  return felder;
}

/** Monate aus der Ausgabe von „euer“ und den Tagen in der Datei, unabhängig vom Rechenkern nachgezählt */
function verlauf(felder: Felder, e: { einnahmen: Position[]; ausgaben: Position[]; summeEinnahmen: Position; summeAusgaben: Position }, roh: { jahr: number; buchungen: Record<string, string>[] }): void {
  for (const [name, liste, gesamt] of [["einnahmenCent", e.einnahmen, e.summeEinnahmen], ["ausgabenCent", e.ausgaben, e.summeAusgaben]] as const) {
    const monate = Array.from({ length: 12 }, () => 0);
    for (const p of liste) for (const a of p.anteile) {
      const b = roh.buchungen.find((x) => x["id"] === a.id) ?? {};
      const weg = b["abgang"] as unknown as Record<string, string> | undefined;
      const tag = weg && ["anlagenabgang", "vereinnahmteUmsatzsteuer"].includes(p.schluessel) ? (weg["zahlungsdatum"] ?? weg["datum"]) : weg && p.schluessel === "restbuchwerte" ? weg["datum"]
        : b["art"] !== "anlage" || p.schluessel === "vorsteuer" ? b["zahlungsdatum"] : p.schluessel === "gwg" ? b["leistungsdatum"] : undefined;
      if (tag?.startsWith(`${roh.jahr}-`)) monate[Number(tag.slice(5, 7)) - 1]! += a.betragCent;
    }
    let bis = 0;
    monate.forEach((m, i) => { bis += m; felder.set(`verlauf.${i + 1}.${name}`, m).set(`bis.${i + 1}.${name}`, bis); });
    felder.set(`verlauf.ohneMonat.${name}`, gesamt.betragCent - bis);
  }
}

/** "1.234,56 €", "-1234,56" oder "3500" (volle Euro) in Cent */
const alsCent = (text: string): number => (text.includes(",") ? Number(text.replace(/[^\d-]/g, "")) : Number(text) * 100);

test("Alle Beispiele: App und Kommandozeilenwerkzeug zeigen dieselben Zahlen", async (t) => {
  // Zwei GmbHs in einem Ordner ordnet die App keiner Abschlussdatei zu. Für die Bücher liegt der Lampenladen deshalb allein.
  const allein = neuerOrdner();
  for (const name of ["gmbh-2025.json", "gmbh-2026.json", "gmbh-abschluss-2025.json", "gmbh-abschluss-2026.json"]) copyFileSync(join(BEISPIELE, name), join(allein, name));
  const seiten = [...await alleSeiten(await starte(t, BEISPIELE)), ...await alleSeiten(await starte(t, allein))];
  const soll = new Map<string, Felder>();
  const adressen = seiten.map(([p]) => new URL(p, "http://x").searchParams);
  const staende = [...new Set(adressen.filter((a) => a.has("stand")).map((a) => `${a.get("datei")} ${a.get("stand")}`))];
  assert.equal(staende.length, 13 + 11 + 11 + 11 + 11 + 11 + 11); // GmbH 2025 alle Monate, GmbH und drei Holdings 2026 bis Oktober, GmbH und Holding aus „gesamtbild-steuern“ ebenso, dazu je das ganze Jahr
  const dateien = new Set(adressen.flatMap((s) => s.get("datei") ?? []));
  const paare = staende.map((s) => s.split(" ") as [string, string]);
  await starteBefehle([...paare.map((p) => buecherBefehl(...p)), ...[...dateien, "atelier-2025.json"].flatMap(befehleZu)]);
  const buecher: Felder = new Map();
  for (const [datei, stand] of paare) for (const [feld, zahl] of buecherFelder(datei, stand)) buecher.set(`${datei} ${feld}`, zahl);
  let verglichen = 0, kopierbar = 0;
  for (const [pfad, text] of seiten) {
    const datei = new URL(pfad, "http://x").searchParams.get("datei");
    // Der Browser zeigt nur, was in <data> steht. Außerhalb darf kein Betrag stehen, außer in Texten aus dem Rechenkern und den Dateien.
    const ohne = text.replace(/<span class="wert">.*?<\/span><input [^>]*><\/span>|<input [^>]*>/g, "").replace(/<data [^>]*>[^<]*<\/data>/g, "").replace(/<(div|span) data-fremd>[\s\S]*?<\/\1>/g, "").replace(/<(a|p) [^>]*data-fremd>[\s\S]*?<\/\1>/g, "");
    assert.doesNotMatch(ohne, /€|\d,\d\d/, pfad);
    if (datei === null) continue;
    const felder = soll.get(datei) ?? erwartet(datei);
    soll.set(datei, felder);
    if (datei === "atelier-2026.json" && !felder.has("vorjahr.euer.gewinnCent")) for (const [k, w] of erwartet("atelier-2025.json")) felder.set(`vorjahr.${k}`, w);
    for (const [, wert = "", feld = "", sichtbar = ""] of text.matchAll(/<data value="([^"]*)" data-feld="([^"]*)">([^<]*)<\/data>/g)) {
      const erwarteter: number | undefined = feld.startsWith("buecher.") ? buecher.get(`${datei} ${feld}`) : felder.get(feld);
      assert.ok(erwarteter !== undefined, `${pfad}: ${feld} fehlt in der Ausgabe der Befehle`);
      assert.equal(Number(wert), erwarteter, `${pfad}: ${feld}`);
      assert.equal(Math.abs(alsCent(sichtbar)), Math.abs(Number(wert)), `${pfad}: ${feld} sichtbar`);
      verglichen++;
    }
    for (const [, sichtbar = "", eingabe = "", wert = "", feld = ""] of text.matchAll(/<span class="wert"><span aria-hidden="true">([^<]*)<\/span><input readonly value="([^"]*)"[^>]* data-cent="([^"]*)" data-feld="([^"]*)">/g)) {
      assert.equal(sichtbar, eingabe, feld);
      assert.equal(Number(wert), felder.get(feld), `${pfad}: ${feld}`);
      assert.equal(alsCent(eingabe), Number(wert), `${pfad}: ${feld} zum Eintippen`);
      kopierbar++;
    }
  }
  assert.equal(soll.size, 40);
  assert.ok(verglichen > 400, String(verglichen));
  assert.ok(kopierbar > 40, String(kopierbar));
});

/** Von Hand gerechnet, siehe beispiel/README.md */
test("Beispielordner: von Hand gerechnete Ergebnisse", async (t) => {
  const app = await starte(t, join(BEISPIELE, "steuerordner"));
  const { text } = await app.seite("/");
  for (const s of ["77,00 €</data> erstattet", "713,30 €</data> gezahlt", "476,92 €</data> zahlen", ">13.071,00 €<", ">4.885,98 €<", ">8.185,02 €<", "noch 7 Tage"]) assert.ok(text.includes(s), s);
});

test("Gemischt genutzte Geräte: Privatanteil und Umsatzsteuer darauf mit Herkunft", async (t) => {
  const app = await starte(t, BEISPIELE);
  const zeigt = async (pfad: string, ...muster: RegExp[]) => {
    const { text } = await app.seite(pfad);
    const glatt = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    for (const m of muster) assert.match(glatt, m, pfad);
  };
  const datei = "datei=gemischt-2026.json";
  // 5.000 + 2 Monate zu 8 €; 40 % von 1.200 € auf 60 Monate
  await zeigt(`/umsatzsteuer?${datei}&zeitraum=2026-Q1`, /Zu zahlen 668,04 €/, / 81 .*? 5016 .*?Laptop Private Nutzung, zählt wie ein Umsatz 16,00 €/, /für die private Nutzung von Laptop \./);
  await zeigt(`/umsatzsteuer?${datei}&zeitraum=2026-Q2`, / 81 .*? 24 .*?Laptop Private Nutzung, zählt wie ein Umsatz 24,00 €/);
  await zeigt(`/gewinn?${datei}`, /Gewinn 4\.889,73 €/, / 140 .*? 966,72 €.*?Laptop Umsatzsteuer auf die private Nutzung 16,72 €/, / 108 .*? 480,00 €.*?Laptop Private Nutzung 480,00 €/,
    / 122 .*? 496,72 €.*?Laptop Private Nutzung mit Umsatzsteuer 496,72 €/, / 183 .*? 51,99 €.*?Handy Betrieblicher Teil der Abschreibung 51,99 €/, /Laptop Betrieblich 60 %, das Gerät gehört zum Betrieb/);
  await zeigt(`/buchung?${datei}&id=a01`, /Nutzung 60 % betrieblich, 40 % privat/);
  await zeigt(`/buchung?${datei}&id=k01`, /Nutzung 50 % betrieblich, 50 % privat/);
});

const VORLAEUFIG = "Der Zeitraum ist noch nicht vorbei. Das Ergebnis ist vorläufig.";

interface Vergleich {
  seite: string;
  befehl: string[];
  ids: string[];
}

function vergleiche(): Vergleich[] {
  const dateien = (readdirSync(BEISPIELE, { recursive: true }) as string[]).map((p) => p.replaceAll("\\", "/")).filter((p) => p.endsWith(".json"));
  return dateien.flatMap((datei): Vergleich[] => {
    const voll = join(BEISPIELE, datei);
    const inhalt = readFileSync(voll, "utf8");
    const suche = `datei=${encodeURIComponent(datei)}`;
    // Die Hinweise zum Anteilstausch hängen am heutigen Tag, siehe tausch.test.ts.
    if (JSON.parse(inhalt).format.startsWith("steuern-anteilstausch")) return [];
    // Ergänzen nur die Buchungsdatei oder haben in der App keine Seite.
    if (/^(depotangaben|datevangaben|datevzuordnung|steuern-(abschluss|vermietung|vermietungen|krypto|aktienvergleich|finanzierungsvergleich|auszahlungsvergleich|immobilienvergleich|ferienwohnungsvergleich|projektvergleich|hausuebertragung|altersvorsorgedepot|einkommensteuer|bescheid|anlage-n|anlage-r|anlage-av|anlage-kap|schenkung|erbfall|gewerbesteuer|vorauszahlungen|auskunft|anmeldung|aufgabe|liquidation|firmenverkauf|beteiligungswechsel|verluste|lohn|lohnsteuer|immobilienverkauf|zugewinn|einbringung|wegzug|immobilienkauf|offenlegung|ausschuettung|darlehen|darlehenskrise|wandeldarlehen|verspaetet|eignung|vorjahr|akte|pruefung|stand|belege|feststellung|ausland))\//.test(JSON.parse(inhalt).format)) return [];
    if (JSON.parse(inhalt).format.startsWith("steuern-holding")) return [{ seite: `/datei?${suche}`, befehl: ["holding", voll], ids: [] }];
    const { buchhaltung } = leseBuchhaltung(inhalt);
    const ids = buchhaltung.buchungen.map((b) => b.id);
    return [
      ...(unterstuetzteJahre("euer").includes(buchhaltung.jahr) && !["ug", "gmbh", "vermieter"].includes(buchhaltung.firma.rechtsform) ? [{ seite: `/gewinn?${suche}`, befehl: ["euer", voll], ids }] : []),
      ...voranmeldungszeitraeume(buchhaltung.firma, buchhaltung.jahr).map(({ schluessel }) => ({ seite: `/umsatzsteuer?${suche}&zeitraum=${schluessel}`, befehl: ["ustva", voll, "--zeitraum", schluessel], ids })),
    ];
  });
}

function ausBefehl(text: string, ids: readonly string[]): string {
  const liste = /^(.*nicht enthalten: )(.+)\.$/.exec(text);
  if (liste) return `${liste[1]}${(liste[2] ?? "").split(", ").map((id) => `[${id}]`).join(", ")}.`;
  return text.replace(/„[^“]+“ \(([^)]+)\)/g, (alles, id: string) => (ids.includes(id) ? `[${id}]` : alles)).replace(/„([^“]+)“/g, (alles, id: string) => (ids.includes(id) ? `[${id}]` : alles));
}

test("Alle Beispiele und Zeiträume: App und Befehle zeigen dieselben Hinweise", async (t) => {
  const d = new Date();
  const heute = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const app = await starte(t, BEISPIELE, heute);
  const alle = vergleiche();
  assert.ok(alle.length >= 5 * 5 + 1, String(alle.length));
  await starteBefehle(alle.map((x) => x.befehl));
  let gezeigt = 0;
  for (const { seite, befehl, ids } of alle) {
    const { status, text } = await app.seite(seite);
    assert.equal(status, 200, seite);
    const soll: string[] = cli(...befehl).hinweise;
    // „vorläufig“ steht in der App unter der Überschrift statt bei den Hinweisen.
    assert.equal(/<h1>[\s\S]*?<\/h1><p class="leise">[^\n]*vorläufig/i.test(text), soll.includes(VORLAEUFIG), `${seite}: vorläufig`);
    const rest = soll.filter((h) => h !== VORLAEUFIG);
    assert.deepEqual(ausApp(text), [...new Set(rest)].map((h) => ausBefehl(h, ids)), seite);
    gezeigt += rest.length;
  }
  assert.ok(gezeigt > 20, String(gezeigt));
});
