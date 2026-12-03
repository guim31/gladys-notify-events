# Notify.Events

Sende die Benachrichtigungen deiner Gladys-Szenen an alle Messenger, die [Notify.Events](https://notify.events/) erreicht: Telegram, Slack, Discord, Microsoft Teams, E-Mail, SMS, Sprachanrufe, seine Mobil-App… Ein Notify.Events-Kanal fasst die Empfänger zusammen; Gladys sendet an den Kanal.

> Developed without the hardware: feedback welcome. Ohne die Hardware entwickelt: Rückmeldungen sind willkommen. Diese Integration wurde nach den offiziellen Notify.Events-Clients ohne Notify.Events-Konto geschrieben; nur die Ablehnung eines unbekannten Tokens wurde beim echten Dienst geprüft. Erzähl uns auf [GitHub](https://github.com/guim31/gladys-notify-events/issues), wie sie bei dir funktioniert.

## Was du bekommst

- **Ein Gerät pro Kanal**, unter Entdecken zu finden: letztes Ergebnis, letzte Nachricht, Datum des letzten erfolgreichen Versands und eine Schaltfläche, die einen Test sendet.
- Die Szenenaktion **Notify.Events-Nachricht senden**: Titel, Nachricht, Priorität, Stufe und ein optionales Bild (zum Beispiel ein Kamera-Schnappschuss), an einen Kanal.
- Der Szenenauslöser **Notify.Events-Nachricht nicht gesendet**, um auf einen anderen Kanal oder eine andere Integration auszuweichen.
- Das Dashboard-Widget **Notify.Events**: das letzte Ergebnis jedes Kanals und eine Schaltfläche **Nachricht senden**, die ein kurzes Formular öffnet.
- Die Schaltfläche **Testnachricht senden** der Konfiguration.

## Voraussetzungen

- Gladys 5.2.0 oder neuer, mit Internetzugang: Alles läuft über die Cloud von Notify.Events (`notify.events`).
- Ein Notify.Events-Konto. Der kostenlose Tarif erlaubt 50 Nachrichten im Monat und 2 Kanäle, **ohne Anhänge**: Das Bild braucht einen kostenpflichtigen Tarif. Jede gesendete Nachricht zählt für deinen Tarif.

## Konfiguration

1. Erstelle auf notify.events einen **Kanal** und füge seine **Empfänger** hinzu (Telegram, E-Mail…).
2. Füge im Kanal eine **Quelle** hinzu: Wähle **cURL** (jede Quelle mit einem Token passt). Notify.Events zeigt ihr **Token**, 32 Zeichen.
3. Fülle in Gladys **Kanal 1: Name** (in Gladys angezeigt) und **Kanal 1: Token der Quelle** aus und speichere. Bis zu fünf Kanäle, je ein Token.
4. **Sprache der Texte der Integration** wählt die Sprache der Namen und Zustände der Geräte, der Testnachricht und der Fehler (standardmäßig Französisch).
5. **Testnachricht senden** sendet eine Nachricht an jeden Kanal und sagt, welche sie erhalten haben.

Der Verbindungsstatus wird rot, wenn kein Token eingegeben ist, wenn ein Token fehlerhaft ist oder wenn Notify.Events das Token eines Kanals bei seiner letzten Nachricht abgelehnt hat.

## Die Kanäle in Gladys

Öffne **Entdecken**: Jeder Kanal der Konfiguration ist ein Gerät mit seinem Namen. Füge die hinzu, die du nutzen willst: Die Szenenaktion und der Auslöser bieten die hinzugefügten Kanäle an. Das Gerät zeigt das Ergebnis der letzten Nachricht (gesendet, ohne Bild gesendet oder den Grund des Fehlers), diese Nachricht und das Datum des letzten erfolgreichen Versands; seine Schaltfläche sendet einen Test.

Ein Kanal wird an seinem Platz in der Konfiguration erkannt (Kanal 1 bis 5): Verschiebst du ein Token an einen anderen Platz, entsteht ein neues Gerät.

## Szenen

**Notify.Events-Nachricht senden**: Wähle den Kanal unter den hinzugefügten Geräten, dann:

- **Titel** (optional) und **Nachricht**: Beide akzeptieren die Variablen der Szene. Die Tags `<b>`, `<i>`, `<a>` und `<br>` sind erlaubt.
- **Priorität**: sehr niedrig, niedrig, normal, hoch, sehr hoch (normal, wenn leer). Der Kanal kann nach Priorität filtern, und manche Empfänger klingeln lauter.
- **Stufe**: ausführlich, Information, Hinweis, Warnung, Fehler, Erfolg (Information, wenn leer). Manche Empfänger färben die Nachricht nach Stufe.
- **Bild-URL** (optional): eine `http://`- oder `https://`-Adresse, die die Integration lädt und anhängt, etwa die Schnappschuss-Adresse einer Kamera (`http://benutzer:passwort@kamera/snapshot.jpg`, Basic-Authentifizierung). Höchstens 5 MB. Lässt sich das Bild nicht laden, geht die Nachricht trotzdem raus, mit einem Hinweis.

Die Aktion schlägt rot fehl, wenn die Nachricht nicht gesendet wird: unbekanntes Token, Notify.Events nicht erreichbar, zu viele Nachrichten, Nachricht abgelehnt (Tariflimit, Anhang im kostenlosen Tarif…). Die Szene macht mit ihren nächsten Aktionen weiter.

**Notify.Events-Nachricht nicht gesendet**: wird ausgelöst, wenn eine Nachricht einer Szene, des Widgets oder eines Tests nicht gesendet werden konnte, höchstens einmal pro Kanal und Grund alle 15 Minuten. Filtere nach Kanal und Grund; die Variablen liefern den Kanalnamen, den Grund und den Fehler.

## Dashboard

Füge das Widget **Notify.Events** hinzu: eine Zeile pro Kanal mit dem Ergebnis und der Uhrzeit seiner letzten Nachricht. **Nachricht senden** öffnet ein Formular: Kanal, Titel und Nachricht. Eine Einstellung blendet die Schaltfläche aus.

## Grenzen

- Notify.Events ist ein Cloud-Dienst: Ohne Internetzugang wird nichts gesendet.
- Notify.Events bietet keine Möglichkeit, ein Token zu prüfen, ohne eine Nachricht zu senden: Ein falsches Token zeigt sich bei der ersten Nachricht (oder mit **Testnachricht senden**).
- Eine externe Integration kann die Bilder der Gladys-Kameras nicht lesen: Gib die Schnappschuss-Adresse der Kamera selbst an (oder von Frigate, einem NVR…). Digest-Authentifizierung wird nicht unterstützt.
- Die Aktionsschaltflächen der Notify.Events-Nachrichten (Callbacks) werden nicht unterstützt.

## Fehlerbehebung

- **Notify.Events kennt dieses Token nicht**: Kopiere es erneut aus der Quelle des Kanals; eine gelöschte Quelle funktioniert sofort nicht mehr.
- **Nachricht abgelehnt**: Die Monatsnachrichten des Tarifs sind aufgebraucht, oder ein Bild wurde im kostenlosen Tarif angehängt. Der von Notify.Events genannte Grund steht in Klammern.
- **Ohne Bild gesendet**: Die Kamera hat ihr Bild nicht geliefert (Adresse, Zugangsdaten, HTTP-Code in der Nachricht).
- Protokolle: Integrationen → Notify.Events → Protokolle. Die Tokens werden dort nie geschrieben; `LOG_LEVEL=debug` zeigt jede gesendete Nachricht.

## Danksagung

Nicht mit Notify.Events verbunden. Notify.Events ist eine Marke ihres Inhabers. Melde Probleme auf [GitHub](https://github.com/guim31/gladys-notify-events/issues).
