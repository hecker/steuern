import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const HAUPTORDNER = fileURLToPath(new URL('../../', import.meta.url))
const ORDNER = new URL('../src/content/ratgeber/', import.meta.url)
const ablage = mkdtempSync(join(tmpdir(), 'ratgeber-'))
after(() => rmSync(ablage, { recursive: true }))

const artikel = (name: string) => readFileSync(new URL(`${name}.md`, ORDNER), 'utf8').replaceAll('&shy;', '').replaceAll('&nbsp;', ' ')
// pnpm setzt INIT_CWD auf web, das Programm löst Pfade danach auf. Die Befehle im Artikel gelten für den Hauptordner.
const env = { ...process.env, INIT_CWD: HAUPTORDNER }
const steuern = (...angaben: string[]) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['packages/cli/src/main.ts', ...angaben], { cwd: HAUPTORDNER, env, encoding: 'utf8' })
  return { status, text: stdout + stderr }
}
/** Ein Beispiel aus dem Hauptordner, für einen Fall aus dem Artikel geändert */
const geaendert = (datei: string, aendere: (d: any) => void) => {
  const daten = JSON.parse(readFileSync(join(HAUPTORDNER, 'beispiel', datei), 'utf8'))
  aendere(daten)
  const pfad = join(ablage, datei)
  writeFileSync(pfad, JSON.stringify(daten))
  return pfad
}

test('Jeder Befehl mit Beispieldatei läuft so, wie er im Artikel steht', () => {
  const befehle = new Map<string, string>()
  for (const datei of readdirSync(ORDNER).filter((d) => d.endsWith('.md')))
    for (const [, befehl] of artikel(datei.slice(0, -3)).matchAll(/`pnpm steuern ([^`<]*beispiel\/[^`<]*)`/g)) befehle.set(befehl!, datei)
  assert.ok(befehle.size > 10)
  for (const [befehl, datei] of befehle) {
    const { status, text } = steuern(...befehl.split(' '))
    assert.equal(status, 0, `${datei}: ${befehl}\n${text.slice(0, 500)}`)
  }
})

test('Verlustvortrag: Zahlen zu den stillen Reserven, und negatives Eigenkapital rechnet das Programm nicht', () => {
  const text = artikel('verlustvortrag-gmbh-gesellschafterwechsel')
  // 750.000 − 50.000 = 700.000 bleiben, 900.000 + 200.000 − 700.000 = 400.000 fallen weg
  for (const zeile of ['| Wert aller Anteile | 750.000 |', '| abzüglich Eigenkapital | 50.000 |', '| **fällt weg** | **400.000** |']) assert.ok(text.includes(zeile), zeile)
  const { verluste } = JSON.parse(readFileSync(join(HAUPTORDNER, 'beispiel/beteiligungswechsel-2027.json'), 'utf8'))
  assert.deepEqual([verluste.reserven.wertAllerAnteile, verluste.reserven.eigenkapital], ['750000,00', '50000,00'])
  assert.match(steuern('beteiligungswechsel', 'beispiel/beteiligungswechsel-2027.json').text, /400\.000,00/)

  assert.match(text, /Ist das Eigenkapital negativ,\*\* reicht der Preis der Anteile nicht/)
  const negativ = steuern('beteiligungswechsel', geaendert('beteiligungswechsel-2027.json', (d) => (d.verluste.reserven.eigenkapital = '-50000,00')))
  assert.equal(negativ.status, 1)
  assert.match(negativ.text, /Bei negativem Eigenkapital reicht der Preis der Anteile nicht/)
})

test('Geschäftsführergehalt: Bei einer bestehenden GmbH ist offen, wie oft sie anmeldet, mit Antwort stimmen die Zeilen', () => {
  const datei = (rhythmus: string | null) =>
    geaendert('lohnsteuer-2027.json', (d) => {
      const [muster] = d.anmeldungen
      for (const feld of Object.keys(muster)) if (typeof muster[feld] === 'string') muster[feld] = '0,00'
      Object.assign(muster, { zeitraum: '2027-04', berichtigt: false, arbeitnehmer: 1, lohnsteuer: '480,00', gesamt: '480,00' })
      Object.assign(d, { betriebSeit: '2024-02-01', lohnSeit: '2027-04-01', lohnsteuerVorjahr: '0,00', lohnsteuerErsterVollerMonat: '480,00', rhythmusLautFinanzamt: rhythmus, anmeldungen: [muster] })
    })
  const offen = steuern('lohnsteuer', datei(null), '--zeitraum', '2027-04')
  assert.equal(offen.status, 1)
  assert.match(offen.text, /Ab dem Betrieb: einmal im Jahr\. Ab dem ersten Lohn: jeden Monat\./)

  const text = artikel('geschaeftsfuehrergehalt-eigene-gmbh')
  assert.match(text, /Hier ist offen, wie oft du anmeldest/)
  const klar = steuern('lohnsteuer', datei('monat'), '--zeitraum', '2027-04')
  assert.equal(klar.status, 0, klar.text)
  assert.match(klar.text, /bis: 10\.05\.2027/)
  const zeilen = [...text.matchAll(/^\| (\d+), Kz (\d+): .* \| ([\d,]+) \|$/gm)]
  assert.equal(zeilen.length, 4)
  for (const [, zeile, kennzahl, wert] of zeilen) assert.match(klar.text, new RegExp(`^${zeile} +${kennzahl} .* ${wert}$`, 'm'))
})

/** Alle Beträge mit Cent aus den Tabellen eines Artikels, ohne Vorzeichen */
const tabellenwerte = (text: string) => text.split('\n').filter((z) => z.startsWith('|')).flatMap((z) => z.match(/\d[\d.]*,\d\d(?!\d)/g) ?? [])

for (const [name, befehl, weitere] of [
  ['haus-verkaufen-steuer-zehn-jahre', 'immobilienverkauf beispiel/immobilienverkauf-2025.json', ['17.06.2028']],
  ['kaufnebenkosten-grunderwerbsteuer-bundesland', 'immobilienkauf beispiel/immobilienkauf-2027.json', ['220.254,89', 'zahlen bis: 01.04.2027']],
  ['immobilie-privat-oder-gmbh', 'immobilienvergleich beispiel/immobilienvergleich-2027.json', ['380.472,54', '57.573,30', '56.697,52', '191.502,13', '121.000,00']],
  ['geld-aus-gmbh-entnehmen', 'auszahlungsvergleich beispiel/auszahlungsvergleich-2027.json', ['60.000,00', '140.000,00', '10.000,00']],
  ['geld-von-eltern-fuer-holding', 'finanzierungsvergleich beispiel/finanzierungsvergleich-2027.json', ['18.000,00', '01.07.2027']],
  ['ferienwohnung-privat-oder-gmbh', 'ferienwohnungsvergleich beispiel/ferienwohnungsvergleich-2027.json', ['380.472,54', '65.006,60', '74.900', '77.100', '160.000', 'bei 9 bis 10 Jahren']],
  ['neues-projekt-selbststaendig-gmbh-oder-holding', 'projektvergleich beispiel/projektvergleich-2027.json', ['89.640,47', '55.000,00', '27.000,00', '155.100,00', '500.000,00', '10.500,00', '71 %']],
  ['aktien-etf-bitcoin-in-gmbh', 'holding beispiel/holding-depot-2026.json', ['4.753,03', '1.990,00', '99,50', '44,99']],
] as const)
  test(`${name}: Die Zahlen der Tabellen stehen so in der Ausgabe`, () => {
    const text = artikel(name)
    assert.ok(text.includes(`\`pnpm steuern ${befehl}\``))
    const { text: ausgabe } = steuern(...befehl.split(' '))
    const werte = tabellenwerte(text).filter((w) => w !== '0,00')
    assert.ok(werte.length >= 5)
    for (const wert of [...werte, ...weitere]) assert.match(ausgabe, new RegExp(`(?<![\\d.])${wert.replaceAll('.', '\\.')}`), wert)
  })

test('Ferienwohnung und neues Projekt: Die Zahlen im Text stehen so in der Ausgabe', () => {
  const bestand = steuern('ferienwohnungsvergleich', 'beispiel/ferienwohnungsvergleich-bestand-2027.json').text
  for (const wert of ['45.000,00', '27.800,00', '122.888,17', '3.370,12']) {
    assert.ok(artikel('ferienwohnung-privat-oder-gmbh').includes(`${wert} Euro`), wert)
    assert.ok(bestand.includes(`${wert} €`), wert)
  }
  for (const text of ['zwischen 0 € und 20.500 €', 'bei 1 bis 12 Jahren']) assert.ok(bestand.includes(text), text)

  // Die Grenzen im Programm gelten gegen privat. Dass keine Firma vor der GbR liegt, rechnet dieser Test nach.
  type Weg = { zahlen: { plusCent: number }; mitKuerzung: { plusCent: number } | null }
  const plus = (aendere: (d: any) => void) => {
    const { wege } = JSON.parse(steuern('ferienwohnungsvergleich', geaendert('ferienwohnungsvergleich-2027.json', aendere), '--json').text)
    const [privat, gbr, ...firmen] = wege.map((w: Weg) => Math.max(w.zahlen.plusCent, w.mitKuerzung?.plusCent ?? -Infinity))
    return { privat, gbr, firma: Math.max(...firmen) }
  }
  const gaeste = (faktor: number) => (d: any) => {
    d.einnahmen.gaeste = (40000 * faktor).toFixed(2)
    d.einnahmen.davon19 = (3000 * faktor).toFixed(2)
    d.kosten.gaeste = { netto: (8000 * faktor).toFixed(2), umsatzsteuer: (1520 * faktor).toFixed(2) }
  }
  for (const faktor of [0.5, 1, 2, 3, 4]) {
    const { gbr, firma } = plus(gaeste(faktor))
    assert.ok(gbr > firma, `${faktor}: GbR ${gbr}, Firma ${firma}`)
  }
  for (const jahre of [1, 2, 9, 10, 11]) {
    const { gbr, firma } = plus((d) => Object.assign(d, { jahre, verkauf: { ...d.verkauf, vertrag: `${2026 + jahre}-11-15` } }))
    assert.equal(firma > gbr, jahre === 1, `${jahre} Jahre`)
  }
  const beide = plus((d) => d.personen.forEach((p: any) => (p.anteile.privat = '50')))
  assert.equal(beide.privat, 21535516)
  assert.ok(beide.privat > beide.gbr && beide.privat > beide.firma)

  assert.ok(artikel('neues-projekt-selbststaendig-gmbh-oder-holding').includes('6.329,00 Euro'))
  const { wege } = JSON.parse(steuern('projektvergleich', 'beispiel/projektvergleich-2027.json', '--json').text)
  assert.equal(wege[0].jahre[0].privateSteuerCent, -632900)
})

test('Kaufnebenkosten: Satz und Steuer je Bundesland wie im Programm, mit der Quelle aus dem Wissen', () => {
  const { quellen, werte } = JSON.parse(readFileSync(join(HAUPTORDNER, 'packages/rechenkern/wissen/2027/immobilienkauf.json'), 'utf8'))
  const zeilen = new Map([...artikel('kaufnebenkosten-grunderwerbsteuer-bundesland').matchAll(/^\| ([^|]+) \| \[([\d,]+) %\]\((\S+)\) \| ([\d.]+) \|$/gm)].map(([, land, ...rest]) => [land, rest]))
  const laender = Object.keys(werte).filter((w) => /^grunderwerbsteuer[A-Z]{2}$/.test(w))
  assert.equal(laender.length, 16)
  assert.equal(zeilen.size, 16)
  for (const schluessel of laender) {
    const { wert, text, quelle } = werte[schluessel]
    const land = text.match(/^Grunderwerbsteuer (.+), gilt/)[1]
    assert.deepEqual(zeilen.get(land), [String(wert).replace('.', ','), quellen[quelle].url, (wert * 2000).toLocaleString('de-DE')], land)
  }
  const bayern = steuern('immobilienkauf', geaendert('immobilienkauf-2027.json', (d) => (d.bundesland = 'BY')))
  assert.match(bayern.text, /Grunderwerbsteuer Bayern, 3,5 % +7\.000,00 €/)
})

test('Umsatzsteuerverprobung: Mit der vergessenen Rechnung nennt das Programm genau diese Buchung', () => {
  const datei = geaendert('gmbh-2026.json', (d) => {
    const quartal = d.umsatzsteuerjahr.voranmeldungen['2026-Q2']
    quartal.betrag = '6498,00'
    quartal.kennzahlen['66'] = '4902,00'
  })
  const { text: ausgabe } = steuern('buecher', datei, '--angaben', 'beispiel/gmbh-abschluss-2026.json', '--zeige', 'umsatzsteuer')
  for (const wert of tabellenwerte(artikel('umsatzsteuerverprobung'))) assert.ok(ausgabe.includes(`${wert} €`), wert)
  assert.match(ausgabe, /Voranmeldung 2\. Quartal 2026: PASST NICHT/)
  assert.match(ausgabe, /a09 \(Jahresabschluss 2025\)/)
  const passt = steuern('buecher', 'beispiel/gmbh-2026.json', '--angaben', 'beispiel/gmbh-abschluss-2026.json', '--zeige', 'umsatzsteuer')
  assert.equal(passt.text.match(/^Voranmeldung \d\. Quartal 2026: passt$/gm)?.length, 4)
})

test('Hausverkauf: Leerstand nach dem Auszug schadet, wenn nicht immer und nicht über drei Kalenderjahre selbst bewohnt', () => {
  assert.match(artikel('haus-verkaufen-steuer-zehn-jahre'), /schadet der Leerstand nur dann nicht, wenn du im Jahr des Auszugs und in den zwei Jahren davor dort gewohnt hast/)
  const verkauf = (einzug: string) =>
    steuern('immobilienverkauf', geaendert('immobilienverkauf-2025.json', (d) => {
      const teil = d.objekte[0].teile[1]
      teil.nutzung = [teil.nutzung[0], { ab: einzug, art: 'eigen' }, { ab: '2024-02-01', art: 'leer-nach-auszug' }]
    })).text
  assert.match(verkauf('2023-12-01'), /Zu versteuern: 85\.200,00 €/)
  assert.match(verkauf('2022-12-01'), /Verkauf am 20\.05\.2025: steuerfrei/)
})
