/** Kalendertag als "JJJJ-MM-TT". Zeichenketten in diesem Format lassen sich direkt vergleichen. */
export type Tag = string;

const TAG_MS = 86_400_000;

export function tag(jahr: number, monat: number, tagImMonat: number): Tag {
  // Den gibt es in jedem Monat. Ohne Umweg über Date, denn hier entsteht fast jedes Datum.
  if (jahr >= 1000 && jahr <= 9999 && monat >= 1 && monat <= 12 && tagImMonat >= 1 && tagImMonat <= 28 && Number.isInteger(jahr) && Number.isInteger(monat) && Number.isInteger(tagImMonat)) {
    return `${jahr}-${monat < 10 ? "0" : ""}${monat}-${tagImMonat < 10 ? "0" : ""}${tagImMonat}`;
  }
  return new Date(Date.UTC(jahr, monat - 1, tagImMonat)).toISOString().slice(0, 10);
}

export function istTag(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const [jahr, monat, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return jahr >= 1900 && monat >= 1 && monat <= 12 && t >= 1 && tag(jahr, monat, t) === text;
}

export const jahrVon = (t: Tag): number => Number(t.slice(0, 4));
export const monatVon = (t: Tag): number => Number(t.slice(5, 7));
const ms = (t: Tag): number => Date.parse(`${t}T00:00:00Z`);

export function plusTage(t: Tag, tage: number): Tag {
  return new Date(ms(t) + tage * TAG_MS).toISOString().slice(0, 10);
}

/** Tage von `a` bis `b`, negativ, wenn `b` davor liegt */
export function tageZwischen(a: Tag, b: Tag): number {
  return Math.round((ms(b) - ms(a)) / TAG_MS);
}

/** Letzter Tag des Monats, der `monate` nach dem Monat von `t` liegt. */
export function monatsende(t: Tag, monate = 0): Tag {
  return tag(jahrVon(t), monatVon(t) + monate + 1, 0);
}

/** Derselbe Tag `monate` später. Fehlt er im Zielmonat, dessen letzter Tag (§ 188 Abs. 2 und 3 BGB). */
export function plusMonate(t: Tag, monate: number): Tag {
  const gleicherTag = tag(jahrVon(t), monatVon(t) + monate, Number(t.slice(8, 10)));
  return frueherer(gleicherTag, monatsende(t, monate));
}

export function frueherer(a: Tag, b: Tag): Tag {
  return a < b ? a : b;
}
export function spaeterer(a: Tag, b: Tag): Tag {
  return a > b ? a : b;
}

/** Ostersonntag nach dem gregorianischen Kalender (Verfahren von Meeus/Jones/Butcher). */
export function ostersonntag(jahr: number): Tag {
  const a = jahr % 19;
  const b = Math.floor(jahr / 100);
  const c = jahr % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return tag(jahr, Math.floor(n / 31), (n % 31) + 1);
}

/** Feiertage, die in allen Bundesländern gelten. */
export function bundesweiteFeiertage(jahr: number): ReadonlyMap<Tag, string> {
  const ostern = ostersonntag(jahr);
  return new Map([
    [tag(jahr, 1, 1), "Neujahr"],
    [plusTage(ostern, -2), "Karfreitag"],
    [plusTage(ostern, 1), "Ostermontag"],
    [tag(jahr, 5, 1), "Tag der Arbeit"],
    [plusTage(ostern, 39), "Christi Himmelfahrt"],
    [plusTage(ostern, 50), "Pfingstmontag"],
    [tag(jahr, 10, 3), "Tag der Deutschen Einheit"],
    [tag(jahr, 12, 25), "1. Weihnachtstag"],
    [tag(jahr, 12, 26), "2. Weihnachtstag"],
  ]);
}

/**
 * Feiertage, die nur in einzelnen Ländern oder Orten gelten. Sie verschieben keine Frist, denn das Bundesland ist nicht bekannt.
 * Trifft einer eine Frist, muss das Programm darauf hinweisen. Ostersonntag und Pfingstsonntag (Brandenburg) sind ohnehin Sonntage.
 */
export function landesfeiertage(jahr: number): ReadonlyMap<Tag, string> {
  // Mittwoch vor dem 23. November
  const bussUndBettag = [16, 17, 18, 19, 20, 21, 22].map((t) => tag(jahr, 11, t)).find((t) => new Date(ms(t)).getUTCDay() === 3) ?? "";
  return new Map([
    [tag(jahr, 1, 6), "Heilige Drei Könige"],
    [tag(jahr, 3, 8), "Frauentag"],
    [plusTage(ostersonntag(jahr), 60), "Fronleichnam"],
    [tag(jahr, 8, 8), "Augsburger Friedensfest"],
    [tag(jahr, 8, 15), "Mariä Himmelfahrt"],
    [tag(jahr, 9, 20), "Weltkindertag"],
    [tag(jahr, 10, 31), "Reformationstag"],
    [tag(jahr, 11, 1), "Allerheiligen"],
    [bussUndBettag, "Buß- und Bettag"],
  ]);
}

/** Nur für `keinWerktag`, weil jede Frist danach fragt. Nach außen geht diese Map nie, sonst könnte jemand sie ändern. */
const feiertageJeJahr = new Map<number, ReadonlyMap<Tag, string>>();

/** Warum an diesem Tag keine Frist endet (§ 108 Abs. 3 AO), sonst null. */
export function keinWerktag(t: Tag): string | null {
  const jahr = jahrVon(t);
  let feiertage = feiertageJeJahr.get(jahr);
  if (!feiertage) feiertageJeJahr.set(jahr, feiertage = bundesweiteFeiertage(jahr));
  const feiertag = feiertage.get(t);
  if (feiertag) return feiertag;
  const wochentag = new Date(ms(t)).getUTCDay();
  if (wochentag === 6) return "Samstag";
  if (wochentag === 0) return "Sonntag";
  return null;
}

export function naechsterWerktag(t: Tag): Tag {
  let ergebnis = t;
  while (keinWerktag(ergebnis)) ergebnis = plusTage(ergebnis, 1);
  return ergebnis;
}

/** "10.02.2026" */
export function tagAlsText(t: Tag): string {
  return `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;
}
