---
titel: "Haus oder Wohnung verkaufen: Wann ist der Gewinn steuerfrei?"
suchtitel: "Haus verkaufen: Steuer, zehn Jahre, eigene Nutzung"
beschreibung: "Nach zehn Jahren ist der private Verkauf steuerfrei, bei eigener Nutzung oft schon vorher. So zählst du die Frist und rechnest den Gewinn."
kurz: "Liegen zwischen Kaufvertrag und Verkaufsvertrag mehr als zehn Jahre, ist der Gewinn aus einem privaten Verkauf steuerfrei. Vorher ist er frei, wenn du immer selbst dort gewohnt hast oder im Jahr des Verkaufs und in den zwei Jahren davor. Sonst versteuerst du den Gewinn mit deinem persönlichen Steuersatz, und abgezogene Abschreibung kommt wieder dazu."
reihe: 38
veroeffentlicht: "2027-01-02"
geaendert: "2027-01-02"
geprueft: "2027-01-02"
lage: [immobilien, familie-erbe]
stichworte: [immobilie, vermietung, einkommensteuer]
quellen:
  - text: "§ 23 EStG: private Verkäufe, zehn Jahre, Freigrenze"
    url: https://www.gesetze-im-internet.de/estg/__23.html
  - text: "§ 52 EStG: Ausnahme bei Scheidung gilt für offene Fälle"
    url: https://www.gesetze-im-internet.de/estg/__52.html
  - text: "BMF-Schreiben vom 05.10.2000 zu § 23 EStG mit Änderungen, Handbuch 2025, Anhang 26"
    url: https://esth.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-26/inhalt.html
  - text: "Einkommensteuer-Handbuch 2025, H 23: Verträge, Werbungskosten"
    url: https://esth.bundesfinanzministerium.de/esth/2025/A-Einkommensteuergesetz/II-Einkommen-2-24b/8-Die-einzelnen-Einkunftsarten-13-24b/g-Sonstige-Einkuenfte-22-23/Paragraf-23/inhalt.html
  - text: "BMF-Schreiben vom 26.03.2004: gewerblicher Grundstückshandel"
    url: https://esth.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-17/inhalt.html
---

## Beispiel mit erfundenen Zahlen

Nora hat im Juni 2018 ein Haus mit zwei Wohnungen gekauft und verkauft es im Mai 2025 für 640.000 Euro. Im Erdgeschoss mit 100&nbsp;m² hat sie immer selbst gewohnt, das Obergeschoss mit 60&nbsp;m² war vermietet. Die zehn Jahre sind noch nicht vorbei. Das Erdgeschoss ist trotzdem steuerfrei, das Obergeschoss nicht.

| Obergeschoss | Euro |
| --- | --- |
| Verkaufspreis | 240.000,00 |
| Kauf, Nebenkosten und Bau | −168.000,00 |
| Abschreibung, schon abgezogen | +19.200,00 |
| Kosten des Verkaufs | −6.000,00 |
| **Gewinn** | **85.200,00** |

Preis und Kosten werden nach der Fläche geteilt. Die 85.200 Euro kommen zu Noras übrigem Einkommen dazu. Bei einem Verkaufsvertrag ab dem 17. Juni 2028 wäre das ganze Haus steuerfrei.

**Mit deinen Zahlen rechnen:** Das Beispiel kommt aus `pnpm steuern immobilienverkauf beispiel/immobilienverkauf-2025.json`. Ohne Verkauf nennt dir der Befehl nur den ersten steuerfreien Tag. Die Steuer selbst rechnet er nicht. So ist die [Datei aufgebaut](https://github.com/hecker/steuer/blob/main/docs/immobilienverkaufsdatei.md). Was das Programm nicht kann, steht in [Was geht nicht](https://github.com/hecker/steuer/blob/main/docs/was-geht-nicht.md). Mit einer KI im Terminal hilft die [Anleitung zum Immobilienverkauf](https://github.com/hecker/steuer/blob/main/.agents/skills/immobilienverkauf/SKILL.md).

## So zählst du die zehn Jahre

- **Von Notarvertrag zu Notarvertrag.** Übergabe, Zahlung und Grundbuch zählen nicht.
- **Geerbt oder geschenkt:** Es zählt der letzte Kauf davor, also zum Beispiel der Kauf deiner Eltern, mit dessen Datum und Kosten.
- **Auf gekauftem Land gebaut:** Es zählt der Kauf des Landes.
- **Ende am Wochenende oder Feiertag:** Ob sich die Frist dann verschiebt, ist nicht amtlich geklärt. Unterschreib sicherheitshalber erst am Tag nach dem nächsten Werktag.

## Wann eigene Nutzung früher frei macht

Einer der beiden Wege reicht:

1. Du hast vom Kauf oder der Fertigstellung bis zur Übergabe immer selbst dort gewohnt.
2. Du hast im Jahr des Verkaufs und in den zwei Jahren davor ohne Unterbrechung dort gewohnt. Das erste und das letzte Jahr müssen nicht voll sein. Für einen Verkauf 2027 heißt das: am 31. Dezember 2025, im ganzen Jahr 2026 und am 1. Januar 2027.

| Wer dort wohnt | Zählt als eigene Nutzung |
| --- | --- |
| du, auch in einer nicht vermieteten Ferien&shy;wohnung | ja |
| dein Kind ohne Miete, solange es Kindergeld oder den Kinder&shy;freibetrag gibt | ja |
| dein Kind ohne Anspruch auf Kindergeld | nein |
| Eltern oder Geschwister, auch ohne Miete | nein |
| Mieter, auch nur in einem Zimmer | nein, für diesen Teil |

**Steht die Wohnung nach deinem Auszug leer,** kommt es auf den Weg an. Beim ersten Weg schadet das nicht, wenn du nachweisen kannst, dass du verkaufen wolltest. Hast du nicht immer selbst dort gewohnt, schadet der Leerstand nur dann nicht, wenn du im Jahr des Auszugs und in den zwei Jahren davor dort gewohnt hast.

**Bei einer Scheidung** gibt es eine weitere Ausnahme: Gehört der Verkauf zur Scheidungsvereinbarung oder zum Scheidungsverfahren, zählt die eigene Nutzung bis zur Trennung. Sie steht seit Dezember 2026 im Gesetz und gilt für alle offenen Fälle, also auch für frühere Verkäufe, wenn der Steuerbescheid noch geändert werden kann.

## Wie viel zu versteuern ist

- **Freigrenze:** Bleiben alle privaten Verkäufe eines Jahres zusammen unter 1.000 Euro Gewinn, ist er frei. Ab 1.000 Euro zählt alles. Auch [Bitcoin](/ratgeber/bitcoin-verkaufen-steuer) gehört in diese Summe.
- **Abschreibung:** Was du in der [Anlage V](/ratgeber/anlage-v-ausfuellen) abgezogen hast, erhöht den Gewinn.
- **Kosten:** Makler, Notar und Anzeigen senken den Gewinn. Musst du wegen des Verkaufs einen Kredit ablösen, zählt auch die Entschädigung an die Bank.
- **Jahr:** Versteuert wird, wenn das Geld kommt. Der Gewinn gehört in die Anlage SO.

## Häufige Fehler

- **Kurz vor dem Verkauf ein Zimmer vermieten.** Eine Grenze, bis zu der das nicht schadet, gibt es nicht.
- **Viele Objekte verkaufen.** Sind es mehr als drei in fünf Jahren, ist das in der Regel ein Gewerbe, und die Regeln für private Verkäufe gelten nicht. Geerbtes und lange Vermietetes zählt meist nicht mit.
- **Zwei Fristen verwechseln.** Hast du das [Elternhaus steuerfrei geerbt](/ratgeber/elternhaus-erben-steuerfrei), kann ein Verkauf in den ersten zehn Jahren Erbschaftsteuer auslösen, auch wenn die Einkommensteuer keine Rolle spielt.
- **Die zehn Jahre auf eine Firma übertragen.** Für UG und GmbH gilt die Frist nicht. Was das ausmacht, zeigt das Beispiel zur [Ferienwohnung](/ratgeber/ferienwohnung-privat-oder-gmbh).

## Wann du Hilfe holen solltest

Bevor du den Vertrag unterschreibst, wenn die zehn Jahre knapp sind, du umgezogen bist, ein Teil betrieblich genutzt wird, du in den letzten Jahren schon andere Objekte verkauft hast oder eine Scheidung läuft.
