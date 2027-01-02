import { AUSGABE_FAELLE, type Anlage, type Ausgabe, type Buchhaltung, type Einnahme } from "../buchungen/format.ts";
import { abziehbareVorsteuer } from "../buchungen/gemischt.ts";
import { kosten } from "../buchungen/zusammenhang.ts";
import { afaregel, anlageAfa, erinnerungswertHinweis } from "../euer/afa.ts";
import { firmenwagen, ueberlassungsmonate } from "../fahrzeug/ueberlassung.ts";
import { type Tag, jahrVon, monatVon, monatsende, tag, tagAlsText, tageZwischen } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, anteil, prozent, summe } from "../gemeinsam/geld.ts";
import { frageNachNebenleistung, nebenleistungskonto, nurAbziehbareSteuer, steuerverdacht } from "../gemeinsam/nebenleistungen.ts";
import { ladeAbzugsgrenzen } from "../gemeinsam/wissen.ts";
import { EINLAGENFORDERUNG, NICHT_EINGEFORDERT, bucheEinlagen, pruefeDeckung } from "../holding/einlagen.ts";
import { gewerbesteuerBeginn, vorGewerbesteuer } from "../holding/gruendung.ts";
import { kapitalertragsteuerPasst } from "../holding/steuern.ts";
import { Journal, PROGRAMM, falscheSeite } from "../holding/konten.ts";
import type { AbgrenzungVorjahr, Abschlussangaben, GmbhSteuer } from "./format.ts";
import { AUFWANDSKONTO, GMBH_KONTEN, GMBH_NEBENLEISTUNGEN, ZINSEN_FUER_DARLEHEN, erloeskonto } from "./konten.ts";

export const STEUERKONTEN: Readonly<Record<GmbhSteuer, { aufwand: string; forderung: string; rueckstellung: string; name: string }>> = {
  koerperschaftsteuer: { aufwand: "7600", forderung: "1400", rueckstellung: "2120", name: "Körperschaftsteuer" },
  solidaritaetszuschlag: { aufwand: "7610", forderung: "1410", rueckstellung: "2130", name: "Solidaritätszuschlag" },
  gewerbesteuer: { aufwand: "7620", forderung: "1420", rueckstellung: "2100", name: "Gewerbesteuer" },
};

/** Konten, deren Anfangssaldo sich aus den einzelnen Einträgen ergeben muss. So fällt ein vergessener Eintrag auf. */
const NACHGERECHNET = ["1010", "1015", "1020", "1025", "1030", "1110", "1200", "1300", "1310", "1320", "1330", "1600", "2110", "2200", "2210", "2300", "2350", "2420", "2430", "2600"] as const;

/** Konten, in denen Zinsen, Mieten, Leasing oder Lizenzen stecken können (§ 8 Nr. 1 GewStG) */
export const FINANZIERUNGSKONTEN: readonly string[] = [...ZINSEN_FUER_DARLEHEN, "7110", "7120", "6310", "6315", "6345", "6355", "6360", "6380", "6396", "6400"];

/** Konten, deren Kosten dem Einkommen wieder hinzugerechnet werden */
export const NICHT_ABZIEHBAR: readonly string[] = ["6490", "6391", "7115", "7125", "7135"];

/** So nennen viele den Lohn durch ein privat genutztes Auto. Gebucht wäre er hier doppelt. */
const SACHBEZUG = /sachbez|geldwert|privatnutzung|private[nr]? (kfz-|pkw-|auto)?nutzung|(auto|wagen|kfz|pkw)-?überlassung/iu;

/** Abzüge, die wirklich an Finanzamt oder Krankenkasse gehen, und Gutscheine. Steht noch etwas anderes dabei, wird lieber nachgefragt. */
const ECHTE_ZAHLUNG = /^(lohnsteuer|lohnsteuer-anmeldung|sozialabgaben|sozialversicherung|sozialversicherungsbeiträge|krankenkasse)\b/iu;
/** „03/2026“ oder „03/26“ ist ein Monat und trennt nichts. */
const MONAT = /\b(0?[1-9]|1[0-2])\/(20)?\d\d\b/gu;
const nurAbzug = (text: string): boolean => ECHTE_ZAHLUNG.test(text.trim()) && !/\b(und|samt|inklusive|inkl|plus|mit)\b|[,;+&/]/iu.test(text.replace(MONAT, ""));
const nurGutschein = (text: string): boolean => /gutschein/iu.test(text) && !/auto|wagen|kfz|pkw|fahrzeug|privat/iu.test(text) && !/\b(und|samt|inklusive|inkl|plus|mit)\b|[,;+&/]/iu.test(text);

const SONDERZAHLUNG = /sonderzahlung|anzahlung|einmalzahlung/iu;
/** „ohne Anzahlung“ und „ohne weitere Anzahlung“ sagt das Gegenteil. */
const istSonderzahlung = (text: string): boolean => SONDERZAHLUNG.test(text.replace(/\b(ohne|keine) (weitere )?(leasing-?)?(sonder|an|einmal)zahlung\b/giu, ""));

/** Tanken, Strom und Werkstatt stehen in der Buchungsdatei bei den Fahrtkosten. Mit „fahrzeug“ sind es Autokosten. */
const kostenart = (b: Ausgabe): Ausgabe["kategorie"] => (b.kategorie === "fahrtkosten" && b.fahrzeug ? "kfzSteuernVersicherung" : b.kategorie);

/** Ganze Monate, wenn der Zeitraum aus ganzen Monaten besteht, sonst Tage. */
function spanne(von: Tag, bis: Tag): number {
  if (von.endsWith("-01") && bis === monatsende(bis)) return (jahrVon(bis) - jahrVon(von)) * 12 + monatVon(bis) - monatVon(von) + 1;
  return tageZwischen(von, bis) + 1;
}

/** Teil eines Betrags für die Zeit nach dem 31.12. */
function spaeter(betrag: Cent, von: Tag, bis: Tag, jahr: number): Cent {
  const neujahr = tag(jahr + 1, 1, 1);
  if (bis < neujahr) return 0;
  if (von >= neujahr) return betrag;
  const monate = von.endsWith("-01") && bis === monatsende(bis);
  const danach = monate ? spanne(neujahr, bis) : tageZwischen(neujahr, bis) + 1;
  return anteil(betrag, danach, monate ? spanne(von, bis) : tageZwischen(von, bis) + 1);
}

/** Macht aus Buchungsdatei und Abschlussangaben eine doppelte Buchführung: Erträge und Kosten zählen mit der Leistung, nicht mit der Zahlung (§ 252 Abs. 1 Nr. 4 und 5 HGB). */
export class GmbhBuchhalter {
  readonly journal: Journal;
  readonly hinweise: string[] = [];
  private readonly erinnerungswerte: string[] = [];
  readonly abgegrenzt: AbgrenzungVorjahr[] = [];
  readonly vorauszahlungen: Record<GmbhSteuer, Cent> = { koerperschaftsteuer: 0, solidaritaetszuschlag: 0, gewerbesteuer: 0 };
  readonly steuernVorjahre: Record<GmbhSteuer, Cent> = { koerperschaftsteuer: 0, solidaritaetszuschlag: 0, gewerbesteuer: 0 };
  /** Anschaffungskosten der Anlagen, die am Jahresanfang da waren und die in diesem Jahr abgegangen sind, ohne GWG */
  readonly anlagen = { anfangCent: 0, abgangCent: 0 };
  /** Nur im Gründungsjahr: Kosten aus der Zeit vor der Gewerbesteuer, die die Körperschaftsteuer mindern */
  kostenVorGewerbesteuer = 0;
  /** Der Teil davon, der bei Zinsen und Mieten zählen könnte */
  finanzierungVorGewerbesteuer = 0;
  /** Buchungen ohne Zeitraum, die ganz vor dem Beginn der Gewerbesteuer zählen */
  readonly ganzVorGewerbesteuer: string[] = [];
  /** Teil der Ausschüttungen, der das steuerliche Einlagekonto mindert (§ 27 Abs. 1 Satz 3 KStG) */
  einlagenrueckgewaehr: Cent = 0;
  /** Buchungen ohne Zeitraum, die ganz ab dem Beginn zählen */
  readonly kostenAbGewerbesteuer: string[] = [];
  private readonly b: Buchhaltung;
  private readonly a: Abschlussangaben;
  private readonly jahr: number;
  private readonly ende: Tag;
  private readonly anfang = new Map<string, Cent>();
  /** Zwischenstand: Was danach kommt, ist noch nicht geschehen. */
  private readonly stichtag: Tag;

  /** Mit `bis` entsteht ein Zwischenstand ohne Abschlussbuchungen, sonst das ganze Jahr. */
  constructor(buchhaltung: Buchhaltung, angaben: Abschlussangaben, bis: Tag | null = null) {
    this.b = buchhaltung;
    this.a = angaben;
    this.jahr = angaben.jahr;
    this.ende = tag(this.jahr, 12, 31);
    this.stichtag = bis ?? this.ende;
    this.journal = new Journal(GMBH_KONTEN, angaben.vorjahr.salden, bis);
    const neujahr = tag(this.jahr, 1, 1);
    this.journal.buche(neujahr, "2030", "2020", this.journal.saldo("2030"), "Ergebnis des Vorjahres in den Vortrag");
    this.journal.buche(neujahr, "2410", "1430", this.journal.saldo("1430"), "Forderung Umsatzsteuer aus dem Vorjahr");

    const teilbar = new Set(buchhaltung.buchungen.filter((b) => b.art === "einnahme" || b.art === "ausgabe").map((b) => b.id));
    const fehlt = angaben.abgrenzungen.filter((x) => !teilbar.has(x.buchung)).map((x) => `abgrenzungen: „${x.buchung}“ ist keine Einnahme oder Ausgabe in der Buchungsdatei.`);
    const ausgaben = new Set(buchhaltung.buchungen.filter((b) => b.art === "ausgabe").map((b) => b.id));
    fehlt.push(...angaben.nebenleistungen.filter((x) => !ausgaben.has(x.buchung)).map((x) => `nebenleistungen: „${x.buchung}“ ist keine Ausgabe in der Buchungsdatei.`));
    if (fehlt.length > 0) throw new SteuernFehler(fehlt);

    this.gruendung();
    bucheEinlagen(this.journal, angaben.einlagen, this.jahr);
    for (const b of buchhaltung.buchungen) {
      this.journal.herkunft = { art: "buchung", id: b.id, text: b.text, beleg: b.beleg };
      if (b.art === "einnahme") this.einnahme(b);
      else if (b.art === "ausgabe") this.ausgabe(b);
      else if (b.art === "anlage") this.anlage(b);
      else if (b.art === "umsatzsteuer") {
        if (this.lage(b.zahlungsdatum) === "jahr") this.journal.buche(b.zahlungsdatum, "2410", "1500", b.richtung === "gezahlt" ? b.betrag : -b.betrag, b.text);
      } else throw new SteuernFehler(`Buchung „${b.id}“: „${b.art}“ gibt es bei UG und GmbH nicht. Geld zwischen Gesellschaft und Gesellschafter ist Gehalt, Erstattung, Darlehen, Einlage oder Ausschüttung.`);
    }
    this.firmenwagen();
    if (this.erinnerungswerte.length > 0) this.hinweise.push(erinnerungswertHinweis(this.erinnerungswerte));
    this.vorjahrAbgrenzungen();
    if (bis === null) this.pruefeSonderzahlungen();
    this.darlehen();
    this.rueckstellungen();
    this.steuerzahlungen();
    this.ausschuettungen();
    this.journal.herkunft = PROGRAMM;
    this.pruefeAnfang();
    if (bis !== null) return;
    this.pruefeGeld();
    // Erst nach der Prüfung, damit eine Abweichung nicht im Warenverbrauch verschwindet.
    this.angabe("vorraete", "Inventur", angaben.vorraeteBeleg);
    this.journal.schliesse(this.ende, "5000", "1100", this.journal.saldo("1100") - angaben.vorraete, "Bestand laut Inventur");
    this.sozialabgaben();
    this.gesellschafterzinsen();
    this.journal.herkunft = PROGRAMM;
    const bewirtung = this.journal.saldo("6390");
    this.journal.schliesse(this.ende, "6391", "6390", bewirtung - prozent(bewirtung, ladeAbzugsgrenzen(this.jahr).wert("bewirtungAbziehbar")), "Nicht abziehbarer Teil der Bewirtung");
  }

  private angabe(id: string, text: string, beleg: string | null): void {
    this.journal.herkunft = { art: "angabe", id, text, beleg };
  }

  /** Einzahlungen der Gründer. Vor dem Notartermin gibt es die Gesellschaft nicht, vor der Gewerbesteuer keine Einnahmen. */
  private gruendung(): void {
    const g = this.a.gruendung;
    if (!g) return;
    const fehler: string[] = [];
    const ausgaben = new Set(this.b.buchungen.filter((b) => b.art === "ausgabe").map((b) => b.id));
    for (const id of g.kosten) if (!ausgaben.has(id)) fehler.push(`gruendung: „${id}“ in „kosten“ ist keine Ausgabe in der Buchungsdatei.`);
    const beginn = gewerbesteuerBeginn(g);
    for (const b of this.b.buchungen) {
      const tage = ["leistungsdatum" in b ? b.leistungsdatum : null, "zahlungsdatum" in b ? b.zahlungsdatum : null].filter((t) => t !== null);
      if (tage.some((t) => t < g.vertrag)) fehler.push(`Buchung „${b.id}“: Ein Tag liegt vor dem Notartermin am ${tagAlsText(g.vertrag)}. Kosten und Umsätze der Gründer aus dieser Zeit gehören nicht der Gesellschaft. Das wird nicht unterstützt.`);
      else if (b.art === "einnahme" && tage.some((t) => t < beginn)) fehler.push(`Buchung „${b.id}“: Eine Einnahme vor dem ${tagAlsText(beginn)}. Dann war die Gesellschaft schon nach außen tätig. Bitte „geschaeftsbeginn“ in „gruendung“ prüfen.`);
    }
    for (const b of this.b.buchungen) {
      if (b.art !== "anlage" || b.abgang?.art !== "verkauf") continue;
      const { datum, zahlungsdatum } = b.abgang;
      if (datum < beginn || (zahlungsdatum !== null && zahlungsdatum < beginn)) fehler.push(`Buchung „${b.id}“: Ein Verkauf vor dem ${tagAlsText(beginn)}. Dann war die Gesellschaft schon nach außen tätig. Bitte „geschaeftsbeginn“ in „gruendung“ prüfen.`);
    }
    if (fehler.length > 0) throw new SteuernFehler(fehler);
    for (const [i, z] of g.einzahlungen.entries()) {
      this.angabe(`gruendung.einzahlungen Nr. ${i + 1}`, "Einzahlung der Einlage", z.beleg);
      this.journal.buche(z.datum, "1500", EINLAGENFORDERUNG, z.betrag, "Einzahlung der Einlage bei der Gründung");
    }
  }

  private merkeAnfang(konto: string, betrag: Cent): void {
    this.anfang.set(konto, (this.anfang.get(konto) ?? 0) + betrag);
  }

  /** Vor, in oder nach dem Jahr. Ohne Datum oder nach dem Stichtag gilt: noch nicht geschehen. */
  private lage(t: Tag | null): "vorher" | "jahr" | "spaeter" {
    if (t === null || t > this.stichtag) return "spaeter";
    return jahrVon(t) < this.jahr ? "vorher" : "jahr";
  }

  /** Zeitraum der Abgrenzung für diese Buchung. Die Leistung gilt dann spätestens mit der Zahlung als gebucht. */
  private abgrenzung(b: Einnahme | Ausgabe): { von: Tag; bis: Tag; leistung: Tag } | null {
    const a = this.a.abgrenzungen.find((x) => x.buchung === b.id);
    if (!a) return null;
    if (a.bis <= this.ende) {
      // Nur im Jahr der Gründung: Der Zeitraum teilt die Kosten in die Zeit vor und nach dem Beginn der Gewerbesteuer.
      if (b.art === "einnahme") throw new SteuernFehler(`abgrenzungen: „${b.id}“ ist eine Einnahme, und der Zeitraum endet schon ${this.jahr}. Dann gibt es nichts zu verteilen.`);
      if (this.lage(b.leistungsdatum) !== "jahr") throw new SteuernFehler(`abgrenzungen: Der Zeitraum von „${b.id}“ endet ${this.jahr}, der Tag der Leistung liegt aber später. Bitte prüfen.`);
      return { von: a.von, bis: a.bis, leistung: b.leistungsdatum };
    }
    // Im Zwischenstand verteilt erst der Abschluss. Bis dahin zählt eine noch nicht bezahlte Rechnung mit ihrer Leistung.
    if (this.journal.bis !== null && this.lage(b.zahlungsdatum) === "spaeter") return null;
    // § 250 HGB verlangt eine Zahlung vor dem Stichtag.
    if (b.zahlungsdatum === null || this.lage(b.zahlungsdatum) === "spaeter") {
      throw new SteuernFehler(`abgrenzungen: „${b.id}“ ist am 31.12.${this.jahr} noch nicht bezahlt. Dann zählt nur der Teil bis zum Jahresende als Forderung oder Schuld. Das wird nicht unterstützt.`);
    }
    if (this.lage(b.zahlungsdatum) === "vorher" || this.lage(b.leistungsdatum) === "vorher") {
      throw new SteuernFehler(`abgrenzungen: „${b.id}“ ist schon vor ${this.jahr} bezahlt oder geleistet. Der Rest aus dem Vorjahr gehört unter „vorjahr“ in „abgegrenzt“.`);
    }
    const leistung = this.lage(b.leistungsdatum) === "spaeter" ? b.zahlungsdatum : b.leistungsdatum;
    return { von: a.von, bis: a.bis, leistung };
  }

  private einnahme(b: Einnahme): void {
    const j = this.journal;
    const abgrenzung = this.abgrenzung(b);
    const leistungstag = abgrenzung?.leistung ?? b.leistungsdatum;
    const [leistung, zahlung] = [this.lage(leistungstag), this.lage(b.zahlungsdatum)];
    const brutto = b.netto + b.steuer;
    const kunde = brutto < 0 ? "2420" : "1200";
    const erloes = erloeskonto(b);
    if (leistung === "vorher" && zahlung !== "vorher") this.merkeAnfang(kunde, Math.abs(brutto));
    if (leistung !== "vorher" && zahlung === "vorher") this.merkeAnfang("2210", b.netto);
    if (leistung === "jahr") {
      if (zahlung === "vorher") j.buche(leistungstag, "2210", erloes, b.netto, b.text);
      else {
        j.buche(leistungstag, kunde, erloes, b.netto, b.text);
        j.buche(leistungstag, kunde, "2410", b.steuer, `Umsatzsteuer: ${b.text}`);
      }
      if (abgrenzung) {
        const rest = spaeter(b.netto, abgrenzung.von, abgrenzung.bis, this.jahr);
        j.schliesse(this.ende, erloes, "2600", rest, `Erlös für die Zeit ab 01.01.${this.jahr + 1}: ${b.text}`);
        if (rest !== 0) this.abgegrenzt.push({ text: b.text, art: "umsatz", betrag: rest, von: abgrenzung.von, bis: abgrenzung.bis, beleg: b.beleg });
      }
    }
    if (zahlung !== "jahr" || b.zahlungsdatum === null) return;
    if (leistung === "spaeter") {
      j.buche(b.zahlungsdatum, "1500", "2210", b.netto, `Anzahlung: ${b.text}`);
      j.buche(b.zahlungsdatum, "1500", "2410", b.steuer, `Umsatzsteuer auf die Anzahlung: ${b.text}`);
    } else j.buche(b.zahlungsdatum, "1500", kunde, brutto, `Zahlung: ${b.text}`);
  }

  /** Rechnung eines Lieferanten: Kosten oder Anschaffung auf `ziel`, der Rest über das Konto für offene Rechnungen. */
  private eingang(b: Ausgabe | Anlage, ziel: string, anzahlungskonto: string, leistungstag: Tag): void {
    const j = this.journal;
    const [leistung, zahlung] = [this.lage(leistungstag), this.lage(b.zahlungsdatum)];
    if (leistung !== zahlung && zahlung !== "spaeter" && leistung !== "vorher" && this.eigeneSteuer(b) !== 0) {
      throw new SteuernFehler(`Buchung „${b.id}“: Anzahlung ${this.journal.bis === null ? "im Jahr vor der Leistung" : `bis ${tagAlsText(this.stichtag)} für eine spätere Leistung`}, bei der du selbst Umsatzsteuer schuldest und nicht ganz abziehen darfst. Das wird nicht unterstützt.`);
    }
    const betrag = kosten(this.b.firma, b, this.jahr);
    const vorsteuer = b.zahlbetrag === null ? abziehbareVorsteuer(this.b.firma, b) : 0;
    const brutto = betrag + vorsteuer;
    const lieferant = brutto < 0 ? "1320" : b.art === "ausgabe" && b.kategorie === "personal" ? "2430" : "2200";
    if (leistung === "vorher" && zahlung !== "vorher") this.merkeAnfang(lieferant, Math.abs(brutto));
    if (leistung !== "vorher" && zahlung === "vorher") this.merkeAnfang(anzahlungskonto, betrag);
    if (leistung === "jahr") {
      if (zahlung === "vorher") j.buche(leistungstag, ziel, anzahlungskonto, betrag, b.text);
      else {
        j.buche(leistungstag, ziel, lieferant, betrag, b.text);
        j.buche(leistungstag, "2410", lieferant, vorsteuer, `Vorsteuer: ${b.text}`);
      }
      j.buche(leistungstag, ziel, "2410", this.eigeneSteuer(b), `Nicht abziehbare Steuer nach § 13b UStG oder EU-Erwerb: ${b.text}`);
    }
    if (zahlung !== "jahr" || b.zahlungsdatum === null) return;
    if (leistung === "spaeter") {
      j.buche(b.zahlungsdatum, anzahlungskonto, "1500", betrag, `Anzahlung: ${b.text}`);
      j.buche(b.zahlungsdatum, "2410", "1500", vorsteuer, `Vorsteuer aus der Anzahlung: ${b.text}`);
    } else j.buche(b.zahlungsdatum, lieferant, "1500", brutto, `Zahlung: ${b.text}`);
  }

  /** Selbst geschuldete Umsatzsteuer, die nicht als Vorsteuer abziehbar ist. Der abziehbare Teil hebt sich auf. */
  private eigeneSteuer(b: Ausgabe | Anlage): Cent {
    if (!b.steuerfall.startsWith("13b-") && !b.steuerfall.startsWith("eu-erwerb")) return 0;
    const steuer = prozent(b.netto, AUSGABE_FAELLE[b.steuerfall]);
    return steuer - abziehbareVorsteuer(this.b.firma, b, steuer);
  }

  /** Fremdleistungen sind für die E-Bilanz nach ihrer Umsatzsteuer getrennt. */
  private leistungskonto(b: Ausgabe): string {
    if (b.steuerfall.startsWith("13b-")) return this.eigeneSteuer(b) === 0 ? "5030" : "5040";
    if (b.steuerfall.startsWith("eu-erwerb")) return "5090";
    return abziehbareVorsteuer(this.b.firma, b) === 0 ? "5020" : "5010";
  }

  /** Konto für Zinsen und Zuschläge zu einer Steuer. Ohne Angabe wird nachgefragt, wenn der Text danach klingt. */
  private nebenleistung(b: Ausgabe): string | null {
    const angabe = this.a.nebenleistungen.find((x) => x.buchung === b.id);
    if (angabe) {
      const konto = nebenleistungskonto(angabe);
      return konto && GMBH_NEBENLEISTUNGEN[konto];
    }
    // Was schon im Vorjahr Kosten war, ändert das Ergebnis nicht mehr.
    if (this.lage(b.leistungsdatum) === "vorher") return null;
    const frage = frageNachNebenleistung(
      { name: `Buchung „${b.id}“`, text: b.text, nichtAbziehbar: b.kategorie === "nichtAbziehbar", beratung: b.kategorie === "beratung" || b.kategorie === "fortbildung" },
      { angabe: "die Buchung in der Abschlussdatei unter „nebenleistungen“", nichtAbziehbar: "nichtAbziehbar", steuern: "in die Abschlussdatei unter „steuern“" },
    );
    if (frage.abbruch) throw new SteuernFehler(frage.abbruch);
    if (frage.hinweis) this.hinweise.push(frage.hinweis);
    return null;
  }

  private ausgabe(b: Ausgabe): void {
    const konto = this.nebenleistung(b) ?? (b.kategorie === "fremdleistungen" ? this.leistungskonto(b) : AUFWANDSKONTO[kostenart(b)]);
    const abgrenzung = this.abgrenzung(b);
    const leistungstag = abgrenzung?.leistung ?? b.leistungsdatum;
    this.eingang(b, konto, b.kategorie === "waren" ? "1110" : "1310", leistungstag);
    const imJahr = this.lage(leistungstag) === "jahr";
    const betrag = kosten(this.b.firma, b, this.jahr) + this.eigeneSteuer(b);
    if (imJahr && abgrenzung) {
      const rest = spaeter(betrag, abgrenzung.von, abgrenzung.bis, this.jahr);
      this.journal.schliesse(this.ende, "1600", konto, rest, `Kosten für die Zeit ab 01.01.${this.jahr + 1}: ${b.text}`);
      if (rest !== 0) this.abgegrenzt.push({ text: b.text, art: kostenart(b), betrag: rest, von: abgrenzung.von, bis: abgrenzung.bis, beleg: b.beleg });
    }
    const g = this.a.gruendung;
    // Waren zählen erst mit dem Verkauf. Nicht abziehbare Kosten sind im Gewinn für die Gewerbesteuer schon wieder enthalten.
    if (g && imJahr && b.kategorie !== "waren" && !NICHT_ABZIEHBAR.includes(konto)) {
      const jahresteil = betrag - (abgrenzung ? spaeter(betrag, abgrenzung.von, abgrenzung.bis, this.jahr) : 0);
      const vorher = vorGewerbesteuer(g, jahresteil, leistungstag, abgrenzung ?? null, g.kosten.includes(b.id));
      this.kostenVorGewerbesteuer += konto === "6390" ? prozent(vorher, ladeAbzugsgrenzen(this.jahr).wert("bewirtungAbziehbar")) : vorher;
      if (FINANZIERUNGSKONTEN.includes(konto)) this.finanzierungVorGewerbesteuer += vorher;
      if (!abgrenzung && !g.kosten.includes(b.id)) {
        if (vorher !== 0) this.ganzVorGewerbesteuer.push(`„${b.id}“ (${alsText(vorher)})`);
        else this.kostenAbGewerbesteuer.push(`„${b.id}“`);
      }
    }
    if (this.journal.bis !== null) return;
    if (konto === "7000" && this.lage(leistungstag) !== "spaeter" && this.lage(b.zahlungsdatum) === "spaeter" && !this.zinsenErlassen()) {
      this.hinweise.push(`„${b.id}“: Diese Zinsen sind am 31.12. offen und stehen bei den Rechnungen von Lieferanten. In Bilanz und E-Bilanz gehören sie zu den Schulden bei der Bank oder beim Gesellschafter. Das trennt das Programm nicht.`);
    }
    if (!abgrenzung && this.lage(leistungstag) === "spaeter" && this.lage(b.zahlungsdatum) === "jahr" && b.kategorie !== "waren") {
      this.hinweise.push(`„${b.id}“ ist ${this.jahr} bezahlt, die Leistung kommt erst danach. Der Betrag steht als Anzahlung in der Bilanz. Gilt er für einen Zeitraum, z. B. Miete oder Versicherung, trag ihn unter „abgrenzungen“ ein.`);
    }
  }

  private anlage(b: Anlage): void {
    if (b.abschreibung === "digital-1-jahr" && jahrVon(b.leistungsdatum) >= this.jahr) {
      throw new SteuernFehler(`Buchung „${b.id}“: „digital-1-jahr“ geht im Abschluss einer GmbH oder UG nicht. Die Nutzungsdauer von einem Jahr ist eine steuerliche Regel, ob sie in der Handelsbilanz gilt, ist nicht eindeutig. Nimm „linear“ mit der tatsächlichen Nutzungsdauer oder bei kleinen Beträgen „gwg“.`);
    }
    if (this.eigeneSteuer(b) !== 0) throw new SteuernFehler(`Buchung „${b.id}“: Anlage mit selbst geschuldeter Umsatzsteuer, die nicht abziehbar ist. Das wird nicht unterstützt.`);
    const j = this.journal;
    const konto = b.gruppe === "immateriell" ? "1010" : b.gruppe === "kfz" ? "1025" : "1020";
    const kauf = this.lage(b.leistungsdatum);
    this.eingang(b, b.abschreibung === "gwg" ? "6110" : konto, b.gruppe === "immateriell" ? "1015" : "1030", b.leistungsdatum);
    const grenzen = ladeAbzugsgrenzen(this.jahr);
    const grenze = grenzen.wert("gwgGrenzeNetto");
    if (b.abschreibung === "gwg" && kauf === "jahr" && b.netto > grenze) throw new SteuernFehler(`Buchung „${b.id}“: ${alsText(b.netto)} netto liegt über der GWG-Grenze von ${alsText(grenze)}. Bitte über die Nutzungsdauer abschreiben.`);

    const g = this.a.gruendung;
    if (g && b.abschreibung === "gwg" && kauf === "jahr") this.kostenVorGewerbesteuer += vorGewerbesteuer(g, kosten(this.b.firma, b, this.jahr), b.leistungsdatum, null, false);
    const abgang = b.abgang ? this.lage(b.abgang.datum) : "spaeter";
    let rest = 0;
    const erinnerungswert = grenzen.wert("erinnerungswert");
    const regel = afaregel(b, erinnerungswert);
    if (regel !== "sofort" && kauf !== "spaeter" && abgang !== "vorher") {
      const weg = abgang === "jahr" && b.abgang ? b.abgang.datum : null;
      const wert = kosten(this.b.firma, b, this.jahr);
      const afa = anlageAfa(b, wert, this.jahr, erinnerungswert, weg);
      if (regel === "erinnerungswert" && afa.buchwertEndeCent > 0) this.erinnerungswerte.push(`„${b.id}“`);
      this.merkeAnfang(konto, afa.buchwertAnfangCent);
      if (kauf === "vorher") this.anlagen.anfangCent += wert;
      if (abgang === "jahr") this.anlagen.abgangCent += wert;
      const aufwand = b.gruppe === "immateriell" ? "6105" : "6100";
      // Bei einem Abgang endet die Abschreibung an diesem Tag, sonst bucht sie der Abschluss.
      if (abgang === "jahr" && b.abgang) j.buche(b.abgang.datum, aufwand, konto, afa.afaCent, `Abschreibung bis zum Abgang: ${b.text}`);
      else j.schliesse(this.ende, aufwand, konto, afa.afaCent, `Abschreibung: ${b.text}`);
      rest = afa.abgangCent;
      if (g && gewerbesteuerBeginn(g) <= this.ende) {
        // Abschreibung der ganzen Monate vor dem Monat, in dem die Gewerbesteuer beginnt. War die Anlage da schon weg, ist es die ganze.
        const bisMonat = abgang === "jahr" && b.abgang ? monatVon(b.abgang.datum) : 12;
        const monate = bisMonat - monatVon(b.leistungsdatum) + 1;
        const vorherWeg = abgang === "jahr" && b.abgang !== null && b.abgang.datum < gewerbesteuerBeginn(g);
        const vorher = vorherWeg ? monate : Math.min(monatVon(gewerbesteuerBeginn(g)) - monatVon(b.leistungsdatum), monate);
        if (vorher > 0) this.kostenVorGewerbesteuer += anteil(afa.afaCent, vorher, monate);
      }
    }
    if (!b.abgang || abgang === "spaeter") return;
    if (b.abgang.art !== "verkauf") {
      if (abgang === "jahr") {
        j.buche(b.abgang.datum, "6420", konto, rest, `Abgang: ${b.text}`);
        if (g) this.kostenVorGewerbesteuer += vorGewerbesteuer(g, rest, b.abgang.datum, null, false);
      }
      return;
    }
    const v = b.abgang;
    const zahlung = this.lage(v.zahlungsdatum);
    const erloes = v.netto + v.nichtSteuerbar;
    if (abgang === "jahr" && zahlung === "vorher") throw new SteuernFehler(`Buchung „${b.id}“: Das Geld für den Verkauf kam schon im Vorjahr. Das wird nicht unterstützt.`);
    if (abgang === "vorher" && zahlung !== "vorher") this.merkeAnfang("1330", erloes + v.steuer);
    if (abgang === "jahr") {
      const gewinn = erloes - rest;
      j.buche(v.datum, "1330", konto, rest, `Verkauf: ${b.text}`);
      j.buche(v.datum, "1330", gewinn < 0 ? "6420" : "4110", gewinn, `Verkauf: ${b.text}`);
      j.buche(v.datum, "1330", "2410", v.steuer, `Umsatzsteuer auf den Verkauf: ${b.text}`);
    }
    if (zahlung === "jahr" && v.zahlungsdatum) j.buche(v.zahlungsdatum, "1500", "1330", erloes + v.steuer, `Zahlung für den Verkauf: ${b.text}`);
  }

  /** Privat genutzte Firmenwagen: Lohn und Gegenwert je Monat. Geld fließt dabei nicht, nur die Umsatzsteuer wird geschuldet. */
  private firmenwagen(): void {
    const monate = ueberlassungsmonate(this.b);
    if (monate.length > 0) this.pruefeDoppelt();
    for (const m of monate) {
      if (this.lage(m.datum) !== "jahr") continue;
      const text = `${m.text}, private Nutzung ${m.datum.slice(5, 7)}/${this.jahr}`;
      this.journal.herkunft = { art: "programm", id: m.fahrzeug, text, beleg: null };
      this.journal.buche(m.datum, "6005", "4105", m.lohnCent - m.umsatzsteuerCent, text);
      this.journal.buche(m.datum, "6005", "2410", m.umsatzsteuerCent, `Umsatzsteuer: ${text}`);
    }
    this.journal.herkunft = PROGRAMM;
  }

  private pruefeDoppelt(): void {
    const doppelt = this.b.buchungen.filter((b) => (b.art === "einnahme" || (b.art === "ausgabe" && b.kategorie === "personal")) && this.lage(b.leistungsdatum) !== "vorher" && SACHBEZUG.test(b.text) && !(b.art === "ausgabe" && (nurAbzug(b.text) || nurGutschein(b.text))));
    if (doppelt.length > 0) throw new SteuernFehler(`Buchung ${doppelt.map((b) => `„${b.id}“`).join(", ")}: Das klingt nach dem Wert der privaten Nutzung eines Firmenwagens. Den bucht das Programm aus „fahrzeuge“ selbst, hier wäre er doppelt. Nimm die Buchung heraus. Ist wirklich Geld geflossen, nenn im Text, wofür, z. B. „Lohnsteuer März“.`);
  }

  /** Eine Sonderzahlung gilt für die ganze Laufzeit (§ 250 Abs. 1 HGB). */
  private pruefeSonderzahlungen(): void {
    const reste = this.a.vorjahr.abgegrenzt.filter((x) => x.art === "kfzLeasing");
    for (const f of firmenwagen(this.b)) {
      if (!f.leasing || f.leasing.ende < tag(this.jahr, 1, 1)) continue;
      const { beginn, ende, sonderzahlung: s } = f.leasing;
      const raten = this.b.buchungen.filter((b): b is Ausgabe => b.art === "ausgabe" && b.kategorie === "kfzLeasing" && b.fahrzeug === f.id);
      if (!s) {
        const b = raten.find((x) => this.lage(x.leistungsdatum) !== "vorher" && istSonderzahlung(x.text));
        if (b) throw new SteuernFehler(`Fahrzeug „${f.id}“: Buchung „${b.id}“ klingt nach einer Sonderzahlung für das Leasing, bei „sonderzahlung“ steht aber null. Trag dort „kosten“ und „bezahltAm“ ein, damit sie auf die Laufzeit verteilt wird (§ 250 Abs. 1 HGB). Ist es eine normale Rate, nenn sie im Text so.`);
        continue;
      }
      const melde = (text: string): never => { throw new SteuernFehler(`Fahrzeug „${f.id}“: Die Sonderzahlung für das Leasing gilt vom ${tagAlsText(beginn)} bis zum ${tagAlsText(ende)} und wird darauf verteilt (§ 250 Abs. 1 HGB). ${text}`); };
      // Bezahlt erst in einem späteren Jahr als dem, in dem das Leasing beginnt: Am Ende des ersten Jahres ist nur ein Teil Schuld, das bucht das Programm nicht.
      if (beginn <= this.ende && jahrVon(s.bezahltAm) > jahrVon(beginn) && jahrVon(s.bezahltAm) >= this.jahr) {
        melde(`Bezahlt ist sie erst am ${tagAlsText(s.bezahltAm)}, das Leasing lief aber schon ${jahrVon(beginn)}. Dann gehört ein Teil der Kosten in ein Jahr vor der Zahlung. Das wird nicht unterstützt. Bitte an eine Steuerberatung wenden.`);
      }
      if (jahrVon(s.bezahltAm) > this.jahr) {
        const b = raten.find((x) => this.lage(x.leistungsdatum) === "jahr" && (istSonderzahlung(x.text) || kosten(this.b.firma, x, this.jahr) === s.kosten));
        if (b) melde(`Buchung „${b.id}“ zählt ${this.jahr} schon als Kosten, obwohl das Leasing noch nicht begonnen hat. „leistungsdatum“ ist der Beginn des Leasings, nicht der Tag der Rechnung.`);
        continue;
      }
      if (jahrVon(s.bezahltAm) < this.jahr) {
        // Jedes Auto braucht seinen eigenen Eintrag. Einer mit passendem „von“ geht vor.
        const passt = (von: Tag | null): number => reste.findIndex((x) => x.von === von && x.bis === ende && (beginn <= tag(this.jahr, 1, 1) || x.betrag === s.kosten));
        const nr = passt(beginn) >= 0 ? passt(beginn) : passt(null);
        if (nr >= 0) reste.splice(nr, 1);
        else if (beginn > tag(this.jahr, 1, 1) && reste.some((x) => x.bis === ende)) melde(`Am 1. Januar hatte es noch nicht begonnen. Dann muss die Sonderzahlung in „vorjahr“ unter „abgegrenzt“ noch ganz stehen, mit ${alsText(s.kosten)} und „von“: „${beginn}“.`);
        else melde(`Der Rest aus dem Vorjahr fehlt. Er gehört in „vorjahr“ unter „abgegrenzt“, mit „art“: „kfzLeasing“, „von“: „${beginn}“ und „bis“: „${ende}“. Jedes Auto braucht einen eigenen Eintrag.`);
        continue;
      }
      const buchung = raten.find((b) => b.zahlungsdatum === s.bezahltAm && kosten(this.b.firma, b, this.jahr) === s.kosten);
      if (!buchung) melde(`Dazu fehlt die Ausgabe vom ${tagAlsText(s.bezahltAm)} über ${alsText(s.kosten)} ohne Umsatzsteuer, mit „kategorie“: „kfzLeasing“. Sie braucht eine eigene Buchung, getrennt von der ersten Rate.`);
      else if (ende > this.ende && !this.a.abgrenzungen.some((x) => x.buchung === buchung.id && x.von === beginn && x.bis === ende)) melde(`Trag „${buchung.id}“ mit genau diesen beiden Tagen unter „abgrenzungen“ ein.`);
    }
  }

  /** Beginn des Zeitraums aus dem Eintrag. Fehlt er bei einer Sonderzahlung für das Leasing, steht er beim Auto. */
  private beginn(r: AbgrenzungVorjahr): Tag | null {
    if (r.von !== null || r.art !== "kfzLeasing") return r.von;
    const tage = new Set(firmenwagen(this.b).flatMap(({ leasing: l }) => (l?.sonderzahlung && l.ende === r.bis && jahrVon(l.sonderzahlung.bezahltAm) < this.jahr ? [l.beginn] : [])));
    return tage.size === 1 ? [...tage][0] ?? null : null;
  }

  /** Verteilt wird ab dem Beginn, frühestens ab Neujahr: Was davor lag, steht schon im Vorjahr. */
  private vorjahrAbgrenzungen(): void {
    const neujahr = tag(this.jahr, 1, 1);
    const fehlt: string[] = [];
    for (const [i, r] of this.a.vorjahr.abgegrenzt.entries()) {
      this.angabe(`vorjahr.abgegrenzt Nr. ${i + 1}`, r.text, r.beleg);
      const umsatz = r.art === "umsatz";
      this.merkeAnfang(umsatz ? "2600" : "1600", r.betrag);
      const von = this.beginn(r);
      // Endet der Zeitraum in diesem Jahr, gehört der Rest ganz hierher. Ein Zwischenstand verteilt noch nichts.
      if (von === null && r.bis > this.ende && this.journal.bis === null) fehlt.push(`vorjahr.abgegrenzt Nr. ${i + 1}, „${r.text}“: „von“ fehlt. Der Zeitraum endet erst am ${tagAlsText(r.bis)}. Wie viel davon auf ${this.jahr} entfällt, hängt vom ersten Tag ab. Trag ihn ein, so wie er auf der Rechnung steht, auch wenn er vor ${this.jahr} liegt.`);
      const rest = spaeter(r.betrag, von !== null && von > neujahr ? von : neujahr, r.bis, this.jahr);
      if (r.art === "umsatz") this.journal.schliesse(this.ende, "2600", "4090", r.betrag - rest, `Erlös aus dem Vorjahr: ${r.text}`);
      else this.journal.schliesse(this.ende, AUFWANDSKONTO[r.art], "1600", r.betrag - rest, `Kosten aus dem Vorjahr: ${r.text}`);
      if (rest !== 0) this.abgegrenzt.push({ ...r, von, betrag: rest });
    }
    if (fehlt.length > 0) throw new SteuernFehler(fehlt);
  }

  private zinsenErlassen(): boolean {
    const erlassen = summe(this.a.darlehen.map((d) => d.zinsverzicht?.betrag ?? 0));
    return erlassen > 0 && erlassen === this.offeneZinsen(this.ende);
  }

  /** Bis `bis` entstandene Zinsen ohne Zahlungstag */
  private offeneZinsen(bis: Tag): Cent {
    return summe(this.b.buchungen.flatMap((b) => (b.art === "ausgabe" && AUFWANDSKONTO[kostenart(b)] === "7000" && b.zahlungsdatum === null && b.leistungsdatum <= bis ? [kosten(this.b.firma, b, this.jahr)] : [])));
  }

  private darlehen(): void {
    const konto = { bank: "2350", gesellschafter: "2300", kaution: "1300" } as const;
    for (const [i, d] of this.a.darlehen.entries()) {
      this.merkeAnfang(konto[d.art], d.vorjahr);
      const mehr = d.jahresende - d.vorjahr + (d.verzicht?.betrag ?? 0);
      if (d.bewegungen === null && mehr !== 0 && this.stichtag < this.ende) {
        throw new SteuernFehler(`darlehen: „${d.name}“ hat sich im Jahr um ${alsText(mehr)} geändert, der Tag fehlt. Ohne ihn stimmen Bank und Darlehen im Zwischenstand nicht. Trag jede Zahlung unter „bewegungen“ ein, siehe docs/abschlussdatei.md.`);
      }
      // Ohne einzelne Tage steht die Änderung am 31.12. Geld ist trotzdem geflossen, es ist keine Abschlussbuchung.
      for (const [k, b] of (d.bewegungen ?? [{ datum: this.ende, betrag: mehr, beleg: null }]).entries()) {
        this.angabe(`darlehen Nr. ${i + 1}${d.bewegungen && d.bewegungen.length > 1 ? `, Zahlung ${k + 1}` : ""}`, d.name, b.beleg ?? d.beleg);
        if (d.art === "kaution") this.journal.buche(b.datum, "1300", "1500", b.betrag, `Kaution: ${d.name}`);
        else this.journal.buche(b.datum, "1500", konto[d.art], b.betrag, `Auszahlung oder Tilgung: ${d.name}`);
      }
      if (d.verzicht) {
        const { datum, betrag, werthaltig, beleg } = d.verzicht;
        this.angabe(`darlehen Nr. ${i + 1}, Verzicht`, d.name, beleg ?? d.beleg);
        this.journal.buche(datum, "2300", "2010", werthaltig, `Verzicht, werthaltiger Teil: ${d.name}`);
        this.journal.buche(datum, "2300", "4130", betrag - werthaltig, `Verzicht, Ertrag: ${d.name}`);
      }
      if (d.zinsverzicht) {
        const { datum, betrag, werthaltig, beleg } = d.zinsverzicht;
        const offen = this.offeneZinsen(datum);
        if (betrag > offen) throw new SteuernFehler(`darlehen: Verzicht auf ${alsText(betrag)} Zinsen bei „${d.name}“, in der Buchungsdatei sind am ${tagAlsText(datum)} aber nur ${alsText(offen)} Zinsen offen. Trag die entstandenen Zinsen dort als Ausgabe in der Kategorie für Schuldzinsen mit „zahlungsdatum“: null ein, bis zum Tag des Verzichts.`);
        this.angabe(`darlehen Nr. ${i + 1}, Zinsverzicht`, d.name, beleg ?? d.beleg);
        this.journal.buche(datum, "2200", "2010", werthaltig, `Verzicht auf Zinsen, werthaltiger Teil: ${d.name}`);
        this.journal.buche(datum, "2200", "4130", betrag - werthaltig, `Verzicht auf Zinsen, Ertrag: ${d.name}`);
      }
    }
  }

  private rueckstellungen(): void {
    for (const [i, r] of this.a.rueckstellungen.entries()) {
      this.angabe(`rueckstellungen Nr. ${i + 1}`, r.name, r.beleg);
      const verdacht = steuerverdacht(r.name);
      if (verdacht !== null && !(verdacht === "nebenleistung" && nurAbziehbareSteuer(r.name))) {
        throw new SteuernFehler(`rueckstellungen: „${r.name}“ klingt nach Steuern, Zinsen oder Zuschlägen dazu oder einem Bußgeld. Körperschaftsteuer, Soli und Gewerbesteuer dieses Jahres rechnet das Programm selbst. Eine andere Rückstellung dafür würde die Steuer zu Unrecht mindern (§ 10 KStG, § 4 Abs. 5 und 5b EStG) und wird nicht unterstützt. Ist etwas anderes gemeint, nenn es genauer.`);
      }
      const kostenkonto = r.art === "personal" ? "6000" : "6410";
      this.merkeAnfang("2110", r.vorjahr);
      this.journal.schliesse(this.ende, "2110", kostenkonto, r.verbraucht, `Verbraucht: ${r.name}`);
      this.journal.schliesse(this.ende, "2110", "4120", r.aufgeloest, `Aufgelöst: ${r.name}`);
      this.journal.schliesse(this.ende, kostenkonto, "2110", r.jahresende - (r.vorjahr - r.verbraucht - r.aufgeloest), `Rückstellung: ${r.name}`);
    }
  }

  private steuerzahlungen(): void {
    const j = this.journal;
    for (const [steuer, k] of Object.entries(STEUERKONTEN) as [GmbhSteuer, (typeof STEUERKONTEN)[GmbhSteuer]][]) {
      for (const [i, z] of this.a.steuern.entries()) {
        if (z.steuer !== steuer || this.lage(z.datum) !== "jahr") continue;
        const text = `${k.name} ${z.fuerJahr}`;
        this.angabe(`steuern Nr. ${i + 1}`, text, z.beleg);
        if (z.fuerJahr === this.jahr) {
          this.vorauszahlungen[steuer] += z.betrag;
          j.buche(z.datum, k.aufwand, "1500", z.betrag, `Vorauszahlung ${text}`);
        } else j.buche(z.datum, z.betrag < 0 ? k.forderung : k.rueckstellung, "1500", z.betrag, text);
      }
      if (this.journal.bis !== null) continue;
      this.journal.herkunft = PROGRAMM;
      // Was nach den Zahlungen für frühere Jahre übrig bleibt
      if (this.a.vorjahr.steuernErledigt) {
        this.steuernVorjahre[steuer] = j.saldo(k.forderung) - j.saldo(k.rueckstellung);
        j.schliesse(this.ende, "7630", k.forderung, j.saldo(k.forderung), `Abweichung zum Bescheid: ${k.name}`);
        j.schliesse(this.ende, k.rueckstellung, "7630", j.saldo(k.rueckstellung), `Abweichung zum Bescheid: ${k.name}`);
      } else if (j.saldo(k.forderung) < 0 || j.saldo(k.rueckstellung) < 0) {
        throw new SteuernFehler(`${k.name}: Für frühere Jahre ist mehr geflossen, als am Jahresanfang in der Bilanz stand. Sind alle Bescheide da und bezahlt, trag „steuernErledigt“: true ein. Der Unterschied ist dann Aufwand oder Ertrag dieses Jahres.`);
      }
    }
  }

  /** Erst nach dem Umbuchen des Vorjahresergebnisses: Verteilt werden kann nur der Gewinnvortrag. */
  private ausschuettungen(): void {
    const { salden, einlagekonto } = this.a.vorjahr;
    // § 27 Abs. 1 Satz 5 KStG, Stand am Ende des Vorjahres. Das Stammkapital zählt voll, auch wenn ein Teil nicht eingefordert ist (BMF vom 04.06.2003, Rn. 20).
    let gewinn = Math.max(summe([NICHT_EINGEFORDERT, "2010", "2015", "2020", "2030"].map((k) => salden.get(k) ?? 0)) - einlagekonto, 0);
    for (const x of [...this.a.ausschuettungen].sort((p, q) => (p.ausgezahltAm < q.ausgezahltAm ? -1 : 1))) {
      const ort = `ausschuettungen: ${tagAlsText(x.ausgezahltAm)}`;
      const vortrag = this.journal.saldo("2020");
      if (x.betrag > vortrag) throw new SteuernFehler(`${ort}: Ausgeschüttet sind ${alsText(x.betrag)}, der Gewinnvortrag beträgt nur ${alsText(Math.max(vortrag, 0))}. Rücklagen und Gewinn des laufenden Jahres auszuschütten wird nicht unterstützt.`);
      const ungedeckt = pruefeDeckung(summe(["2010", "2015", "2020"].map((k) => this.journal.saldo(k))) - x.betrag, 0 - (salden.get(NICHT_EINGEFORDERT) ?? 0));
      if (ungedeckt) throw new SteuernFehler(`${ort}: ${ungedeckt}`);
      const ausGewinn = Math.min(x.betrag, gewinn);
      gewinn -= ausGewinn;
      this.einlagenrueckgewaehr += x.betrag - ausGewinn;
      if (!kapitalertragsteuerPasst(ausGewinn, x, this.jahr)) {
        throw new SteuernFehler(`${ort}: Die Steuer passt nicht zu ${alsText(ausGewinn)} aus dem Gewinn. Rechne die Ausschüttung mit „pnpm steuern ausschuettung“ und übernimm „fuerAbschluss“. Ausländische Gesellschafter, Freistellungen und übernommene Steuer werden nicht unterstützt.`);
      }
      const einbehalten = x.kapitalertragsteuer + x.solidaritaetszuschlag + x.kirchensteuer;
      const zuZahlen = einbehalten - (x.kapitalertragsteuer % 100);
      // Das Formular kann den Soli anders runden, deshalb sind wenige Cent Unterschied erlaubt.
      const rest = einbehalten - x.steuerGezahlt;
      if (Math.abs(x.steuerGezahlt - zuZahlen) > 20) throw new SteuernFehler(`${ort}: An das Finanzamt zu zahlen waren ${alsText(zuZahlen)}, die Kapitalertragsteuer auf volle Euro abgerundet (§ 44 Abs. 1 Satz 6 EStG). Angegeben sind ${alsText(x.steuerGezahlt)}. Das wird nicht unterstützt.`);
      this.angabe(`ausschuettungen Nr. ${this.a.ausschuettungen.indexOf(x) + 1}`, `Ausschüttung vom ${tagAlsText(x.ausgezahltAm)}`, x.beleg);
      this.journal.buche(x.ausgezahltAm, "2020", "1500", x.betrag - einbehalten, "Ausschüttung, Auszahlung an die Gesellschafter");
      this.journal.buche(x.ausgezahltAm, "2020", "2400", einbehalten, "Ausschüttung, einbehaltene Steuer");
      this.journal.buche(x.steuerGezahltAm, "2400", "1500", x.steuerGezahlt, "Kapitalertragsteuer, Soli und Kirchensteuer auf die Ausschüttung");
      if (rest >= 0) this.journal.buche(x.steuerGezahltAm, "2400", "4100", rest, "Rundung der Steuer auf die Ausschüttung");
      else this.journal.buche(x.steuerGezahltAm, "6400", "2400", -rest, "Rundung der Steuer auf die Ausschüttung");
    }
  }

  private pruefeAnfang(): void {
    const falsch = NACHGERECHNET.flatMap((konto) => {
      const [datei, gerechnet] = [this.a.vorjahr.salden.get(konto) ?? 0, this.anfang.get(konto) ?? 0];
      return datei === gerechnet ? [] : [`Konto ${konto} (${GMBH_KONTEN.get(konto)?.name}): Laut Bilanz des Vorjahres ${alsText(datei)}, aus den einzelnen Einträgen ${alsText(gerechnet)}.`];
    });
    if (falsch.length > 0) {
      throw new SteuernFehler([...falsch, "Die Werte müssen gleich sein. Rechnungen aus dem Vorjahr, die am 01.01. noch offen waren, gehören in die Buchungsdatei, ebenso alle noch nicht abgeschriebenen Anlagen. Rückstellungen, Darlehen und Abgrenzungen stehen in der Abschlussdatei."]);
    }
  }

  private pruefeGeld(): void {
    const [auszug, gerechnet] = [summe(this.a.geldkonten.map((k) => k.jahresende)), this.journal.saldo("1500")];
    if (auszug !== gerechnet) {
      throw new SteuernFehler(`Das Geld am 31.12.${this.jahr} passt nicht: Laut „geldkonten“ ${alsText(auszug)}, aus den Buchungen ${alsText(gerechnet)}, Unterschied ${alsText(auszug - gerechnet)}. Es fehlt eine Zahlung, eine ist doppelt oder ein Datum ist falsch. „pnpm steuern konto“ vergleicht jede Zahlung mit dem Auszug.`);
    }
    if (this.a.geldkonten.some((k) => k.jahresende < 0)) throw new SteuernFehler("Ein Konto ist am 31.12. im Minus. Das wird nicht unterstützt.");
  }

  private sozialabgaben(): void {
    const personal = this.journal.saldo("6000");
    if (this.a.sozialabgaben > Math.max(personal, 0)) throw new SteuernFehler(`„sozialabgaben“ ist höher als alle Personalkosten (${alsText(personal)}).`);
    if (personal !== 0 && this.a.sozialabgaben === 0) this.hinweise.push("Es gibt Personalkosten, aber „sozialabgaben“ ist 0,00. Das stimmt nur, wenn die Firma keine Sozialabgaben trägt, z. B. bei einer Geschäftsführung ohne Sozialversicherungspflicht.");
    this.angabe("sozialabgaben", "Anteil der Sozialabgaben", this.a.sozialabgabenBeleg);
    this.journal.schliesse(this.ende, "6010", "6000", this.a.sozialabgaben, "Anteil der Sozialabgaben");
  }

  /** Die E-Bilanz trennt Zinsen an Gesellschafter von den übrigen. */
  private gesellschafterzinsen(): void {
    const darlehen = this.a.darlehen.filter((d) => d.art === "gesellschafter");
    const alle = this.journal.saldo("7000");
    const davon = summe(darlehen.map((d) => d.zinsen ?? 0));
    if (davon > Math.max(alle, 0)) throw new SteuernFehler(`darlehen: „zinsen“ an Gesellschafter sind zusammen ${alsText(davon)}, in den Buchungen stehen aber nur ${alsText(alle)} Zinsen.`);
    for (const d of darlehen) {
      this.angabe(`darlehen Nr. ${this.a.darlehen.indexOf(d) + 1}`, d.name, d.beleg);
      this.journal.schliesse(this.ende, d.ueber25Prozent ? "7010" : "7020", "7000", d.zinsen ?? 0, `Zinsen an Gesellschafter: ${d.name}`);
    }
    if (alle !== 0 && darlehen.some((d) => d.zinsen === null)) {
      this.hinweise.push("Es gibt Darlehen von Gesellschaftern und Zinsen. In der E-Bilanz stehen Zinsen an Gesellschafter in eigenen Feldern. Trag dafür bei jedem dieser Darlehen „zinsen“ und „ueber25Prozent“ ein.");
    }
  }

  /** Bucht die Steuer des Jahres. Die Vorauszahlungen stehen schon im Aufwand. */
  bucheSteuer(steuer: GmbhSteuer, betrag: Cent): void {
    const k = STEUERKONTEN[steuer];
    const offen = betrag - this.vorauszahlungen[steuer];
    this.journal.schliesse(this.ende, k.aufwand, offen < 0 ? k.forderung : k.rueckstellung, offen, `${k.name} ${this.jahr}`);
  }

  /** Nur im Zwischenstand. Liefert Konten auf der falschen Seite, statt abzubrechen: Das Kontoblatt hilft beim Suchen. */
  ordneZwischenstand(): string[] {
    const j = this.journal;
    // Sind alle Bescheide für Vorjahre da, steht ein Unterschied zur Rückstellung schon fest. Der Abschluss bucht ihn genauso.
    if (this.a.vorjahr.steuernErledigt) {
      for (const k of Object.values(STEUERKONTEN)) {
        for (const konto of [k.forderung, k.rueckstellung]) if (j.saldo(konto) < 0) j.buche(this.stichtag, "7630", konto, -j.saldo(konto) * (konto === k.forderung ? -1 : 1), `Abweichung zum Bescheid: ${k.name}`);
      }
    }
    if (j.saldo("2410") < 0) j.buche(this.stichtag, "1430", "2410", -j.saldo("2410"), "Umsatzsteuer: Guthaben beim Finanzamt");
    return falscheSeite(j);
  }

  /** Umsatzsteuer auf die richtige Seite. Danach darf kein Konto auf der falschen stehen. */
  schliesse(): void {
    const j = this.journal;
    if (j.saldo("2410") < 0) j.schliesse(this.ende, "1430", "2410", -j.saldo("2410"), "Umsatzsteuer: Guthaben beim Finanzamt");
    const falsch = falscheSeite(j);
    if (falsch.length > 0) throw new SteuernFehler(falsch.map((nummer) => `Konto ${nummer} (${GMBH_KONTEN.get(nummer)?.name}) ist am Jahresende negativ: ${alsText(j.saldo(nummer))}. Bitte die Buchungen dazu prüfen.`));
  }
}
