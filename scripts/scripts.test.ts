import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { type Anfrage, fassung, pruefeZustimmung } from "./cla.ts";
import { istIban, istSteuerId, pruefeDateiname, pruefeInhalt } from "./daten.ts";
import { skills } from "./skills.ts";
import { KEIN_EIGENER_BETRAG } from "@steuern/umgebung";
import { abweichungen, erzeuge, fasseStellen } from "./steuerwissen.ts";
import { DAUER, testdateien, verteile } from "./testteil.ts";

const wurzel = resolve(import.meta.dirname, "..");

test("Verweise für Claude Code passen zu .agents/skills", () => {
  assert.deepEqual(skills(wurzel, true), []);
});

test("AGENTS.md nennt jeden Skill", () => {
  const agents = readFileSync(join(wurzel, "AGENTS.md"), "utf8");
  const pfade = [...agents.matchAll(/`(\.agents\/skills\/[^`]+\/SKILL\.md)`/g)].map((m) => m[1] ?? "");
  assert.ok(pfade.length >= 2);
  for (const pfad of pfade) assert.ok(readFileSync(join(wurzel, pfad), "utf8").length > 0);
});

test("Wissensseiten und llms.txt sind aktuell", () => {
  assert.deepEqual(abweichungen(wurzel), [], "Bitte „pnpm wissen“ ausführen.");
  for (const [pfad, inhalt] of erzeuge(wurzel)) assert.doesNotMatch(inhalt, /\{\{|undefined|NaN/, pfad);
});

test("Übersicht der Regeln: jeder Weg gleich aufgebaut, mit amtlicher Quelle und Prüfdatum, ohne Versprechen", () => {
  const lies = (pfad: string): string => readFileSync(join(wurzel, pfad), "utf8").replaceAll("\r\n", "\n");
  const seite = lies("docs/steuerwissen/steuern-senken-regeln-grenzen-2027.md");
  const text = seite.slice(seite.indexOf("\n# "), seite.indexOf("\n## Quellen\n"));
  const wege = text.slice(text.indexOf("\n## Selbstständige"), text.indexOf("\n## Was hier fehlt")).split("\n### ").slice(1).map((w) => w.split("\n## ")[0] ?? "");
  assert.equal(wege.length, 30);
  const amtlich = /^https:\/\/(www\.gesetze-im-internet\.de|www\.bundesfinanzministerium\.de|(ao|esth|ksth|gewsth|erbsth)\.bundesfinanzministerium\.de|dserver\.bundestag\.de|www\.bundesverfassungsgericht\.de)\//;
  for (const weg of wege) {
    const titel = weg.split("\n")[0] ?? "";
    const punkte = [...weg.matchAll(/^- \*\*([^*]+):\*\* (.+)$/gm)];
    assert.deepEqual(punkte.map((m) => m[1]), ["Regel", "Für wen", "Kosten und Fallen", "Rechtslage", "Rechnen", "Quelle"], titel);
    const quelle = punkte[5]?.[2] ?? "";
    assert.match(quelle, /Geprüft am \d{2}\.\d{2}\.2027\.$/, titel);
    assert.ok([...quelle.matchAll(/\]\((https:[^)]+)\)/g)].some((m) => amtlich.test(m[1] ?? "")), `${titel}: keine amtliche Quelle`);
    assert.match(punkte[4]?.[2] ?? "", /`pnpm steuern |Nicht im Programm/, titel);
    // Werte aus Entwürfen stehen nur neben dem Wort „geplant“.
    if (quelle.includes("2108235") || quelle.includes("Kryptowerte-PV") || quelle.includes("GrESt/")) assert.match(punkte[3]?.[2] ?? "", /Geplant, nicht beschlossen/, titel);
  }
  // Die Grenze steht vor allen Wegen.
  const abschnitte = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(abschnitte.slice(0, 3), ["Zuerst die Grenze", "Was gerade geändert werden soll", "Selbstständige und kleine Betriebe"]);
  const verboten = /\bTricks?\b|Steuertrick|garantier|lohnt sich|du solltest|am besten|wir empfehlen|sparst du/i;
  const artikel = ["regeln-grenzen", "familie-immobilien-geldanlage"].map((n) => lies(`web/src/content/ratgeber/steuern-senken-${n}.md`));
  for (const inhalt of [text, ...artikel]) assert.doesNotMatch(inhalt, verboten);
  // Zusammen zeigen die zwei Artikel auf der Website jeden Weg genau einmal.
  for (const weg of wege) assert.equal(artikel.filter((a) => a.includes(`### ${weg.split("\n")[0]}\n`)).length, 1);
});

test("Wissensseite 2026 sagt, dass Gründer ab 2027 wieder jeden Monat melden", () => {
  const seite = readFileSync(join(wurzel, "docs/steuerwissen/umsatzsteuer-voranmeldung-monatlich-oder-vierteljaehrlich-2026.md"), "utf8");
  assert.match(seite, /Ab 2027 melden Gründer wieder jeden Monat[^\n]*auch, wenn du 2026 angefangen hast[^\n]*Ausgenommen sind Kleinunternehmer/);
  assert.match(seite, /Umsatzsteuer-Anwendungserlass[^\n]*18\.7/);
});

test("Relative Links in Markdown-Dateien führen zu vorhandenen Dateien", () => {
  const dateien = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate", "*.md"], { cwd: wurzel, encoding: "utf8" })
    .split("\0").filter((d) => d && !d.startsWith("packages/rechenkern/wissen/seiten/") && existsSync(join(wurzel, d)));
  assert.ok(dateien.length > 20);
  const kaputt = dateien.flatMap((datei) =>
    [...readFileSync(join(wurzel, datei), "utf8").matchAll(/\]\(<?([^)>\s]+)>?\)/g)]
      .map((m) => (m[1] ?? "").split("#")[0] ?? "")
      .filter((ziel) => ziel && !/^[a-z]+:/.test(ziel) && !ziel.endsWith("/issues/new/choose"))
      // Adressen der Website, keine Dateien im Repo.
      .filter((ziel) => !(datei.startsWith("web/") && ziel.startsWith("/")))
      .filter((ziel) => !existsSync(resolve(wurzel, dirname(datei), decodeURI(ziel))))
      .map((ziel) => `${datei}: ${ziel}`));
  assert.deepEqual(kaputt, []);
});

test("Verweise: anlegen, veraltet und ohne Quelle erkennen", () => {
  const ordner = mkdtempSync(join(tmpdir(), "skills-"));
  const quelle = join(ordner, ".agents/skills/a");
  mkdirSync(quelle, { recursive: true });
  writeFileSync(join(quelle, "SKILL.md"), "---\r\nname: a\r\ndescription: Test\r\n---\r\n\r\nInhalt\r\n\r\n**Kein eigener Betrag.** Alt\r\n");
  writeFileSync(join(ordner, "AGENTS.md"), "**Kein eigener Betrag.** Alt\n");
  // Für das Repo, für das Plugin, der Einstieg im Plugin und zweimal die gemeinsame Regel
  assert.equal(skills(ordner, true).length, 5);
  assert.deepEqual(skills(ordner, false), []);
  assert.deepEqual(skills(ordner, true), []);
  assert.ok(readFileSync(join(quelle, "SKILL.md"), "utf8").endsWith(`Inhalt\n\n${KEIN_EIGENER_BETRAG}\n`));
  assert.equal(readFileSync(join(ordner, "AGENTS.md"), "utf8"), `${KEIN_EIGENER_BETRAG}\n`);
  const verweis = readFileSync(join(ordner, "plugin/skills/a/SKILL.md"), "utf8");
  assert.match(verweis, /^---\nname: a\ndescription: Test\n---\n/);
  assert.match(verweis, /`\$\{CLAUDE_PLUGIN_ROOT\}\/\.agents\/skills\/a\/SKILL\.md`/);
  mkdirSync(join(ordner, ".claude/skills/b"));
  assert.match(skills(ordner, true).join(), /b hat keine Quelle/);
  writeFileSync(join(ordner, "AGENTS.md"), "ohne\n");
  assert.throws(() => skills(ordner, true), /AGENTS\.md: Hier muss genau eine Zeile/);
  mkdirSync(join(ordner, ".agents/skills/start"));
  assert.throws(() => skills(ordner, true), /gehört dem Einstieg im Plugin/);
});

// Die Nummern unten sind öffentliche Beispiele oder erfunden. Zusammengesetzt, damit die Prüfung sie nicht selbst meldet.
test("Datenprüfung: meldet Echtes, ohne den Fund zu zeigen", () => {
  const iban = "DE02120300000000" + "202051";
  const steuerId = "8609574" + "2719";
  assert.ok(istIban(iban));
  assert.ok(!istIban("DE03120300000000" + "202051"));
  assert.ok(istSteuerId(steuerId));
  assert.ok(!istSteuerId("8609574" + "2718"));
  const melde = (zeile: string) => pruefeInhalt("x.md", zeile);
  for (const zeile of [`Konto ${iban}`, `Konto ${iban.replace(/(.{4})/g, "$1 ").trim()}`, `ID ${steuerId}`, "Nr. 21/815/" + "08150", "Steuernummer 28930" + "81508152"]) {
    assert.equal(melde(zeile).length, 1, "nicht erkannt");
    assert.doesNotMatch(melde(zeile).join(), /\d{4}/);
  }
});

test("Datenprüfung: keine Fehlalarme", () => {
  for (const zeile of ["DE89 3704 0044 0532 0130 00", "12/345/67890", "am 01/02/2026", "1798724346943", "BMF IV C 6 - S 2142/00024/010/001", "12345678901", '"betrag": "12345678,90"']) {
    assert.deepEqual(pruefeInhalt("x.md", zeile), [], zeile);
  }
  assert.equal(pruefeDateiname("beispiel/Rechnung 1.PDF").length, 1);
  assert.equal(pruefeDateiname("kontoauszug.csv").length, 1);
  assert.equal(pruefeDateiname("scan.jpg").length, 1);
  assert.deepEqual(["web/public/foto.jpg", "README.md", "packages/x/csv.ts", "holding/beispiel/kontenplan.csv"].flatMap(pruefeDateiname), []);
});

test("CI: „alles-bestanden“ wartet auf jeden anderen Job", () => {
  const jobs = readFileSync(join(wurzel, ".github/workflows/pruefung.yml"), "utf8").split("\njobs:\n")[1] ?? "";
  const namen = [...jobs.matchAll(/^ {2}([\w-]+):$/gm)].map((m) => m[1]);
  const wartet = /^ {4}needs: \[(.+)\]$/m.exec(jobs)?.[1]?.split(", ");
  assert.deepEqual(wartet, namen.filter((n) => n !== "alles-bestanden"));
});

test("CI: Die fünf Teile ergeben zusammen „pnpm test“", () => {
  const ci = readFileSync(join(wurzel, ".github/workflows/pruefung.yml"), "utf8");
  const ganz: string = JSON.parse(readFileSync(join(wurzel, "package.json"), "utf8")).scripts.test;
  // Teil 1 läuft in „rechenkern“, die anderen in „rechenkern-teile“, ohne Ausnahme und ohne Bedingung.
  const job = (name: string): string => ci.split(`\n  ${name}:\n`)[1]?.split(/\n {2}[\w-]+:\n/)[0] ?? "";
  assert.match(job("rechenkern-teile"), /^ {6}matrix:\n {8}teil: \[2, 3, 4, 5\]\n {4}runs-on:/m);
  const teile = [["rechenkern", "1"], ["rechenkern-teile", "${{ matrix.teil }}"]] as const;
  for (const [name, teil] of teile) {
    assert.doesNotMatch(job(name), /^ +(?:- )?(?:if|continue-on-error):/m);
    const befehle = [...job(name).matchAll(/^ {6}- run: pnpm exec (node --test .+)$/gm)].map((m) => m[1]);
    assert.deepEqual(befehle, [ganz.replace("node --test ", `node --test --test-shard=${teil}/5 `)]);
  }
  assert.equal(ci.match(/node --test /g)?.length, teile.length);
});

test("CI: Auch beim Paket laufen auf jedem System und jeder Node-Version alle Teile von „pnpm protokoll“", () => {
  const ci = readFileSync(join(wurzel, ".github/workflows/paket.yml"), "utf8");
  const ganz: string = JSON.parse(readFileSync(join(wurzel, "package.json"), "utf8")).scripts.protokoll;
  // Drei Teile, unter Windows fünf. Ausgenommen sind nur Teil 4 und 5 der anderen, und jede Stelle rechnet mit derselben Zahl.
  const von = "${{ matrix.system == 'windows' && 5 || 3 }}";
  assert.match(ci, /^ {8}system: \[ubuntu, windows, macos\]\n {8}node: \["22", latest\]\n(?: {8}#.*\n)* {8}teil: \[1, 2, 3, 4, 5\]\n {8}exclude:\n {10}- system: ubuntu\n {12}teil: 4\n {10}- system: ubuntu\n {12}teil: 5\n {10}- system: macos\n {12}teil: 4\n {10}- system: macos\n {12}teil: 5\n {4}runs-on:/m);
  assert.equal(ci.match(/exclude:|include:/g)?.length, 1);
  assert.ok(ci.includes(`Teil \${{ matrix.teil }} von ${von}\n`));
  assert.ok(ci.includes(`node-\${{ matrix.node }}-teil-\${{ matrix.teil }}-von-${von}\n`));
  // Die Dateien sucht scripts/testteil.ts mit den Mustern aus „pnpm test“.
  const muster = ` ${[...ganz.matchAll(/"[^"]+"/g)].join(" ")}`;
  assert.ok(ganz.endsWith(muster) && JSON.parse(readFileSync(join(wurzel, "package.json"), "utf8")).scripts.test === `node --test${muster}`);
  const befehle = [...ci.matchAll(/^ {6}- run: pnpm exec (node .+)$/gm)].map((m) => m[1]);
  assert.deepEqual(befehle, [ganz.slice(0, -muster.length).replace("node --test ", `node scripts/testteil.ts \${{ matrix.teil }}/${von} `)]);
});

test("Testteile: jede Datei genau einmal, keine alte Datei in der Liste der Dauern", () => {
  const dateien = testdateien();
  const imRepo = ["packages", "scripts"].flatMap((o) => readdirSync(join(wurzel, o), { recursive: true, encoding: "utf8" }).map((d) => `${o}/${d.replaceAll("\\", "/")}`))
    .filter((d) => /^(packages\/[^/]+\/test\/.+|scripts\/[^/]+)\.test\.ts$/.test(d) && !d.includes("/node_modules/"));
  assert.deepEqual(dateien, imRepo.sort());
  for (const zahl of [1, 2, 3, 4, 5]) {
    const teile = verteile(dateien, zahl);
    assert.equal(teile.length, zahl);
    assert.deepEqual(teile.flat().sort(), dateien);
  }
  assert.deepEqual(Object.keys(DAUER).filter((d) => !dateien.includes(d)), []);
});

test("CLA: Vorlage für Pull Requests nennt die aktuelle Fassung", () => {
  const lies = (datei: string): string => readFileSync(join(wurzel, datei), "utf8");
  const vorlage = lies(".github/pull_request_template.md");
  const nummer = fassung(lies("CLA.md"));
  const zeile = `| @beispiel | ${nummer} | 2027-01-02 |`;
  const pruefe = (text: string): string[] => pruefeZustimmung({ von: "beispiel", inhaber: "chef", text }, lies("CLA.md"), zeile, "2027-01-02");
  assert.equal(pruefe(vorlage).length, 1);
  assert.deepEqual(pruefe(vorlage.replace("- [ ] **Pflicht:** Ich stimme", "- [x] **Pflicht:** Ich stimme")), []);
});

test("CLA: Kästchen und Eintrag sind nötig, außer beim Projektinhaber und Dependabot", () => {
  const cla = "# CLA\n\nFassung 1.1\n";
  const kasten = "- [x] Ich stimme der [Vereinbarung](https://example.org/CLA.md) zu (CLA, Fassung 1.1).";
  const zeile = "| @Beispiel | 1.1 | 2027-01-02 |";
  const fehlt = (a: Partial<Anfrage>, liste = zeile): number => pruefeZustimmung({ von: "beispiel", inhaber: "chef", text: kasten, ...a }, cla, liste, "2027-01-02").length;
  assert.equal(fehlt({}), 0);
  assert.equal(fehlt({ text: kasten.replace("[x]", "[X]") }), 0);
  for (const text of ["", kasten.replace("[x]", "[ ]"), kasten.replace("1.1", "1.0"), `<!-- \n${kasten}\n-->`, `<!-- \n${kasten}`]) assert.equal(fehlt({ text }), 1, text);
  for (const liste of ["", "| @beispiel | 1.0 | 2027-01-02 |", "| @beispiel2 | 1.1 | 2027-01-02 |", "| @beispiel | 1.1 | |", "@beispiel 1.1 2027-01-02"]) assert.equal(fehlt({}, liste), 1, liste);
  assert.equal(fehlt({ text: "" }, ""), 2);
  for (const von of ["chef", "dependabot[bot]"]) assert.equal(fehlt({ von, text: "" }, ""), 0, von);
  assert.equal(fehlt({ von: "dependabot", text: "" }, ""), 2);
});

/** Was mit dem Programm oder der Website ausgeliefert wird. Nur Lizenzen, die kommerzielle Nutzung ohne Copyleft für unseren Code erlauben. */
const AUSGELIEFERT: Readonly<Record<string, string>> = {
  "@fontsource-variable/geist": "OFL-1.1", // Schrift. Nur die Schrift selbst muss unter ihrer Lizenz bleiben.
  "posthog-js": "Apache-2.0 AND MIT", // Statistik der Website nach einem Ja. Mitgebracht: MIT und Apache-2.0, Texte in web/public/lizenzen.txt.
};

test("App, Rechenkern und Befehle messen nichts: PostHog gibt es nur auf der Website", () => {
  const dateien = execFileSync("git", ["ls-files", "-z"], { cwd: wurzel, encoding: "utf8" }).split("\0").filter((d) => d && !d.startsWith("web/") && d !== "scripts/scripts.test.ts" && existsSync(join(wurzel, d)));
  assert.ok(dateien.some((d) => d.startsWith("packages/app/")));
  assert.deepEqual(dateien.filter((d) => /posthog/i.test(d + readFileSync(join(wurzel, d), "latin1"))), []);
  // auch nicht über einen Import aus der Website
  assert.deepEqual(dateien.filter((d) => d.startsWith("packages/") && /\.[cm]?[jt]sx?$/.test(d) && /from\s+["'][^"']*web\/src/.test(readFileSync(join(wurzel, d), "utf8"))), []);
});

test("Lizenzen: jedes ausgelieferte Paket ist geprüft", () => {
  const manifeste = ["packages/abruf", "packages/app", "packages/cli", "packages/mcp", "packages/rechenkern", "packages/umgebung", "web"].map((ordner) => `${ordner}/package.json`);
  const fremd = manifeste.flatMap((datei) => {
    const { dependencies = {}, optionalDependencies = {}, peerDependencies = {} } = JSON.parse(readFileSync(join(wurzel, datei), "utf8"));
    return Object.entries({ ...dependencies, ...optionalDependencies, ...peerDependencies }).filter(([, version]) => version !== "workspace:*").map(([name]) => name);
  });
  assert.deepEqual(fremd.filter((name) => !(name in AUSGELIEFERT)), [],
    "Lizenz prüfen, auch die der mitgebrachten Pakete („pnpm licenses list --prod“), dann in AUSGELIEFERT eintragen. Werkzeuge, die nicht ausgeliefert werden, gehören in devDependencies.");
});

test("Einrichten: Das Beispiel aus AGENTS.md und README zeigt dasselbe wie die Startseite", () => {
  const lies = (datei: string): string => readFileSync(join(wurzel, datei), "utf8");
  const befehl = /`pnpm steuern (ustva [^`]+)`/.exec(lies("AGENTS.md"))![1]!;
  assert.ok(lies("README.md").includes(`pnpm steuern ${befehl}\n`) || lies("README.md").includes(`pnpm steuern ${befehl}\r\n`));
  const ausgabe = execFileSync(process.execPath, ["packages/cli/src/main.ts", ...befehl.split(" ")], { cwd: wurzel, encoding: "utf8" });
  // Der Bildtext der App auf der Startseite nennt Betrag und Frist.
  const [, betrag, frist] = /alt="[^"]*?([\d.]+,\d\d €) zahlen, bis \w+, ([\d.]+\d)\./.exec(lies("web/src/pages/index.astro"))!;
  assert.match(ausgabe, new RegExp(`Vorauszahlung von ${betrag} `));
  assert.match(ausgabe, new RegExp(`Frist: ${frist} `));
  assert.ok(lies("README.md").includes(`ergibt ${betrag}`));
});

test("Quellenliste: jede Fundstelle nur einmal, genauere Stellen bleiben", () => {
  assert.deepEqual(fasseStellen(["Abs. 1 Satz 1; BMF, Rn. 5", "Abs. 1 Satz 1", "Abs. 1", "Abs. 1 bis 3", "Abs. 2", "Abs. 4"]), ["Abs. 1 Satz 1", "BMF, Rn. 5", "Abs. 1 bis 3", "Abs. 4"]);
  assert.deepEqual(fasseStellen(["Abs. 1", "Abs. 2", "Abs. 1 und 3"]), ["Abs. 2", "Abs. 1 und 3"]);
});
