/** Fragen in normalen Worten: Der Text, den das KI-Programm aus `eignung` bekommt, führt zum richtigen Vergleich oder sagt, dass es keinen gibt. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { berechneAktienvergleich, berechneAltersvorsorgedepot, berechneAuszahlungsvergleich, berechneDarlehenskrise, berechneEinbringung, berechneFerienwohnungsvergleich, berechneFinanzierungsvergleich, berechneHausuebertragung, berechneImmobilienvergleich, berechneProjektvergleich, berechneVerluste, erstelleFragebogen, umfang } from "@steuern/rechenkern";
import { VERGLEICHE } from "../src/eignung/vergleiche.ts";

const WURZEL = resolve(import.meta.dirname, "../../..");
const f = erstelleFragebogen([]);

/**
 * Ein einfacher Ersatz für das Sprachverständnis: zählt gemeinsame Wortanfänge, seltene zählen mehr.
 * Findet schon er den richtigen Eintrag, stehen die Worte der Menschen im Text. Ein KI-Programm ersetzt das nicht.
 */
const worte = (text: string): string[] => [...new Set(text.toLowerCase().match(/[a-zäöüß]{4,}/g) ?? [])].filter((w) => !/^(lohn(t|en)|günstig.*|besser|oder|eine[rnms]?|mein.*)$/.test(w));
const gleich = (x: string, y: string): boolean => x === y || (Math.min(x.length, y.length) >= 5 && (x.startsWith(y.slice(0, Math.max(5, y.length - 2))) || y.startsWith(x.slice(0, Math.max(5, x.length - 2)))));
const eintraege = [
  ...f.vergleiche.map((v) => ({ ziel: v.thema, worte: worte([v.titel, ...v.fragen].join(" ")) })),
  ...f.ohneVergleich.map((o) => ({ ziel: `keiner: ${o.frage}`, worte: worte(o.frage) })),
];
function finde(frage: string): string {
  const punkte = eintraege.map((e) => ({
    ziel: e.ziel,
    zahl: worte(frage).filter((w) => e.worte.some((x) => gleich(w, x))).reduce((s, w) => s + 1 / eintraege.filter((y) => y.worte.some((x) => gleich(w, x))).length, 0),
  })).sort((x, y) => y.zahl - x.zahl);
  assert.ok(punkte[0]!.zahl > punkte[1]!.zahl, `Nicht eindeutig: ${frage} ${JSON.stringify(punkte.slice(0, 3))}`);
  return punkte[0]!.ziel;
}

const FRAGEN: readonly [string, string | RegExp][] = [
  ["Lohnt sich eine GmbH für meine Ferienwohnung an der Ostsee?", "ferienwohnungsvergleich"],
  ["Ich will eine Wohnung kaufen und vermieten. Privat oder Firma?", "immobilienvergleich"],
  ["Was ist günstiger: ETFs selbst kaufen oder in meiner Holding?", "aktienvergleich"],
  ["Lohnt sich Bitcoin in der GmbH?", "aktienvergleich"],
  ["Soll ich mir mehr Gehalt zahlen oder lieber den Gewinn ausschütten?", "auszahlungsvergleich"],
  ["Meine Eltern wollen mir Geld für die Holding geben. Leihen oder schenken, was ist besser?", "finanzierungsvergleich"],
  ["Meine Eltern wollen mir ihr Haus geben. Direkt an mich oder in meine GmbH?", "hausuebertragung"],
  ["Spart es Schenkungsteuer, wenn das Elternhaus in die UG kommt?", "hausuebertragung"],
  ["Sollen wir das Haus jetzt verschenken oder erst vererben?", /^keiner: Haus oder Vermögen/],
  ["Lohnt sich das neue Altersvorsorgedepot für mich?", "altersvorsorgedepot"],
  ["Ich bin selbstständig. Lohnt es sich, eine GmbH zu gründen?", /^keiner: Laufender Betrieb/],
  ["Ich will neben dem Job ein neues Projekt starten. Selbstständig oder UG?", "projektvergleich"],
  ["Ich will mein Einzelunternehmen in eine GmbH einbringen. Was kostet das?", "einbringung"],
  ["Ich habe Verlust gemacht. Hole ich Steuern aus den Vorjahren zurück oder verzichte ich?", "verluste"],
  ["Meine GmbH kann mir das Darlehen nicht zurückzahlen. Soll ich darauf verzichten?", "darlehenskrise"],
  ["Was ist günstiger, eine Wohnung zu mieten oder zu kaufen, in der ich selbst wohne?", /^keiner: Selbst wohnen/],
  ["Lohnt sich ein Wandeldarlehen an ein Start-up?", /^keiner: Einem Start-up Geld/],
  ["Firmenwagen oder privates Auto, was ist günstiger?", /^keiner: Firmenwagen/],
];

test("Fragen in normalen Worten führen zum richtigen Vergleich oder zu „gibt es nicht“", () => {
  for (const [frage, ziel] of FRAGEN) {
    if (typeof ziel === "string") assert.equal(finde(frage), ziel, frage);
    else assert.match(finde(frage), ziel, frage);
    assert.ok(!eintraege.some((e) => e.ziel === frage) && !f.vergleiche.some((v) => v.fragen.includes(frage)), `Die Frage steht wörtlich in der Liste: ${frage}`);
  }
});

test("Jeder Vergleich des Programms steht in der Liste, mit Thema und Skill", () => {
  const ids = umfang().map((u) => u.id);
  const fehlt = ids.filter((id) => /vergleich$/.test(id) && id !== "vorjahr-vergleich" && !VERGLEICHE.some((v) => v.thema === id));
  assert.deepEqual(fehlt, [], "Ein neuer Vergleich braucht einen Eintrag in packages/rechenkern/src/eignung/vergleiche.ts");
  for (const v of VERGLEICHE) {
    assert.ok(ids.includes(v.thema), v.thema);
    const skill = join(WURZEL, ".agents/skills", v.skill, "SKILL.md");
    assert.ok(existsSync(skill), skill);
    const text = readFileSync(skill, "utf8");
    assert.ok(text.includes(`pnpm steuern ${v.thema}`), `${v.skill} nennt den Befehl ${v.thema} nicht`);
    assert.match(text, /\*\*Zuerst zwei Sätze:\*\*/, v.skill);
  }
  for (const o of f.ohneVergleich) for (const t of o.themen) assert.ok(ids.includes(t) && !VERGLEICHE.some((v) => v.thema === t), `${o.frage} ${t}`);
  // Keine Empfehlung in Titel, Bedingung oder Rest
  assert.doesNotMatch(JSON.stringify([f.ohneVergleich, f.vergleiche.map((v) => [v.titel, v.passtWenn, v.zuerstFragen])]), /solltest|empfehl|am besten/i);
});

const RECHNE: Record<string, (inhalt: string) => unknown> = {
  ferienwohnungsvergleich: berechneFerienwohnungsvergleich, immobilienvergleich: berechneImmobilienvergleich, aktienvergleich: berechneAktienvergleich,
  auszahlungsvergleich: berechneAuszahlungsvergleich, finanzierungsvergleich: (x) => berechneFinanzierungsvergleich(x, "2027-01-02"), hausuebertragung: (x) => berechneHausuebertragung(x, "2027-01-02"), altersvorsorgedepot: berechneAltersvorsorgedepot,
  projektvergleich: berechneProjektvergleich, einbringung: (x) => berechneEinbringung(x, "2027-01-02"), verluste: (x) => berechneVerluste(x, []), darlehenskrise: (x) => berechneDarlehenskrise(x, "2027-01-02"),
};
/** Heißt das Beispiel anders als Thema und 2027 */
const BEISPIEL: Record<string, string> = { verluste: "verluste-2026", darlehenskrise: "darlehenskrise-verzicht-2026" };
/** Ein Zehntel weniger, in derselben Schreibweise */
function weniger(text: string): string {
  const stellen = /[.,](\d+)$/.exec(text)?.[1]?.length ?? (Number(text) < 10 ? 1 : 0);
  return (Number(text.replace(",", ".")) * 0.9).toFixed(stellen).replace(".", text.includes(",") ? "," : ".");
}
/** Wo „etwas weniger“ nicht geht */
const ANDERS: Record<string, unknown> = { "person.darlehenAnFirma": "0,00", "firma.einlagekonto": "0,00", "geldgeber.hoechsterAnteil": "0,50", kinder: [] };
/** Zahlen und Listen, ohne die Angaben selbst. Text zählt nicht, sonst reicht schon ein wiederholter Wert. */
const nurZahlen = (wert: unknown): unknown => JSON.parse(JSON.stringify(wert, (k, w: unknown) => (typeof w === "string" || k === "angaben" ? undefined : w)));

test("Zuerst gefragt wird nur, was das Ergebnis ändert", () => {
  for (const v of VERGLEICHE) {
    const datei = readFileSync(join(WURZEL, "beispiel", `${BEISPIEL[v.thema] ?? `${v.thema}-2027`}.json`), "utf8");
    const rechne = RECHNE[v.thema] ?? assert.fail(`${v.thema} fehlt in RECHNE`);
    const vorher = nurZahlen(rechne(datei));
    for (const e of v.entscheidend) {
      assert.ok(e.felder.length > 0, e.text);
      for (const feld of e.felder) {
        const daten = JSON.parse(datei) as Record<string, unknown>;
        const teile = feld.split(".");
        const letztes = teile.pop()!;
        const ziel = teile.reduce((o, t) => o[t] as Record<string, unknown>, daten);
        const alt = ziel[letztes];
        assert.notEqual(alt, undefined, `${v.thema}: ${feld}`);
        ziel[letztes] = feld in ANDERS ? ANDERS[feld] : typeof alt === "number" ? alt - 1 : weniger(String(alt));
        // Diese Frage gibt es nur bei 100 %.
        if (feld === "firma.anteil") (daten["gehalt"] as Record<string, unknown>)["befreiung181"] = undefined;
        // „krise“ gibt es nur ab 1 % Anteil.
        if (feld === "geldgeber.hoechsterAnteil") delete daten["krise"];
        // Das Programm prüft, ob die Steuer zum Einkommen passt: 4.995 € nach dem Tarif 2025 für 32.400 €.
        if (feld === "ruecktrag.vorjahre.0.zuVersteuern") ziel["steuer"] = "4995,00";
        assert.notDeepEqual(nurZahlen(rechne(JSON.stringify(daten))), vorher, `${v.thema}: ${feld} ändert nichts`);
      }
    }
  }
});
