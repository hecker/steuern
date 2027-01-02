import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Rechenergebnis, erstelleFragebogen, leseEignung, pruefeEignung, umfang } from "@steuern/rechenkern";
import { keinWerktag } from "../src/gemeinsam/datum.ts";
import { ladeWissen } from "../src/gemeinsam/wissen.ts";
import { erklaerungsfrist } from "../src/eignung/eignung.ts";
import { faelle, fragenZu, pruefzeichen, themen } from "../src/eignung/fragebogen.ts";
import { BAUT_AUF, BLOECKE, EINSTIEG, JAHRESFRIST, JAHR_EGAL, JAHR_GEMEINT, NUR_HINWEIS, STOERT_NICHT } from "../src/eignung/fragen.ts";
import { VORFRAGEN } from "../src/eignung/vorfragen.ts";
import { STICHWORTE } from "./eignung-stichworte.ts";
import { bricht } from "./hilfe.ts";

const HEUTE = "2027-01-04";
const IDS = themen().map((u) => u.id);
/** Antworten auf alle Fragen zu den Themen. Zutreffend ist jeder Punkt, auf den ein Muster passt. */
function antworten(ids: readonly string[], ja: RegExp[] = [], unsicher: RegExp[] = []): Record<string, string[]> {
  const punkte = fragenZu(ids).flatMap((f) => f.punkte);
  for (const m of [...ja, ...unsicher]) assert.equal(punkte.filter((p) => m.test(p.text)).length, 1, `${m}`);
  return Object.fromEntries(fragenZu(ids).map((f) => [f.id, f.punkte.flatMap((p) => [...(ja.some((m) => m.test(p.text)) ? [p.buchstabe] : []), ...(unsicher.some((m) => m.test(p.text)) ? [`${p.buchstabe}?`] : [])])]));
}
type Eintrag = string | { thema: string; [feld: string]: unknown };
interface Angaben { ja?: RegExp[]; unsicher?: RegExp[]; rechne?: Parameters<typeof pruefeEignung>[2]; mehr?: object }
const nieRechnen = (): Rechenergebnis => assert.fail("Hier darf nicht gerechnet werden");
function datei(jahr: number, eintraege: readonly Eintrag[], { ja, unsicher, mehr }: Angaben = {}): string {
  const liste = eintraege.map((e) => (typeof e === "string" ? { thema: e } : e));
  return JSON.stringify({ format: "steuern-eignung/2", jahr, themen: liste, antworten: antworten(liste.map((t) => t.thema), ja, unsicher), anderes: [], ...mehr });
}
const pruefe = (jahr: number, eintraege: readonly Eintrag[], a: Angaben = {}) => pruefeEignung(leseEignung(datei(jahr, eintraege, a)), HEUTE, a.rechne ?? nieRechnen);
const stufen = (...a: Parameters<typeof pruefe>) => pruefe(...a).themen.map((t) => t.stufe);

test("Jeder Ausschluss aus „umfang“ wird gefragt, und jeder Punkt führt allein zu „lass es prüfen“", () => {
  for (const u of themen()) {
    const fragen = fragenZu([u.id]);
    const punkte = fragen.flatMap((f) => f.punkte);
    for (const fall of faelle(u)) {
      const gefragt = punkte.some((p) => p.text === fall) || BLOECKE.some((b) => b.punkte.some((p) => (p.deckt[u.id] ?? []).some((a) => fall.startsWith(a)) && punkte.some((x) => x.text === p.text)));
      assert.ok(gefragt, `${u.id}: ${fall}`);
    }
    assert.deepEqual(u.ausschluesse.filter((x) => !faelle(u).includes(x)), [], `${u.id}: Ein Ausschluss ist nie nur ein Hinweis`);
    const leer = antworten([u.id]);
    for (const f of fragen) {
      for (const p of f.punkte.filter((x) => x.themen.length > 0)) {
        for (const zeichen of ["", "?"]) {
          const mehr = { antworten: { ...leer, [f.id]: [`${p.buchstabe}${zeichen}`] } };
          const [t] = pruefe(u.jahre[0]!, [{ thema: u.id, rechnung: { datei: "x.json" } }], { mehr }).themen;
          assert.equal(t!.stufe, "pruefen", `${u.id}: ${p.text}`);
          assert.ok([...t!.gruende, ...t!.unklar].some((g) => g.endsWith(p.text)), `${u.id}: ${p.text}`);
        }
      }
    }
  }
});

test("Kurze Fragen und Hinweise passen zu den Sätzen in „umfang“", () => {
  // Ändert sich ein Satz, fällt es hier auf. Im Programm wird er dann wörtlich gefragt.
  for (const [wo, deckt] of [["Hinweis", NUR_HINWEIS] as const, ...BLOECKE.flatMap((b) => b.punkte.map((p) => [p.text, p.deckt] as const))]) {
    for (const [id, anfaenge] of Object.entries(deckt)) {
      const u = themen().find((x) => x.id === id);
      assert.ok(u, `${wo}: ${id}`);
      for (const a of anfaenge) assert.ok([...u.ausschluesse, ...u.nichtUnterstuetzt].some((f) => f.startsWith(a)), `${wo}, ${id}: ${a}`);
    }
  }
  for (const id of [...JAHRESFRIST, ...JAHR_EGAL, ...Object.keys(JAHR_GEMEINT), ...Object.keys(STOERT_NICHT), ...Object.keys(BAUT_AUF), ...Object.values(BAUT_AUF).flat()]) assert.ok(IDS.includes(id), id);
});

test("Jede einfache Frage nennt, was hinter ihr steht, und „weiß nicht“ zählt überall dort als offen", () => {
  const punkte = BLOECKE.flatMap((b) => b.punkte.map((p) => p.text));
  for (const v of VORFRAGEN) for (const [text, ...anfaenge] of v.teile) {
    assert.ok(anfaenge.length > 0, `${v.id}: ${text}`);
    for (const a of anfaenge) assert.ok(punkte.some((p) => p.startsWith(a)), `${v.id}: „${a}“ gibt es nicht`);
  }
  const lagen = [...IDS.map((id) => [id]), ["anlage-n", "est"], ["anlage-r", "est"], ["anlage-n", "anlage-r", "anlage-kap", "est"], ["euer", "ustva", "ust-jahr", "est", "gewerbesteuer"], ["holding", "offenlegung"], ["holding", "est"], IDS];
  for (const ids of lagen) {
    const leer = antworten(ids);
    const jahr = themen().find((u) => u.id === ids[0])!.jahre[0]!;
    for (const f of fragenZu(ids).filter((x) => x.jaWenn !== null)) {
      const teile = VORFRAGEN.find((v) => v.frage === f.titel)!.teile;
      for (const p of f.punkte) {
        const passend = teile.filter(([, ...a]) => a.some((x) => p.text.startsWith(x)));
        assert.ok(passend.some(([text]) => f.jaWenn!.includes(text)), `${f.id}: ${p.text}`);
      }
      assert.ok(f.jaWenn!.length > 0);
      const { themen: ergebnis } = pruefe(jahr, ids, { mehr: { antworten: { ...leer, [f.id]: "weiß nicht" } } });
      for (const id of new Set(f.punkte.flatMap((p) => p.themen))) {
        const t = ergebnis[ids.indexOf(id)]!;
        assert.equal(t.stufe, "pruefen", `${f.id}: ${id}`);
        assert.ok(t.unklar.includes(f.titel), `${f.id}: ${id}`);
      }
    }
  }
});

test("Die einfache Frage nennt jeden Punkt dahinter mit seinen Stichworten", () => {
  assert.deepEqual(Object.keys(STICHWORTE), VORFRAGEN.map((v) => v.id));
  for (const v of VORFRAGEN) {
    const worte = STICHWORTE[v.id]!;
    assert.deepEqual(Object.keys(worte).sort(), [...new Set(v.teile.flatMap(([, ...a]) => a))].sort(), v.id);
    for (const [anfang, liste] of Object.entries(worte)) {
      const text = [v.frage, ...v.teile.filter(([, ...a]) => a.includes(anfang)).map(([t]) => t)].join("\n").toLowerCase();
      assert.deepEqual(liste.filter((w) => !text.includes(w.toLowerCase())), [], `${v.id}: „${anfang}“`);
    }
  }
});

test("Ein ehrliches Nein gibt nichts frei, wo das Programm abbricht oder die Zinsen nicht prüft", () => {
  for (const [id, punkt] of [
    ["anlage-n", /^Arbeit, Lohn oder Rente aus dem Ausland, auch Arbeit dort für einen deutschen Arbeitgeber/], ["anlage-v", /^Den Kredit für ein Objekt/],
    ["est", /^Mehr als 20 % eurer Einkünfte gespendet/], ["est", /^Mehr Kirchensteuer, Kranken-/], ["anlage-v", /^Die Miete lag zwischen 50 und 66 %/],
  ] as const) assert.deepEqual(stufen(2025, [id], { ja: [punkt] }), ["pruefen"], String(punkt));
});

test("Nein, ja und weiß nicht", () => {
  const ids = ["euer", "est"];
  const alle = (wert: unknown) => Object.fromEntries(fragenZu(ids).map((f) => [f.id, f.jaWenn === null ? [] : wert]));
  assert.deepEqual(stufen(2025, ids, { mehr: { antworten: alle("nein") } }), ["vorsicht", "vorsicht"]);
  // Ein Ja, bei dem kein einzelner Punkt passt
  assert.deepEqual(stufen(2025, ids, { mehr: { antworten: alle([]) } }), ["vorsicht", "vorsicht"]);
  assert.deepEqual(stufen(2025, ids, { mehr: { antworten: alle("weiß nicht") } }), ["pruefen", "pruefen"]);
  // Nach einem Ja fehlen die Einzelheiten. Die Meldung nennt den Aufruf, der sie zeigt.
  const auto = fragenZu(ids).find((f) => f.id.startsWith("fahrzeug-"))!;
  bricht(() => pruefe(2025, ids, { mehr: { antworten: { ...alle("nein"), [auto.id]: "ja" } } }), new RegExp(`--thema euer --thema est --ja ${auto.id}\\.`));
  // Listen ohne einfache Frage kennen nur Buchstaben.
  const liste = fragenZu(ids).find((f) => f.jaWenn === null)!;
  for (const wert of ["nein", "ja", "weiß nicht"]) bricht(() => pruefe(2025, ids, { mehr: { antworten: { ...alle("nein"), [liste.id]: wert } } }), /nicht beantwortet/);

  const zwei = erstelleFragebogen(ids), drei = erstelleFragebogen(ids, [auto.id]);
  assert.deepEqual([zwei.schritt, drei.schritt, drei.vorlage], [2, 3, null]);
  assert.ok(zwei.fragen.every((f) => (f.jaWenn === null) !== (f.punkte === null)));
  assert.deepEqual(drei.fragen, [auto]);
  bricht(() => erstelleFragebogen(ids, ["fahrzeug-0000"]), /gibt es zu diesen Themen nicht/);
  bricht(() => erstelleFragebogen([], [auto.id]), /gehören dieselben Themen/);
});

test("„Weiß nicht“ nimmt auch die längere Frist, wenn sie daran hängt", () => {
  const mit = (anfang: string) => {
    const f = fragenZu(["ust-jahr", "est"]).find((x) => x.id.startsWith(anfang))!;
    return pruefe(2026, ["ust-jahr", "est"], { mehr: { antworten: { ...antworten(["ust-jahr", "est"]), [f.id]: "weiß nicht" } } }).themen.map((t) => t.frist !== null);
  };
  assert.deepEqual(mit("einkuenfte-"), [false, false]); // Land- und Forstwirtschaft
  assert.deepEqual(mit("betrieb-"), [false, true]); // Ende der Tätigkeit
  assert.deepEqual(mit("familie-"), [true, true]);
});

test("Alte Dateien bekommen eine klare Meldung mit dem passenden Aufruf", () => {
  const alt = { format: "steuern-eignung/1", jahr: 2025, themen: [{ thema: "euer" }, { thema: "est" }, { thema: "pacht" }], antworten: { "betrieb-1234": [] }, anderes: [] };
  bricht(() => leseEignung(JSON.stringify(alt)), /älteren Version[^]*pnpm steuern eignung --thema euer --thema est\. [^]*steuern-eignung\/2/);
  bricht(() => leseEignung(JSON.stringify({ format: "steuern-eignung/1" })), /älteren Version/);
  bricht(() => leseEignung(JSON.stringify({ ...alt, format: "steuern-eignung/3" })), /„format“ muss/);
});

test("Ohne Besonderheiten reichen wenige Fragen", () => {
  // Gezählt wird ab „Worum geht es?“. Bei Listen ohne einfache Frage zählt jeder Punkt.
  const zahl = (...ids: string[]) => 1 + fragenZu(ids).reduce((n, f) => n + (f.jaWenn === null ? f.punkte.length : 1), 0);
  assert.deepEqual([
    zahl("anlage-n", "est"), zahl("anlage-n", "anlage-kap", "est"), zahl("anlage-r", "est"), zahl("euer", "ustva", "ust-jahr", "est"), zahl("holding", "offenlegung"),
  ], [11, 14, 10, 15, 10]);
});

test("Zuerst höchstens zehn Fragen, und jedes Thema ist darüber erreichbar", () => {
  const { einstieg, ohneBefehl, fragen, vorlage } = erstelleFragebogen([]);
  assert.ok(einstieg.length + 1 <= 10); // dazu die Frage nach Fällen ohne Befehl
  assert.ok(ohneBefehl.length > 0);
  assert.deepEqual([fragen, vorlage], [[], null]);
  assert.deepEqual([...new Set(einstieg.flatMap((e) => e.auswahl.flatMap((a) => a.themen)))].sort(), [...IDS].sort());
  assert.ok(EINSTIEG.every((e) => e.auswahl.every((a) => a.themen.every((t) => IDS.includes(t)))));
});

test("Wenige Fragen je Lage, und jeder Punkt nur einmal", () => {
  const lagen: [string[], number][] = [
    [["anlage-n", "est"], 10], [["euer", "ustva", "ust-jahr", "est"], 14], [["euer", "ustva", "ust-jahr", "est", "gewerbesteuer"], 15],
    [["gmbh", "offenlegung", "ustva", "ust-jahr"], 15], [["holding", "offenlegung"], 9], [["anlage-v", "est"], 11], [["feststellung", "euer", "ustva", "ust-jahr", "est"], 17],
    ...IDS.map((id): [string[], number] => [[id], 9]),
  ];
  for (const [ids, hoechstens] of lagen) {
    const fragen = fragenZu(ids);
    assert.ok(fragen.length <= hoechstens, `${ids}: ${fragen.length}`);
    assert.ok(fragen.every((f) => f.punkte.length <= 12), `${ids}`);
  }
  const alle = fragenZu(IDS);
  const texte = alle.flatMap((f) => f.punkte.map((p) => p.text));
  assert.equal(new Set(texte).size, texte.length);
  assert.equal(new Set(alle.map((f) => f.id)).size, alle.length);
});

test("Wer in der Kirche ist, kann die Einkommensteuer selbst machen", () => {
  // Die Höhe der Kirchensteuer rechnet das Programm nicht aus. Die Einkommensteuer stimmt trotzdem.
  const est = umfang().find((u) => u.id === "est")!;
  assert.ok(est.nichtUnterstuetzt.some((t) => t.startsWith("Höhe der Kirchensteuer")));
  // Nur bei Paaren mit einem Kirchenmitglied und Anlage KAP kann die Günstigerprüfung offen bleiben.
  const kirche = fragenZu(["est"]).flatMap((f) => f.punkte).filter((p) => /in einer Kirche/.test(p.text)).map((p) => p.text);
  assert.equal(kirche.length, 5);
  for (const text of kirche.slice(0, 4)) assert.match(text, /^Nur einer von euch ist in einer Kirche, die Kirchensteuer erhebt, du machst eine Anlage KAP, und /);
  assert.match(kirche[4]!, /^Ihr seid beide in einer Kirche, aber mit verschiedenen Kirchensteuersätzen/);
  assert.deepEqual(stufen(2025, ["est", "anlage-n"]), ["vorsicht", "vorsicht"]);
  for (const [id, hinweise] of Object.entries(NUR_HINWEIS)) for (const h of hinweise) assert.ok(!fragenZu([id]).some((f) => f.punkte.some((p) => p.text.startsWith(h))), `${id}: ${h}`);
});

test("Ohne Sonderfall: „geht hier“ nur, wo weder Steuerbetrag noch Erklärung herauskommt", () => {
  const geht = themen().filter((u) => stufen(u.jahre[0]!, [u.id])[0] === "geht").map((u) => u.id);
  assert.deepEqual(geht, ["fristen", "rechnung", "konto", "depotimport", "abruf", "belege"]);
  assert.match(pruefe(2025, ["euer"]).themen[0]!.gruende.join(), /Noch keine Steuerberatung/);
});

test("Ein Jahr, das der Befehl nicht rechnet, geht nicht", () => {
  // Umsatzsteuer-Jahreserklärung gibt es ab 2026, EÜR bis 2026
  const [jahr] = pruefe(2025, ["ust-jahr"]).themen;
  assert.equal(jahr!.stufe, "pruefen");
  assert.match(jahr!.gruende[0]!, /Das Jahr 2025 rechnet das Programm hier nicht, nur 2026, 2027/);
  assert.deepEqual(stufen(2027, ["euer"]), ["pruefen"]);
  const [alt] = pruefe(2024, ["euer"]).themen;
  assert.deepEqual([alt!.stufe, alt!.frist], ["pruefen", null]);
  assert.match(alt!.ohneFristWeil!, /2024/);
});

test("Was nicht geht, zieht alles mit, was darauf aufbaut", () => {
  // EÜR → Gewerbesteuer → Einkommensteuer
  const e = pruefe(2025, ["est", "gewerbesteuer", "euer", "anlage-n"], { ja: [/^Privates Gut|^Private Sachen/] });
  assert.deepEqual(e.themen.map((t) => t.stufe), ["pruefen", "pruefen", "pruefen", "vorsicht"]);
  assert.match(e.themen[1]!.gruende[0]!, /braucht Zahlen aus „EÜR/);
  assert.equal(pruefe(2026, ["est"]).themen[0]!.auchKlaeren.length, 10);
  assert.deepEqual(pruefe(2025, ["ust-jahr", "ustva"]).themen[0]!.auchKlaeren, []);
});

test("Abgabetage von Hand gerechnet, mit Wochenende", () => {
  // § 149 Abs. 2: sieben Monate nach Jahresende. Abs. 3: letzter Tag im Februar des zweiten Jahres. § 108 Abs. 3: nächster Werktag.
  const tage = (jahr: number) => {
    const { ohneBeratung: o, mitBeratung: m } = erklaerungsfrist(jahr, HEUTE);
    return [o.bis, o.verschobenWegen, o.vorbei, m.bis, m.verschobenWegen, m.vorbei];
  };
  assert.deepEqual(tage(2025), ["2026-07-31", null, true, "2027-03-01", "Sonntag", false]); // Fr 31.07.2026, So 28.02.2027
  assert.deepEqual(tage(2026), ["2027-08-02", "Samstag", false, "2028-02-29", null, false]); // Sa 31.07.2027, Schaltjahr, Di 29.02.2028
  assert.deepEqual(tage(2027), ["2028-07-31", null, false, "2029-02-28", null, false]); // Mo 31.07.2028, Mi 28.02.2029
  // Am letzten Tag ist die Frist noch nicht vorbei, am Tag danach schon.
  assert.deepEqual(["2027-02-28", "2027-03-01", "2027-03-02"].map((h) => erklaerungsfrist(2025, h).mitBeratung.vorbei), [false, false, true]);
  assert.equal(keinWerktag("2027-02-28"), "Sonntag");
});

test("Die längere Frist gilt nur für Jahreserklärungen und nicht in Sonderfällen", () => {
  const ids = themen().filter((u) => pruefe(u.jahre[0]!, [u.id]).themen[0]!.frist !== null).map((u) => u.id);
  assert.deepEqual(ids, ["ust-jahr", "euer", "est", "gewerbesteuer", "feststellung", "holding", "gmbh", "anlage-v", "krypto", "immobilienverkauf", "anlage-n", "anlage-r", "anlage-av", "anlage-kap"]);

  const TAG = /einen eigenen Tag genannt/, LAND = /^Land- und Forst/, ENDE = /^Betrieb im Lauf des Jahres beendet/;
  const hat = (a: Angaben) => pruefe(2026, ["ust-jahr", "est"], a).themen.map((t) => t.frist !== null);
  assert.deepEqual(hat({}), [true, true]);
  for (const art of ["ja", "unsicher"] as const) {
    assert.deepEqual(hat({ [art]: [TAG] }), [false, false]);
    assert.deepEqual(hat({ [art]: [LAND] }), [false, false]);
    // § 149 Abs. 5 AO nimmt nur die Umsatzsteuererklärung aus.
    assert.deepEqual(hat({ [art]: [ENDE] }), [false, true]);
  }
  // Ein eigener Tag ändert nur die Frist, nicht die Stufe.
  assert.deepEqual(stufen(2026, ["est"], { ja: [TAG] }), ["vorsicht"]);
  // Ende genau am 31.12.: keine längere Frist, aber auch nicht früher fällig.
  assert.match(pruefe(2026, ["ust-jahr"], { ja: [ENDE] }).themen[0]!.ohneFristWeil!, /vor dem 31\. Dezember, ist die Erklärung schon einen Monat/);

  assert.match(pruefe(2025, ["est"]).hinweise.join("\n"), /bloße Prüfung reicht, ist nicht belegt[\s\S]*schon vorbei/);
  assert.doesNotMatch(pruefe(2026, ["est"]).hinweise.join("\n"), /schon vorbei/);
  for (const offen of ["fristBeiNurPruefung", "fristNachEigenerFrist"]) for (const jahr of [2025, 2026, 2027]) bricht(() => ladeWissen("fristen", jahr).wert(offen), /nicht belegt/);
});

test("Gerechnet wird nur ohne Hindernis. Ein Abbruch ändert die Stufe, auch darüber", () => {
  const mit = (id: string) => ({ thema: id, rechnung: { datei: `${id}.json` } });
  const ok = pruefe(2025, [mit("euer"), mit("est")], { rechne: (id, jahr, a) => ({ text: `${id} ${a.datei}`, jahr }) });
  assert.deepEqual(ok.themen.map((t) => [t.rechenweg, t.dateien]), [["euer euer.json", ["euer.json"]], ["est est.json", ["est.json"]]]);

  // Die Einkommensteuer ist schon gerechnet, wenn die EÜR abbricht. Ihr Ergebnis darf trotzdem nicht erscheinen.
  const e = pruefe(2025, [mit("est"), mit("euer")], { rechne: (id, jahr) => (id === "euer" ? { abbruch: ["Fahrzeug geht nicht."] } : { text: "falsch", jahr }) });
  assert.deepEqual(e.themen.map((t) => [t.stufe, t.rechenweg]), [["pruefen", null], ["pruefen", null]]);
  assert.match(e.themen[1]!.gruende[0]!, /abgebrochen: Fahrzeug geht nicht\./);

  const gewarnt = pruefe(2026, [mit("auskunft")], { rechne: (_, jahr) => ({ text: "Gebühr", jahr, warnung: "Zu spät." }) }).themen[0]!;
  assert.deepEqual([gewarnt.stufe, gewarnt.gruende, gewarnt.rechenweg], ["pruefen", ["Das Programm warnt: Zu spät."], null]);

  bricht(() => pruefe(2025, [mit("euer")], { rechne: () => ({ text: "", jahr: 2026 }) }), /gehört zu 2026, unter „jahr“ steht 2025/);
});

test("Was es hier gar nicht gibt, steht als „nicht hier“ da", () => {
  assert.deepEqual(pruefe(2025, [], { mehr: { anderes: ["Zoll"] } }).nichtHier, ["Zoll"]);
});

test("Nicht gefragt ist nicht nein: Vorlage, Lücken und alte Antworten brechen ab", () => {
  bricht(() => leseEignung(JSON.stringify(erstelleFragebogen(["euer"]).vorlage)), /nicht beantwortet/);
  const falsch = (muster: RegExp, mehr: object, eintraege: Eintrag[] = ["euer"]) => bricht(() => leseEignung(datei(2025, eintraege, { mehr })), muster);
  const gut = antworten(["euer"]);
  const [erste] = fragenZu(["euer"]);
  const ohne = Object.fromEntries(Object.entries(gut).filter(([id]) => id !== erste!.id));
  falsch(/neu, geändert oder fehlt/, { antworten: ohne });
  falsch(new RegExp(`${erste!.titel}[^]*neu, geändert`), { antworten: { ...ohne, [erste!.id.replace(/.{4}$/, "0000")]: [] } });
  for (const wert of [["z"], ["a!"], [1], ["A"]]) falsch(/nur Buchstaben von a bis/, { antworten: { ...gut, [erste!.id]: wert } });
  for (const wert of [null, "a", false]) falsch(/nicht beantwortet/, { antworten: { ...gut, [erste!.id]: wert } });
  falsch(/mit und ohne Fragezeichen/, { antworten: { ...gut, [erste!.id]: ["a", "a?"] } });
  falsch(/doppelt/, {}, ["euer", "euer"]);
  falsch(/„thema“/, { themen: [{ thema: "eignung" }] });
  falsch(/extra/, {}, [{ thema: "euer", extra: 1 }]);
  falsch(/„jahr“/, { jahr: null });
  falsch(/nennt kein Thema/, {}, []);
  bricht(() => erstelleFragebogen(["pacht"]), /„pacht“ gibt es nicht/);
  assert.equal(pruefe(2025, [{ thema: "anlage-v", name: "Wohnung A" }, { thema: "anlage-v", name: "Wohnung B" }]).themen.length, 2);
});

test("Kleine Listen kommen zusammen, ohne einen Punkt zu verlieren", () => {
  for (const ids of [["gmbh", "offenlegung"], ["anlage-n"], ["rechnung"]]) {
    const fragen = fragenZu(ids);
    assert.ok(fragen.length === 1 || fragen.filter((f) => f.jaWenn === null && f.punkte.length <= 2).length <= 1, `${ids}`);
    // Steht nur ein Punkt dahinter, wäre die einfache Frage eine Frage zu viel.
    assert.ok(fragen.every((f) => f.jaWenn === null || f.punkte.length > 1), `${ids}`);
  }
  assert.ok(fragenZu(["gmbh", "ust-jahr"]).some((f) => f.titel === "Außerdem"));
});

test("Bricht ein Befehl ab, ist das nie nur ein Hinweis", () => {
  // Diese drei Sätze nennen den Abbruch eines anderen Befehls oder eines freiwilligen Abschnitts.
  // Den Fall mit der Anlage AV kann niemand vorher erkennen. Dafür steht er bei der Vorsicht.
  const erlaubt = ["Gewerbesteuer bei mehreren Gemeinden", "Einkommensteuer und Gewerbesteuer selbst", "Eine fertige Steuererklärung", "Seltene Fälle mit Anlage AV", "Parteispenden, wenn die Steuer"];
  assert.match(pruefe(2025, ["anlage-av"]).themen[0]!.gruende.join("\n"), /in seltenen Fällen ab/);
  const hinweise = themen().flatMap((u) => u.nichtUnterstuetzt.filter((t) => !faelle(u).includes(t)).map((t) => [u.id, t] as const));
  assert.deepEqual(hinweise.filter(([, t]) => /\b(bricht|brechen|abbricht)\b/.test(t) && !erlaubt.some((e) => t.startsWith(e))), []);
  // Ein leerer Anfang würde jeden Satz zum Hinweis machen, auch künftige.
  assert.ok(Object.values(NUR_HINWEIS).flat().every((h) => h.length > 2));
});

test("Harte Grenzen führen zu „lass es prüfen“", () => {
  const faelleJe: [string, RegExp][] = [
    ["abruf", /anderen Bank als Qonto/], ["abruf", /nicht in Euro/], ["konto", /nicht in Euro/], ["konto", /anderen Format als CAMT/], ["konto", /Datei einer Holding/],
    ["rechnung", /die du selbst schreibst/], ["rechnung", /ZUGFeRD 1/], ["sondervorauszahlung", /^Kleinunternehmer, und du meldest/],
    ["vorjahr-vergleich", /^Du willst andere Formulare/], ["vorjahr-vergleich", /Investitionsabzugsbetrag/], ["immobilienverkauf", /^Vier oder mehr Objekte/],
    ["abgabe", /^Berichtigung/], ["ausschuettung", /schon gemeldete Ausschüttung/], ["liquidation", /ohne Liquidation gelöscht/], ["lohn", /weniger als den Mindestlohn/], ["zm", /Meldung berichtigen/],
  ];
  for (const [id, punkt] of faelleJe) assert.deepEqual(stufen(themen().find((u) => u.id === id)!.jahre[0]!, [id], { ja: [punkt] }), ["pruefen"], `${id}: ${punkt}`);
  // Wer nur abgleichen will, bekommt keine Aussage zu Qonto und Stripe.
  assert.ok(EINSTIEG.flatMap((e) => e.auswahl).filter((a) => a.themen.includes("abruf")).every((a) => a.themen.length === 1));
});

test("Kurze Fragen behalten die Bedingung des vollen Satzes", () => {
  const punkte = (id: string, anfang: string) => BLOECKE.flatMap((b) => b.punkte.filter((p) => p.deckt[id]?.some((a) => anfang.startsWith(a))).map((p) => p.text)).join("\n");
  for (const [id, fall, muster] of [
    ["anlage-n", "Lohn, von dem keine", /in keiner Lohnsteuerbescheinigung/],
    ["ausschuettung", "Nach der Auszahlung", /^Nach der Auszahlung .*24 Monaten/], ["auszahlungsvergleich", "Nach der Auszahlung", /^Nach der Auszahlung .*24 Monaten/],
    ["schenkung", "Zum Erwerb gehören ein Betrieb", /früheren Geschenk oder Erbe .*ein einziger GmbH-Anteil/],
    ["liquidation", "Zinsen, Mieten", /erst über 200\.000 €/], ["liquidation", "In den letzten fünf", /und es gibt alte Verluste/],
    ["verspaetet", "Die selbstständige", /Umsatzsteuer eines Jahres/], ["firmenverkauf", "Die Holding ist", /zum schnellen Verkauf/],
    ["darlehen", "Begrenzter Zinsabzug", /^Zinsschranke/], ["gmbh", "Ausschüttungen mit nicht", /kleiner als dieser Teil/],
  ] as const) assert.match(punkte(id, fall), muster, `${id}: ${fall}`);
});

test("Auto im Betrieb: Gefragt wird nur noch nach dem, was nicht geht", () => {
  const texte = fragenZu(["euer", "ustva", "ust-jahr", "gewerbesteuer"]).flatMap((f) => f.punkte.map((p) => p.text));
  assert.deepEqual(texte.filter((t) => /Firmenfahrzeug privat|^Fahrzeug oder Fahrrad im Betrieb/.test(t)), []);
  for (const muster of [/^Auto in einer GbR/, /^Auto der UG oder GmbH, mit einem davon/, /Lastwagen.*Fahrrad/, /gekauft vor 2019/, /^Privates Auto in den Betrieb übernommen, oder du fährst damit mehr als die Hälfte für den Betrieb/, /^1-%-Regel/, /Wege zum Betrieb ohne Auto/]) assert.equal(texte.filter((t) => muster.test(t)).length, 1, String(muster));
  assert.deepEqual(stufen(2026, ["euer"], { ja: [/^Lastwagen/] }), ["pruefen"]);
  for (const id of ["euer", "ustva", "ust-jahr"]) assert.deepEqual(stufen(2026, [id], { ja: [/^Privates Auto in den Betrieb/] }), ["pruefen"], id);
});

test("CSV vom Depot: In einem Jahr ohne Anlage KAP gilt Vorsicht", () => {
  const [ohne] = pruefe(2027, ["depotimport"]).themen;
  assert.equal(ohne!.stufe, "vorsicht");
  assert.match(ohne!.gruende.join(), /^Für 2027 geht die CSV nur für Krypto und das Depot der Holding\. Für die Anlage KAP.*bricht das Programm ab\.$/);
  for (const jahr of [2025, 2026]) assert.deepEqual(stufen(jahr, ["depotimport"]), ["geht"]);
});

test("Rente und Pension: Gefragt wird nur noch nach dem, was nicht geht", () => {
  const texte = fragenZu(["est", "anlage-n", "anlage-r"]).flatMap((f) => f.punkte.map((p) => p.text));
  assert.deepEqual(texte.filter((t) => /^Du bekommst Rente|war schon vor dem 1\. Januar des Jahres 64$/.test(t)), []);
  for (const muster of [/^Rente aus einer privaten/, /^Nachzahlung für mehrere Jahre/, /^Pension oder Betriebsrente mit mehreren/, /Öffnungsklausel/, /^Gesetzlich krankenversichert/, /^Ab 2026: Ein Teil des Lohns/]) assert.equal(texte.filter((t) => muster.test(t)).length, 1, String(muster));
  assert.deepEqual(stufen(2026, ["anlage-r"], { ja: [/^Rente aus einer privaten/] }), ["pruefen"]);
  for (const id of ["anlage-r", "anlage-n", "euer", "depotimport"]) assert.ok(EINSTIEG.some((e) => e.auswahl.some((a) => a.themen.includes(id))), id);
});

test("Wer Zahlen aus einem anderen Thema rechnet, steht in BAUT_AUF", () => {
  const src = join(import.meta.dirname, "../src");
  // Datei oder Ordner im Code → Thema. Wo nichts steht, heißt das Thema wie der Ordner.
  const NAME: Record<string, string> = {
    einkommensteuer: "est", verspaetung: "verspaetet", "vermietung/anlagev.ts": "anlage-v", "vermietung/objekte.ts": "anlage-v", "vorjahr/erklaerung.ts": "vorjahr-vergleich",
    "umsatzsteuer/voranmeldung.ts": "ustva", "umsatzsteuer/jahreserklaerung.ts": "ust-jahr", "umsatzsteuer/zusammenfassend.ts": "zm",
  };
  // Gehören zu keinem Thema oder brauchen keine fremden Antworten
  const OHNE: Record<string, string> = {
    abgabe: "prüft nur fertige Dateien, und jeder Befehl bricht dort selbst ab", akte: "liest Fristen aus fertigen Dateien für die Übersicht", ueberblick: "kein Thema, zeigt nur Buchungen",
    hausuebertragung: "rechnet mit eigenen Angaben, und fragt nach der Schenkung selbst",
    finanzierungsvergleich: "rechnet mit eigenen Angaben, und fragt nach Darlehen und Schenkung selbst", "buecher/umsatzsteuer.ts": "stellt die Umsatzsteuer nur neben das Konto",
    "gmbh → holding": "nutzt nur dieselben Formeln für Steuern und Rücklage, nie eine Holdingdatei",
    "anlage-av → altersvorsorgedepot": "nutzt nur dieselbe Formel für die Zulage",
    "auszahlungsvergleich → ausschuettung": "nutzt nur den Vergleich der privaten Steuersätze",
  };
  const thema = (pfad: string) => NAME[pfad] ?? NAME[pfad.split("/")[0]!] ?? pfad.split("/")[0]!;
  const fehlt: string[] = [];
  const gefunden = new Set<string>();
  for (const datei of readdirSync(src, { recursive: true, encoding: "utf8" }).map((d) => d.replaceAll("\\", "/")).filter((d) => d.endsWith(".ts") && d.includes("/"))) {
    for (const [, namen, quelle] of readFileSync(join(src, datei), "utf8").matchAll(/import \{([^}]*)\} from "\.\.\/([^"]+)"/g)) {
      if (!/\b(berechne|vergleiche)[A-Z]/.test(namen!)) continue;
      const von = thema(datei), aus = thema(quelle!);
      if (!IDS.includes(aus) || von === aus || OHNE[datei] || OHNE[datei.split("/")[0]!] || OHNE[`${von} → ${aus}`]) continue;
      gefunden.add(`${von} → ${aus}`);
      if (!BAUT_AUF[von]?.includes(aus)) fehlt.push(`${datei}: ${von} → ${aus}`);
    }
  }
  assert.deepEqual(fehlt, []);
  for (const paar of ["aufgabe → euer", "vorauszahlungen → euer", "vorjahr-vergleich → anlage-kap", "est → anlage-v"]) assert.ok(gefunden.has(paar), paar);
});

test("Aufgabe, Vorauszahlungen und Vergleich mit dem Vorjahr hängen an ihren Grundlagen", () => {
  const ZIMMER = /^Arbeitszimmer im Betrieb/, ENDE = /^Betrieb im Lauf des Jahres beendet/;
  for (const id of ["aufgabe", "vorauszahlungen", "vorjahr-vergleich"]) {
    assert.deepEqual(stufen(2026, ["euer", id], { ja: [ZIMMER] }), ["pruefen", "pruefen"], id);
    assert.ok(pruefe(2026, [id]).themen[0]!.auchKlaeren.some((t) => t.startsWith("EÜR")), id);
  }
  assert.ok(EINSTIEG.flatMap((e) => e.auswahl).some((a) => a.themen.includes("aufgabe") && a.themen.includes("euer")));
  // Das Ende selbst rechnet „aufgabe“. Kommt etwas dazu, geht es auch dort nicht.
  for (const art of ["ja", "unsicher"] as const) assert.deepEqual(stufen(2026, ["euer", "aufgabe"], { [art]: [ENDE] }), ["pruefen", "vorsicht"]);
  assert.deepEqual(stufen(2026, ["euer", "aufgabe"], { ja: [ENDE, ZIMMER] }), ["pruefen", "pruefen"]);
  // 2027 gibt es noch keine EÜR. Den Gewinn trägt man bei den Vorauszahlungen selbst ein.
  assert.deepEqual(stufen(2027, ["euer", "vorauszahlungen"]), ["pruefen", "vorsicht"]);
});

test("Welches Jahr zählt, steht bei der Frage und in der Meldung", () => {
  const [bescheid] = pruefe(2024, ["bescheid"]).themen;
  assert.equal(bescheid!.stufe, "pruefen");
  assert.match(bescheid!.gruende[0]!, /Jahr 2024 [^]*in dem der Bescheid kam \(sein Datum\), nicht das Steuerjahr/);
  // Brief vom Dezember 2026: Der Befehl rechnet ab heute, das Jahr verhindert nichts.
  for (const jahr of [2024, 2026, 2027]) assert.deepEqual(stufen(jahr, ["pruefung"]), ["vorsicht"]);
  const jahre = Object.fromEntries(erstelleFragebogen(["bescheid", "pruefung", "euer"]).themen.map((t) => [t.thema, t.jahrGemeint]));
  assert.match(jahre["bescheid"]!, /nicht das Steuerjahr/);
  assert.match(jahre["pruefung"]!, /egal/);
  assert.equal(jahre["euer"], null);
});

test("Kirche und Zinsen: Die Anlage KAP geht mit Kirchensteuer, nur Ein- und Austritt im Jahr nicht", () => {
  // Die Bank hat Steuer und Kirchensteuer abgezogen: abgegolten nach § 43 Abs. 5 und § 51a Abs. 3 EStG, keine Anlage KAP.
  const wahl = EINSTIEG.flatMap((e) => e.auswahl).find((a) => a.themen.includes("anlage-kap"))!;
  assert.match(wahl.text, /muss oder will[^]*Hat die Bank alles richtig abgezogen, zählt das nicht/);
  assert.deepEqual(stufen(2025, ["anlage-n", "est"]), ["vorsicht", "vorsicht"]);
  // Depot im Ausland oder Sperrvermerk: Den Satz mit Kirchensteuer rechnet „anlage-kap“ selbst.
  const e = pruefe(2025, ["anlage-kap", "est"]);
  assert.deepEqual(e.themen.map((t) => t.stufe), ["vorsicht", "vorsicht"]);
  assert.match(e.hinweise.join("\n"), /§ 43 Abs\. 5, § 51a Abs\. 3 EStG/);
  assert.deepEqual(e.quellen.map((q) => q.titel).filter((t) => t.endsWith("EStG")), ["§ 32d EStG", "§ 43 EStG", "§ 51a EStG"]);
  assert.ok(pruefe(2025, ["est"]).quellen.every((q) => !q.titel.endsWith("EStG")));
  assert.deepEqual(stufen(2025, ["anlage-kap", "est"], { ja: [/^Im Jahr in eine Kirche ein- oder ausgetreten/] }), ["pruefen", "pruefen"]);
});

test("Fonds im Ausland, Riester, Denkmal und Zugewinn gehen, nur ihre Sonderfälle nicht", () => {
  const texte = (...ids: string[]) => fragenZu(ids).flatMap((f) => f.punkte.map((p) => p.text));
  assert.deepEqual(texte("anlage-kap").filter((t) => /^Fonds oder ETFs/.test(t)), ["Fonds oder ETFs, die geerbt, geschenkt oder aus einem anderen Depot übertragen sind, auch aus einem deutschen, oder vor 2018 gekauft"]);
  assert.deepEqual(texte("est", "anlage-v").filter((t) => /Denkmal/.test(t) && !/^(Eigenes )?Denkmal oder Haus im Sanierungsgebiet: /.test(t)), []);
  for (const [jahr, ids, ja] of [
    [2025, ["anlage-av", "est"], /^Jemand von euch zahlt in Riester .*keine Anlage AV/],
    [2025, ["est"], /^Eigenes Denkmal .*Die Bescheinigung der Behörde fehlt, die Arbeiten begannen vor dem Kaufvertrag/],
    [2025, ["anlage-av"], /^Jemand ist nur über den Partner gefördert und hat mehr als einen Vertrag/],
    [2025, ["anlage-v"], /^Denkmal .*ohne Bescheinigung der Behörde/],
    [2027, ["zugewinn"], /^Zahlung mit einer Immobilie: Sie liegt im Ausland/],
  ] as const) {
    assert.ok(stufen(jahr, [...ids]).every((s) => s === "vorsicht"), ids.join());
    assert.equal(stufen(jahr, [...ids], { ja: [ja] }).at(-1), "pruefen", `${ja}`);
  }
  // Wer Riester hat, landet nicht mehr bei der Frage nach dem Wohnsitz.
  assert.ok(!BLOECKE.flatMap((b) => b.punkte).some((p) => /wohnte/.test(p.text) && p.deckt["est"]?.some((a) => "Jemand von euch zahlt in einen Riester-Vertrag".startsWith(a))));
  for (const id of ["zugewinn", "anlage-av"]) assert.ok(EINSTIEG.some((e) => e.auswahl.some((a) => a.themen.includes(id))), id);
});

test("Ohne Jahr im Ergebnis steht das als Hinweis da", () => {
  const mit = (id: string, jahr: number | null) => pruefe(2027, [{ thema: id, rechnung: { datei: "x.json" } }], { rechne: () => ({ text: "ok", jahr }) }).hinweise.join("\n");
  assert.match(mit("liquidation", null), /nicht verglichen: [^\n]*\. Sieh selbst nach/);
  assert.doesNotMatch(mit("liquidation", 2027), /nicht verglichen/);
  assert.doesNotMatch(mit("pruefung", null), /nicht verglichen/);
});

test("Nur eine geänderte Liste braucht eine neue Antwort", () => {
  // FNV-1a mit 32 Bit, bekannte Prüfwerte: "" = 811c9dc5, "a" = e40c292c
  assert.deepEqual([pruefzeichen([]), pruefzeichen(["a"])], ["811c9dc5", "e40c292c"]);
  assert.equal(new Set([["a", "b"], ["b", "a"], ["a", "b", "c"], ["a", "B"]].map(pruefzeichen)).size, 4);
  const vorher = fragenZu(["est"]).map((f) => f.id), nachher = fragenZu(["est", "euer"]).map((f) => f.id);
  assert.ok(vorher.filter((id) => nachher.includes(id)).length >= 4);
});

test("Text aus der Datei kann im Dokument keinen Abschnitt anfangen", () => {
  const e = pruefe(2025, [{ thema: "euer", name: "A\n# B", fragen: ["Eins\n## Zwei"], belege: [{ was: "C\n\n- D", vorhanden: false }] }]);
  assert.doesNotMatch([e.themen[0]!.titel, ...e.themen[0]!.fragen, e.themen[0]!.belege[0]!.was].join(""), /\n/);
});
