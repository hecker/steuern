import { leseJson } from "../buchungen/json.ts";
import { Leser, STEUERNUMMER, STEUERNUMMER_FALSCH, istObjekt, leseVoranmeldungen } from "../buchungen/lesen.ts";
import { type Tag, jahrVon, tag, tagAlsText } from "../gemeinsam/datum.ts";
import { SteuernFehler } from "../gemeinsam/fehler.ts";
import { type Cent, alsText, anteil, leseBetrag, summe } from "../gemeinsam/geld.ts";
import { NEBENLEISTUNG_ARTEN, NEBENLEISTUNG_STEUERN, type Nebenleistung } from "../gemeinsam/nebenleistungen.ts";
import { ladeWissen } from "../gemeinsam/wissen.ts";
import { leseDepot } from "./depot/lesen.ts";
import { pruefeDepotanfang } from "./depot/rechnen.ts";
import {
  ANBIETER, AUSLANDSLEISTUNGEN, AUSSCHLUESSE, type Annahmen, type Auslandsleistung, type Ausschluss, type Beteiligung, DARLEHEN_ARTEN, type Darlehen, type EBilanzangaben, EIN_PROZENT, type Gesellschaft, type Holdinggesellschafter, type Gesellschaftsangaben, HOLDING_FORMAT, HOLDING_RECHTSFORMEN,
  HOLDING_UMSATZSTEUER, type Holding, type HoldingArt, type HoldingUmsatzsteuer, type HoldingVorgang, KLEINE_ABGRENZUNG, KOSTENARTEN, type Kostenart, type Prozent, RECHNUNGSSTEUERN, SAFE_ANNAHMEN, STEUERARTEN, type Steuerabzug, type Vorjahr,
  WANDLUNG_ANNAHMEN, type Wahlrechte, type Wertminderung, type Zahlung, ZINSMETHODEN, ZWECKE,
} from "./format.ts";
import { NICHT_EINGEFORDERT, NUR_NEGATIV, einlagenstand, leseEinlagen, pruefeStand, pruefeVertrag } from "./einlagen.ts";
import { anfangswerte, leseGruendung, pruefeEinzahlung, pruefeEinzahlungJePerson } from "./gruendung.ts";
import { anteilJahresende, einlagenkonto, kontenplan } from "./konten.ts";
import { abgerundet, vomHundert } from "./steuern.ts";
import { leseVerlustbescheid } from "../verluste/bescheid.ts";

const ARTEN: readonly HoldingArt[] = [
  "dividende", "anteilskauf", "anteilsverkauf", "verkaufskosten", "kosten", "kostenerstattung", "abgrenzung-aufloesung", "abschlusskosten-vorjahr", "offene-rechnung-bezahlt",
  "darlehen-auszahlung", "darlehen-rueckzahlung", "zinszahlung", "wandlung", "darlehen-verlust", "zinsverzicht", "zinspause", "darlehen-verkauf", "bankzinsen", "einlage", "ausschuettung", "steuerzahlung",
];

/** Andere als Privatpersonen brechen ab: Mit einer GmbH als Gesellschafter ändern sich Bilanz und Steuerabzug. */
const GESELLSCHAFTER_ARTEN = ["privat", "gesellschaft"] as const;

/** So viel darf die Steuer auf einer Bescheinigung von der Nachrechnung abweichen. */
const RUNDUNG_CENT = 1;

export class HoldingLeser extends Leser {
  /** "9,99" oder "33,333333", höchstens sechs Nachkommastellen */
  prozent(feld: string, hoechstens: number): Prozent {
    const wert = this.roh(feld);
    const m = typeof wert === "string" ? /^(\d{1,3})(?:[.,](\d{1,6}))?$/.exec(wert) : null;
    const zahl = m ? Number(m[1]) * EIN_PROZENT + Number((m[2] ?? "").padEnd(6, "0")) : Number.NaN;
    if (zahl >= 0 && zahl <= hoechstens * EIN_PROZENT) return zahl;
    this.melde(`„${feld}“ muss ein Prozentsatz in Anführungszeichen von 0 bis ${hoechstens} sein, z. B. "6,25".`);
    return 0;
  }

  /** Pflicht, außer im laufenden Jahr: Dann gibt es den Wert zum 31.12. noch nicht. */
  amJahresende(feld: string, laufend: boolean): Cent {
    return laufend && !this.hat(feld) ? 0 : this.positiv(feld);
  }

  /** Muss ausdrücklich beantwortet werden. */
  antwort(feld: string): boolean {
    if (!this.hat(feld)) this.melde(`„${feld}“ fehlt. Bitte mit true oder false beantworten.`);
    return this.jaNein(feld, false);
  }

  /** Nur diese Antwort ist unterstützt. */
  nur(feld: string, erlaubt: boolean, sonst: string): void {
    const vorher = this.fehler.length;
    if (this.antwort(feld) !== erlaubt && this.fehler.length === vorher) this.melde(sonst);
  }

  groesserNull(feld: string): Cent {
    const vorher = this.fehler.length;
    const cent = this.betrag(feld);
    if (cent <= 0 && this.fehler.length === vorher) this.melde(`„${feld}“ muss größer als 0,00 sein.`);
    return cent;
  }

  abschnitt(feld: string, ort = feld): HoldingLeser {
    const wert = this.roh(feld);
    if (!istObjekt(wert)) this.melde(`Der Abschnitt „${feld}“ fehlt.`);
    return new HoldingLeser(istObjekt(wert) ? wert : {}, ort, this.fehler);
  }

  liste<T>(feld: string, lies: (l: HoldingLeser) => T): T[] {
    const wert = this.roh(feld);
    if (!Array.isArray(wert)) {
      this.melde(`Die Liste „${feld}“ fehlt. Gibt es keine Einträge, [] schreiben.`);
      return [];
    }
    return wert.map((roh: unknown, i) => {
      const daten = istObjekt(roh) ? roh : {};
      const name = [daten["art"], daten["datum"], daten["name"] ?? daten["beteiligung"]].filter((x) => typeof x === "string").join(", ");
      const l = new HoldingLeser(daten, `${feld} Nr. ${i + 1}${name ? ` (${name})` : ""}`, this.fehler);
      const ergebnis = lies(l);
      l.unbekannteFelder();
      return ergebnis;
    });
  }
}

/** Ein Name oder eine Liste mit mindestens zwei Personen */
function leseGesellschafter(l: HoldingLeser): Holdinggesellschafter[] {
  if (!Array.isArray(l.roh("gesellschafter"))) return [{ name: l.text("gesellschafter"), anteil: null }];
  const liste = l.liste("gesellschafter", (g) => {
    const person = { name: g.text("name"), anteil: g.groesserNull("anteil") };
    if (person.anteil % 100 !== 0) g.melde("„anteil“ muss auf volle Euro lauten (§ 5 Abs. 2 GmbHG). Der Anteil steht in der Gesellschafterliste.");
    if (g.auswahl("art", GESELLSCHAFTER_ARTEN) !== "privat") g.melde("Nur Privatpersonen als Gesellschafter werden unterstützt. Bitte an eine Steuerberatung wenden.");
    return person;
  });
  if (liste.length < 2) l.melde("Die Liste „gesellschafter“ braucht mindestens zwei Personen. Gibt es nur eine, reicht ihr Name.");
  for (const n of doppelte(liste.map((g) => g.name))) l.melde(`„${n}“ steht mehrfach bei den Gesellschaftern. Mehrere Anteile einer Person bitte zusammenzählen.`);
  return liste;
}

function leseAusschluesse(l: HoldingLeser, mehrere: boolean): void {
  l.nur("mehrereGesellschafter", mehrere, mehrere
    ? "„mehrereGesellschafter“ ist false, unter „gesellschafter“ stehen aber mehrere."
    : "„mehrereGesellschafter“ ist true. Dann braucht „gesellschafter“ eine Liste mit „name“, „anteil“ und „art“, siehe docs/holdingdatei.md.");
  for (const [feld, text] of Object.entries(AUSSCHLUESSE) as [Ausschluss, string][]) {
    if (l.antwort(feld)) l.melde(`${text} Das wird nicht unterstützt. Bitte an eine Steuerberatung wenden.`);
  }
  l.unbekannteFelder();
}

function leseVorjahr(l: HoldingLeser, jahr: number): Vorjahr {
  const salden = new Map<string, Cent>();
  const roh = l.roh("salden");
  if (!istObjekt(roh)) l.melde("Der Abschnitt „salden“ fehlt. Er enthält die Schlusssalden des Vorjahres je Konto.");
  else {
    for (const [konto, wert] of Object.entries(roh)) {
      const cent = typeof wert === "string" ? leseBetrag(wert) : null;
      if (cent === null) l.melde(`Konto ${konto}: Der Saldo muss ein Betrag wie "1234,56" sein.`);
      else if (cent !== 0) salden.set(konto, cent);
    }
  }
  pruefeVertrag(l, salden.get("2000") ?? 0);
  if (!l.hat("feststellung")) l.melde("„feststellung“ fehlt: Tag des Beschlusses über den Vorjahresabschluss, oder null.");
  const feststellung = l.roh("feststellung") === null ? null : l.tag("feststellung");
  if (feststellung !== null && jahrVon(feststellung) < jahr) l.melde(`Der Vorjahresabschluss kann nicht vor dem 01.01.${jahr} festgestellt sein.`);
  const vortrag = { verlustvortragKoerperschaftsteuer: l.positiv("verlustvortragKoerperschaftsteuer"), verlustvortragGewerbesteuer: l.positiv("verlustvortragGewerbesteuer") };
  const vorjahr = {
    salden, feststellung,
    ...vortrag,
    verlustbescheid: leseVerlustbescheid(l, jahr, vortrag),
    einlagekonto: l.positiv("einlagekonto"),
    umsatz: l.positiv("umsatz"),
    arbeitnehmer: l.ganzeZahl("arbeitnehmer", 0, 100_000),
    abgrenzungNurHandelsbilanz: l.hat("abgrenzungNurHandelsbilanz") ? l.positiv("abgrenzungNurHandelsbilanz") : 0,
  };
  const abgegrenzt = salden.get("1600") ?? 0;
  if (abgegrenzt > 0 && !l.hat("abgrenzungNurHandelsbilanz")) {
    l.melde("„abgrenzungNurHandelsbilanz“ fehlt: Welcher Teil von Konto 1600 wurde steuerlich schon im Vorjahr abgezogen (§ 5 Abs. 5 Satz 2 EStG)? Wurde steuerlich genauso abgegrenzt, \"0,00\" eintragen.");
  }
  if (vorjahr.abgrenzungNurHandelsbilanz > abgegrenzt) l.melde("„abgrenzungNurHandelsbilanz“ ist höher als der Saldo von Konto 1600.");
  l.unbekannteFelder();
  return vorjahr;
}

function leseBeteiligung(l: HoldingLeser): Beteiligung {
  const konto = l.text("konto");
  if (!/^10[1-9]\d$/.test(konto)) l.melde("„konto“ muss für Beteiligungen zwischen 1010 und 1099 liegen.");
  const name = l.text("name");
  const anteilJahresbeginn = l.prozent("anteilJahresbeginn", 100);
  const ausstehendeEinlage = l.positiv("ausstehendeEinlage");
  const eingefordert = ausstehendeEinlage > 0 || l.hat("davonEingefordert") ? l.positiv("davonEingefordert") : 0;
  if (eingefordert > ausstehendeEinlage) l.melde("„davonEingefordert“ ist höher als „ausstehendeEinlage“.");
  return { konto, name, anteilJahresbeginn, ausstehendeEinlage, eingefordert, anzeichenWertminderung: l.antwort("anzeichenWertminderung") };
}

/** Gibt es mehrere Gesellschafter, nennt „gesellschafter“, um wen es geht. */
function lesePerson(l: HoldingLeser, gesellschafter: readonly Holdinggesellschafter[]): Holdinggesellschafter | null {
  if (gesellschafter.length < 2) return gesellschafter[0] ?? null;
  const name = l.text("gesellschafter");
  const person = gesellschafter.find((g) => g.name === name);
  if (!person && name !== "") l.melde(`„${name}“ steht nicht bei den Gesellschaftern.`);
  return person ?? null;
}

/** Einbehaltene Steuer einer Ausschüttung. Mit Kirchensteuer oder mehreren Gesellschaftern rechnet sie der Befehl „ausschuettung“, denn gerundet wird je Person. */
function leseAusschuettungssteuer(l: HoldingLeser, g: Gesellschaft): Steuerabzug | null {
  const mehrere = g.gesellschafter.length > 1;
  if (mehrere) l.nur("nachAnteilen", true, "Der Gewinn wurde nicht nach den Anteilen am Stammkapital verteilt (§ 29 Abs. 3 GmbHG). Das wird nicht unterstützt.");
  if (!mehrere && !g.kirchensteuer && !l.hat("kapitalertragsteuer")) return null;
  if (["kapitalertragsteuer", "solidaritaetszuschlag", "kirchensteuer"].some((feld) => !l.hat(feld))) {
    l.melde("Mit mehreren Gesellschaftern oder Kirchensteuer fehlen „kapitalertragsteuer“, „solidaritaetszuschlag“ und „kirchensteuer“. Rechne die Ausschüttung mit „pnpm steuern ausschuettung“ und übernimm die Beträge aus „fuerAbschluss“.");
  }
  const steuer = { kapitalertragsteuer: l.positiv("kapitalertragsteuer"), solidaritaetszuschlag: l.positiv("solidaritaetszuschlag"), kirchensteuer: l.positiv("kirchensteuer") };
  if (steuer.kirchensteuer > 0 && !g.kirchensteuer) l.melde("Es wurde Kirchensteuer einbehalten, aber gesellschaft.kirchensteuer ist false.");
  return steuer;
}

const DARLEHEN_KONTEN: Record<Darlehen["art"], readonly [RegExp, string]> = {
  wandeldarlehen: [/^11[1-9]\d$/, "1110 und 1199"],
  safe: [/^11[1-9]\d$/, "1110 und 1199"],
  darlehen: [/^11[1-9]\d$/, "1110 und 1199"],
  "an-gesellschafter": [/^130\d$/, "1300 und 1309"],
  "vom-gesellschafter": [/^230\d$/, "2300 und 2309"],
};

function leseDarlehen(l: HoldingLeser, gesellschafter: readonly Holdinggesellschafter[]): Darlehen {
  const art = l.auswahl("art", DARLEHEN_ARTEN);
  const mit = art === "an-gesellschafter" || art === "vom-gesellschafter" ? lesePerson(l, gesellschafter) : null;
  const d: Darlehen = {
    art,
    konto: l.text("konto"),
    name: l.text("name"),
    zinssatz: l.prozent("zinssatz", 100),
    zinsmethode: l.hat("zinsmethode") || art !== "safe" ? l.auswahl("zinsmethode", ZINSMETHODEN) : "30/360",
    letzterTagZaehlt: l.jaNein("letzterTagZaehlt", true),
    zinsenJahresbeginn: l.positiv("zinsenJahresbeginn"),
    gesellschafter: mit?.name ?? null,
    ueber25Prozent: true,
  };
  if (art === "vom-gesellschafter" && mit?.anteil && d.zinssatz > 0) {
    d.ueber25Prozent = l.antwort("ueber25Prozent");
    if (!d.ueber25Prozent && mit.anteil * 4 > summe(gesellschafter.map((g) => g.anteil ?? 0))) l.melde(`${mit.name} hält mehr als 25 %. „ueber25Prozent“ muss true sein.`);
  }
  const [muster, bereich] = DARLEHEN_KONTEN[art];
  if (!muster.test(d.konto)) l.melde(`„konto“ muss für „${art}“ zwischen ${bereich} liegen.`);
  if (art === "safe" && (d.zinssatz !== 0 || d.zinsenJahresbeginn !== 0)) l.melde("Ein SAFE mit Zinsen wird nicht unterstützt.");
  if (art === "vom-gesellschafter" && d.zinssatz === 0) {
    // Ohne Zins fließt dem Gesellschafter nichts zu, eine verdeckte Gewinnausschüttung (§ 8 Abs. 3 KStG) ist dann nicht möglich.
    l.jaNein("vorherSchriftlich", false);
    l.jaNein("marktueblich", false);
  } else if (art === "an-gesellschafter" || art === "vom-gesellschafter") {
    const vga = "Sonst droht eine verdeckte Gewinnausschüttung. Das wird nicht unterstützt, bitte an eine Steuerberatung wenden.";
    l.nur("vorherSchriftlich", true, `Das Darlehen wurde nicht vorher schriftlich vereinbart. ${vga}`);
    l.nur("marktueblich", true, `Zins und Bedingungen sind nicht marktüblich. ${vga}`);
    if (art === "an-gesellschafter" && d.zinssatz === 0) l.melde(`Ein zinsloses Darlehen an den Gesellschafter ist nicht marktüblich. ${vga}`);
  }
  return d;
}

/** Bescheinigte Steuer gegen den Satz prüfen: fängt Tippfehler und vertauschte Beträge ab. */
function leseSteuerabzug(l: HoldingLeser, betrag: Cent, jahr: number, pflicht: boolean) {
  const kapitalertragsteuer = l.positiv("kapitalertragsteuer");
  const solidaritaetszuschlag = l.positiv("solidaritaetszuschlag");
  if (!pflicht && kapitalertragsteuer === 0 && solidaritaetszuschlag === 0) return { kapitalertragsteuer, solidaritaetszuschlag };
  l.nur("steuerbescheinigung", true, "Ohne Steuerbescheinigung rechnet das Finanzamt die einbehaltene Steuer nicht an. Bitte zuerst bei der auszahlenden Stelle anfordern.");
  const w = ladeWissen("ausschuettung", jahr);
  const kest = vomHundert(betrag, w.wert("kapitalertragsteuer"));
  const soli = abgerundet(Math.max(kapitalertragsteuer, 0), w.wert("soliSatz"), 1);
  if (Math.abs(kapitalertragsteuer - kest) > RUNDUNG_CENT) l.melde(`Kapitalertragsteuer ${alsText(kapitalertragsteuer)} passt nicht zum Betrag vor Steuerabzug (25 % wären ${alsText(kest)}).`);
  if (Math.abs(solidaritaetszuschlag - soli) > RUNDUNG_CENT) l.melde(`Soli ${alsText(solidaritaetszuschlag)} passt nicht zur Kapitalertragsteuer (5,5 % wären ${alsText(soli)}).`);
  return { kapitalertragsteuer, solidaritaetszuschlag };
}

function leseUmsatzsteuer(l: HoldingLeser, jahr: number): HoldingUmsatzsteuer {
  const u = {
    status: l.auswahl("status", HOLDING_UMSATZSTEUER),
    ustIdNr: l.antwort("ustIdNr"),
    voranmeldung: l.auswahl("voranmeldung", ["monat", "quartal"] as const),
    auslandsrechnungen: l.antwort("auslandsrechnungen"),
    voranmeldungen: leseVoranmeldungen(l, jahr),
    festgesetzt: l.hat("festgesetzt") ? l.betrag("festgesetzt") : null,
  };
  l.unbekannteFelder();
  return u;
}

function leseAusland(l: HoldingLeser, anbieter: Auslandsleistung["anbieter"], betrag: Cent, status: HoldingUmsatzsteuer["status"]): Auslandsleistung {
  const rechnungssteuer = l.auswahl("rechnungssteuer", RECHNUNGSSTEUERN);
  const steuerbetrag = rechnungssteuer === "keine" ? 0 : l.groesserNull("steuerbetrag");
  if (steuerbetrag >= betrag && betrag > 0) l.melde("„steuerbetrag“ muss kleiner als der Rechnungsbetrag sein.");
  const steuersatz = l.roh("steuersatz");
  if (steuersatz !== 19 && steuersatz !== 7) l.melde("„steuersatz“ muss 19 oder 7 sein: der deutsche Satz für diese Leistung, meist 19.");
  const a: Auslandsleistung = {
    anbieter, rechnungssteuer, steuersatz: steuersatz === 7 ? 7 : 19,
    leistung: l.auswahl("leistung", AUSLANDSLEISTUNGEN),
    leistungsdatum: l.tag("leistungsdatum"),
    entgelt: l.hat("entgelt") ? l.groesserNull("entgelt") : betrag - steuerbetrag,
    vorsteuerabzug: status === "vorsteuerabzug" && l.antwort("vorsteuerabzug"),
  };
  l.unbekannteFelder();
  return a;
}

/** Höchstens so viel deutsche Umsatzsteuer kann in einem Bruttobetrag stecken. */
function hoechsteVorsteuer(brutto: Cent, jahr: number): Cent {
  const satz = ladeWissen("umsatzsteuer", jahr).wert("steuersatzRegel");
  return Math.ceil((brutto * satz) / (100 + satz)) + RUNDUNG_CENT;
}

/** „zahlungsdatum“ für eine Zahlung oder „zahlungen“ für mehrere Teile derselben Rechnung */
function leseZahlungen(l: HoldingLeser, betrag: Cent, jahr: number): Zahlung[] {
  let zahlungen: Zahlung[];
  if (l.hat("zahlungen")) {
    if (l.hat("zahlungsdatum")) l.melde("Bitte nur „zahlungsdatum“ oder nur „zahlungen“ angeben.");
    const vorher = l.fehler.length;
    zahlungen = l.liste("zahlungen", (z) => ({ datum: z.tagOderNull("datum"), betrag: z.groesserNull("betrag") }));
    const gesamt = summe(zahlungen.map((z) => z.betrag));
    if (l.fehler.length === vorher && gesamt !== betrag) {
      l.melde(`Die „zahlungen“ ergeben zusammen ${alsText(gesamt)}, die Rechnung lautet über ${alsText(betrag)}. Ein offener Rest ist ein eigener Teil mit "datum": null.`);
    }
  } else zahlungen = [{ datum: l.tagOderNull("zahlungsdatum"), betrag }];
  if (zahlungen.some((z) => z.datum !== null && jahrVon(z.datum) < jahr)) l.melde(`Die Zahlung liegt vor ${jahr}.`);
  return zahlungen;
}

export function leseNebenleistung(l: HoldingLeser): Nebenleistung {
  const steuer = l.auswahl("steuer", NEBENLEISTUNG_STEUERN);
  if (steuer !== "keine") return { steuer, art: l.auswahl("art", NEBENLEISTUNG_ARTEN) };
  if (l.hat("art")) l.melde("Bei „steuer“: „keine“ gibt es keine „art“.");
  return { steuer, art: null };
}

function leseVorgang(l: HoldingLeser, jahr: number, ust: HoldingUmsatzsteuer, gesellschaft: Gesellschaft): HoldingVorgang {
  const art = l.auswahl("art", ARTEN);
  const datum = l.tag("datum");
  if (jahrVon(datum) !== jahr) l.melde(`Das Datum liegt nicht in ${jahr}.`);
  const basis = { datum, text: l.text("text"), beleg: l.textOderNull("beleg") };
  l.textOderNull("notiz");
  const kategorie = (): Kostenart => l.auswahl("kategorie", Object.keys(KOSTENARTEN) as Kostenart[]);

  switch (art) {
    case "dividende": {
      const beteiligung = l.text("beteiligung");
      const betrag = l.groesserNull("betrag");
      if (l.positiv("ausEinlagekonto") !== 0) l.melde("Ein Teil kommt aus dem steuerlichen Einlagekonto. Das ist keine normale Dividende und wird nicht unterstützt.");
      return { ...basis, art, beteiligung, betrag, ...leseSteuerabzug(l, betrag, jahr, true) };
    }
    case "anteilskauf":
      return { ...basis, art, beteiligung: l.text("beteiligung"), anteil: l.prozent("anteil", 100), betrag: l.groesserNull("betrag") };
    case "anteilsverkauf": {
      l.nur("eingebracht", false, "Diese Anteile wurden eingebracht (§ 22 UmwStG). Der Verkauf wird nicht unterstützt, bitte an eine Steuerberatung wenden.");
      l.nur("frueherSteuerwirksamAbgeschrieben", false, "Eine frühere Abschreibung hat die Steuer gemindert (§ 8b Abs. 2 Satz 4 KStG). Das wird nicht unterstützt.");
      l.nur("vollstaendigBezahlt", true, "Der Kaufpreis ist nicht vollständig am selben Tag bezahlt worden, z. B. wegen Einbehalt oder Nachzahlung. Das wird nicht unterstützt.");
      const verkaufteAnteile = l.ganzeZahl("verkaufteAnteile", 1, 1_000_000_000);
      const anteileVorher = l.ganzeZahl("anteileVorher", 1, 1_000_000_000);
      if (verkaufteAnteile > anteileVorher) l.melde("Es wurden mehr Anteile verkauft als vorher vorhanden.");
      return { ...basis, art, beteiligung: l.text("beteiligung"), verkaufteAnteile, anteileVorher, preis: l.positiv("preis") };
    }
    case "verkaufskosten":
      return { ...basis, art, beteiligung: l.text("beteiligung"), betrag: l.groesserNull("betrag") };
    case "kosten": {
      const betrag = l.groesserNull("betrag");
      const zahlungen = leseZahlungen(l, betrag, jahr);
      const offen = zahlungen.some((z) => z.datum === null || jahrVon(z.datum) > jahr);
      let zeitraum: { von: Tag; bis: Tag } | null = null;
      if (l.hat("zeitraum")) {
        const z = l.abschnitt("zeitraum");
        zeitraum = { von: z.tag("von"), bis: z.tag("bis") };
        z.unbekannteFelder();
        if (zeitraum.von > zeitraum.bis) l.melde("„zeitraum“ endet vor seinem Beginn.");
        if (jahrVon(zeitraum.von) !== jahr) l.melde(`„zeitraum“ muss in ${jahr} beginnen.`);
        if (jahrVon(zeitraum.bis) > jahr && offen) {
          l.melde("Die Rechnung ist am Jahresende ganz oder teilweise offen und betrifft auch das nächste Jahr. Das wird nicht unterstützt.");
        }
      }
      const anbieter = ust.auslandsrechnungen || l.hat("anbieter") ? l.auswahl("anbieter", ANBIETER) : "inland";
      if (anbieter !== "inland" && !ust.auslandsrechnungen) l.melde("Der Anbieter sitzt im Ausland, aber umsatzsteuer.auslandsrechnungen ist false.");
      const ausland = anbieter === "inland" ? null : leseAusland(l.abschnitt("ausland"), anbieter, betrag, ust.status);
      if (ausland && ausland.leistungsdatum > `${jahr}-12-31`) {
        if (offen) l.melde(`Die Leistung liegt nach ${jahr} und ist am Jahresende nicht vollständig bezahlt. Sie gehört in das nächste Jahr.`);
        else if (zeitraum === null) l.melde(`Die Leistung reicht über ${jahr} hinaus. Bitte „zeitraum“ angeben.`);
      }
      const vorsteuer = l.hat("vorsteuer") ? l.positiv("vorsteuer") : 0;
      if (vorsteuer > 0) {
        if (ust.status !== "vorsteuerabzug") l.melde("Vorsteuer darf nur abziehen, wer dazu berechtigt ist (umsatzsteuer.status „vorsteuerabzug“). Sonst den vollen Betrag als Kosten eintragen.");
        if (ausland) l.melde("„vorsteuer“ gilt nur für deutsche Rechnungen.");
        if (vorsteuer > hoechsteVorsteuer(betrag, jahr)) l.melde(`${alsText(vorsteuer)} Vorsteuer passt nicht zum Betrag.`);
      }
      let nebenleistung: Nebenleistung | null = null;
      if (l.hat("nebenleistung")) {
        const n = l.abschnitt("nebenleistung");
        nebenleistung = leseNebenleistung(n);
        n.unbekannteFelder();
        if (zeitraum && nebenleistung.steuer !== "keine") l.melde("„nebenleistung“ und „zeitraum“ zusammen werden nicht unterstützt.");
      }
      const leistungsdatum = vorsteuer > 0 ? l.tag("leistungsdatum") : null;
      return { ...basis, art, kategorie: kategorie(), betrag, zahlungen, zeitraum, vorsteuer, leistungsdatum, ausland, nebenleistung, gruendungskosten: l.hat("gruendungskosten") && l.antwort("gruendungskosten") };
    }
    case "abgrenzung-aufloesung": {
      const steuerlichSchonAbgezogen = l.hat("steuerlichSchonAbgezogen") && l.antwort("steuerlichSchonAbgezogen");
      return { ...basis, art, kategorie: kategorie(), betrag: l.groesserNull("betrag"), steuerlichSchonAbgezogen };
    }
    case "kostenerstattung":
      return { ...basis, art, kategorie: kategorie(), betrag: l.groesserNull("betrag") };
    case "abschlusskosten-vorjahr":
      return { ...basis, art, betrag: l.positiv("betrag"), erledigt: l.antwort("erledigt") };
    case "offene-rechnung-bezahlt":
      return { ...basis, art, betrag: l.groesserNull("betrag") };
    case "einlage":
      return { ...basis, art, betrag: l.groesserNull("betrag"), gesellschafter: gesellschaft.gesellschafter.length > 1 ? (lesePerson(l, gesellschaft.gesellschafter)?.name ?? null) : null };
    case "ausschuettung":
      return { ...basis, art, betrag: l.groesserNull("betrag"), steuer: leseAusschuettungssteuer(l, gesellschaft) };
    case "darlehen-verlust": {
      const anlass = l.auswahl("anlass", ["verzicht", "ausfall"] as const);
      const betrag = l.groesserNull("betrag");
      const werthaltig = l.positiv("werthaltig");
      const hoechsterAnteil = l.prozent("hoechsterAnteil", 100);
      const beteiligung = hoechsterAnteil === 0 && !l.hat("beteiligung") ? null : l.text("beteiligung");
      if (beteiligung === null && werthaltig > 0) l.melde("Ohne Anteile gibt es keine Einlage. „werthaltig“ ist dann \"0,00\".");
      if (werthaltig > betrag) l.melde("„werthaltig“ ist höher als „betrag“.");
      if (anlass === "ausfall" && werthaltig !== 0) l.melde("Bei einem Ausfall ist nichts mehr werthaltig. „werthaltig“ ist dann \"0,00\".");
      const streng = hoechsterAnteil > ladeWissen("darlehenskrise", jahr).wert("abzugsverbot") * EIN_PROZENT;
      if (!streng) l.nur("nahestehend", false, "Die Holding steht jemandem nahe, der mit mehr als 25 % beteiligt ist oder war (§ 8b Abs. 3 Satz 5 KStG). Das wird nicht unterstützt.");
      return { ...basis, art, darlehen: l.text("darlehen"), betrag, anlass, werthaltig, beteiligung, hoechsterAnteil, gegenbeweis: streng ? l.antwort("gegenbeweis") : null };
    }
    case "zinsverzicht": {
      const v = { darlehen: l.text("darlehen"), beteiligung: l.text("beteiligung"), betrag: l.groesserNull("betrag"), werthaltig: l.positiv("werthaltig"), hoechsterAnteil: l.prozent("hoechsterAnteil", 100) };
      const nahestehend = l.antwort("nahestehend");
      if (v.werthaltig > v.betrag) l.melde("„werthaltig“ ist höher als „betrag“.");
      if (v.werthaltig < v.betrag && (nahestehend || v.hoechsterAnteil > ladeWissen("darlehenskrise", jahr).wert("abzugsverbot") * EIN_PROZENT)) l.melde("Ob der Verlust aus offenen Zinsen bei mehr als 25 % Anteil oder einer nahestehenden Person abziehbar ist (§ 8b Abs. 3 KStG), haben wir nicht belegt. Das wird nicht unterstützt. Bitte an eine Steuerberatung wenden.");
      return { ...basis, art, ...v };
    }
    case "darlehen-verkauf":
      return { ...basis, art, darlehen: l.text("darlehen"), preis: l.positiv("preis"), kosten: l.positiv("kosten"), hoechsterAnteil: l.prozent("hoechsterAnteil", 100), nahestehend: l.antwort("nahestehend") };
    case "zinspause": {
      const von = l.tag("von");
      const bis = l.hat("bis") && l.roh("bis") !== null ? l.tag("bis") : null;
      if (von < datum) l.melde("„von“ liegt vor „datum“. Auf schon entstandene Zinsen verzichtet der Vorgang „zinsverzicht“.");
      if (jahrVon(von) !== jahr) l.melde(`„von“ liegt nicht in ${jahr}. Trag den Vorgang in dem Jahr ein, in dem die Zinsen aufhören.`);
      if (bis !== null && bis < von) l.melde("„bis“ liegt vor „von“.");
      return { ...basis, art, darlehen: l.text("darlehen"), von, bis };
    }
    case "darlehen-auszahlung":
    case "darlehen-rueckzahlung":
    case "zinszahlung":
      return { ...basis, art, darlehen: l.text("darlehen"), betrag: l.groesserNull("betrag") };
    case "wandlung": {
      const anteil = l.prozent("anteil", 100);
      if (anteil === 0) l.melde("„anteil“ muss größer als 0 sein.");
      return {
        ...basis, art, darlehen: l.text("darlehen"), beteiligung: l.text("beteiligung"), anteil,
        zinsen: l.auswahl("zinsen", ["gewandelt", "bar"]), mitAbschlag: l.antwort("mitAbschlag"),
        wertDerForderung: l.hat("wertDerForderung") && l.roh("wertDerForderung") !== null ? l.groesserNull("wertDerForderung") : null,
      };
    }
    case "bankzinsen": {
      const betrag = l.groesserNull("betrag");
      return { ...basis, art, betrag, ...leseSteuerabzug(l, betrag, jahr, false) };
    }
    case "steuerzahlung": {
      const steuer = l.auswahl("steuer", STEUERARTEN);
      const fuerJahr = l.ganzeZahl("fuerJahr", 2000, jahr);
      const betrag = l.betrag("betrag");
      const erledigt = l.jaNein("erledigt", false);
      if (erledigt && (fuerJahr === jahr || steuer === "kapitalertragsteuer")) l.melde("„erledigt“ gibt es nur für Körperschaftsteuer, Soli, Gewerbesteuer und Umsatzsteuer aus Vorjahren.");
      return { ...basis, art, steuer, fuerJahr, betrag, erledigt };
    }
  }
}

function leseWertminderung(l: HoldingLeser): Wertminderung {
  l.nur("dauerhaft", true, "Nur eine voraussichtlich dauerhafte Wertminderung wird abgeschrieben. Ist der Wert nur vorübergehend gesunken, den Eintrag weglassen.");
  return { beteiligung: l.text("beteiligung"), wert: l.positiv("wert"), nachweis: l.text("nachweis"), beleg: l.textOderNull("beleg") };
}

function doppelte(werte: readonly string[]): string[] {
  return [...new Set(werte.filter((w, i) => werte.indexOf(w) !== i))];
}

/** Stände eines Geldkontos im Jahr. `jahresende` kommt als Stand am 31.12. dazu. */
export function leseGeldstaende(l: HoldingLeser, feld: string, jahr: number, jahresende: Cent | null): { datum: Tag; betrag: Cent; beleg: string | null }[] {
  const staende = l.hat(feld) ? l.liste(feld, (s) => {
    const stand = { datum: s.tag("datum"), betrag: s.betrag("betrag"), beleg: s.textOderNull("beleg") };
    if (jahrVon(stand.datum) !== jahr) s.melde(`„datum“ liegt nicht in ${jahr}.`);
    return stand;
  }) : [];
  for (const t of doppelte(staende.map((s) => s.datum))) l.melde(`„${feld}“: Für ${tagAlsText(t)} gibt es mehrere Stände.`);
  const ende = tag(jahr, 12, 31);
  const amEnde = staende.find((s) => s.datum === ende);
  if (jahresende === null) return staende;
  if (amEnde && amEnde.betrag !== jahresende) l.melde(`Zum 31.12.${jahr} stehen zwei verschiedene Stände in der Datei: ${alsText(amEnde.betrag)} und ${alsText(jahresende)}.`);
  return amEnde ? staende : [...staende, { datum: ende, betrag: jahresende, beleg: null }];
}

/** `gruendung`: Im Gründungsjahr gibt es kein Vorjahr. */
export function leseGesellschaftsangaben(l: HoldingLeser, jahr: number, gruendung: boolean): Gesellschaftsangaben {
  const steuernummer = l.text("steuernummer");
  if (!STEUERNUMMER.test(steuernummer)) l.melde(STEUERNUMMER_FALSCH);
  const plz = l.text("plz");
  if (!/^\d{5}$/.test(plz)) l.melde("„plz“ muss fünf Ziffern haben.");
  if (gruendung && l.hat("vorjahrBeginn")) l.melde("„vorjahrBeginn“ gibt es im Gründungsjahr nicht. Bitte das Feld weglassen.");
  const vorjahrBeginn = gruendung ? null : l.tag("vorjahrBeginn");
  if (vorjahrBeginn !== null && jahrVon(vorjahrBeginn) !== jahr - 1) l.melde(`„vorjahrBeginn“ muss im Jahr ${jahr - 1} liegen. Meist ist es "${tag(jahr - 1, 1, 1)}", nach einer Gründung in ${jahr - 1} der Tag beim Notar.`);
  return {
    steuernummer, plz, vorjahrBeginn,
    strasse: l.text("strasse"), hausnummer: l.text("hausnummer"), ort: l.text("ort"), geschaeftstaetigkeit: l.text("geschaeftstaetigkeit"),
  };
}

function leseEBilanz(l: HoldingLeser, jahr: number, gruendung: boolean): EBilanzangaben {
  const angaben = {
    ...leseGesellschaftsangaben(l, jahr, gruendung),
    fruehereAbschreibungen: l.liste("fruehereAbschreibungen", (a) => ({ beteiligung: a.text("beteiligung"), betrag: a.groesserNull("betrag") })),
  };
  l.unbekannteFelder();
  return angaben;
}

/** Mehrere Gesellschafter: Die Anteile ergeben das Stammkapital, und Zuzahlungen folgen ihnen. */
function pruefeGesellschafter({ gesellschaft: { gesellschafter }, vorgaenge }: Holding, stammkapital: Cent, fehler: string[]): void {
  if (gesellschafter.length < 2) return;
  const zusammen = summe(gesellschafter.map((g) => g.anteil ?? 0));
  if (zusammen !== stammkapital) {
    fehler.push(`gesellschaft: Die Anteile ergeben zusammen ${alsText(zusammen)}, das Stammkapital beträgt ${alsText(stammkapital)}. Eigene Anteile der Gesellschaft werden nicht unterstützt.`);
    return;
  }
  const einlagen = vorgaenge.filter((v) => v.art === "einlage");
  const gesamt = summe(einlagen.map((v) => v.betrag));
  for (const g of gesellschafter) {
    const gezahlt = summe(einlagen.filter((v) => v.gesellschafter === g.name).map((v) => v.betrag));
    const soll = anteil(gesamt, g.anteil ?? 0, stammkapital);
    if (Math.abs(gezahlt - soll) > RUNDUNG_CENT) fehler.push(`${g.name} hat in diesem Jahr ${alsText(gezahlt)} in die Kapitalrücklage gezahlt, nach dem Anteil am Stammkapital wären es ${alsText(soll)}. Zahlt jemand mehr als seinen Teil, kann das eine Schenkung an die anderen sein (§ 7 Abs. 8 ErbStG). Das wird nicht unterstützt.`);
  }
}

/** Im Gründungsjahr gibt es nichts aus früheren Jahren und nichts vor dem Notartermin. */
function pruefeGruendungsjahr(h: Holding, g: NonNullable<Holding["gruendung"]>, eroeffnung: boolean, fehler: string[]): void {
  fehler.push(...pruefeEinzahlung(g, h.gesellschaft.rechtsform), ...pruefeEinzahlungJePerson(g, h.gesellschaft.rechtsform, h.gesellschaft.gesellschafter, eroeffnung));
  const { status, voranmeldung } = h.umsatzsteuer;
  if (status !== "nicht-unternehmer" && voranmeldung === "quartal" && ladeWissen("umsatzsteuer", h.jahr).wert("gruenderMonatlich") === 1) {
    fehler.push(`umsatzsteuer: Wer ${h.jahr} als Unternehmer anfängt, meldet die Umsatzsteuer jeden Monat (§ 18 Abs. 2 Satz 4 UStG). Bitte „voranmeldung“ auf "monat" setzen.`);
  }
  for (const b of h.beteiligungen) if (b.anteilJahresbeginn > 0) fehler.push(`„${b.name}“: „anteilJahresbeginn“ muss im Gründungsjahr "0" sein. Am 1. Januar gab es die Holding noch nicht.`);
  for (const v of h.vorgaenge) {
    const tage = [v.datum, ...(v.art === "kosten" ? [v.zeitraum?.von, v.leistungsdatum, v.ausland?.leistungsdatum, ...v.zahlungen.map((z) => z.datum)] : [])];
    if (tage.some((t) => t && t < g.vertrag)) fehler.push(`${v.text} (${tagAlsText(v.datum)}): Ein Tag liegt vor dem Notartermin am ${tagAlsText(g.vertrag)}. Kosten der Gründer aus dieser Zeit sind nicht Kosten der Gesellschaft. Das wird nicht unterstützt.`);
    if (v.art === "abschlusskosten-vorjahr" || v.art === "abgrenzung-aufloesung" || (v.art === "steuerzahlung" && v.fuerJahr < h.jahr)) fehler.push(`${v.text} (${tagAlsText(v.datum)}): Im Gründungsjahr gibt es nichts aus einem Vorjahr.`);
  }
}

/** Regeln, die mehrere Angaben zugleich betreffen */
function pruefe(h: Holding, eroeffnung: boolean, fehler: string[]): void {
  for (const n of doppelte([...h.beteiligungen, ...h.darlehen].map((x) => x.konto))) fehler.push(`Das Konto ${n} ist mehrfach vergeben.`);
  for (const n of doppelte(h.beteiligungen.map((x) => x.name))) fehler.push(`Die Beteiligung „${n}“ gibt es mehrfach.`);
  for (const n of doppelte(h.darlehen.map((x) => x.name))) fehler.push(`Das Darlehen „${n}“ gibt es mehrfach.`);
  const beteiligungen = new Set(h.beteiligungen.map((x) => x.name));
  const darlehen = new Map(h.darlehen.map((x) => [x.name, x]));
  for (const v of [...h.vorgaenge, ...h.jahresende.wertminderungen]) {
    if ("beteiligung" in v && v.beteiligung !== null && !beteiligungen.has(v.beteiligung)) fehler.push(`Die Beteiligung „${v.beteiligung}“ fehlt in der Liste „beteiligungen“.`);
    if ("darlehen" in v && !darlehen.has(v.darlehen)) fehler.push(`Das Darlehen „${v.darlehen}“ fehlt in der Liste „darlehen“.`);
  }
  for (const v of h.vorgaenge) {
    if ((v.art !== "darlehen-verlust" && v.art !== "zinsverzicht") || v.beteiligung === null) continue;
    const b = h.beteiligungen.find((x) => x.name === v.beteiligung);
    const anteil = Math.max(b?.anteilJahresbeginn ?? 0, b ? anteilJahresende(h, b.name, b.anteilJahresbeginn) : 0);
    if (v.hoechsterAnteil < anteil) fehler.push(`${v.text}: „hoechsterAnteil“ ist kleiner als der Anteil an „${v.beteiligung}“ laut dieser Datei. Gemeint ist der höchste Anteil, den die Holding je hatte.`);
  }
  for (const v of h.vorgaenge) {
    const d = v.art === "darlehen-verlust" ? darlehen.get(v.darlehen) : undefined;
    if (v.art !== "darlehen-verlust" || !d) continue;
    if (v.beteiligung === null && d.art === "darlehen") fehler.push(`${v.text}: „beteiligung“ fehlt.`);
    if (d.art === "wandeldarlehen" && v.anlass === "verzicht") fehler.push(`${v.text}: Der Verzicht auf ein Wandeldarlehen wird nicht unterstützt.`);
    if (d.art === "safe" && (v.anlass === "verzicht" || v.gegenbeweis !== false)) fehler.push(`${v.text}: Bei einem SAFE geht nur ein Ausfall bei mehr als 25 % Anteil ohne Nachweis nach § 8b Abs. 3 Satz 7 KStG. Nur dann ist sicher, dass der Verlust nicht abziehbar ist. Sonst ist es offen.`);
  }
  const frueher = h.ebilanz?.fruehereAbschreibungen ?? [];
  for (const n of doppelte(frueher.map((x) => x.beteiligung))) fehler.push(`ebilanz: Für „${n}“ gibt es mehrere frühere Abschreibungen. Bitte zusammenzählen.`);
  for (const { beteiligung: name } of frueher) {
    if (!h.beteiligungen.some((b) => b.name === name && b.anteilJahresbeginn > 0)) fehler.push(`ebilanz: „${name}“ hat eine frühere Abschreibung, steht aber am Jahresanfang nicht in der Liste „beteiligungen“.`);
  }
  for (const n of doppelte(h.jahresende.wertminderungen.map((x) => x.beteiligung))) fehler.push(`Für „${n}“ gibt es mehrere Wertminderungen.`);

  const plan = kontenplan(h);
  const { salden } = h.vorjahr;
  const saldo = (konto: string): Cent => salden.get(konto) ?? 0;
  let aktiva = 0;
  let passiva = 0;
  for (const [nummer, cent] of salden) {
    const konto = plan.get(nummer);
    if (!konto || (konto.art !== "aktiv" && konto.art !== "passiv") || nummer === "2040") {
      fehler.push(`vorjahr: Konto ${nummer} ist als Anfangssaldo nicht möglich. Beteiligungen und Darlehen müssen auch in ihren Listen stehen.`);
      continue;
    }
    if (cent > 0 && nummer === NICHT_EINGEFORDERT) fehler.push(`vorjahr: ${NUR_NEGATIV}`);
    if (cent < 0 && nummer !== "2020" && nummer !== "2030" && nummer !== NICHT_EINGEFORDERT) fehler.push(`vorjahr: Konto ${nummer} darf nicht negativ sein.`);
    if (konto.art === "aktiv") aktiva += cent;
    else passiva += cent;
  }
  if (aktiva !== passiva) fehler.push(`vorjahr: Die Salden gehen nicht auf. Vermögen ${alsText(aktiva)}, Kapital und Schulden ${alsText(passiva)}.`);
  if (saldo("2000") <= 0) fehler.push("vorjahr: Das Stammkapital (Konto 2000) fehlt.");
  else pruefeGesellschafter(h, saldo("2000"), fehler);
  for (const [konto, art] of [["1200", "Ausleihungen"], ["1310", "an-gesellschafter"], ["2310", "vom-gesellschafter"]] as const) {
    const liste = h.darlehen.filter((d) => (art === "Ausleihungen" ? !d.art.includes("gesellschafter") : d.art === art));
    const zinsen = summe(liste.map((d) => d.zinsenJahresbeginn));
    if (zinsen !== saldo(konto)) fehler.push(`vorjahr: Konto ${konto} hat ${alsText(saldo(konto))}, die Darlehen nennen aber ${alsText(zinsen)} offene Zinsen („zinsenJahresbeginn“).`);
  }
  if (!h.gruendung) fehler.push(...pruefeStand(einlagenstand(saldo), h.gesellschaft.rechtsform, h.jahr, false).map((f) => `vorjahr: ${f}`));
  if (h.depot) fehler.push(...pruefeDepotanfang(h.depot, salden));
  if (h.gruendung) pruefeGruendungsjahr(h, h.gruendung, eroeffnung, fehler);
  else if (h.vorgaenge.some((v) => v.art === "kosten" && v.gruendungskosten)) fehler.push("„gruendungskosten“ gibt es nur im Jahr der Gründung, zusammen mit dem Abschnitt „gruendung“.");
  for (const b of h.beteiligungen) {
    if (b.anteilJahresbeginn > 0 && !salden.has(b.konto)) fehler.push(`vorjahr: Für „${b.name}“ fehlt der Buchwert auf Konto ${b.konto}. Ist er wirklich 0, wird das nicht unterstützt.`);
    if (b.anteilJahresbeginn === 0 && salden.has(b.konto)) fehler.push(`„${b.name}“ hat einen Buchwert, aber „anteilJahresbeginn“ ist 0.`);
  }

  for (const b of h.beteiligungen) {
    const konto = einlagenkonto(b.konto);
    if (!h.vorgaenge.some((v) => v.art === "anteilsverkauf" && v.beteiligung === b.name)) continue;
    if (b.ausstehendeEinlage !== 0 || saldo(konto) !== 0) fehler.push(`„${b.name}“: Verkauf von Anteilen mit offener Einlage wird nicht unterstützt. Käufer und Verkäufer können beide dafür haften (§ 16 Abs. 2 GmbHG).`);
  }

  if (h.annahmen.wandlung === null && h.vorgaenge.some((v) => v.art === "wandlung")) {
    fehler.push("annahmen: Ein Wandeldarlehen wurde gewandelt. Ob dabei ein Gewinn entsteht, ist amtlich nicht geklärt. Das Programm kann nur ohne Gewinn rechnen. Bitte bewusst wählen: \"wandlung\": \"ohne-gewinn\".");
  }
  if (h.annahmen.safe === null && h.darlehen.some((d) => d.art === "safe")) {
    fehler.push("annahmen: Wie ein SAFE beim Investor behandelt wird, ist nicht geklärt. Bitte bewusst wählen: \"safe\": \"wie-forderung\" oder \"wie-anteil\".");
  }
}

/** Liest und prüft den Inhalt einer Holdingdatei. Bei jedem Fehler wird abgebrochen. `laufend`: Die Werte zum 31.12. dürfen noch fehlen. `eroeffnung`: nur für die Eröffnungsbilanz, auch offene Einlagen zum 31.12. zählen nicht. */
export function leseHolding(json: string, { eroeffnung = false, laufend = eroeffnung }: { eroeffnung?: boolean; laufend?: boolean } = {}): Holding {
  const daten = leseJson(json);
  if (!istObjekt(daten)) throw new SteuernFehler("Die Datei muss ein JSON-Objekt enthalten.");
  if (daten["format"] !== HOLDING_FORMAT) {
    throw new SteuernFehler(`Unbekanntes Format „${String(daten["format"])}“. Erwartet wird "format": "${HOLDING_FORMAT}".`);
  }
  const fehler: string[] = [];
  const kopf = new HoldingLeser(daten, "Datei", fehler);
  kopf.roh("format");
  const jahr = kopf.ganzeZahl("jahr", 2000, 2100);
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  ladeWissen("koerperschaftsteuer", jahr);

  const g = kopf.abschnitt("gesellschaft");
  const gesellschaft: Gesellschaft = {
    name: g.text("name"),
    rechtsform: g.auswahl("rechtsform", HOLDING_RECHTSFORMEN),
    sitz: g.text("sitz"),
    hebesatz: g.ganzeZahl("hebesatz", ladeWissen("gewerbesteuer", jahr).wert("mindesthebesatz"), 2000),
    gesellschafter: leseGesellschafter(g),
    kirchensteuer: g.antwort("kirchensteuer"),
  };
  g.unbekannteFelder();
  const z = kopf.abschnitt("zweck");
  const zweck = { lautVertrag: z.auswahl("lautVertrag", ZWECKE), tatsaechlich: z.auswahl("tatsaechlich", ZWECKE), imJahrGeaendert: z.antwort("imJahrGeaendert") };
  z.unbekannteFelder();
  const umsatzsteuer = leseUmsatzsteuer(kopf.abschnitt("umsatzsteuer"), jahr);
  const mehrere = gesellschaft.gesellschafter.length > 1;
  leseAusschluesse(kopf.abschnitt("ausschluss"), mehrere);
  let annahmen: Annahmen = { wandlung: null, safe: null };
  if (kopf.hat("annahmen")) {
    const a = kopf.abschnitt("annahmen");
    annahmen = {
      wandlung: a.hat("wandlung") ? a.auswahl("wandlung", WANDLUNG_ANNAHMEN) : null,
      safe: a.hat("safe") ? a.auswahl("safe", SAFE_ANNAHMEN) : null,
    };
    a.unbekannteFelder();
  }
  const wahlrechte: Wahlrechte = { kleineAbgrenzung: null };
  if (kopf.hat("wahlrechte")) {
    const w = kopf.abschnitt("wahlrechte");
    if (w.hat("kleineAbgrenzung")) wahlrechte.kleineAbgrenzung = w.auswahl("kleineAbgrenzung", KLEINE_ABGRENZUNG);
    w.unbekannteFelder();
  }
  const gruendung = kopf.hat("gruendung") ? leseGruendung(kopf.abschnitt("gruendung"), jahr, { jePerson: mehrere, eroeffnung }) : null;
  if (gruendung && kopf.hat("vorjahr")) kopf.melde("Bitte nur „gruendung“ oder nur „vorjahr“ angeben. Im Jahr der Gründung gibt es kein Vorjahr.");
  const vorjahr = gruendung ? anfangswerte(gruendung) : leseVorjahr(kopf.abschnitt("vorjahr"), jahr);
  const einlagen = leseEinlagen(kopf, jahr, gruendung ? new Map() : vorjahr.salden);
  const beteiligungen = kopf.liste("beteiligungen", leseBeteiligung);
  const darlehen = kopf.liste("darlehen", (l) => leseDarlehen(l, gesellschaft.gesellschafter));
  const vorgaenge = kopf.liste("vorgaenge", (l) => leseVorgang(l, jahr, umsatzsteuer, gesellschaft));
  const e = laufend && !kopf.hat("jahresende") ? new HoldingLeser({}, "jahresende", fehler) : kopf.abschnitt("jahresende");
  const bankFehlt = laufend && !e.hat("bank");
  const jahresende = {
    bank: e.amJahresende("bank", laufend),
    rueckstellungAbschluss: e.amJahresende("rueckstellungAbschluss", laufend),
    wertminderungen: laufend && !e.hat("wertminderungen") ? [] : e.liste("wertminderungen", leseWertminderung),
  };
  const kontostaende = leseGeldstaende(kopf, "kontostaende", jahr, bankFehlt ? null : jahresende.bank);
  e.unbekannteFelder();
  const ebilanz = kopf.hat("ebilanz") ? leseEBilanz(kopf.abschnitt("ebilanz"), jahr, gruendung !== null) : null;
  const depot = kopf.hat("depot") ? leseDepot(kopf.abschnitt("depot"), jahr, laufend) : null;
  kopf.unbekannteFelder();
  const holding: Holding = { jahr, gesellschaft, zweck, umsatzsteuer, annahmen, wahlrechte, gruendung, vorjahr, einlagen, beteiligungen, darlehen, vorgaenge, jahresende, kontostaende, ebilanz, depot };
  if (fehler.length === 0) pruefe(holding, eroeffnung, fehler);
  if (fehler.length > 0) throw new SteuernFehler(fehler);
  return holding;
}
