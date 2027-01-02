/** Lebenslagen, nach denen die Ratgeber geordnet sind. Reihenfolge wie in der Übersicht. */
export const LAGEN = ['selbststaendig', 'gmbh-holding', 'familie-erbe', 'immobilien', 'geldanlage', 'finanzamt'] as const
export type Lage = (typeof LAGEN)[number]

/** Eine eigene Seite gibt es erst ab so vielen Ratgebern. Vorher stehen sie nur in der Übersicht. */
export const MINDESTENS = 3

export const lagen: Record<Lage, { name: string; titel: string; suchtitel: string; beschreibung: string; text: string }> = {
  selbststaendig: {
    name: 'Selbstständig',
    titel: 'Steuern für Selbstständige',
    suchtitel: 'Steuern für Selbstständige: Anleitungen mit Beispiel',
    beschreibung:
      'Voranmeldung, EÜR, Belege, Kosten vor dem Start und die Frage nach der GmbH: Anleitungen für Freiberufler und Gewerbe, mit Beispielrechnung und amtlichen Quellen.',
    text: 'Zwei Aufgaben kommen regelmäßig: die Umsatzsteuer während des Jahres und der Gewinn danach. Fang mit der Voranmeldung an, sie hat die engste Frist. Als Kleinunternehmer fällt sie normalerweise weg, dann reicht der Einstieg mit der EÜR.',
  },
  'gmbh-holding': {
    name: 'GmbH und Holding',
    titel: 'Steuern für GmbH, UG und Holding',
    suchtitel: 'Steuern für GmbH, UG und Holding: Anleitungen',
    beschreibung:
      'Jahresabschluss, Offenlegung, Ausschüttung, Darlehen, Einbringung und Auflösung: Anleitungen für kleine GmbH, UG und Holding, mit amtlichen Quellen.',
    text: 'Eine GmbH oder UG braucht jedes Jahr einen Jahresabschluss mit Bilanz und muss ihn offenlegen oder hinterlegen. Fließt Geld zwischen der Firma, deiner Holding und dir, hat das eigene Steuerfolgen. Lies dazu den passenden Ratgeber, bevor du überweist oder unterschreibst.',
  },
  'familie-erbe': {
    name: 'Familie und Erbe',
    titel: 'Steuern in der Familie und beim Erben',
    suchtitel: 'Steuern bei Familie, Schenkung und Erbe',
    beschreibung:
      'Schenken, erben und Geld in der Familie: Anleitungen zu Freibeträgen, Anzeigen beim Finanzamt und Fristen, mit Beispielen und amtlichen Quellen.',
    text: 'Ob Steuer anfällt, hängt davon ab, wie viel das Geschenk oder Erbe wert ist, wie ihr verwandt seid und was in den zehn Jahren davor schon verschenkt wurde. Eine Anzeige beim Finanzamt kann auch nötig sein, wenn nichts zu zahlen ist.',
  },
  immobilien: {
    name: 'Immobilien',
    titel: 'Immobilien vermieten, überschreiben und erben',
    suchtitel: 'Steuern bei Immobilien: vermieten, schenken, erben',
    beschreibung:
      'Wohnung, Haus oder Ferienwohnung vermieten, überschreiben, erben: Anleitungen zu Anlage V, Nießbrauch und Firma, mit Beispielen und amtlichen Quellen.',
    text: 'Vermietest du, versteuerst du, was nach den Kosten von der Miete übrig bleibt. Überschreibst oder erbst du ein Haus, geht es um Schenkung- und Erbschaftsteuer. Dort zählen der Wert, die Freibeträge und ob jemand selbst darin wohnt.',
  },
  geldanlage: {
    name: 'Geldanlage',
    titel: 'Steuern bei der Geldanlage',
    suchtitel: 'Steuern bei Geldanlage, Aktien und Beteiligungen',
    beschreibung:
      'Aktien, Krypto, Beteiligungen und Altersvorsorge: Anleitungen, was du versteuerst und was die Bank nicht übernimmt, mit amtlichen Quellen.',
    text: 'Bei einem Depot in Deutschland behält meist die Bank die Steuer ein. Bei Krypto, einem Depot im Ausland oder dem Verkauf einer Beteiligung musst du dich selbst darum kümmern. Schüttet eine GmbH Gewinn an dich aus, behält sie die Steuer ein.',
  },
  finanzamt: {
    name: 'Ärger mit dem Finanzamt',
    titel: 'Ärger mit dem Finanzamt',
    suchtitel: 'Ärger mit dem Finanzamt: Bescheid, Frist, Einspruch',
    beschreibung:
      'Geschätzter Bescheid, verpasste Frist, Zuschlag oder Nachfrage: Was du jetzt tun musst und bis wann, Schritt für Schritt mit amtlichen Quellen.',
    text: 'Schau zuerst auf das Datum des Bescheids, denn für den Einspruch hast du nur einen Monat. Ein Einspruch allein stoppt die Zahlung nicht.',
  },
}
