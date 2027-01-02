import { getCollection } from 'astro:content'
import { config } from '../config'
import { lagen, LAGEN, MINDESTENS } from './lagen'

/** Feste Seiten mit dem Tag der letzten inhaltlichen Änderung. Daraus entstehen Sitemap und llms.txt. */
export const feste = {
  start: {
    pfad: '/',
    name: 'Startseite',
    titel: `Steuern selbst machen, als Selbstständiger oder kleine Firma | ${config.name}`,
    beschreibung:
      'Ein Werkzeug für Selbstständige, UG und GmbH: Eine KI liest deine Belege, feste Regeln rechnen, du gibst in ELSTER ab. Für Voranmeldung, EÜR und kleine Holding.',
    geaendert: '2027-01-02',
  },
  en: {
    pfad: '/en',
    name: 'In English',
    titel: `Do your German taxes yourself, with your AI agent | ${config.name}`,
    beschreibung:
      'Prepare your German taxes in English: VAT return, EÜR, income tax, annual accounts of a small GmbH or UG. You check the numbers and file them in ELSTER.',
    geaendert: '2027-01-02',
  },
  ratgeber: {
    pfad: '/ratgeber',
    name: 'Ratgeber',
    titel: `Ratgeber: Steuern selbst machen, Schritt für Schritt | ${config.name}`,
    beschreibung:
      'Anleitungen für Selbstständige, GmbH und Privatleute: Umsatzsteuer, EÜR, Holding, Ferienwohnung, Bitcoin, Erbfall. Mit Beispielrechnung und amtlichen Quellen.',
    geaendert: '2027-01-02',
  },
  vorlagen: {
    pfad: '/vorlagen',
    name: 'Vorlagen',
    titel: `Kostenlose Vorlagen für Rechnung, Beleg, Beschluss | ${config.name}`,
    beschreibung:
      'Kostenlose Vorlagen für Selbstständige, UG und GmbH: Rechnung, Korrektur, Eigenbeleg, Bewirtung und mehr. Word, Excel, Markdown, mit amtlichen Quellen.',
    geaendert: '2026-12-31',
  },
  fristen: {
    pfad: '/fristen',
    name: 'Steuerfristen 2027',
    titel: `Steuerfristen 2027 für Selbstständige, UG und GmbH | ${config.name}`,
    beschreibung:
      'Wichtige Steuertermine 2027: Umsatzsteuer-Voranmeldung, Vorauszahlungen, Steuererklärungen für 2026 und Offenlegung. Mit Wochenenden, Feiertagen und amtlichen Quellen.',
    geaendert: '2026-12-31',
  },
  warum: {
    pfad: '/warum',
    name: `Warum ${config.name}`,
    titel: `Warum ${config.name}: die Idee vom Bierdeckel`,
    beschreibung:
      `2003 sollte ein Bierdeckel reichen, um die eigene Steuer auszurechnen. Das Steuerrecht ist kompliziert geblieben. ${config.name} macht das Erledigen einfacher.`,
    geaendert: '2027-01-01',
  },
  design: {
    pfad: '/design',
    name: 'Gestaltung',
    titel: `Gestaltung von ${config.name}: Zeichen, Farben, Schrift`,
    beschreibung:
      'Zeichen und Schriftzug zum Herunterladen, Farben für hell und dunkel, Schrift, Abstände und Bausteine. Für KI-Agenten steht alles in einer Datei.',
    geaendert: '2027-01-02',
  },
} as const

export const ratgeber = async () => (await getCollection('ratgeber')).sort((a, b) => a.data.reihe - b.data.reihe)

/** Die Ratgeber je Lebenslage. `zuerst` sind die, deren erste Lage es ist, auf der eigenen Seite folgen die übrigen. `pfad` fehlt, solange es für eine eigene Seite zu wenige sind. */
export async function gruppen() {
  const artikel = await ratgeber()
  return LAGEN.map((lage) => {
    const zuerst = artikel.filter(({ data }) => data.lage[0] === lage)
    const alle = [...zuerst, ...artikel.filter(({ data }) => data.lage.slice(1).includes(lage))]
    return {
      lage,
      ...lagen[lage],
      alle,
      zuerst,
      pfad: alle.length >= MINDESTENS ? `/ratgeber/${lage}` : undefined,
    }
  }).filter(({ alle }) => alle.length > 0)
}

/** Übersichten ändern sich mit ihren Artikeln. */
export const zuletzt = (...tage: string[]) => tage.sort().at(-1)!

export const adresse = (pfad: string) => new URL(pfad, import.meta.env.SITE).href

/* Strukturierte Daten. Nur Angaben, die auch sichtbar auf der Seite stehen. */

const personId = adresse('/warum#autor')

export const autor = { '@type': 'Person', '@id': personId, name: config.kontakt.name, url: personId } as const

export const website = {
  '@type': 'WebSite',
  '@id': adresse('/#website'),
  name: config.name,
  url: adresse('/'),
  inLanguage: 'de',
  publisher: autor,
} as const

/** Das Programm selbst. Es ist deutsch, auch wenn eine Seite es auf Englisch beschreibt. */
export const programm = {
  '@type': 'SoftwareApplication',
  '@id': adresse('/#programm'),
  name: config.name,
  url: adresse('/'),
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'macOS, Windows, Linux',
  inLanguage: 'de',
  author: autor,
  license: `${config.githubUrl}/blob/main/LICENSE.md`,
  downloadUrl: config.githubUrl,
} as const

/** Nur für Unterseiten: dieselbe Ebene darüber wie im sichtbaren Rückweg, dann die Seite selbst. */
export const brotkrumen = (...stufen: { name: string; pfad: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: stufen.map(({ name, pfad }, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: adresse(pfad),
  })),
})
