import type { Tag } from "../gemeinsam/datum.ts";
import type { Cent } from "../gemeinsam/geld.ts";
import type { Prozent } from "../holding/format.ts";
import type { Bundesland } from "../immobilienkauf/format.ts";
import type { Nutzungszeit } from "../immobilienverkauf/format.ts";
import type { WertLaut } from "../schenkung/format.ts";

export const HAUSUEBERTRAGUNG_FORMAT = "steuern-hausuebertragung/1";

export const DANACH = ["vermietet", "kind-wohnt"] as const;

/** Diese Fälle fragt die Datei ab. Trifft einer zu, bricht das Programm ab. */
export const HAUS_AUSSCHLUESSE = {
  andereGesellschafter: "Die Firma gehört nicht dem Kind allein, z. B. weil ein Elternteil, ein Geschwister oder eine Holding Anteile hat",
  minderjaehrig: "Das Kind ist minderjährig",
  kredit: "Auf dem Haus liegt ein Kredit, den Kind oder Firma übernehmen sollen, oder der Kaufpreis wird gestundet, in Raten, als Rente oder Darlehen gezahlt",
  gegenleistung: "Außer dem Kaufpreis oder dem Nießbrauch ist etwas vereinbart, z. B. Pflege, ein Wohnrecht oder Geld an Geschwister",
  weitergabe: "Das Kind muss das Haus oder einen Teil davon weitergeben, oder es soll es gleich nach der Schenkung in die Firma legen",
  gemischt: "Das Haus wird zugleich verschieden genutzt, z. B. eine Wohnung selbst und eine vermietet, oder es dient auch einem Betrieb, einer Praxis oder kurzer Vermietung an Gäste",
  besonderesGrundstueck: "Es geht um ein unbebautes Grundstück, ein Erbbaurecht, einen Bauernhof oder eine Immobilie im Ausland",
  betriebsvermoegen: "Das Haus gehört zu einem Betrieb der Eltern oder wurde früher aus einem Betrieb entnommen",
  verschiedenGekauft: "Die Eltern haben ihre Teile zu verschiedenen Zeiten oder teils gekauft und teils geschenkt bekommen oder geerbt",
  besondereAbschreibung: "Für das Haus gab es andere Abschreibung als die gleichbleibende, z. B. degressiv, Denkmal oder Sonderabschreibung",
  andereVerkaeufe: "Ein Elternteil verkauft im selben Jahr noch etwas privat innerhalb der Haltefrist, z. B. Krypto oder eine andere Immobilie, oder hat daraus alte Verluste",
  grundstueckshandel: "Ein Elternteil hat mit diesem Haus mehr als drei Immobilien in fünf Jahren verkauft oder in Firmen gelegt",
  ausland: "Jemand von euch wohnt im Ausland, oder die Firma hat dort Sitz oder Leitung",
  firmaVerluste: "Die Firma hat Verluste, mehr Schulden als Vermögen, ein Geschäftsjahr, das nicht das Kalenderjahr ist, oder gehört zu einer Organschaft",
  steuerUebernommen: "Die Eltern wollen die Schenkungsteuer oder die Grunderwerbsteuer zahlen",
} as const;
export type Hausausschluss = keyof typeof HAUS_AUSSCHLUESSE;

export const HAUS_NICHT_UNTERSTUETZT: readonly string[] = [
  "Ob das Finanzamt die Schenkung beim Weg in die Firma beim Kind oder bei der Firma sieht. Gerechnet ist das Kind, die andere Rechnung steht daneben",
  "Um wie viel die Anteile an der Firma wirklich mehr wert werden. Gerechnet sind die Werte, zwischen denen es nach den Richtlinien liegt",
  "Was das Haus wert ist. Marktwert und Wert für das Finanzamt nennst du",
  "Kosten für Notar, Grundbuch, Gutachten, Beratung und die Gründung der Firma. Sie mindern auch die Schenkungsteuer etwas, das fehlt hier",
  "Woher Kind oder Firma den Kaufpreis nehmen, und Zinsen dafür",
  "Nießbrauch beim Weg in die Firma oder beim Verkauf, Nießbrauch für andere als den Schenker und befristeter Nießbrauch",
  "Das Haus zuerst dem Kind schenken und später in die Firma legen",
  "Haus in eine GbR, KG oder Stiftung",
  "Enkel, Geschwister oder Freunde als Empfänger",
  "Erbschaftsteuer, wenn die Eltern das Haus behalten und vererben",
  "Verkauf der GmbH-Anteile statt des Hauses",
  "Änderungen über die Jahre, z. B. bei Miete, Kosten, Steuersatz oder Leerstand",
  "Gekauft oder fertig gebaut vor weniger als drei Jahren. Dann gelten beim Weg in die Firma andere Werte für die Abschreibung, das Programm bricht ab",
  "Kirchensteuer",
];

export interface Hauselternteil {
  name: string;
  geburtstag: Tag;
  geschlecht: "mann" | "frau";
  /** Teil des Hauses */
  anteil: { zaehler: number; nenner: number };
  /** Steuer auf den letzten verdienten Euro mit Soli, als Annahme */
  steuersatz: Prozent;
  /** Frühere Schenkungen an dasselbe Kind, so wie sie in der Datei stehen. Geprüft und gerechnet wird wie in der Schenkungsdatei */
  fruehere: unknown;
}

export interface Hausuebertragungsdatei {
  name: string;
  uebertragungAm: Tag;
  bundesland: Bundesland;
  haus: {
    was: string;
    /** Was ein Fremder zahlen würde */
    marktwert: Cent;
    /** Wert für Schenkung- und Grunderwerbsteuer (§ 157 BewG) */
    grundbesitzwert: Cent;
    grundbesitzwertLaut: WertLaut;
    gebaeudeanteil: Prozent;
    fertig: number;
  };
  kauf: { vertragAm: Tag; kosten: Cent; abgeschrieben: Cent };
  /** Ab Übergang oder Fertigstellung, für das ganze Haus */
  nutzung: Nutzungszeit[];
  /** Ist das Haus am Tag der Übertragung als Wohnung vermietet? Folgt aus `nutzung` */
  vermietet: boolean;
  eltern: Hauselternteil[];
  kind: { name: string; steuersatz: Prozent };
  firma: { name: string; hebesatz: number; erweiterteKuerzung: boolean; laufendeKosten: Cent };
  /** Für die beiden Wege mit Verkauf */
  kaufpreis: Cent;
  danach: { nutzung: (typeof DANACH)[number]; miete: Cent; kosten: Cent };
  /** Das Kind kauft der Firma das Haus später ab */
  rueckkauf: { nachJahren: number; marktwert: Cent } | null;
}
