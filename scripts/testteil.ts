/**
 * Verteilt die Testdateien von „pnpm test“ nach ihrer Dauer auf gleich lange Teile und startet einen davon.
 * „--test-shard“ von Node verteilt reihum nach dem Namen. Kommt eine Datei dazu, landen sonst leicht alle langen in einem Teil.
 *
 * node scripts/testteil.ts <Teil>/<Zahl der Teile> [Angaben für „node --test“]
 */
import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(import.meta.dirname, "..");

/** Gemessene Sekunden unter Ubuntu. Nur die Verteilung hängt daran: Eine neue oder veraltete Zahl lässt keinen Test aus. */
export const DAUER: Readonly<Record<string, number>> = {
  "packages/mcp/test/mcp.test.ts": 137,
  "packages/cli/test/cli.test.ts": 123,
  "packages/app/test/abgleich.test.ts": 108,
  "packages/cli/test/belege.test.ts": 100,
  "packages/cli/test/tabelle.test.ts": 94,
  "packages/abruf/test/netz.test.ts": 88,
  // Dauert 81. Node startet die Dateien nach Namen, diese also zuletzt, und dann läuft neben ihr nichts mehr. Das zählt hier mit.
  "scripts/npm-paket.test.ts": 200,
  "packages/cli/test/steuerordner.test.ts": 60,
  "packages/cli/test/abgabe.test.ts": 58,
  "packages/cli/test/konto.test.ts": 57,
  "packages/cli/test/eignung.test.ts": 56,
  "packages/cli/test/rechnung.test.ts": 51,
  "packages/rechenkern/test/eignung.test.ts": 47,
  "packages/cli/test/buecher.test.ts": 44,
  "packages/rechenkern/test/anlagevergleich.test.ts": 42,
  "packages/rechenkern/test/abgang-alle.test.ts": 40,
  "packages/app/test/server.test.ts": 32,
  "packages/rechenkern/test/konto-jahre.test.ts": 32,
  "packages/cli/test/anlagen.test.ts": 30,
  "packages/rechenkern/test/anteilstausch-gegenprobe.test.ts": 29,
  "packages/cli/test/gmbh.test.ts": 27,
  "packages/cli/test/geldanlage.test.ts": 26,
  "packages/cli/test/uebersicht.test.ts": 24,
  "packages/rechenkern/test/meldeangaben-alle.test.ts": 24,
  "packages/cli/test/datev.test.ts": 22,
  "packages/cli/test/anteilstausch.test.ts": 20,
  "packages/rechenkern/test/ferienwohnungsvergleich.test.ts": 20,
};
/** Für alle anderen Dateien */
const SONST = 4;

/** Dieselben Dateien wie „pnpm test“ */
export function testdateien(): string[] {
  const befehl: string = JSON.parse(readFileSync(join(wurzel, "package.json"), "utf8")).scripts.test;
  const muster = [...befehl.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? "");
  return [...new Set(globSync(muster, { cwd: wurzel }).map((d) => d.replaceAll("\\", "/")))].sort();
}

/** Die längste Datei zuerst, jede in den bis dahin kürzesten Teil */
export function verteile(dateien: readonly string[], zahl: number): string[][] {
  const teile = Array.from({ length: zahl }, () => ({ dauer: 0, dateien: [] as string[] }));
  const dauer = (d: string): number => DAUER[d] ?? SONST;
  for (const d of [...dateien].sort((a, b) => dauer(b) - dauer(a))) {
    const teil = teile.reduce((a, b) => (b.dauer < a.dauer ? b : a));
    teil.dauer += dauer(d);
    teil.dateien.push(d);
  }
  return teile.map((t) => t.dateien);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [wahl = "", ...angaben] = process.argv.slice(2);
  const [, teil, zahl] = /^([1-9])\/([1-9])$/.exec(wahl) ?? [];
  const dateien = teil && zahl ? verteile(testdateien(), Number(zahl))[Number(teil) - 1] : undefined;
  // Ohne Dateien würde Node selbst nach Tests suchen.
  if (!dateien?.length) {
    console.error("Aufruf: node scripts/testteil.ts <Teil>/<Zahl der Teile> [Angaben für „node --test“]");
    process.exit(2);
  }
  process.exitCode = spawnSync(process.execPath, ["--test", ...angaben, ...dateien], { cwd: wurzel, stdio: "inherit" }).status ?? 1;
}
