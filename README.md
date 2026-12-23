# Körperwerk

Eigene Web-App für Körperanalysen. Sie liest Befundbögen vom InBody 570 per QR-Code ein und zeigt, wie sich Gewicht, Muskeln, Fett und Körperwasser entwickeln. Alle Messwerte bleiben auf dem Gerät.

## Funktionen

- **Dashboard:** drei frei wählbare Kacheln, Verlaufsdiagramm, Ziele mit Prognose und Bestwerte
- **Detail:** segmentale Analyse im Fünfeck, Einordnung in „Unter“, „Normal“ und „Über“, Körpertyp und Körperbalance
- **Verlauf:** Diagramme und Tabelle mit Filter nach Zeitraum, Gerät und einzelnen Messungen
- **QR-Scanner:** übernimmt Messwerte und Normbereiche vom Bogen, per Kamera oder Foto
- **Vergleich:** zwei beliebige Messungen nebeneinander
- **Teilen:** ausgewählte Grafiken als Bild
- **Sicherung:** auf Wunsch mit Passwort verschlüsselt, dazu CSV-Import und CSV-Export
- **Aktualisierung:** automatisch oder auf Knopfdruck, abschaltbar in den Einstellungen
- **Darstellung:** hell, dunkel oder automatisch, für Handy und Computer

## Datenschutz

- Kein Konto, keine Werbung, keine Statistik.
- Messungen, Fotos und Notizen liegen nur im Speicher des Browsers (IndexedDB).
- Eine Content-Security-Policy sperrt Verbindungen zu fremden Servern.
- Der QR-Code wird auf dem Gerät gelesen. Der Link darin wird nicht geöffnet, und die Nutzer-ID wird bei Bögen vom InBody 570 vor dem Speichern entfernt.
- Für Updates fragt die App nur ihre eigene Adresse ab und überträgt dabei keine Messwerte.
- Beim Öffnen der Seite sieht der Hoster (GitHub Pages) wie bei jeder Website die IP-Adresse, aber keine Messwerte.

> **Wichtig:** Sicherungen, CSV-Dateien und Fotos von Befundbögen gehören nicht in dieses Repository. Sie wären öffentlich sichtbar.

## Installation

1. Die App-Adresse in Safari öffnen.
2. Teilen → „Zum Home-Bildschirm“ wählen.
3. Die App ab dann über das Symbol starten und die Messungen dort eintragen. Safari und die App auf dem Home-Bildschirm speichern getrennt.

Nach dem ersten Laden funktioniert die App auch offline. Wer die App oder die Browserdaten löscht, verliert die Messungen. Deshalb regelmäßig unter „Einstellungen“ eine Sicherung erstellen.

## Selbst veröffentlichen

1. Alle Dateien in ein Repository hochladen, `index.html` liegt dabei ganz oben.
2. Unter Settings → Pages den Branch `main` und den Ordner `/ (root)` wählen.

Bei jedem Update muss die Versionsnummer in `sw.js` und `js/app.js` gleich hochgezählt werden, sonst bleibt auf den Geräten die alte Version aktiv.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `index.html` | Grundgerüst und Content-Security-Policy |
| `style.css` | Gestaltung |
| `js/app.js` | Ansichten und Bedienung |
| `js/werte.js` | Messwerte, Normbereiche, Berechnungen, CSV |
| `js/speicher.js` | Datenbank, Fotos, Sicherung |
| `js/diagramme.js` | Diagramme und Körperfigur |
| `js/qr.js` | QR-Code vom Bogen entschlüsseln |
| `js/teilen.js` | Grafiken als Bild |
| `js/zxing.js`, `js/zxing_reader.wasm`, `js/jsqr.js` | QR-Erkennung |
| `sw.js` | Offline-Betrieb |

Die App ist in reinem HTML, CSS und JavaScript geschrieben und braucht keinen Build-Schritt.

## Hinweise

- Körperanalysen sind Schätzwerte. Die App stellt keine Diagnose und ersetzt keinen ärztlichen Rat.
- Fehlen die Normbereiche vom Bogen, berechnet die App sie näherungsweise aus Größe und Geschlecht.
- Körperwerk ist ein privates Projekt und steht in keiner Verbindung zu InBody. „InBody“ ist eine Marke des jeweiligen Inhabers.

## Lizenz

© Kerem. Alle Rechte vorbehalten.

Verwendete Bestandteile behalten ihre eigenen Lizenzen:

- [zxing-wasm](https://github.com/Sec-ant/zxing-wasm): MIT, siehe `js/Lizenz-zxing-wasm.txt`
- [jsQR](https://github.com/cozmo/jsQR): Apache 2.0, siehe `js/Lizenz-jsQR.txt`
- Schrift Barlow: SIL Open Font License, siehe `fonts/Lizenz-Barlow.txt`

---

mit ♥ gemacht von Kerem
