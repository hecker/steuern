/** Macht aus den Dateien im Ordner das, was die Seiten zeigen. Alle Zahlen kommen aus dem Rechenkern. */
import {
  type Buchhaltung, type Buchung, type Euer, type Holdingabschluss, type Schaetzung, type Schenkungsergebnis, type Tauschergebnis, type OffeneZahlung, SteuernFehler, type Tag, type Verlauf, type Zeitraumstand,
  ANTEILSTAUSCH_FORMAT, FORMAT as BUCHUNGEN, FRAGENDATEI, HOLDING_FORMAT, SCHENKUNG_FORMAT, fragenBetreffen, leseFragen, trenneSchaetzungen,
  berechneAnteilstausch, berechneEuer, berechneHolding, berechneSchenkung, fristSteuererklaerungen, leseBuchhaltung, leseHolding, monatsverlauf, offeneZahlungen, unterstuetzteJahre, voranmeldungsstaende,
} from "@steuern/rechenkern";
import { type Belegfund, type Inhalt, Lesefehler, MAX_BYTES, belegsuche, dateistand, durchsuche, genannteBelege, istBelegdatei, liesBytes, liesText } from "@steuern/umgebung";

export type { Belegfund };

export interface Frage {
  text: string;
  /** Datei, in der sie steht */
  quelle: string;
}

interface Basis {
  pfad: string;
  geaendert: Date | null;
  /** Dateien im selben Ordner oder darunter, die wie ein Beleg aussehen und in keiner Buchung stehen */
  ungebucht: string[];
}

export interface Betrieb extends Basis {
  art: "betrieb";
  jahr: number;
  firma: string;
  buchhaltung: Buchhaltung;
  nachId: ReadonlyMap<string, Buchung>;
  hinweise: string[];
  /** Steht auch in den Hinweisen, gehört aber auf jede Übersicht */
  klaeren: string[];
  voranmeldungen: Zeitraumstand[];
  /** Zeitraum ohne gebuchte Zahlung, für den sie in einer anderen Datei derselben Firma steht */
  zahlungAnderswo: Map<string, string>;
  euer: Euer | null;
  euerFehler: readonly string[];
  verlauf: Verlauf | null;
  /** null, wenn die Frist für dieses Jahr noch nicht hinterlegt ist */
  fristErklaerungen: Tag | null;
  offeneZahlungen: OffeneZahlung[];
  belege: ReadonlyMap<string, Belegfund>;
  fragen: Frage[];
  /** Geschätzte Zahlen in der Datei. Alles, was aus ihr gerechnet ist, ist damit vorläufig */
  schaetzungen: readonly Schaetzung[];
}

export interface Holding extends Basis {
  art: "holding";
  jahr: number;
  firma: string;
  abschluss: Holdingabschluss;
  fragen: Frage[];
  /** Geschätzte Zahlen in der Datei. Alles, was aus ihr gerechnet ist, ist damit vorläufig */
  schaetzungen: readonly Schaetzung[];
}

/** Eingebrachte GmbH-Anteile mit Sperrfrist. Das Jahr ist das der Einbringung, die Fristen laufen weiter. */
export interface Tausch extends Basis {
  art: "anteilstausch";
  jahr: number;
  firma: string;
  ergebnis: Tauschergebnis;
  fragen: Frage[];
  /** Geschätzte Zahlen in der Datei. Alles, was aus ihr gerechnet ist, ist damit vorläufig */
  schaetzungen: readonly Schaetzung[];
}

/** Eine Schenkung oder ein Erbfall. `firma` nennt, wer von wem bekommt. */
export interface Schenkung extends Basis {
  art: "schenkung";
  jahr: number;
  firma: string;
  ergebnis: Schenkungsergebnis;
  fragen: Frage[];
  /** Geschätzte Zahlen in der Datei. Alles, was aus ihr gerechnet ist, ist damit vorläufig */
  schaetzungen: readonly Schaetzung[];
}

export interface Kaputt extends Basis {
  art: "kaputt";
  /** Die Datei ist vielleicht in Ordnung, aber für dieses Jahr gibt es noch keine Regeln */
  jahrFehlt: number | null;
  fehler: readonly string[];
  /** Zeilen, in denen die genannten Buchungen stehen, je Meldung. null, wenn es keine eindeutige gibt */
  zeilen: readonly (number | null)[];
  /** Holdingdatei, in der nur die Werte zum 31.12. fehlen: Ein Zwischenstand geht trotzdem. */
  laufend: { jahr: number; firma: string } | null;
  /** Kann die Buchungsdatei einer GmbH oder UG sein. `jahr` null: nicht zu erkennen */
  vielleichtBuchungen: { jahr: number | null } | null;
}

/** Ergänzt die Buchungsdatei einer GmbH oder UG */
export interface Abschlussdatei {
  pfad: string;
  /** null: fehlt oder ist nicht zu erkennen */
  jahr: number | null;
}

export type Datei = Betrieb | Holding | Tausch | Schenkung | Kaputt;

export interface Bestand {
  heute: Tag;
  /** Voller Pfad des Ordners */
  wurzel: string;
  dateien: Datei[];
  /** Aktendateien. Aus ihnen kommt die Seite mit allen Fristen. */
  akten: string[];
  abschlussdateien: Abschlussdatei[];
  /** JSON-Dateien, die ein anderes Format haben */
  andere: string[];
  /** Davon die, die sich nicht lesen lassen und eine Buchungs- oder Abschlussdatei sein könnten */
  unlesbar: string[];
  /** Davon die, in denen „format“ fehlt oder vertippt ist, die aber Felder einer Buchungs- oder Abschlussdatei enthalten */
  ohneFormat: string[];
  /** Offene Fragen, die zu keiner lesbaren Datei gehören */
  fragenOhneDatei: Frage[];
  /** Vielleicht vergessene Belege, die neben den Ordnern der Dateien liegen */
  ungebucht: string[];
  inhalt: Inhalt;
  /** Sucht einen genannten Beleg, zuerst im Ordner `nahe` */
  sucheBeleg: (beleg: string | null, nahe: string) => Belegfund;
}

const FORMATE = { betrieb: BUCHUNGEN, holding: HOLDING_FORMAT, anteilstausch: ANTEILSTAUSCH_FORMAT, schenkung: SCHENKUNG_FORMAT } as const;
const UNSER_NAME = /^(buchungen|holding|anteilstausch)/i;
/** Akten haben eine eigene Seite. Die anderen ergänzen nur die Buchungsdatei, gehören zu einem Befehl ohne Seite in der App oder zum Kontoabgleich. */
const KEINE_BUECHER = /^(kontoangaben|kontoauszug|datevangaben|datevzuordnung|stripe-rechnungen|steuern-(akte|vermietung|vermietungen|krypto|aktienvergleich|immobilienvergleich|ferienwohnungsvergleich|projektvergleich|hausuebertragung|altersvorsorgedepot|einkommensteuer|bescheid|anlage-n|anlage-r|anlage-av|anlage-kap|schenkung|erbfall|gewerbesteuer|vorauszahlungen|auskunft|anmeldung|aufgabe|liquidation|firmenverkauf|beteiligungswechsel|verluste|lohn|lohnsteuer|offenlegung|ausschuettung|darlehen|darlehenskrise|wandeldarlehen|verspaetet|eignung|vorjahr|pruefung|stand|belege|wegzug|feststellung|ausland|auszahlungsvergleich|finanzierungsvergleich|immobilienkauf|immobilienverkauf|zugewinn|einbringung))\//;
export const ordnerVon = (pfad: string): string => pfad.slice(0, pfad.lastIndexOf("/") + 1);
const nameVon = (pfad: string): string => pfad.slice(pfad.lastIndexOf("/") + 1);

type Gerechnet = Omit<Betrieb, "belege" | "zahlungAnderswo" | "fragen" | "ungebucht"> | Omit<Holding, "fragen" | "ungebucht"> | Omit<Tausch, "fragen" | "ungebucht"> | Omit<Schenkung, "fragen" | "ungebucht"> | Omit<Kaputt, "ungebucht"> | (Abschlussdatei & { art: "abschlussdatei" }) | { art: "unlesbar" } | { art: "ohne-format" };

interface Geladen {
  datei: Gerechnet;
  /** Belege, die in der Datei stehen, auch wenn sie sich nicht auswerten lässt */
  genannt: readonly string[];
}

/** „Buchung „a01“: …“ steht in der Zeile mit "id": "a01". Kommt die Kennung mehrfach vor, ist die Zeile nicht eindeutig. */
function zeilenZu(text: string, meldungen: readonly string[]): (number | null)[] {
  const ids = meldungen.map((m) => /^Buchung „([^“]+)“/.exec(m)?.[1]);
  const zeilen = new Map<string, number | null>();
  if (ids.some((id) => id !== undefined)) {
    text.split("\n").forEach((zeile, i) => {
      for (const [, wert = '""'] of zeile.matchAll(/"id"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) zeilen.set(wert, zeilen.has(wert) ? null : i + 1);
    });
  }
  return ids.map((id) => (id === undefined ? null : (zeilen.get(id) ?? null)));
}

function lade(wurzel: string, pfad: string, heute: Tag): Geladen | "akte" | null {
  let geaendert: Date | null = null;
  let text = "";
  const kaputt = (fehler: readonly string[], jahrFehlt: number | null = null, inhalt: string | null = text): Geladen =>
    ({ genannt: genannteBelege(text), datei: { art: "kaputt", pfad, geaendert, jahrFehlt, fehler, zeilen: zeilenZu(text, fehler), laufend: null, vielleichtBuchungen: vielleichtBuchungen(inhalt) } });
  try {
    const gelesen = liesText(wurzel, pfad);
    geaendert = gelesen.geaendert;
    text = gelesen.text;
    const { format, jahr } = kopfVon(gelesen.text);
    if (format === null && !UNSER_NAME.test(nameVon(pfad))) return vielleichtUnsere(text) ? { genannt: [], datei: { art: "ohne-format" } } : null;
    if (format?.startsWith("steuern-akte/")) return "akte";
    // Eine Schenkung gehört nicht zu den Büchern, hat aber eine eigene Seite.
    if (format !== null && KEINE_BUECHER.test(format) && !format.startsWith("steuern-schenkung/")) return null;
    const { text: inhalt, schaetzungen } = trenneSchaetzungen(gelesen.text);
    if (format?.startsWith("steuern-anteilstausch/")) {
      const ergebnis = berechneAnteilstausch(inhalt, heute);
      return { genannt: genannteBelege(text), datei: { art: "anteilstausch", pfad, geaendert, jahr: Number(ergebnis.uebergang.slice(0, 4)), firma: ergebnis.gesellschaft, ergebnis, schaetzungen } };
    }
    if (format?.startsWith("steuern-schenkung/")) {
      const ergebnis = berechneSchenkung(inhalt, heute);
      return { genannt: genannteBelege(text), datei: { art: "schenkung", pfad, geaendert, jahr: Number(ergebnis.am.slice(0, 4)), firma: `${ergebnis.art === "schenkung" ? "Schenkung" : "Erbschaft"} von ${ergebnis.von} an ${ergebnis.an}`, ergebnis, schaetzungen } };
    }
    if (format?.startsWith("steuern-abschluss/")) return { genannt: genannteBelege(text), datei: { art: "abschlussdatei", pfad, jahr } };
    const jahre = unterstuetzteJahre(format?.startsWith("steuern-holding/") ? "jahresabschluss" : "umsatzsteuer");
    if (jahr !== null && !jahre.includes(jahr)) {
      return kaputt([`Für ${jahr} gibt es hier noch keine Steuerregeln. Vorhanden: ${jahre.join(", ")}.`], jahr);
    }
    if (format?.startsWith("steuern-holding/")) {
      const voll = versuche(() => berechneHolding(leseHolding(inhalt)));
      if (!voll.wert) {
        const { datei, genannt } = kaputt(voll.fehler);
        const teil = versuche(() => leseHolding(inhalt, { laufend: true })).wert;
        return { genannt, datei: { ...datei, laufend: teil && teil.gruendung === null ? { jahr: teil.jahr, firma: teil.gesellschaft.name } : null } as Gerechnet };
      }
      const abschluss = voll.wert;
      return { genannt: genannteBelege(text), datei: { art: "holding", pfad, geaendert, jahr: abschluss.jahr, firma: abschluss.firma, abschluss, schaetzungen } };
    }
    const { buchhaltung, hinweise, klaeren } = leseBuchhaltung(inhalt);
    const euer = versuche(() => berechneEuer(buchhaltung));
    // Die Voranmeldung gibt es für ein neues Jahr früher als EÜR und Erklärungen.
    const mitFristen = unterstuetzteJahre("fristen").includes(buchhaltung.jahr);
    return {
      genannt: buchhaltung.buchungen.flatMap((b) => b.beleg ?? []),
      datei: {
        art: "betrieb", pfad, geaendert, jahr: buchhaltung.jahr, firma: buchhaltung.firma.name, buchhaltung, hinweise, klaeren, schaetzungen,
        nachId: new Map(buchhaltung.buchungen.map((b) => [b.id, b])),
        voranmeldungen: voranmeldungsstaende(buchhaltung, heute),
        euer: euer.wert, euerFehler: euer.fehler,
        verlauf: euer.wert && monatsverlauf(buchhaltung, euer.wert),
        fristErklaerungen: mitFristen ? fristSteuererklaerungen(buchhaltung.jahr) : null,
        offeneZahlungen: offeneZahlungen(buchhaltung),
      },
    };
  } catch (fehler) {
    if (fehler instanceof SteuernFehler) return kaputt(fehler.meldungen);
    if (fehler instanceof Lesefehler) {
      const inhalt = rohtext(wurzel, pfad);
      if (UNSER_NAME.test(nameVon(pfad))) return kaputt([fehler.message], null, inhalt);
      return inhalt === null || vielleichtUnsere(inhalt) ? { genannt: [], datei: { art: "unlesbar" } } : null;
    }
    return kaputt(["Beim Rechnen ist ein unerwarteter Fehler aufgetreten. Es gibt kein Ergebnis."]);
  }
}

/** Gerechnetes je Ordner, damit nicht jede Seite alles neu rechnet. Gilt nur, solange Datei und Tag gleich bleiben. */
const speicher = new Map<string, Map<string, { stand: string; geladen: Geladen | "akte" | null }>>();

function ladeAlle(wurzel: string, pfade: readonly string[], heute: Tag): Map<string, Geladen | "akte" | null> {
  const bisher = speicher.get(wurzel);
  const neu = new Map(pfade.flatMap((pfad) => {
    // Der Stand wird vor dem Lesen bestimmt: Ändert sich die Datei dazwischen, liest die nächste Seite neu.
    const s = dateistand(wurzel, pfad);
    const stand = `${heute} ${s}`;
    const alt = bisher?.get(pfad);
    return [[pfad, s !== null && alt?.stand === stand ? alt : { stand, geladen: lade(wurzel, pfad, heute) }] as const];
  }));
  speicher.set(wurzel, neu);
  return new Map([...neu].map(([pfad, { geladen }]) => [pfad, geladen]));
}

/** format null: nicht unsere Datei. Ist das JSON ungültig, entscheidet, ob unser Format darin steht. Den Fehler meldet dann der Rechenkern. */
function kopfVon(text: string): { format: string | null; jahr: number | null } {
  try {
    const daten: unknown = JSON.parse(text);
    if (typeof daten !== "object" || daten === null) return { format: null, jahr: null };
    const { format, jahr } = daten as Record<string, unknown>;
    if (typeof format !== "string" || !format.startsWith("steuern-")) return { format: null, jahr: null };
    return { format, jahr: Number.isInteger(jahr) ? (jahr as number) : null };
  } catch {
    if (formatfeld(text)?.startsWith("steuern-akte/")) return { format: "steuern-akte/", jahr: null };
    if (/"steuern-abschluss\//.test(text)) return { format: "steuern-abschluss/?", jahr: null };
    return { format: /"steuern-(buchungen|holding|anteilstausch|schenkung)\//.test(text) ? "steuern-?" : null, jahr: null };
  }
}

const FELDER = ["buchungen", "rechtsform", "steuerfall", "umsatzsteuerangaben", "umsatzsteuerjahr", "zusammenfassendeMeldung", "hebesatz", "geldkonten", "vorraete", "sozialabgaben", "abgrenzungen", "rueckstellungen"];

/**
 * Nur das Feld „format“ zählt, denn derselbe Text kann auch ein Beleg sein, z. B. „steuern-bescheid/2026.pdf“.
 * Bei kaputtem JSON gilt es nur als erstes Feld der Datei. Sonst null, und die Datei zählt im Zweifel mit.
 */
function formatfeld(text: string): string | null {
  try {
    const format = (JSON.parse(text) as { format?: unknown } | null)?.format;
    return typeof format === "string" ? format : null;
  } catch {
    return /^\s*\{\s*"format"\s*:\s*"([^"\n]*)"/.exec(text)?.[1] ?? null;
  }
}

/** Könnte das eine Buchungs- oder Abschlussdatei sein? Zählt Felder im Text, damit es auch bei kaputtem JSON gilt. */
function vielleichtUnsere(text: string): boolean {
  if (KEINE_BUECHER.test(formatfeld(text) ?? "")) return false;
  const hat = (feld: string): boolean => new RegExp(`(?<![\\p{L}\\d_])${feld}["'“”]?\\s*:`, "u").test(text);
  return /"(steu[\w-]*|[\w-]*(buchung|abschluss)[\w-]*)\/\d*"/i.test(text) || FELDER.some(hat) || (hat("jahr") && hat("firma"));
}

/** Text einer Datei, die nicht als UTF-8 gespeichert ist. Umlaute stimmen nicht, Feldnamen schon, auch bei UTF-16. null: nicht zu öffnen */
function rohtext(wurzel: string, pfad: string): string | null {
  try {
    return liesBytes(wurzel, pfad, MAX_BYTES).bytes.toString("latin1").replaceAll("\0", "");
  } catch {
    return null;
  }
}

/** Im Zweifel ja: Nur wenn die Datei klar etwas anderes ist, zählt sie nicht. null als Text: Der Inhalt ist nicht bekannt. */
function vielleichtBuchungen(text: string | null): Kaputt["vielleichtBuchungen"] {
  if (text === null) return { jahr: null };
  if (!vielleichtUnsere(text)) return null;
  if (/^steuern-(holding|anteilstausch|schenkung)\//.test(formatfeld(text) ?? "")) return null;
  try {
    const { jahr, firma } = (JSON.parse(text) ?? {}) as { jahr?: unknown; firma?: { rechtsform?: unknown } | null };
    const rechtsform = firma?.rechtsform;
    if (rechtsform === "einzelunternehmen" || rechtsform === "freiberufler" || rechtsform === "vermieter") return null;
    return { jahr: Number.isInteger(jahr) ? (jahr as number) : null };
  } catch {
    return { jahr: null };
  }
}

function versuche<T>(rechne: () => T): { wert: T | null; fehler: readonly string[] } {
  try {
    return { wert: rechne(), fehler: [] };
  } catch (fehler) {
    if (fehler instanceof SteuernFehler) return { wert: null, fehler: fehler.meldungen };
    throw fehler;
  }
}

export function ladeBestand(wurzel: string, heute: Tag): Bestand {
  const inhalt = durchsuche(wurzel);
  const suche = belegsuche(wurzel, inhalt);
  const dateien: Datei[] = [];
  const akten: string[] = [];
  const andere: string[] = [];
  const unlesbar: string[] = [];
  const ohneFormat: string[] = [];
  const abschlussdateien: Abschlussdatei[] = [];
  const benutzt = new Set<string>();
  for (const [pfad, geladen] of ladeAlle(wurzel, inhalt.dateien.filter((d) => d.toLowerCase().endsWith(".json")), heute)) {
    if (!geladen || geladen === "akte") {
      (geladen ? akten : andere).push(pfad);
      continue;
    }
    const { datei, genannt } = geladen;
    if (datei.art === "unlesbar" || datei.art === "ohne-format") {
      andere.push(pfad);
      if (datei.art === "unlesbar") unlesbar.push(pfad);
      else ohneFormat.push(pfad);
      continue;
    }
    const nahe = ordnerVon(pfad);
    for (const name of genannt) for (const p of suche(name, nahe).pfade) benutzt.add(p);
    if (datei.art === "abschlussdatei") abschlussdateien.push({ pfad, jahr: datei.jahr });
    else if (datei.art === "kaputt") dateien.push({ ...datei, ungebucht: [] });
    else if (datei.art === "holding" || datei.art === "anteilstausch" || datei.art === "schenkung") dateien.push({ ...datei, ungebucht: [], fragen: [] });
    else {
      const belege = new Map(datei.buchhaltung.buchungen.flatMap((b) => (b.beleg !== null || b.art === "einnahme" || b.art === "ausgabe" || b.art === "anlage" ? [[b.id, suche(b.beleg, nahe)]] : [])));
      dateien.push({ ...datei, ungebucht: [], belege, zahlungAnderswo: new Map(), fragen: [] });
    }
  }
  const jahr = (d: Datei): number => (d.art === "kaputt" ? 9999 : d.jahr);
  dateien.sort((a, b) => jahr(b) - jahr(a) || (a.pfad < b.pfad ? -1 : 1));

  const nachOrdner = new Map<string, Datei[]>();
  for (const d of dateien) nachOrdner.set(ordnerVon(d.pfad), [...(nachOrdner.get(ordnerVon(d.pfad)) ?? []), d]);
  const ungebucht: string[] = [];
  for (const pfad of inhalt.dateien) {
    const name = nameVon(pfad);
    if (benutzt.has(pfad) || !istBelegdatei(name)) continue;
    // Zuständig ist die nächste Datei auf dem Weg nach oben.
    for (let ordner = ordnerVon(pfad); ; ordner = ordnerVon(ordner.slice(0, -1))) {
      const hier = nachOrdner.get(ordner);
      for (const d of hier ?? []) d.ungebucht.push(pfad);
      if (hier) break;
      if (ordner === "") {
        // Gibt es nur eine Datei, gehört es zu ihr. Bei mehreren lässt sich das nicht sagen.
        (dateien.length === 1 ? dateien[0]?.ungebucht : ungebucht)?.push(pfad);
        break;
      }
    }
  }

  // Rund um den Jahreswechsel steht die Zahlung leicht nur in der Datei des neuen Jahres.
  const betriebe = dateien.filter((d) => d.art === "betrieb");
  for (const d of betriebe) {
    for (const { gebuchtCent, zeitraum } of d.voranmeldungen) {
      const andere = gebuchtCent !== null ? undefined : betriebe.find((x) => x !== d && x.firma === d.firma && x.jahr !== d.jahr
        && x.buchhaltung.buchungen.some((b) => b.art === "umsatzsteuer" && b.fuer === zeitraum.schluessel));
      if (andere) d.zahlungAnderswo.set(zeitraum.schluessel, andere.pfad);
    }
  }

  const fragenOhneDatei: Frage[] = [];
  for (const pfad of inhalt.dateien) {
    const name = nameVon(pfad);
    if (!FRAGENDATEI.test(name)) continue;
    let fragen: Frage[];
    try {
      fragen = leseFragen(liesText(wurzel, pfad).text).map((text) => ({ text, quelle: pfad }));
    } catch (fehler) {
      fragen = [{ text: fehler instanceof Lesefehler ? fehler.message : "Die Datei lässt sich nicht lesen.", quelle: pfad }];
    }
    const passend = dateien.filter((d) => d.art !== "kaputt" && ordnerVon(d.pfad) === ordnerVon(pfad) && fragenBetreffen(name, d.jahr, new Set([FORMATE[d.art]]), d.art === "holding" && d.abschluss.depot !== null));
    for (const d of passend) if (d.art !== "kaputt") d.fragen.push(...fragen);
    if (passend.length === 0) fragenOhneDatei.push(...fragen);
  }
  return { heute, wurzel, dateien, akten, abschlussdateien, andere, unlesbar, ohneFormat, fragenOhneDatei, ungebucht, inhalt, sucheBeleg: suche };
}
