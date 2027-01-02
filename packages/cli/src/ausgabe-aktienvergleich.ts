import { type Aktienvergleich, type Anlageart, type Cent, type Holdingjahr, alsText } from "@steuern/rechenkern";
import { SCHLUSS, kippgrenzenText, liste, nichtUnterstuetzt, tabelle } from "./ausgabe.ts";

const TITEL: Record<Anlageart, string> = {
  aktien: "Aktien", "auslaendische-aktien": "Ausländische Aktien", aktienfonds: "Aktienfonds", mischfonds: "Mischfonds", bitcoin: "Bitcoin",
};

const steuern = (h: Holdingjahr): Cent => h.koerperschaftsteuerCent + h.solidaritaetszuschlagCent + h.gewerbesteuerCent;

export function aktienvergleichText(a: Aktienvergleich): string {
  const { privat: p, holding: h, einlage: e, ausschuettungAmAnfang: start } = a;
  const abstand = h.privatAusgeschuettetCent - p.nachVerkaufCent;
  const spalte = (text: string | undefined): string[] => (e ? [text ?? ""] : []);
  return [
    `${TITEL[a.anlage]} privat oder in der Holding, ${a.von} bis ${a.bis}: ${a.name}`,
    "", "Rechnung mit Annahmen, keine Empfehlung.", "",
    ...(start && e ? [
      `Das Geld liegt schon in der Holding: ${alsText(start.betragCent)}. Drei Wege:`,
      "- Privat: ausschütten, versteuern, privat anlegen",
      "- Holding: in der Holding lassen und dort anlegen",
      "- Zurück eingelegt: ausschütten, versteuern, wieder in die Holding einlegen und dort anlegen", "",
    ] : []),
    ...tabelle(["", "Privat", "Holding", ...spalte("Zurück eingelegt")], [
      ...(start && e ? [
        ["Steuer auf die Ausschüttung am Anfang", alsText(start.steuerCent), "", alsText(start.steuerCent)],
        ["Am Anfang angelegt", alsText(start.bleibtCent), alsText(start.betragCent), alsText(start.bleibtCent)],
      ] : []),
      [e ? "Eigenes Geld nachgelegt" : "Eigenes Geld eingezahlt", alsText(a.eingezahltCent), alsText(a.eingezahltCent), ...spalte(alsText(a.eingezahltCent))],
      ["Kosten der Holding", "", alsText(h.kostenCent), ...spalte(alsText(e?.kostenCent ?? 0))],
      ["Steuern bis zum Verkauf", alsText(p.steuernCent), alsText(h.steuernCent), ...spalte(alsText(e?.steuernCent ?? 0))],
      ["Nach dem Verkauf, bleibt in der Holding", "", alsText(h.bleibtInHoldingCent), ...spalte(alsText(e?.bleibtInHoldingCent ?? 0))],
      ["Steuer auf die Ausschüttung", "", alsText(h.steuerAusschuettungCent), ...spalte(alsText(e?.steuerAusschuettungCent ?? 0))],
      ...(h.anteilsverlust?.gespartCent ? [["Steuer, die du durch den Verlust mit der Holding sparst", "", alsText(h.anteilsverlust.gespartCent), ...spalte("")]] : []),
      ["Am Ende privat auf dem Konto", alsText(p.nachVerkaufCent), alsText(h.privatAusgeschuettetCent), ...spalte(alsText(e?.privatAusgeschuettetCent ?? 0))],
    ], e ? [1, 2, 3] : [1, 2]),
    "",
    abstand === 0 ? "Mit diesen Annahmen kommt privat gleich viel heraus." : `Mit diesen Annahmen bringt ${abstand > 0 ? "die Holding" : "der private Weg"} ${alsText(Math.abs(abstand))} mehr, wenn am Ende alles privat ankommt.`,
    ...(e ? [`Bleibt das Geld in der Holding, liegen dort am Ende ${alsText(h.bleibtInHoldingCent)}. Zuerst ausgeschüttet und wieder eingelegt wären es ${alsText(e.bleibtInHoldingCent)}.`] : []),
    ...(a.geplant ? ["", `Nur falls der Entwurf zu Kryptowerten Gesetz wird: privat ${alsText(a.geplant.steuernCent)} Steuer, am Ende ${alsText(a.geplant.nachVerkaufCent)} auf dem Konto. Das ist geplant und gilt noch nicht.`] : []),
    ...kippgrenzenText("Gemessen am Geld, das am Ende privat auf dem Konto ist.", a.kippgrenzen),
    "", "Verlauf, das letzte Jahr mit Verkauf:",
    ...tabelle(["Jahr", "KSt-Satz", "Privat: Steuer", "Wert am Ende", "Holding: Steuern", "Kosten", "Nachgelegt", "Wert am Ende", ...spalte("Zurück eingelegt: Steuern"), ...spalte("Wert am Ende")], a.verlauf.map((v) => [
      String(v.jahr), `${v.koerperschaftsteuersatz} %`, alsText(v.privat.steuerCent), alsText(v.privat.wertEndeCent),
      alsText(steuern(v.holding)), alsText(v.holding.kostenCent), alsText(v.holding.nachgelegtCent), alsText(v.holding.wertEndeCent),
      ...(v.einlage ? [alsText(steuern(v.einlage)), alsText(v.einlage.wertEndeCent)] : []),
    ]), e ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6, 7]),
    ...zusatz(a),
    ...liste("Annahmen:", a.annahmen),
    ...liste("Hinweise:", a.hinweise),
    ...liste("Quellen:", a.quellen.map((q) => `${q.titel}: ${q.url}`)),
    ...nichtUnterstuetzt(a.nichtUnterstuetzt),
    ...SCHLUSS,
    "",
  ].join("\n");
}

/** Was nur Fonds und ausländische Aktien haben */
function zusatz(a: Aktienvergleich): string[] {
  if (a.anlage === "aktienfonds" || a.anlage === "mischfonds") {
    return ["", "Vorabpauschale, versteuert im genannten Jahr:", ...tabelle(["Jahr", "Privat", "Holding", ...(a.einlage ? ["Zurück eingelegt"] : [])], a.verlauf.map((v) => [
      String(v.jahr), alsText(v.privat.vorabpauschaleCent ?? 0), alsText(v.holding.vorabpauschaleCent ?? 0), ...(v.einlage ? [alsText(v.einlage.vorabpauschaleCent ?? 0)] : []),
    ]), a.einlage ? [1, 2, 3] : [1, 2])];
  }
  if (a.anlage !== "auslaendische-aktien") return [];
  return ["", "Ausländische Quellensteuer, einbehalten und davon angerechnet:", ...tabelle(
    ["Jahr", "Privat", "angerechnet", "Holding", "angerechnet", ...(a.einlage ? ["Zurück eingelegt", "angerechnet"] : [])],
    a.verlauf.map((v) => [String(v.jahr), ...[v.privat, v.holding, ...(v.einlage ? [v.einlage] : [])].flatMap((x) => [alsText(x.quellensteuerCent ?? 0), alsText(x.angerechnetCent ?? 0)])]),
    a.einlage ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4],
  )];
}
