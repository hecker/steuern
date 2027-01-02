import {
  type AbgangArt, type Euer, type EuerPosition, type Frist, type Kippsuche, NIE_ENTHALTEN, type Sondervorauszahlung, type Umsatzsteuerjahreserklaerung, type Voranmeldung, type Voranmeldungspflicht, type ZusammenfassendeMeldung,
  alsText, tagAlsText, umfang, waehleThemen,
} from "@steuern/rechenkern";
import { KEIN_EIGENER_BETRAG } from "@steuern/umgebung";

type Spalten = readonly string[];

/** `genau`: Jeder Wert ist einzeln gerechnet, und kein kurzes Stück fehlt */
interface Kippzeile { titel: string; jetzt: number; von: number; bis: number; genau: boolean; abschnitte: readonly { ab: number; vorn: string | null }[] }

/** Eine Zeile je Abschnitt, in dem derselbe Weg am meisten übrig lässt */
export function kippzeilen(k: Kippzeile, wert: (x: number) => string): string[] {
  const erster = k.abschnitte[0]!;
  return [
    `${k.titel}. Bei dir: ${wert(k.jetzt)}`,
    ...(k.abschnitte.length === 1
      ? [erster.vorn === null ? "  Nicht verglichen." : `  Von ${wert(k.von)} bis ${wert(k.bis)} bleibt ${k.genau ? "immer" : "fast überall"} hier am meisten: ${erster.vorn}.${k.genau ? " Es kippt nicht." : ""}`]
      : k.abschnitte.map((a, i) => {
        const bis = k.abschnitte[i + 1]?.ab;
        return `  ${i === 0 ? `unter ${wert(bis!)}` : bis === undefined ? `ab ${wert(a.ab)}` : `${wert(a.ab)} bis unter ${wert(bis)}`}: ${a.vorn ?? "nicht verglichen"}`;
      })),
  ];
}

/** Gesucht wird in Schritten, und kurze Stücke zeigt die Ausgabe nicht. Das muss dabeistehen. */
export const KURZE_STUECKE = "Bei Beträgen kann auf kurzen Stücken ein anderer Weg etwas mehr übrig lassen.";

/** Der ganze Abschnitt „Ab wann kippt es?“. `mass`: woran gemessen wird */
export function kippgrenzenText(mass: string, suchen: readonly Kippsuche[]): string[] {
  const gruende = [...new Set(suchen.flatMap((s) => s.nichtVerglichen))];
  return [
    "", `Ab wann kippt es? ${mass} Alle anderen Angaben bleiben gleich, die Grenzen sind rund. ${KURZE_STUECKE}`,
    ...suchen.flatMap((s) => kippzeilen({ ...s, genau: s.was === "jahre" }, (x) => (s.was === "betrag" ? alsText(x) : String(x)))),
    ...gruende.map((g) => `Nicht verglichen: ${g}`),
  ];
}

/** Setzt Spalten untereinander. Spalten in `rechts` werden rechtsbündig. */
export function tabelle(kopf: Spalten, zeilen: readonly Spalten[], rechts: readonly number[]): string[] {
  const alle = [kopf, ...zeilen];
  const breiten = kopf.map((_, i) => Math.max(...alle.map((z) => (z[i] ?? "").length)));
  return alle.map((z) => z.map((s, i) => (rechts.includes(i) ? s.padStart(breiten[i] ?? 0) : s.padEnd(breiten[i] ?? 0))).join("  ").trimEnd());
}

export const kurz = (text: string): string => (text.length > 60 ? `${text.slice(0, 59)}…` : text);
export const liste = (titel: string, punkte: readonly string[]): string[] => (punkte.length > 0 ? ["", titel, ...punkte.map((p) => `- ${p}`)] : []);
export const nichtUnterstuetzt = (punkte: readonly string[]): string[] => liste("Nicht unterstützt. Trifft etwas davon zu, stimmt dieses Ergebnis nicht:", punkte);
export const SCHLUSS = ["", "Eigene Berechnung, keine Steuerberatung. Bitte vor dem Absenden prüfen. Dieses Programm sendet nichts."];

const jahre = (j: readonly number[]): string => j.join(", ").replace(/, (\d+)$/, " und $1");

/** Die Ausgabe lesen auch Menschen, und im Terminal gibt es keine Fettschrift. */
const FUER_KI = `Für KI-Programme: ${KEIN_EIGENER_BETRAG.replaceAll("**", "")}`;

/** Kurze Liste der Themen. Die Fälle, die nicht gehen, stehen nur beim einzelnen Thema. */
export function themenText(): string {
  return [
    "Themen des Programms", "",
    ...umfang().map((u) => `${u.id}: ${u.titel}, ${jahre(u.jahre)}`),
    ...liste("Gar nicht enthalten:", NIE_ENTHALTEN),
    "", "Bei jedem Thema gibt es Fälle, die nicht gehen. Ruf sie ab, bevor du rechnest: mit „thema“ und dem Namen vor dem Doppelpunkt, im Terminal z. B. „pnpm steuern umfang --thema euer“.",
    "", FUER_KI,
    "",
  ].join("\n");
}

/** Ohne Auswahl alle Themen */
export function umfangText(gewaehlt: readonly string[] = []): string {
  return [
    "Was das Programm rechnet und was nicht",
    ...(gewaehlt.length === 0 ? umfang() : waehleThemen(umfang(), gewaehlt)).flatMap((u) => [
      "", `${u.titel}, ${jahre(u.jahre)}`, `Für: ${u.fuerWen}`,
      ...liste("Nicht unterstützt. Trifft etwas davon zu, stimmt das Ergebnis nicht:", u.nichtUnterstuetzt),
      ...liste("Danach fragt das Programm. Trifft etwas davon zu, bricht es ab:", u.ausschluesse),
    ]),
    ...liste("Gar nicht enthalten:", NIE_ENTHALTEN),
    "", FUER_KI,
    "",
  ].join("\n");
}

export function voranmeldungText(v: Voranmeldung): string {
  const { frist } = v;
  const zeilen = v.positionen.map((p) => [
    p.kennzahl, String(p.zeile), kurz(p.text), p.eingabe, p.steuerCent === null ? "" : alsText(p.steuerCent),
  ]);
  const verschoben = frist?.verschobenWegen ? ` (der ${tagAlsText(frist.gesetzlich)} ist kein Werktag: ${frist.verschobenWegen})` : "";
  return [
    `Umsatzsteuer-Voranmeldung ${v.zeitraum.bezeichnung}: ${v.firma}`,
    "",
    v.abgabe.grund,
    ...(frist ? [`Frist: ${tagAlsText(frist.faellig)}${verschoben}${frist.dauerfristverlaengerung ? ", mit Dauerfristverlängerung" : ""}`] : []),
    "",
    ...tabelle(["Kz", "Zeile", "Bezeichnung", "Eintragen", "Steuer daraus"], zeilen, [0, 1, 3, 4]),
    "",
    `Umsatzsteuer ${alsText(v.umsatzsteuerCent)}, Vorsteuer ${alsText(v.vorsteuerCent)}`,
    ...liste("Hinweise:", v.hinweise),
    ...nichtUnterstuetzt(v.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

const mitGrund = (f: Omit<Frist, "dauerfristverlaengerung">): string => `${tagAlsText(f.faellig)}${f.verschobenWegen ? ` (${tagAlsText(f.gesetzlich)}: ${f.verschobenWegen})` : ""}`;

export function fristenText(p: Voranmeldungspflicht): string {
  const was = { monat: "Meldung jeden Monat", quartal: "Meldung jedes Quartal", keine: "Keine laufenden Voranmeldungen" }[p.rhythmus];
  return [
    `Umsatzsteuer-Voranmeldungen ${p.jahr}: ${p.firma}`,
    "",
    `${was}. ${p.grund}`,
    ...liste("Rechenweg:", p.rechenweg),
    ...(p.fristen.length === 0 ? [] : [
      "",
      ...tabelle(["Zeitraum", "Abgabe und Zahlung bis", "mit Dauerfristverlängerung"], p.fristen.map((f) => [f.zeitraum.bezeichnung, mitGrund(f.ohneDauerfrist), mitGrund(f.mitDauerfrist)]), []),
    ]),
    ...liste("Hinweise:", p.hinweise),
    ...nichtUnterstuetzt(p.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

export function sondervorauszahlungText(s: Sondervorauszahlung): string {
  return [
    `Sondervorauszahlung ${s.jahr}: ${s.firma}`,
    "",
    s.grund,
    ...(s.frist ? [`Anmelden und zahlen bis: ${mitGrund(s.frist)}`] : []),
    ...(s.positionen.length === 0 ? [] : [
      "",
      ...tabelle(["Zeile", "Kz", "Bezeichnung", "Betrag", "Eintragen"], s.positionen.map((p) => [String(p.zeile), p.kennzahl, kurz(p.text), alsText(p.betragCent), p.eingabe ?? "offen"]), [0, 1, 3, 4]),
    ]),
    ...liste("Rechenweg:", s.rechenweg),
    ...liste("Hinweise:", s.hinweise),
    ...nichtUnterstuetzt(s.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

export function zmText(z: ZusammenfassendeMeldung): string {
  return [
    `Zusammenfassende Meldung ${z.zeitraum.bezeichnung}: ${z.firma}`,
    "",
    z.abgabe.grund,
    ...(z.grundRhythmus ? [z.grundRhythmus] : []),
    ...z.meldungen.flatMap((m) => (!m.noetig ? (z.abgabe.noetig ? ["", `${m.bezeichnung}: keine Umsätze, keine Meldung.`] : []) : [
      "", `Meldung für ${m.bezeichnung}`,
      `Frist: ${tagAlsText(m.frist.faellig)}${m.frist.verschobenWegen ? ` (der ${tagAlsText(m.frist.gesetzlich)} ist kein Werktag: ${m.frist.verschobenWegen})` : ""}, ohne Dauerfristverlängerung`,
      "",
      ...tabelle(
        ["USt-IdNr.", "Art", "Kennzeichen", "Betrag", "Eintragen"],
        [...m.zeilen.map((x) => [x.ustId, x.art === "ware" ? "Ware" : "Leistung", x.kennzeichen, alsText(x.betragCent), x.eingabe ?? "offen"]), ["Summe", "", "", alsText(m.summeCent), ""]],
        [2, 3, 4],
      ),
    ])),
    ...(z.abgleich.length === 0 ? [] : [
      "", "Abgleich mit der Voranmeldung, ganzes Quartal, Buchung für Buchung",
      ...tabelle(
        ["Voranmeldung für", "Kz", "Meldung", "Voranmeldung", "dort eingetragen", ""],
        z.abgleich.map((a) => [a.voranmeldung, a.kennzahl, alsText(a.meldungCent), a.voranmeldungCent === null ? "offen" : alsText(a.voranmeldungCent), a.eingetragenCent === null ? "offen" : alsText(a.eingetragenCent), a.stimmt === null ? "offen, siehe Hinweise" : a.stimmt ? "stimmt" : `WEICHT AB: ${a.abweichend.join(", ")}`]),
        [1, 2, 3, 4],
      ),
    ]),
    ...liste("Hinweise:", z.hinweise),
    ...nichtUnterstuetzt(z.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

const ABGANG: Readonly<Record<AbgangArt, string>> = { verkauf: "Verkauf", entnahme: "Entnahme", verschrottung: "Verschrottung", verlust: "Verlust" };

export function jahreserklaerungText(e: Umsatzsteuerjahreserklaerung): string {
  const { vorauszahlungssoll: soll, aufteilung } = e;
  return [
    `Umsatzsteuer-Jahreserklärung ${e.jahr}: ${e.firma}`,
    "",
    e.abgabe.grund,
    ...(e.frist ? [`Abgabe bis: ${mitGrund(e.frist)}`] : []),
    ...(e.zahlung ? [`Zahlung bis: ${mitGrund(e.zahlung)}`] : []),
    ...(!e.abgabe.noetig ? [] : [
      "",
      ...tabelle(["Zeile", "Kz", "Bezeichnung", "Eintragen", "Steuer daraus"], [
        ...e.angaben.map((a) => [String(a.zeile), a.kennzahl, kurz(a.text), a.eingabe, ""]),
        ...e.positionen.map((p) => [String(p.zeile), p.kennzahl, `${kurz(p.text)}${p.vorschriften.length > 0 ? `: ${p.vorschriften.join(", ")}` : ""}`, p.eingabe, p.steuerCent === null ? "" : alsText(p.steuerCent)]),
      ], [0, 1, 3, 4]),
      "", "Berechnung",
      ...tabelle(["Zeile", "Kz", "Bezeichnung", "Betrag"], e.berechnung.map((z) => [String(z.zeile), z.kennzahl, kurz(z.text), alsText(z.betragCent)]), [0, 1, 3]),
      "",
      soll.herkunft === "festsetzung"
        ? `Vorauszahlungssoll: ${alsText(soll.summeCent)}, vom Finanzamt für das Jahr festgesetzt.`
        : `Vorauszahlungssoll: Voranmeldungen ${alsText(soll.voranmeldungenCent)} + Sondervorauszahlung ${alsText(soll.sondervorauszahlungCent)} = ${alsText(soll.summeCent)}. Es zählt das Gemeldete, nicht das Gezahlte.`,
    ]),
    ...(e.vergleich.length === 0 ? [] : [
      "", "Vergleich mit den Voranmeldungen",
      ...tabelle(["Zeitraum", "Gemeldet", "Nach den Buchungen", "Unterschied", "Verglichen"], e.vergleich.map((p) => [p.zeitraum.bezeichnung, p.gemeldetCent === null ? "nichts" : alsText(p.gemeldetCent), alsText(p.berechnetCent), alsText(p.abweichungCent), p.gemeldetCent === null ? "" : p.kennzahlen ? "jede Kennzahl" : "nur Kennzahl 83"]), [1, 2, 3]),
    ]),
    ...liste("Woher der Rest kommt:", e.erklaerung),
    ...(aufteilung ? [`Zusammen: Runden ${alsText(aufteilung.rundungCent)}, Abweichungen ${alsText(aufteilung.abweichungenCent)}, ohne Meldung ${alsText(aufteilung.ohneMeldungCent)} = ${alsText(e.restCent)}.`] : []),
    ...liste("Hinweise:", e.hinweise),
    ...nichtUnterstuetzt(e.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

export function euerText(e: Euer): string {
  const block = (titel: string, positionen: readonly EuerPosition[]): string[] =>
    positionen.length === 0 ? [] : [
      "", titel,
      ...tabelle(["Zeile", "Kz", "Bezeichnung", "Betrag"], positionen.map((p) => [String(p.zeile), p.kennzahl, kurz(p.text), alsText(p.betragCent)]), [0, 1, 3]),
    ];
  const mitAbgang = e.anlageverzeichnis.some((a) => a.abgangCent !== 0);
  return [
    `Einnahmenüberschussrechnung ${e.jahr}: ${e.firma}`,
    "",
    `${e.gewinnCent >= 0 ? "Gewinn" : "Verlust"}: ${alsText(Math.abs(e.gewinnCent))}`,
    ...block("Betriebseinnahmen", [...e.einnahmen, e.summeEinnahmen]),
    ...block("Betriebsausgaben", [...e.ausgaben, e.summeAusgaben]),
    ...block("Ergebnis", e.ergebnis),
    ...block("Weitere Angaben (ändern den Gewinn nicht)", e.nachrichtlich),
    ...block("Anlage AVEÜR (Anlageverzeichnis)", e.aveuer),
    ...(e.anlageverzeichnis.length === 0 ? [] : [
      "", "Anlagegüter einzeln",
      ...tabelle(
        ["Gekauft", "Bezeichnung", "Kosten", "Wert Anfang", "Abschreibung", ...(mitAbgang ? ["Abgang"] : []), "Wert Ende"],
        e.anlageverzeichnis.map((a) => [tagAlsText(a.anschaffung), kurz(a.text), alsText(a.anschaffungskostenCent), alsText(a.buchwertAnfangCent), alsText(a.afaCent), ...(mitAbgang ? [alsText(a.abgangCent)] : []), alsText(a.buchwertEndeCent)]),
        [2, 3, 4, 5, 6],
      ),
    ]),
    ...(e.abgaenge.length === 0 ? [] : [
      "", "Verkauft, entnommen, verschrottet oder verloren",
      ...tabelle(
        ["Am", "Bezeichnung", "Art", "Abschreibung", "Restbuchwert", "Einnahme", "Umsatzsteuer"],
        e.abgaenge.map((a) => [tagAlsText(a.datum), kurz(a.text), ABGANG[a.art], alsText(a.afaCent), alsText(a.restbuchwertCent), alsText(a.einnahmeCent), alsText(a.umsatzsteuerCent)]),
        [3, 4, 5, 6],
      ),
    ]),
    ...(e.gwgVerzeichnis.length === 0 ? [] : [
      "", "Verzeichnis der geringwertigen Wirtschaftsgüter",
      ...tabelle(["Gekauft", "Bezeichnung", "Kosten"], e.gwgVerzeichnis.map((g) => [tagAlsText(g.anschaffung), kurz(g.text), alsText(g.anschaffungskostenCent)]), [2]),
    ]),
    ...(e.gemischteGeraete.length === 0 ? [] : [
      "", "Betrieblich und privat genutzte Geräte",
      ...tabelle(
        ["Bezeichnung", "Betrieblich", "Gehört zu", "Kosten im Jahr", "Privater Teil", "Umsatzsteuer darauf"],
        e.gemischteGeraete.map((g) => [kurz(g.text), `${g.betrieblichProzent} %`, g.einkommensteuer === "betrieb" ? "Betrieb" : "privat", alsText(g.aufwandCent), alsText(g.privatCent), alsText(g.umsatzsteuerPrivatCent)]),
        [1, 3, 4, 5],
      ),
    ]),
    ...e.fahrzeuge.flatMap((f) => [
      "", `Auto „${f.text}“ (${f.zuordnung === "betrieb" ? "gehört zum Betrieb" : "privat"})`,
      ...f.rechenweg.map((z) => `- ${z}`),
    ]),
    ...(e.arbeitszimmer === null ? [] : ["", "Häusliches Arbeitszimmer", ...e.arbeitszimmer.rechenweg.map((z) => `- ${z}`)]),
    ...liste("Hinweise:", e.hinweise),
    ...nichtUnterstuetzt(e.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}
