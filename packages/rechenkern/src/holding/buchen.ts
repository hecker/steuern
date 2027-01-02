import { type Tag, spaeterer, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, anteil, summe } from "../gemeinsam/geld.ts";
import { type Depotergebnis, rechneDepot } from "./depot/rechnen.ts";
import { type Darlehen, EIN_PROZENT, HOLDING_NEBENLEISTUNGEN, type Holding, type HoldingVorgang, KOSTENARTEN } from "./format.ts";
import { EINLAGENFORDERUNG, NICHT_EINGEFORDERT, bucheEinlagen, pruefeDeckung } from "./einlagen.ts";
import { gewerbesteuerBeginn, vorGewerbesteuer } from "./gruendung.ts";
import { Journal, PROGRAMM, einlagenkonto, falscheSeite, kontenplan } from "./konten.ts";
import { frageNachNebenleistung, nebenleistungskonto } from "../gemeinsam/nebenleistungen.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { type Zugang, ausschuettung, dividendeSteuerfrei, kapitalertragsteuerPasst } from "./steuern.ts";
import { type Umsatzsteuerfall, umsatzsteuerfall } from "./umsatzsteuer.ts";
import { type Kapitalaenderung, tageszahl, vortag, zinsen } from "./zinsen.ts";

type Vorgang<A extends HoldingVorgang["art"]> = Extract<HoldingVorgang, { art: A }>;

export interface Verkauf {
  beteiligung: string;
  /** Preis minus Buchwert, ohne Kosten */
  ergebnis: Cent;
  kosten: Cent;
}

export interface Dividende {
  beteiligung: string;
  betrag: Cent;
  steuerfrei: boolean;
}

/** Laufende Steuern des Jahres: was schon einbehalten oder vorausgezahlt ist */
export interface Guthaben {
  einbehalten: Cent;
  vorausgezahlt: Cent;
}

/** Ausgabe, die auch das nächste Jahr betrifft */
export interface Abgrenzung {
  text: string;
  rechnungstag: Tag;
  /** Ganze Ausgabe, einschließlich nicht abziehbarer Umsatzsteuer */
  ausgabeCent: Cent;
  /** Teil für die Zeit nach dem 31.12., in der Handelsbilanz auf Konto 1600 */
  abgegrenztCent: Cent;
  /** true: steuerlich schon in diesem Jahr ganz abgezogen */
  steuerlichSofort: boolean;
}

/** Was neben dem Journal für Steuern und Anhang gebraucht wird */
export interface Merkposten {
  dividenden: Dividende[];
  verkaeufe: Verkauf[];
  guthaben: Record<"koerperschaftsteuer" | "solidaritaetszuschlag" | "gewerbesteuer", Guthaben>;
  /** Aufwand aus Bescheiden für frühere Jahre, negativ bei Erstattung */
  steuernVorjahre: Record<keyof typeof STEUERKONTEN, Cent>;
  umsatzsteuer: Umsatzsteuerfall[];
  abgrenzungen: Abgrenzung[];
  /** Teil von Konto 1600, der steuerlich schon abgezogen ist */
  abgrenzungNurHandelsbilanz: Cent;
  einlagekonto: Cent;
  ausEinlagekonto: Cent;
  /** Nur im Gründungsjahr: Kosten aus der Zeit vor der Gewerbesteuer, die die Körperschaftsteuer mindern */
  kostenVorGewerbesteuer: Cent;
  /** Vorgänge ohne Zeitraum, die ganz vor dem Beginn der Gewerbesteuer zählen */
  ganzVorGewerbesteuer: string[];
  /** Vorgänge ohne Zeitraum, die ganz ab dem Beginn zählen */
  kostenAbGewerbesteuer: string[];
  /** Der Teil davon, der Zinsen sind */
  zinsenVorGewerbesteuer: Cent;
  depot: Depotergebnis | null;
  /** `kosten`: Darlehen und gewandelte Zinsen, die zu Anschaffungskosten wurden */
  wandlungen: { darlehen: string; safe: boolean; kosten: Cent; wert: Cent | null }[];
  hinweise: string[];
}

export const STEUERKONTEN = {
  koerperschaftsteuer: { forderung: "1400", rueckstellung: "2120", aufwand: "4400" },
  solidaritaetszuschlag: { forderung: "1410", rueckstellung: "2130", aufwand: "4410" },
  gewerbesteuer: { forderung: "1420", rueckstellung: "2100", aufwand: "4420" },
} as const;

/** Steuern mit Salden aus Vorjahren. Ein Unterschied zum Bescheid geht auf das Konto `unterschied`. */
const VORJAHRESKONTEN = {
  koerperschaftsteuer: { ...STEUERKONTEN.koerperschaftsteuer, unterschied: "4430" },
  solidaritaetszuschlag: { ...STEUERKONTEN.solidaritaetszuschlag, unterschied: "4430" },
  gewerbesteuer: { ...STEUERKONTEN.gewerbesteuer, unterschied: "4430" },
  umsatzsteuer: { forderung: "1430", rueckstellung: "2410", unterschied: "4160" },
} as const;

interface Darlehenslauf {
  daten: Darlehen;
  aenderungen: Kapitalaenderung[];
  kapital: Cent;
  zinsenOffen: Cent;
  /** Gewandelt, erlassen oder ausgefallen */
  beendet: boolean;
  /** Zeiten ohne Zinsen nach einem Verzicht vor der Entstehung */
  pausen: { von: Tag; bis: Tag | null }[];
}

/** Das Formular kann den Soli anders runden, deshalb sind je Ausschüttung wenige Cent Unterschied erlaubt. */
const RUNDUNG_FORMULAR = 20;

/** Zinsforderung oder Zinsschuld und Ertrags- oder Aufwandskonto je Darlehensart */
function zinskonten(d: Darlehen): { offen: string; erfolg: string; vomGesellschafter: boolean } {
  if (d.art === "vom-gesellschafter") return { offen: "2310", erfolg: d.ueber25Prozent ? "4300" : "4305", vomGesellschafter: true };
  if (d.art === "an-gesellschafter") return { offen: "1310", erfolg: "3300", vomGesellschafter: false };
  return { offen: "1200", erfolg: "3200", vomGesellschafter: false };
}

/** Macht aus Vorgängen Buchungen, einschließlich Jahresende, aber ohne die Steuern des Jahres. */
export class Buchhalter {
  readonly journal: Journal;
  readonly merk: Merkposten;
  private readonly h: Holding;
  private readonly ende: Tag;
  private readonly darlehen = new Map<string, Darlehenslauf>();
  private readonly beteiligungskonto: ReadonlyMap<string, string>;
  /** Steuern aus Vorjahren: positiv ist eine Forderung, negativ eine Rückstellung */
  private readonly vorjahressteuern: Record<keyof typeof VORJAHRESKONTEN, Cent>;
  private ausschuettbar: Cent;
  /** Spielraum für die Anmeldung, nur bei Ausschüttungen mit angegebener Steuer */
  private rundungFormular = 0;
  private abgerundet = 0;
  private mitKirchensteuer = false;
  private vortragVerfuegbar = false;

  /** Mit `bis` entsteht ein Zwischenstand ohne Abschlussbuchungen, sonst das ganze Jahr. */
  constructor(h: Holding, bis: Tag | null = null) {
    this.h = h;
    this.ende = bis ?? tag(h.jahr, 12, 31);
    this.journal = new Journal(kontenplan(h), h.vorjahr.salden, bis);
    this.beteiligungskonto = new Map(h.beteiligungen.map((b) => [b.name, b.konto]));
    for (const d of h.darlehen) {
      const kapital = this.journal.saldo(d.konto);
      this.darlehen.set(d.name, { daten: d, kapital, aenderungen: [{ nach: tag(h.jahr - 1, 12, 31), betrag: kapital }], zinsenOffen: d.zinsenJahresbeginn, beendet: false, pausen: [] });
    }
    const vorjahr = (s: keyof typeof VORJAHRESKONTEN): Cent => {
      const { forderung, rueckstellung } = VORJAHRESKONTEN[s];
      const [f, r] = [this.journal.saldo(forderung), this.journal.saldo(rueckstellung)];
      if (f !== 0 && r !== 0) throw new SteuernFehler(`vorjahr: Konto ${forderung} und Konto ${rueckstellung} haben beide einen Saldo. Bitte verrechnen.`);
      return f - r;
    };
    this.vorjahressteuern = {
      koerperschaftsteuer: vorjahr("koerperschaftsteuer"),
      solidaritaetszuschlag: vorjahr("solidaritaetszuschlag"),
      gewerbesteuer: vorjahr("gewerbesteuer"),
      umsatzsteuer: vorjahr("umsatzsteuer"),
    };
    // § 27 Abs. 1 Satz 5 KStG: Eigenkapital der Steuerbilanz des Vorjahres ohne Stammkapital und Einlagekonto.
    // Das Stammkapital zählt voll, auch wenn ein Teil nicht eingefordert und im Eigenkapital abgezogen ist (BMF vom 04.06.2003, Rn. 20).
    this.ausschuettbar = summe([NICHT_EINGEFORDERT, "2010", "2015", "2020", "2030"].map((k) => this.journal.saldo(k))) - h.vorjahr.abgrenzungNurHandelsbilanz - h.vorjahr.einlagekonto
      + summe((h.depot?.wertpapiere ?? []).map(({ anfang: a }) => (a ? a.steuerwert - a.handelswert + a.vorabpauschalen : 0)));
    const leer = (): Guthaben => ({ einbehalten: 0, vorausgezahlt: 0 });
    this.merk = {
      dividenden: [], verkaeufe: [], einlagekonto: h.vorjahr.einlagekonto, ausEinlagekonto: 0, kostenVorGewerbesteuer: 0, ganzVorGewerbesteuer: [], kostenAbGewerbesteuer: [], zinsenVorGewerbesteuer: 0, depot: null, wandlungen: [], hinweise: [],
      steuernVorjahre: { koerperschaftsteuer: 0, solidaritaetszuschlag: 0, gewerbesteuer: 0 }, umsatzsteuer: [],
      abgrenzungen: [], abgrenzungNurHandelsbilanz: h.vorjahr.abgrenzungNurHandelsbilanz,
      guthaben: { koerperschaftsteuer: leer(), solidaritaetszuschlag: leer(), gewerbesteuer: leer() },
    };
    this.bucheJahr();
  }

  private brich(v: HoldingVorgang, text: string): never {
    throw new SteuernFehler(`${v.text} (${tagAlsText(v.datum)}): ${text}`);
  }

  private konto(beteiligung: string): string {
    return this.beteiligungskonto.get(beteiligung) ?? "";
  }

  private lauf(name: string): Darlehenslauf {
    const l = this.darlehen.get(name);
    if (!l) throw new SteuernFehler(`Das Darlehen „${name}“ fehlt in der Liste „darlehen“.`);
    return l;
  }

  private bucheJahr(): void {
    const { feststellung } = this.h.vorjahr;
    const { gruendung } = this.h;
    for (const [i, z] of (gruendung?.einzahlungen ?? []).entries()) {
      this.journal.herkunft = { art: "angabe", id: `gruendung.einzahlungen Nr. ${i + 1}`, text: "Einzahlung der Einlage", beleg: z.beleg };
      this.journal.buche(z.datum, "1500", EINLAGENFORDERUNG, z.betrag, "Einzahlung der Einlage bei der Gründung");
    }
    bucheEinlagen(this.journal, this.h.einlagen, this.h.jahr);
    // Gleiche Tage bleiben in der Reihenfolge der Datei.
    const vorgaenge = [...this.h.vorgaenge].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
    const feststellen = (): void => {
      const text = `Ergebnis ${this.h.jahr - 1} auf neue Rechnung vorgetragen`;
      this.journal.herkunft = PROGRAMM;
      if (feststellung !== null && feststellung <= this.ende) this.journal.buche(feststellung, "2030", "2020", this.journal.saldo("2030"), text);
      else this.journal.schliesse(this.ende, "2030", "2020", this.journal.saldo("2030"), text);
    };
    for (const v of vorgaenge) {
      if (!this.vortragVerfuegbar && feststellung !== null && feststellung <= v.datum) {
        feststellen();
        this.vortragVerfuegbar = true;
      }
      this.pruefeVorGewerbesteuer(v);
      // Im Zwischenstand zählt eine spätere Rechnung nur, soweit sie schon bezahlt ist.
      if (v.datum > this.ende && v.art !== "kosten") continue;
      this.journal.herkunft = { art: "vorgang", id: String(this.h.vorgaenge.indexOf(v) + 1), text: v.text, beleg: v.beleg };
      this.buche(v);
    }
    this.journal.herkunft = PROGRAMM;
    if (!this.vortragVerfuegbar) feststellen();
    if (feststellung === null && !gruendung) this.merk.hinweise.push(`Der Abschluss ${this.h.jahr - 1} ist noch nicht festgestellt. Das muss zuerst geschehen, sonst können sich die Anfangswerte noch ändern.`);
    this.bucheDepot();
    if (this.journal.bis === null) this.bucheJahresende();
    else for (const l of this.darlehen.values()) if (!l.beendet) this.bucheZinsen(l, this.ende, this.ende);
    this.journal.saetze.sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
  }

  private bucheDepot(): void {
    const { depot, gruendung } = this.h;
    if (!depot) return;
    const frueh = depot.bewegungen.find((b) => gruendung && b.datum < gewerbesteuerBeginn(gruendung));
    if (gruendung && frueh) throw new SteuernFehler(`${frueh.wertpapier} (${tagAlsText(frueh.datum)}): Wer Wertpapiere kauft, ist schon nach außen tätig. Der Tag liegt aber vor dem Beginn der Gewerbesteuer am ${tagAlsText(gewerbesteuerBeginn(gruendung))}. Bitte „geschaeftsbeginn“ in „gruendung“ prüfen.`);
    const d = rechneDepot(depot, this.h.jahr, this.journal);
    this.merk.depot = d;
    this.merk.guthaben.koerperschaftsteuer.einbehalten += d.kapitalertragsteuerCent;
    this.merk.guthaben.solidaritaetszuschlag.einbehalten += d.solidaritaetszuschlagCent;
    this.merk.hinweise.push(...d.hinweise);
  }

  /** Wer vor der Eintragung schon Anteile kauft, Geld verleiht oder Erträge hat, geht über Vorbereitungen hinaus (H 2.5 Abs. 2 GewStH). */
  private pruefeVorGewerbesteuer(v: HoldingVorgang): void {
    const g = this.h.gruendung;
    if (!g || v.datum >= gewerbesteuerBeginn(g)) return;
    const beginn = tagAlsText(gewerbesteuerBeginn(g));
    if (v.art === "bankzinsen") this.brich(v, `Bankzinsen vor dem Beginn der Gewerbesteuer am ${beginn} werden nicht unterstützt.`);
    const ausleihung = v.art === "darlehen-auszahlung" && this.lauf(v.darlehen).daten.art !== "vom-gesellschafter";
    if (ausleihung || v.art === "anteilskauf" || v.art === "anteilsverkauf" || v.art === "dividende" || v.art === "wandlung") {
      this.brich(v, `Das ist mehr als eine Vorbereitung, liegt aber vor dem Beginn der Gewerbesteuer am ${beginn}. Dann war die Holding schon nach außen tätig. Bitte „geschaeftsbeginn“ in „gruendung“ prüfen.`);
    }
  }

  private merkeVorGewerbesteuer(datum: Tag, kategorie: keyof typeof KOSTENARTEN, betrag: Cent, zeitraum: { von: Tag; bis: Tag } | null = null, gruendungskosten = false): Cent {
    const g = this.h.gruendung;
    // Nicht abziehbare Kosten sind im Gewinn für die Gewerbesteuer schon wieder enthalten.
    const vorher = g && kategorie !== "nicht-abziehbar" ? vorGewerbesteuer(g, betrag, datum, zeitraum, gruendungskosten) : 0;
    this.merk.kostenVorGewerbesteuer += vorher;
    return vorher;
  }

  private buche(v: HoldingVorgang): void {
    const j = this.journal;
    switch (v.art) {
      case "dividende":
        return this.dividende(v);
      case "anteilskauf":
        if (v.anteil === 0 && j.saldo(this.konto(v.beteiligung)) === 0) this.brich(v, `Eine Zuzahlung ohne neue Anteile geht nur, wenn schon Anteile an „${v.beteiligung}“ da sind.`);
        return j.buche(v.datum, this.konto(v.beteiligung), "1500", v.betrag, v.text);
      case "anteilsverkauf":
        return this.verkauf(v);
      case "verkaufskosten": {
        const verkaeufe = this.h.vorgaenge.filter((x) => x.art === "anteilsverkauf" && x.beteiligung === v.beteiligung);
        if (verkaeufe.length !== 1) {
          this.brich(v, verkaeufe.length === 0
            ? `In diesem Jahr gibt es keinen Verkauf von „${v.beteiligung}“. Verkaufskosten zählen steuerlich zum Jahr des Verkaufs. Das wird nicht unterstützt.`
            : `„${v.beteiligung}“ wurde in mehreren Schritten verkauft. Die Zuordnung der Kosten wird nicht unterstützt.`);
        }
        return j.buche(v.datum, "4000", "1500", v.betrag, v.text);
      }
      case "kosten":
        return this.kosten(v);
      case "kostenerstattung":
        this.merkeVorGewerbesteuer(v.datum, v.kategorie, -v.betrag);
        return j.buche(v.datum, "1500", KOSTENARTEN[v.kategorie], v.betrag, v.text);
      case "abgrenzung-aufloesung":
        if (v.betrag > j.saldo("1600")) this.brich(v, `Es sind nur noch ${alsText(j.saldo("1600"))} abgegrenzt.`);
        if (v.steuerlichSchonAbgezogen) {
          if (v.betrag > this.merk.abgrenzungNurHandelsbilanz) this.brich(v, `Steuerlich schon abgezogen sind nur noch ${alsText(this.merk.abgrenzungNurHandelsbilanz)} („abgrenzungNurHandelsbilanz“).`);
          if (v.kategorie === "nicht-abziehbar") this.brich(v, "Nicht abziehbare Kosten können steuerlich nicht schon abgezogen sein.");
          this.merk.abgrenzungNurHandelsbilanz -= v.betrag;
        }
        return j.buche(v.datum, KOSTENARTEN[v.kategorie], "1600", v.betrag, v.text);
      case "abschlusskosten-vorjahr": {
        const verbrauch = Math.min(v.betrag, j.saldo("2110"));
        j.buche(v.datum, "2110", "1500", verbrauch, v.text);
        j.buche(v.datum, "4140", "1500", v.betrag - verbrauch, `${v.text}, mehr als zurückgestellt`);
        if (v.erledigt) j.buche(v.datum, "2110", "3110", j.saldo("2110"), `${v.text}, Rest der Rückstellung aufgelöst`);
        return;
      }
      case "offene-rechnung-bezahlt":
        if (v.betrag > j.saldo("2200")) this.brich(v, `Es sind nur noch ${alsText(j.saldo("2200"))} offene Rechnungen verbucht.`);
        return j.buche(v.datum, "2200", "1500", v.betrag, v.text);
      case "darlehen-auszahlung":
      case "darlehen-rueckzahlung":
      case "zinszahlung":
        return this.darlehenszahlung(v);
      case "wandlung":
        return this.wandlung(v);
      case "darlehen-verlust":
        return this.darlehensverlust(v);
      case "zinsverzicht":
        return this.zinsverzicht(v);
      case "darlehen-verkauf":
        return this.darlehensverkauf(v);
      case "zinspause":
        return this.zinspause(v);
      case "bankzinsen":
        this.ertragMitSteuerabzug(v, "3310");
        return;
      case "einlage":
        this.merk.einlagekonto += v.betrag;
        return j.buche(v.datum, "1500", "2010", v.betrag, v.text);
      case "ausschuettung":
        return this.ausschuettung(v);
      case "steuerzahlung":
        return this.steuerzahlung(v);
    }
  }

  private ertragMitSteuerabzug(v: Vorgang<"dividende" | "bankzinsen">, ertragskonto: string): void {
    this.journal.buche(v.datum, "1500", ertragskonto, v.betrag - v.kapitalertragsteuer - v.solidaritaetszuschlag, `${v.text}, Auszahlung`);
    this.journal.buche(v.datum, "1400", ertragskonto, v.kapitalertragsteuer, `${v.text}, Kapitalertragsteuer`);
    this.journal.buche(v.datum, "1410", ertragskonto, v.solidaritaetszuschlag, `${v.text}, Soli`);
    this.merk.guthaben.koerperschaftsteuer.einbehalten += v.kapitalertragsteuer;
    this.merk.guthaben.solidaritaetszuschlag.einbehalten += v.solidaritaetszuschlag;
  }

  private zugaenge(beteiligung: string): Zugang[] {
    return this.h.vorgaenge.flatMap((v) =>
      (v.art === "anteilskauf" || v.art === "wandlung") && v.beteiligung === beteiligung && v.anteil > 0 ? [{ anteil: v.anteil, wandlung: v.art === "wandlung" }] : []);
  }

  private dividende(v: Vorgang<"dividende">): void {
    const anteilJahresbeginn = this.h.beteiligungen.find((b) => b.name === v.beteiligung)?.anteilJahresbeginn ?? 0;
    if (anteilJahresbeginn === 0 && this.journal.saldo(this.konto(v.beteiligung)) === 0) this.brich(v, `An diesem Tag hatte die Holding laut Datei keine Anteile an „${v.beteiligung}“.`);
    let steuerfrei: boolean;
    try {
      steuerfrei = dividendeSteuerfrei(anteilJahresbeginn, this.zugaenge(v.beteiligung), this.h.jahr);
    } catch (fehler) {
      if (fehler instanceof SteuernFehler) this.brich(v, `${fehler.message} Bitte mit einer Steuerberatung klären.`);
      throw fehler;
    }
    if (steuerfrei && this.h.gruendung) this.brich(v, "Dividende aus einer Beteiligung ab 10 % im Gründungsjahr. Bei der Gewerbesteuer zählt der Anteil zu Beginn des Erhebungszeitraums (§ 9 Nr. 2a GewStG). Welcher Tag das in einem kurzen ersten Jahr ist, haben wir nicht belegt. Das wird nicht unterstützt.");
    this.ertragMitSteuerabzug(v, steuerfrei ? "3010" : "3000");
    this.merk.dividenden.push({ beteiligung: v.beteiligung, betrag: v.betrag, steuerfrei });
  }

  private verkauf(v: Vorgang<"anteilsverkauf">): void {
    const konto = this.konto(v.beteiligung);
    const buchwertVorher = this.journal.saldo(konto);
    if (buchwertVorher === 0) this.brich(v, `„${v.beteiligung}“ hat an diesem Tag keinen Buchwert.`);
    const alles = v.verkaufteAnteile === v.anteileVorher;
    if (!alles && this.h.vorgaenge.some((x) => (x.art === "anteilskauf" || x.art === "wandlung") && x.beteiligung === v.beteiligung && x.datum <= v.datum)) {
      this.brich(v, "Teilverkauf nach einem Zugang im selben Jahr. Welche Anteile verkauft wurden, muss einzeln geklärt werden. Das wird nicht unterstützt.");
    }
    const buchwert = anteil(buchwertVorher, v.verkaufteAnteile, v.anteileVorher);
    if (!alles) this.merk.hinweise.push(`Teilverkauf „${v.beteiligung}“: Der Buchwert ist gleichmäßig auf alle Anteile verteilt. Das stimmt nur, wenn alle Anteile gleich viel gekostet haben.`);
    const ergebnis = v.preis - buchwert;
    this.journal.buche(v.datum, "1500", konto, Math.min(v.preis, buchwert), `${v.text}, Buchwert`);
    if (ergebnis >= 0) this.journal.buche(v.datum, "1500", "3100", ergebnis, `${v.text}, Gewinn`);
    else this.journal.buche(v.datum, "4010", konto, -ergebnis, `${v.text}, Verlust`);
    const kosten = this.h.vorgaenge.flatMap((x) => (x.art === "verkaufskosten" && x.beteiligung === v.beteiligung ? [x.betrag] : []));
    this.merk.verkaeufe.push({ beteiligung: v.beteiligung, ergebnis, kosten: summe(kosten) });
  }

  private kosten(v: Vorgang<"kosten">): void {
    const neben = v.nebenleistung && nebenleistungskonto(v.nebenleistung);
    const konto = neben ? HOLDING_NEBENLEISTUNGEN[neben] : KOSTENARTEN[v.kategorie];
    if (!v.nebenleistung) {
      const frage = frageNachNebenleistung(
        { name: `Vorgang vom ${v.datum}`, text: v.text, nichtAbziehbar: v.kategorie === "nicht-abziehbar", beratung: v.kategorie === "rechtsberatung" || v.kategorie === "jahresabschluss" },
        { angabe: "bei diesem Vorgang „nebenleistung“", nichtAbziehbar: "nicht-abziehbar", steuern: "zu „steuerzahlung“" },
      );
      if (frage.abbruch) throw new SteuernFehler(frage.abbruch);
      if (frage.hinweis) this.merk.hinweise.push(frage.hinweis);
    }
    const u = umsatzsteuerfall(this.h, v);
    this.merk.umsatzsteuer.push(u);
    const ausRechnung = u.ausland ? 0 : u.vorsteuer;
    let bezahlt = 0;
    v.zahlungen.forEach((z, i) => {
      const offen = z.datum === null || z.datum > this.ende;
      const name = v.zahlungen.length === 1 ? v.text : `${v.text}, Teil ${i + 1} von ${v.zahlungen.length}`;
      const [datum, gegen, text] = offen ? [v.datum, "2200", `${name}, ${this.journal.bis === null ? "am Jahresende" : `am ${tagAlsText(this.ende)}`} offen`] : [z.datum ?? v.datum, "1500", name];
      const vorsteuer = anteil(ausRechnung, bezahlt + z.betrag, v.betrag) - anteil(ausRechnung, bezahlt, v.betrag);
      bezahlt += z.betrag;
      this.journal.buche(datum, konto, gegen, z.betrag - vorsteuer, text);
      this.journal.buche(datum, "1430", gegen, vorsteuer, `${name}, Vorsteuer`);
    });
    // Nicht abziehbare Steuer gehört zu den Kosten, abziehbare ist zugleich Forderung und Schuld.
    const steuerAlsKosten = u.ausland ? u.steuer - u.vorsteuer : 0;
    if (u.steuer !== 0) {
      const entstanden = spaeterer(u.vorgaenge[0]?.datum ?? v.datum, tag(this.h.jahr, 1, 1));
      this.journal.buche(entstanden, konto, "2410", steuerAlsKosten, `${v.text}, Umsatzsteuer nach § 13b UStG`);
      this.journal.buche(entstanden, "1430", "2410", u.vorsteuer, `${v.text}, Umsatzsteuer nach § 13b UStG`);
    }
    let jahresteil = v.betrag - ausRechnung + steuerAlsKosten;
    if (v.zeitraum && v.zeitraum.bis > this.ende && this.journal.bis === null) {
      const bis = tageszahl(v.zeitraum.bis, "30/360");
      const ausgabe = v.betrag - ausRechnung + steuerAlsKosten;
      const spaeter = anteil(ausgabe, bis - tageszahl(this.ende, "30/360"), bis - tageszahl(vortag(v.zeitraum.von), "30/360"));
      this.journal.schliesse(this.ende, "1600", konto, spaeter, `${v.text}, Anteil ab ${this.h.jahr + 1}`);
      const vorher = this.merk.abgrenzungNurHandelsbilanz;
      this.waehleAbgrenzung(v, ausgabe, spaeter);
      if (this.merk.abgrenzungNurHandelsbilanz === vorher) jahresteil -= spaeter;
    }
    if (neben?.includes("nicht")) return;
    const vorher = this.merkeVorGewerbesteuer(v.leistungsdatum ?? v.ausland?.leistungsdatum ?? v.datum, v.kategorie, jahresteil, v.zeitraum, v.gruendungskosten);
    if (v.zeitraum || v.gruendungskosten) return;
    if (vorher !== 0) this.merk.ganzVorGewerbesteuer.push(`„${v.text}“ (${alsText(vorher)})`);
    else if (v.kategorie !== "nicht-abziehbar") this.merk.kostenAbGewerbesteuer.push(`„${v.text}“`);
  }

  /** Die Handelsbilanz grenzt immer ab (§ 250 Abs. 1 HGB). Steuerlich kann das bei kleinen Ausgaben unterbleiben (§ 5 Abs. 5 Satz 2 EStG). */
  private waehleAbgrenzung(v: Vorgang<"kosten">, ausgabeCent: Cent, abgegrenztCent: Cent): void {
    // Nicht abziehbare Kosten ändern das Einkommen in keinem Jahr.
    if (v.kategorie === "nicht-abziehbar" || abgegrenztCent === 0) return;
    const grenze = ladeWissen("koerperschaftsteuer", this.h.jahr).wert("kleineAbgrenzung");
    const wahl = this.h.wahlrechte.kleineAbgrenzung;
    const klein = ausgabeCent <= grenze;
    if (klein && wahl === null) {
      this.brich(v, `Die Rechnung reicht in das nächste Jahr und liegt nicht über ${alsText(grenze)}. Steuerlich besteht ein Wahlrecht (§ 5 Abs. 5 Satz 2 EStG). Bitte „wahlrechte“ ergänzen: "kleineAbgrenzung": "verteilen" (Steuer wie Handelsbilanz) oder "sofort-abziehen" (steuerlich ganz in diesem Jahr). Die Wahl gilt für alle solchen Rechnungen, auch aus Deutschland.`);
    }
    const steuerlichSofort = klein && wahl === "sofort-abziehen";
    if (steuerlichSofort) this.merk.abgrenzungNurHandelsbilanz += abgegrenztCent;
    const ohneSteuer = v.ausland?.entgelt ?? anteil(v.betrag, 100, 100 + ladeWissen("umsatzsteuer", this.h.jahr).wert("steuersatzRegel"));
    if (!klein && wahl === "sofort-abziehen" && ohneSteuer <= grenze) {
      this.merk.hinweise.push(`„${v.text}“ liegt nur ohne Umsatzsteuer unter ${alsText(grenze)}. Ob die Grenze dann mit oder ohne Umsatzsteuer zählt, ist amtlich nicht eindeutig. Gerechnet wird vorsichtig: Die Kosten sind auch steuerlich verteilt.`);
    }
    this.merk.abgrenzungen.push({ text: v.text, rechnungstag: v.datum, ausgabeCent, abgegrenztCent, steuerlichSofort });
  }

  private darlehenszahlung(v: Vorgang<"darlehen-auszahlung" | "darlehen-rueckzahlung" | "zinszahlung">): void {
    const l = this.lauf(v.darlehen);
    const { konto, art } = l.daten;
    const { offen, vomGesellschafter } = zinskonten(l.daten);
    if (v.art === "zinszahlung") {
      l.zinsenOffen -= v.betrag;
      return this.journal.buche(v.datum, vomGesellschafter ? offen : "1500", vomGesellschafter ? "1500" : offen, v.betrag, v.text);
    }
    if (l.beendet) this.brich(v, "Das Darlehen ist schon gewandelt, verkauft oder ausgebucht.");
    if (v.art === "darlehen-auszahlung") {
      l.kapital += v.betrag;
      l.aenderungen.push({ nach: vortag(v.datum), betrag: v.betrag });
      return this.journal.buche(v.datum, vomGesellschafter ? "1500" : konto, vomGesellschafter ? konto : "1500", v.betrag, v.text);
    }
    if (art === "safe") this.brich(v, "Die Rückzahlung eines SAFE wird nicht unterstützt. Die steuerliche Behandlung ist nicht geklärt.");
    if (v.betrag > l.kapital) this.brich(v, `Offen sind nur noch ${alsText(l.kapital)}. Zinsen als eigene „zinszahlung“ eintragen.`);
    l.kapital -= v.betrag;
    l.aenderungen.push({ nach: l.daten.letzterTagZaehlt ? v.datum : vortag(v.datum), betrag: -v.betrag });
    this.journal.buche(v.datum, vomGesellschafter ? konto : "1500", vomGesellschafter ? "1500" : konto, v.betrag, v.text);
  }

  private bucheZinsen(l: Darlehenslauf, bis: Tag, datum: Tag, abschluss = false): void {
    const betrag = this.zinsenSeitJahresbeginn(l, bis);
    const { offen, erfolg, vomGesellschafter } = zinskonten(l.daten);
    l.zinsenOffen += betrag;
    this.journal.buche(datum, vomGesellschafter ? erfolg : offen, vomGesellschafter ? offen : erfolg, betrag, `Zinsen ${this.h.jahr}, ${l.daten.name}`, abschluss);
  }

  private wandlung(v: Vorgang<"wandlung">): void {
    const l = this.lauf(v.darlehen);
    if (l.daten.art !== "wandeldarlehen" && l.daten.art !== "safe") this.brich(v, "Nur Wandeldarlehen und SAFEs können gewandelt werden.");
    if (l.beendet || l.kapital === 0) this.brich(v, "Es ist kein Betrag offen, der gewandelt werden könnte.");
    const konto = this.konto(v.beteiligung);
    this.bucheZinsen(l, l.daten.letzterTagZaehlt ? v.datum : vortag(v.datum), v.datum);
    this.journal.buche(v.datum, konto, l.daten.konto, l.kapital, v.text);
    this.merk.wandlungen.push({ darlehen: v.darlehen, safe: l.daten.art === "safe", kosten: l.kapital + (v.zinsen === "gewandelt" ? l.zinsenOffen : 0), wert: v.wertDerForderung });
    if (v.zinsen === "gewandelt") {
      if (l.zinsenOffen < 0) this.brich(v, `Es wurden ${alsText(-l.zinsenOffen)} mehr Zinsen gezahlt als berechnet.`);
      this.journal.buche(v.datum, konto, "1200", l.zinsenOffen, `${v.text}, Zinsen`);
      l.zinsenOffen = 0;
    }
    l.kapital = 0;
    l.beendet = true;
  }

  /** Der werthaltige Teil wird zu Anschaffungskosten der Anteile, der Rest ist Verlust. */
  private darlehensverlust(v: Vorgang<"darlehen-verlust">): void {
    const l = this.lauf(v.darlehen);
    const j = this.journal;
    if (l.daten.art.includes("gesellschafter")) this.brich(v, "Verzicht und Ausfall werden nur bei Geld unterstützt, das die Holding einer Firma gegeben hat, nicht bei Darlehen mit ihren Gesellschaftern.");
    if (l.beendet || v.betrag > l.kapital) this.brich(v, `Offen sind nur noch ${alsText(l.kapital)}.`);
    const ganz = v.betrag === l.kapital;
    if (v.anlass === "ausfall" && !ganz) this.brich(v, `Ein Ausfall muss den ganzen Rest von ${alsText(l.kapital)} treffen. Ist nur ein Teil gefährdet, wird das nicht unterstützt.`);
    const beteiligung = v.beteiligung === null ? "" : this.konto(v.beteiligung);
    if (v.werthaltig > 0 && j.saldo(beteiligung) === 0) this.brich(v, `An diesem Tag hatte die Holding laut Datei keine Anteile an „${v.beteiligung}“.`);
    const konto = v.gegenbeweis === null ? "4207" : v.gegenbeweis ? "4206" : "4205";
    const bis = l.daten.letzterTagZaehlt ? v.datum : vortag(v.datum);
    if (v.werthaltig > 0) j.buche(v.datum, beteiligung, l.daten.konto, v.werthaltig, `${v.text}, werthaltiger Teil`);
    j.buche(v.datum, konto, l.daten.konto, v.betrag - v.werthaltig, v.text);
    if (ganz) {
      this.bucheZinsen(l, bis, v.datum);
      if (l.zinsenOffen < 0) this.brich(v, `Es wurden ${alsText(-l.zinsenOffen)} mehr Zinsen gezahlt als berechnet.`);
      if (l.zinsenOffen > 0) {
        if (v.anlass === "verzicht" || v.gegenbeweis !== null) this.brich(v, `Bis zu diesem Tag sind ${alsText(l.zinsenOffen)} Zinsen offen. ${v.anlass === "verzicht" ? "Hat die Holding auch darauf verzichtet, rechne das mit „darlehenskrise“ und trag vorher den Vorgang „zinsverzicht“ ein. Sonst" : "Ausgefallene Zinsen bei mehr als 25 % Beteiligung werden nicht unterstützt. Bitte"} an eine Steuerberatung wenden.`);
        j.buche(v.datum, "4150", "1200", l.zinsenOffen, `${v.text}, offene Zinsen`);
        l.zinsenOffen = 0;
      }
      l.beendet = true;
    } else l.aenderungen.push({ nach: bis, betrag: -v.betrag });
    l.kapital -= v.betrag;
  }

  /** Die Zinsen selbst bucht weiter `bucheZinsen`, hier geht nur die Forderung weg. */
  private zinsverzicht(v: Vorgang<"zinsverzicht">): void {
    const l = this.lauf(v.darlehen);
    if (l.daten.art !== "darlehen") this.brich(v, "Ein Verzicht auf Zinsen wird nur bei Darlehen der Art „darlehen“ unterstützt.");
    if (l.beendet) this.brich(v, "Das Darlehen ist schon ausgebucht. Der Verzicht auf die Zinsen muss davor stehen.");
    const offen = l.zinsenOffen + this.zinsenSeitJahresbeginn(l, l.daten.letzterTagZaehlt ? v.datum : vortag(v.datum));
    if (v.betrag > offen) this.brich(v, `An diesem Tag sind nur ${alsText(Math.max(offen, 0))} Zinsen offen.`);
    const konto = this.konto(v.beteiligung);
    if (v.werthaltig > 0 && this.journal.saldo(konto) === 0) this.brich(v, `An diesem Tag hatte die Holding laut Datei keine Anteile an „${v.beteiligung}“.`);
    this.journal.buche(v.datum, konto, "1200", v.werthaltig, `${v.text}, werthaltiger Teil`);
    this.journal.buche(v.datum, "4150", "1200", v.betrag - v.werthaltig, v.text);
    l.zinsenOffen -= v.betrag;
  }

  /** Der Gewinn ist voll steuerpflichtig: § 8b Abs. 2 KStG gilt nur für Anteile. */
  private darlehensverkauf(v: Vorgang<"darlehen-verkauf">): void {
    const l = this.lauf(v.darlehen);
    const j = this.journal;
    if (l.daten.art !== "darlehen" && l.daten.art !== "wandeldarlehen") this.brich(v, "Verkauft werden kann hier nur ein Darlehen oder Wandeldarlehen an eine Firma. Beim SAFE ist offen, wie der Verkauf zählt.");
    if (l.beendet || l.kapital === 0) this.brich(v, "Es ist kein Betrag offen, der verkauft werden könnte.");
    this.bucheZinsen(l, l.daten.letzterTagZaehlt ? v.datum : vortag(v.datum), v.datum);
    if (l.zinsenOffen < 0) this.brich(v, `Es wurden ${alsText(-l.zinsenOffen)} mehr Zinsen gezahlt als berechnet.`);
    const gewinn = v.preis - v.kosten >= l.kapital + l.zinsenOffen;
    if (!gewinn && (v.nahestehend || v.hoechsterAnteil > ladeWissen("darlehenskrise", this.h.jahr).wert("abzugsverbot") * EIN_PROZENT)) {
      this.brich(v, "Ein Verlust aus dem Verkauf bei mehr als 25 % Anteil oder mit einer nahestehenden Person ist meist nicht abziehbar (§ 8b Abs. 3 Satz 4 bis 7 KStG). Das wird nicht unterstützt. Bitte an eine Steuerberatung wenden.");
    }
    const ergebnis = gewinn ? "3105" : "4015";
    let rest = v.preis;
    for (const [konto, betrag, was] of [[l.daten.konto, l.kapital, "Darlehen"], ["1200", l.zinsenOffen, "Zinsen"]] as const) {
      const gedeckt = Math.min(rest, betrag);
      rest -= gedeckt;
      j.buche(v.datum, "1500", konto, gedeckt, `${v.text}, ${was}`);
      j.buche(v.datum, ergebnis, konto, betrag - gedeckt, `${v.text}, Verlust`);
    }
    j.buche(v.datum, "1500", ergebnis, rest, `${v.text}, Gewinn`);
    j.buche(v.datum, ergebnis, "1500", v.kosten, `${v.text}, Kosten`);
    l.kapital = 0;
    l.zinsenOffen = 0;
    l.beendet = true;
  }

  private zinspause(v: Vorgang<"zinspause">): void {
    const l = this.lauf(v.darlehen);
    if (l.daten.art !== "darlehen") this.brich(v, "Ein Verzicht auf Zinsen wird nur bei Darlehen der Art „darlehen“ unterstützt.");
    if (l.pausen.some((p) => (p.bis === null || p.bis >= v.von) && (v.bis === null || v.bis >= p.von))) this.brich(v, "Für diese Tage gibt es schon einen Verzicht auf Zinsen.");
    l.pausen.push({ von: v.von, bis: v.bis });
  }

  /** Zinsen bis `bis`, ohne die Zeiten, für die sie vorher erlassen wurden */
  private zinsenSeitJahresbeginn(l: Darlehenslauf, bis: Tag): Cent {
    const bisTag = (t: Tag): Cent => zinsen(l.daten, l.aenderungen, this.h.jahr, t);
    return bisTag(bis) - summe(l.pausen.filter((p) => p.von <= bis).map((p) => bisTag(p.bis === null || p.bis > bis ? bis : p.bis) - bisTag(vortag(p.von))));
  }

  private ausschuettung(v: Vorgang<"ausschuettung">): void {
    const j = this.journal;
    if (!this.vortragVerfuegbar) this.brich(v, "Vor der Feststellung des Vorjahresabschlusses ist keine Ausschüttung möglich. Vorabausschüttungen werden nicht unterstützt.");
    if (v.betrag > j.saldo("2020")) this.brich(v, `Verfügbar sind nur ${alsText(Math.max(j.saldo("2020"), 0))} Gewinnvortrag. Ausschüttungen aus Rücklagen oder dem laufenden Gewinn werden nicht unterstützt.`);
    const ungedeckt = pruefeDeckung(summe(["2010", "2015", "2020"].map((k) => j.saldo(k))) - v.betrag, 0 - (this.h.vorjahr.salden.get(NICHT_EINGEFORDERT) ?? 0));
    if (ungedeckt) this.brich(v, ungedeckt);
    const a = ausschuettung(v.betrag, this.ausschuettbar, this.h.jahr);
    if (a.ausEinlagekonto > this.merk.einlagekonto) this.brich(v, "Das steuerliche Einlagekonto reicht nicht aus. Bitte die Vorjahreswerte prüfen.");
    const ausGewinn = v.betrag - a.ausEinlagekonto;
    if (v.steuer && !kapitalertragsteuerPasst(ausGewinn, v.steuer, this.h.jahr)) {
      this.brich(v, `Die Steuer passt nicht zu ${alsText(ausGewinn)} aus dem Gewinn. Rechne die Ausschüttung mit „pnpm steuern ausschuettung“ und übernimm die Beträge aus „fuerAbschluss“. Freistellungen und übernommene Steuer werden nicht unterstützt.`);
    }
    const steuer = v.steuer ?? { kapitalertragsteuer: a.kapitalertragsteuer, solidaritaetszuschlag: a.solidaritaetszuschlag, kirchensteuer: 0 };
    const einbehalten = steuer.kapitalertragsteuer + steuer.solidaritaetszuschlag + steuer.kirchensteuer;
    if (v.steuer) {
      this.rundungFormular += RUNDUNG_FORMULAR;
      this.abgerundet += steuer.kapitalertragsteuer % 100;
      if (steuer.kirchensteuer > 0) this.mitKirchensteuer = true;
    }
    this.ausschuettbar -= ausGewinn;
    this.merk.einlagekonto -= a.ausEinlagekonto;
    this.merk.ausEinlagekonto += a.ausEinlagekonto;
    j.buche(v.datum, "2020", "1500", v.betrag - einbehalten, `${v.text}, Auszahlung`);
    j.buche(v.datum, "2020", "2400", einbehalten, `${v.text}, einbehaltene Steuer`);
  }

  private steuerzahlung(v: Vorgang<"steuerzahlung">): void {
    const j = this.journal;
    if (v.steuer === "kapitalertragsteuer") {
      if (v.betrag > j.saldo("2400") + this.rundungFormular) this.brich(v, `Einbehalten sind nur ${alsText(j.saldo("2400"))}.`);
      return j.buche(v.datum, "2400", "1500", v.betrag, v.text);
    }
    const { forderung, rueckstellung, unterschied } = VORJAHRESKONTEN[v.steuer];
    if (v.fuerJahr === this.h.jahr) {
      if (v.steuer === "umsatzsteuer") return j.buche(v.datum, rueckstellung, "1500", v.betrag, v.text);
      this.merk.guthaben[v.steuer].vorausgezahlt += v.betrag;
      return j.buche(v.datum, forderung, "1500", v.betrag, v.text);
    }
    const vorher = this.vorjahressteuern[v.steuer];
    const nachher = vorher + v.betrag;
    const konto = vorher > 0 ? forderung : rueckstellung;
    j.buche(v.datum, konto, "1500", v.betrag, v.text);
    if (v.erledigt) {
      j.buche(v.datum, unterschied, konto, nachher, `${v.text}, Unterschied zum Vorjahresabschluss`);
      if (v.steuer !== "umsatzsteuer") this.merk.steuernVorjahre[v.steuer] += nachher;
    } else if (nachher !== 0 && Math.sign(nachher) !== Math.sign(vorher)) {
      this.brich(v, "Der Betrag ist höher als im Vorjahresabschluss vorgesehen. Stimmt er mit dem Bescheid überein, \"erledigt\": true ergänzen.");
    }
    this.vorjahressteuern[v.steuer] = v.erledigt ? 0 : nachher;
  }

  private bucheJahresende(): void {
    const { journal: j, ende } = this;
    if (this.merk.abgrenzungNurHandelsbilanz > j.saldo("1600")) {
      throw new SteuernFehler(`Steuerlich schon abgezogen sind ${alsText(this.merk.abgrenzungNurHandelsbilanz)}, abgegrenzt sind aber nur noch ${alsText(j.saldo("1600"))}. Bei „abgrenzung-aufloesung“ fehlt "steuerlichSchonAbgezogen": true.`);
    }
    const gleich = this.h.vorgaenge.filter((v, i, alle) => v.art === "kosten" && alle.findIndex((x) => x.art === "kosten" && x.datum === v.datum && x.text === v.text) !== i);
    for (const text of new Set(gleich.map((v) => v.text))) {
      this.merk.hinweise.push(`„${text}“ steht mit demselben Rechnungstag mehrfach in der Datei. Ist es eine Rechnung in mehreren Zahlungen, gehört sie in einen Vorgang mit „zahlungen“.`);
    }
    for (const l of this.darlehen.values()) {
      if (this.h.gruendung && l.daten.art === "vom-gesellschafter") {
        const vorher = vortag(gewerbesteuerBeginn(this.h.gruendung));
        if (vorher < ende) {
          const betrag = zinsen(l.daten, l.aenderungen, this.h.jahr, vorher);
          this.merk.kostenVorGewerbesteuer += betrag;
          this.merk.zinsenVorGewerbesteuer += betrag;
        }
      }
      if (!l.beendet) this.bucheZinsen(l, ende, ende, true);
      if (l.zinsenOffen < 0) throw new SteuernFehler(`Darlehen „${l.daten.name}“: Es wurden ${alsText(-l.zinsenOffen)} mehr Zinsen gezahlt als berechnet. Bitte Zinssatz, „zinsmethode“ und „letzterTagZaehlt“ mit dem Vertrag vergleichen.`);
    }
    if (j.saldo("2110") !== 0) this.merk.hinweise.push(`Von der Rückstellung für den Abschluss ${this.h.jahr - 1} sind noch ${alsText(j.saldo("2110"))} übrig. Ist alles bezahlt, bei „abschlusskosten-vorjahr“ „erledigt“ auf true setzen.`);
    if (j.saldo("1600") !== 0 && this.h.vorjahr.salden.has("1600") && !this.h.vorgaenge.some((v) => v.art === "abgrenzung-aufloesung")) {
      this.merk.hinweise.push("Im Vorjahr abgegrenzte Kosten stehen noch unverändert in der Bilanz. Gehören sie in dieses Jahr, einen Vorgang „abgrenzung-aufloesung“ ergänzen.");
    }
    j.herkunft = { art: "angabe", id: "jahresende.rueckstellungAbschluss", text: "Rückstellung für den Jahresabschluss", beleg: null };
    j.schliesse(ende, "4140", "2110", this.h.jahresende.rueckstellungAbschluss, `Rückstellung für den Jahresabschluss ${this.h.jahr}`);
    this.bucheEinlagen();
    j.herkunft = PROGRAMM;
    // Schuld und Forderung aus Umsatzsteuer bestehen gegenüber demselben Finanzamt.
    const schuld = j.saldo("2410");
    j.schliesse(ende, "2410", "1430", schuld < 0 ? schuld : Math.min(schuld, j.saldo("1430")), "Umsatzsteuer mit Vorsteuer verrechnet");
    for (const [i, w] of this.h.jahresende.wertminderungen.entries()) {
      j.herkunft = { art: "angabe", id: `jahresende.wertminderungen Nr. ${i + 1}`, text: w.beteiligung, beleg: w.beleg };
      const verlust = j.saldo(this.konto(w.beteiligung)) - w.wert;
      if (verlust <= 0) throw new SteuernFehler(`Wertminderung „${w.beteiligung}“: Der neue Wert ist nicht niedriger als der Buchwert.`);
      j.schliesse(ende, "4200", this.konto(w.beteiligung), verlust, `Abschreibung ${w.beteiligung}`);
    }
    j.herkunft = PROGRAMM;
    this.pruefeKapitalertragsteuer();
    this.pruefeBank();
  }

  /** Eingeforderte Einlagen gehören als Schuld und als Anschaffungskosten in die Bilanz. Gebucht wird nur die Änderung zum Vorjahr. */
  private bucheEinlagen(): void {
    for (const b of this.h.beteiligungen) {
      const konto = einlagenkonto(b.konto);
      const aenderung = b.eingefordert - this.journal.saldo(konto);
      const gezahlt = summe(this.h.vorgaenge.flatMap((v) => (v.art === "anteilskauf" && v.beteiligung === b.name && v.anteil === 0 ? [v.betrag] : [])));
      if (-aenderung > gezahlt) throw new SteuernFehler(`„${b.name}“: Die eingeforderte Einlage ist um ${alsText(-aenderung)} gesunken, gezahlt wurden laut Datei ${alsText(gezahlt)}. Zahlungen als „anteilskauf“ mit „anteil“ "0" eintragen.`);
      this.journal.herkunft = { art: "angabe", id: `beteiligungen Nr. ${this.h.beteiligungen.indexOf(b) + 1}`, text: `Eingeforderte Einlage ${b.name}`, beleg: null };
      this.journal.schliesse(this.ende, b.konto, konto, aenderung, `Eingeforderte Einlage ${b.name}`);
    }
  }

  private pruefeKapitalertragsteuer(): void {
    const rest = this.journal.saldo("2400");
    // Abgeführt wird die Kapitalertragsteuer in vollen Euro (§ 44 Abs. 1 EStG).
    if (rest < Math.max(100, this.abgerundet + this.rundungFormular + 1)) this.journal.schliesse(this.ende, "2400", "3120", rest, "Abrundung der Kapitalertragsteuer");
    else this.merk.hinweise.push(`${alsText(rest)} einbehaltene Kapitalertragsteuer mit Soli${this.mitKirchensteuer ? " und Kirchensteuer" : ""} sind noch nicht abgeführt. Sie waren am Tag der Auszahlung fällig.`);
  }

  private pruefeBank(): void {
    const gerechnet = this.journal.saldo("1500");
    const { bank } = this.h.jahresende;
    if (gerechnet !== bank) {
      throw new SteuernFehler(`Die Bank geht nicht auf: Aus den Vorgängen ergeben sich ${alsText(gerechnet)}, laut Kontoauszug sind es ${alsText(bank)}. Unterschied: ${alsText(bank - gerechnet)}. Es fehlt ein Vorgang oder ein Betrag ist falsch.`);
    }
  }

  /** Nur im Zwischenstand. Liefert Konten auf der falschen Seite, statt abzubrechen. */
  ordneZwischenstand(): string[] {
    return falscheSeite(this.journal);
  }

  offeneZinsen(): Map<string, Cent> {
    return new Map([...this.darlehen].map(([name, l]) => [name, l.zinsenOffen]));
  }

  /** Bucht eine Jahressteuer: zuerst gegen Einbehaltenes und Vorauszahlungen, der Rest wird Rückstellung. */
  bucheSteuer(steuer: keyof typeof STEUERKONTEN, betrag: Cent): void {
    const { forderung, rueckstellung, aufwand } = STEUERKONTEN[steuer];
    const { einbehalten, vorausgezahlt } = this.merk.guthaben[steuer];
    const verrechnet = Math.min(betrag, einbehalten + vorausgezahlt);
    const text = `${this.journal.konten.get(aufwand)?.name ?? steuer} ${this.h.jahr}`;
    this.journal.schliesse(this.ende, aufwand, forderung, verrechnet, text);
    this.journal.schliesse(this.ende, aufwand, rueckstellung, betrag - verrechnet, text);
  }
}
