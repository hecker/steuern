/**
 * Fragen wie „Lohnt sich …?“, „privat oder Firma?“ und „Was ist günstiger?“: Welcher Vergleich passt, und welche Angaben ändern sein Ergebnis?
 * Ein neuer Vergleich braucht hier einen Eintrag in `VERGLEICHE`. Ein Test nennt jeden, der fehlt.
 * Gibt es für eine Frage aus `OHNE_VERGLEICH` später doch einen, wandert sie nach oben.
 */
export interface Vergleichsangabe {
  text: string;
  /** Felder in der Datei, mit Punkt getrennt. Ein Test ändert sie und prüft, dass sich das Ergebnis ändert. */
  felder: readonly string[];
}

export interface Vergleich {
  /** Zugleich Name von Befehl und Werkzeug */
  thema: string;
  skill: string;
  titel: string;
  /** So fragen Menschen danach. */
  fragen: readonly string[];
  /** Was vorher stimmen muss. Sonst passt dieser Vergleich nicht. */
  passtWenn: string;
  /** Danach zuerst fragen: Diese Angaben ändern das Ergebnis am ehesten. */
  entscheidend: readonly Vergleichsangabe[];
}

const a = (text: string, ...felder: string[]): Vergleichsangabe => ({ text, felder });

export const VERGLEICHE: readonly Vergleich[] = [
  {
    thema: "ferienwohnungsvergleich", skill: "ferienwohnungsvergleich", titel: "Ferienwohnung privat, in einer GbR, einer UG oder GmbH",
    fragen: ["Lohnt sich eine Firma für die Ferienwohnung?", "Airbnb oder Ferienhaus privat oder über eine GmbH?", "Ab wann bleibt mit einer Firma für die Ferienwohnung mehr übrig?"],
    passtWenn: "Die ganze Wohnung wird kurz an Gäste vermietet. Sie wird gekauft oder gehört dir schon.",
    entscheidend: [
      a("Gehört sie dir schon, und was ist sie wert oder was kostet sie?", "kauf.kaufpreis"),
      a("Was zahlen Gäste im Jahr, und was kostet die Wohnung?", "einnahmen.gaeste", "kosten.wohnung.netto"),
      a("Wie viele Jahre bis zum Verkauf, und wie ändert sich der Wert?", "verkauf.wertentwicklung"),
      a("Dein Steuersatz auf zusätzliches Einkommen", "personen.0.steuersatz"),
      a("Was kostet die Firma im Jahr?", "gmbh.laufendeKosten"),
    ],
  },
  {
    thema: "immobilienvergleich", skill: "immobilienvergleich", titel: "Vermietete Wohnung oder Haus privat, in der Holding oder in einer eigenen GmbH",
    fragen: ["Wohnung kaufen und vermieten, privat oder über eine Firma?", "Lohnt sich eine Immobilien-GmbH?", "Haus in der Holding kaufen?"],
    passtWenn: "Die Immobilie ist noch nicht gekauft und wird auf Dauer vermietet. Nur eine Person kauft, Ehepaare zusammen gehen nicht.",
    entscheidend: [
      a("Kaufpreis und Kredit mit Zins", "kauf.kaufpreis", "kredit.betrag", "kredit.zinssatzPrivat"),
      a("Kaltmiete und Kosten im Jahr", "miete.imErstenJahr", "kosten.imErstenJahr"),
      a("Wie viele Jahre bis zum Verkauf, und wie ändert sich der Wert?", "verkauf.wertentwicklung"),
      a("Dein Steuersatz auf zusätzliches Einkommen", "privat.steuersatz"),
      a("Was kostet die Firma im Jahr?", "eigeneGmbh.laufendeKosten"),
    ],
  },
  {
    thema: "aktienvergleich", skill: "geldanlage", titel: "Aktien, ETFs und andere Fonds oder Bitcoin privat oder in der Holding",
    fragen: ["Aktien oder ETFs privat kaufen oder in der GmbH?", "Lohnt sich Bitcoin in der Holding?", "Depot privat oder in der Firma?"],
    passtWenn: "Das Geld ist privat und schon versteuert, oder es liegt schon in der Holding. Die Holding hat keine anderen Einnahmen oder Kosten.",
    entscheidend: [
      a("Wie viel Geld, und wie viele Jahre?", "anlagebetrag", "jahre"),
      a("Annahme zu Kurs und Ausschüttung", "kursentwicklung", "dividende"),
      a("Was kostet die Holding im Jahr, und gibt es sie schon?", "holding.laufendeKosten", "holding.gruendungskosten"),
      a("Freier Sparer-Pauschbetrag", "freierPauschbetrag"),
    ],
  },
  {
    thema: "auszahlungsvergleich", skill: "auszahlungsvergleich", titel: "Geld aus der eigenen GmbH oder UG privat nutzen: Gehalt, Ausschüttung, Rückzahlung oder Darlehen",
    fragen: ["Gehalt zahlen oder Gewinn ausschütten?", "Wie hole ich am günstigsten Geld aus meiner Firma?", "Darlehen von der GmbH oder Dividende?"],
    passtWenn: "Die GmbH oder UG gibt es schon, und es geht um Gewinn vor Steuern aus dem laufenden Jahr.",
    entscheidend: [
      a("Wie viel vom Gewinn ist für dich?", "betrag"),
      a("Dein Anteil an der Firma, und ob du Beschlüsse verhindern kannst", "firma.anteil"),
      a("Dein anderes Einkommen, bei gemeinsamer Erklärung zusammen", "person.zuVersteuerndesEinkommen"),
      a("Hast du der Firma Geld geliehen oder eingelegt?", "person.darlehenAnFirma", "firma.einlagekonto"),
    ],
  },
  {
    thema: "finanzierungsvergleich", skill: "geld-von-eltern", titel: "Geld von den Eltern für die eigene Holding: leihen oder schenken",
    fragen: ["Sollen meine Eltern der Holding Geld leihen oder schenken?", "Darlehen oder Schenkung von Mutter oder Vater für die GmbH?"],
    passtWenn: "Das Geld ist noch nicht geflossen, und die Holding gehört dem Kind allein.",
    entscheidend: [
      a("Wie viel gibt jeder Elternteil?", "eltern.0.betrag"),
      a("Frühere Geschenke der letzten zehn Jahre", "eltern.1.fruehere.0.wert"),
      a("Zins und Laufzeit, wenn es ein Darlehen wird", "darlehen.zinssatz", "darlehen.laufzeit"),
      a("Gewinn der Holding und Steuersätze von Eltern und Kind", "holding.gewinn", "eltern.0.steuersatz"),
    ],
  },
  {
    thema: "hausuebertragung", skill: "haus-der-eltern", titel: "Haus oder Wohnung der Eltern an das Kind oder in dessen GmbH oder UG geben, geschenkt oder verkauft",
    fragen: ["Haus der Eltern in die GmbH übertragen: Spart das Schenkungsteuer?", "Elternhaus überschreiben oder abkaufen?", "Haus mit Nießbrauch schenken oder verkaufen?"],
    passtWenn: "Das Haus ist noch nicht übertragen. Das Kind ist erwachsen, und die Firma gehört ihm allein.",
    entscheidend: [
      a("Was ist das Haus wert, und mit welchem Wert rechnet das Finanzamt?", "haus.marktwert", "haus.grundbesitzwert"),
      a("Wann und für wie viel haben die Eltern gekauft, und wie viel ist abgeschrieben?", "kauf.kosten", "kauf.abgeschrieben"),
      a("Zu welchem Preis, falls das Kind oder die Firma kauft?", "kaufpreis"),
      a("Steuersätze von Eltern und Kind", "eltern.0.steuersatz", "kind.steuersatz"),
    ],
  },
  {
    thema: "altersvorsorgedepot", skill: "geldanlage", titel: "Gefördertes Altersvorsorgedepot oder normales Depot",
    fragen: ["Lohnt sich das Altersvorsorgedepot?", "Altersvorsorge mit Zulagen oder normaler ETF-Sparplan?"],
    passtWenn: "Es geht um einen neuen Vertrag ab 2027, nicht um einen alten Riester-Vertrag.",
    entscheidend: [
      a("Alter und Beitrag im Jahr", "beitrag"),
      a("Kinder mit Kindergeld", "kinder"),
      a("Steuersatz heute und im Alter", "steuersatzHeute", "steuersatzAuszahlung"),
      a("Annahme zur Rendite, und die Kosten beider Depots", "renditeAnsparen", "kostenVorsorgedepot"),
    ],
  },
  {
    thema: "projektvergleich", skill: "neues-projekt", titel: "Neues Projekt: selbstständig, eigene UG oder GmbH, Firma unter der Holding oder in einer vorhandenen GmbH",
    fragen: ["Lohnt sich eine UG neben meinem Job?", "Neues Projekt als Einzelunternehmen oder mit einer Firma starten?", "Nebenprojekt in die Holding oder in meine GmbH?"],
    passtWenn: "Das Projekt fängt erst an, und es gehört dir allein. Nur an einer GmbH, die es schon gibt, dürfen andere beteiligt sein.",
    entscheidend: [
      a("Welcher Gewinn oder Verlust in jedem Jahr?", "projekt.gewinne.0", "projekt.gewinne.3"),
      a("Wie viel davon brauchst du privat?", "privatAnteil"),
      a("Dein anderes Einkommen, z. B. aus dem Job", "person.einkuenfte"),
      a("Was kostet die Firma im Jahr?", "eigeneFirma.laufendeKosten"),
    ],
  },
  {
    thema: "einbringung", skill: "einbringung", titel: "Laufender Betrieb wird eine GmbH oder UG: ganz einbringen, einzelne Dinge verkaufen oder neu anfangen",
    fragen: ["Was kostet es, mein Einzelunternehmen in eine GmbH umzuwandeln?", "Betrieb einbringen oder mit der GmbH neu anfangen?", "Software und Kunden an die eigene GmbH verkaufen oder übertragen?"],
    passtWenn: "Den Betrieb gibt es schon, er gehört dir allein, und es geht um den Wechsel selbst. Ob danach jedes Jahr mehr übrig bleibt, rechnet das nicht.",
    entscheidend: [
      a("Was gehört zum Betrieb, was steht dafür in den Büchern, und was ist es wirklich wert, auch Software und Kunden?", "dinge.1.wert", "dinge.0.buchwert"),
      a("Was soll einzeln in die GmbH, und zu welchem Preis?", "einzeln.uebertragungen.1.preis"),
      a("Dein Einkommen im Jahr des Wechsels", "steuer.einkommen"),
    ],
  },
  {
    thema: "verluste", skill: "verluste", titel: "Verlust mit den Vorjahren verrechnen oder auf den Rücktrag verzichten",
    fragen: ["Verlust gemacht, bekomme ich Steuern der Vorjahre zurück?", "Verlustrücktrag nutzen oder darauf verzichten?", "Verlust für später aufheben?"],
    passtWenn: "Der Verlust zählt gegen anderes Einkommen, z. B. aus einem Betrieb oder der GmbH. Verluste aus Aktien, Krypto und anderen privaten Verkäufen gehören nicht hierher.",
    entscheidend: [
      a("Wie hoch ist der Verlust?", "ruecktrag.verlust"),
      a("Einkommen und Steuer der beiden Vorjahre, aus den Bescheiden", "ruecktrag.vorjahre.0.zuVersteuern"),
      a("Welches Einkommen erwartest du in den nächsten Jahren?", "ruecktrag.erwartet.0.zuVersteuern"),
    ],
  },
  {
    thema: "darlehenskrise", skill: "darlehenskrise", titel: "Darlehen an eine GmbH oder UG in der Krise: Verzicht, Rangrücktritt oder Ausfall",
    fragen: ["Auf mein Darlehen an die GmbH verzichten oder einen Rangrücktritt erklären?", "Die Firma kann mein Darlehen nicht zurückzahlen, spart das Steuern?"],
    passtWenn: "Die GmbH oder UG kann das Geld vielleicht nicht zurückzahlen. Jede Datei zeigt einen Fall. Für Verzicht und Rangrücktritt nebeneinander braucht es zwei. Kann das Geld zu Anteilen werden, passt „wandeldarlehen“. Droht eine Insolvenz, geht rechtlicher Rat vor.",
    entscheidend: [
      a("Um welchen Betrag geht es, und was ist das Darlehen jetzt noch wert?", "betrag", "verzicht.werthaltig"),
      a("Was war es wert, als die Krise begann?", "krise.wert"),
      a("Wer hat das Geld geliehen, und wie hoch war sein höchster Anteil an der Firma?", "geldgeber.hoechsterAnteil"),
    ],
  },
];

export interface OhneVergleich {
  frage: string;
  /** Was es dazu gibt, ohne die Frage zu beantworten */
  stattdessen: string;
  themen: readonly string[];
}

/** Häufige Fragen, die das Programm nicht beantwortet. Das muss der Mensch gleich erfahren. */
export const OHNE_VERGLEICH: readonly OhneVergleich[] = [
  { frage: "Laufender Betrieb: selbstständig bleiben oder eine GmbH oder UG gründen, was lässt jedes Jahr mehr übrig?", stattdessen: "Was der Wechsel kostet, rechnet „einbringung“. „projektvergleich“ passt nur, wenn das Projekt neu ist. Sonst gibt es die laufenden Steuern als Selbstständiger, ohne die GmbH daneben.", themen: ["euer", "est"] },
  { frage: "Vermietete Wohnung, die dir schon gehört, in eine GmbH bringen?", stattdessen: "Die private Vermietung im einzelnen Jahr. Nur für eine Ferienwohnung gibt es den Vergleich auch dann, wenn sie dir schon gehört.", themen: ["anlage-v"] },
  { frage: "Selbst wohnen: mieten oder kaufen?", stattdessen: "Nebenkosten und Kreditplan eines Kaufs, ohne Vergleich mit der Miete.", themen: ["immobilienkauf"] },
  { frage: "Firmenwagen oder privates Auto, Auto leasen oder kaufen?", stattdessen: "Die Werte für einen Firmenwagen der GmbH oder UG und das Auto im eigenen Betrieb.", themen: ["firmenwagen", "euer"] },
  { frage: "Kleinunternehmer bleiben oder mit Umsatzsteuer abrechnen?", stattdessen: "Die Voranmeldung für beides, aber nicht, was mehr übrig lässt.", themen: ["ustva"] },
  { frage: "Als Ehepaar zusammen oder getrennt abgeben, welche Steuerklasse?", stattdessen: "Die gemeinsame Erklärung, ohne Vergleich mit zwei einzelnen.", themen: ["est"] },
  { frage: "Haus oder Vermögen jetzt verschenken oder später vererben?", stattdessen: "Die Steuer für eine Schenkung oder ein Erbe, je Fall eine Datei. Die Wege zu Lebzeiten für ein Haus, auch in die Firma des Kindes, rechnet „hausuebertragung“. Was später gilt, weiß niemand.", themen: ["schenkung"] },
  { frage: "Einem Start-up Geld als Wandeldarlehen oder SAFE geben oder gleich Anteile kaufen?", stattdessen: "Was Umwandlung, Verkauf und Ausfall für den Geldgeber bedeuten, privat oder als Holding, je Fall eine Datei.", themen: ["wandeldarlehen"] },
  { frage: "Firmenanteile privat oder über eine Holding verkaufen?", stattdessen: "Was bei einem Verkauf übrig bleibt, für den, dem die Anteile gehören, mit Prüfung der Sperrfrist.", themen: ["firmenverkauf"] },
  { frage: "Alten Riester-Vertrag behalten, kündigen oder umstellen?", stattdessen: "Zulagen und Abzug für das einzelne Jahr.", themen: ["anlage-av"] },
];
