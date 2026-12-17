# Was ist neu in Ruf?

## 0.3.0 · Vorschau

- Wähle unter „Allgemein“ zwischen „Kompakt“ und „Erweitert“. Im breiten Fenster stehen Kontakte oder Anrufverlauf neben dem Wählfeld und bleiben im Gespräch sichtbar. Ruf merkt sich die gewählte Startgröße auch dann, wenn du das Fenster von Hand anpasst.
- Öffne Telefonlinks (tel:) unter macOS, Windows und Linux mit Ruf. Die Nummer erscheint zur Prüfung im Wählfeld. Während eines Gesprächs wartet sie dort bis zum Auflegen. Du startest den Anruf selbst.
- Suche direkt im Wählfeld nach Namen oder Nummern. Ruf zeigt bis zu drei Vorschläge aus deinen freigegebenen Kontakten und berücksichtigt deine Favoriteneinstellung. Bei einem eindeutigen Namenstreffer übernimmt Enter die Nummer. Den Ziffernblock kannst du ausblenden.
- Wähle unabhängig von der Sprache ein Land oder eine Region für den Abgleich nationaler und internationaler Rufnummern. Ruf erkennt so Kontakte beim Wählen, bei eingehenden Anrufen und im Verlauf. Die gewählte Nummer bleibt unverändert.
- Die globale Suche öffnet denselben Kontakt oder Anruf auch bei erneuter Auswahl und setzt störende Filter zurück. Nach dem Auflegen bleibt der Fokus in der Kontakt- oder Verlaufssuche, damit weitere Eingaben keinen Anruf auslösen.
- Im Gespräch siehst du, welches Konto du verwendest, ob das Mikrofon stumm ist und wer das Gespräch hält. Die wichtigsten Tasten bleiben beim Scrollen erreichbar. Du kannst die Sicherheitsdetails aufklappen. Die Gesprächstastatur zeigt an, wenn das Senden von Tönen während des Haltens pausiert.
- Suche beim Vermitteln nach einem Namen oder einer Nummer oder wähle einen Kontakt oder eine überwachte Nebenstelle aus. Du entscheidest zwischen Rückfrage und direktem Vermitteln. Bei einer Rückfrage siehst du beide Gespräche, bei einem Fehler bleibt das Ziel zur Korrektur erhalten.
- Escape schließt die Sicherheitsdetails, die Vermittlung oder die Gesprächstastatur und lässt die Kontaktsuche daneben unverändert. Mit ⌘F oder Strg+F durchsuchst du die aktuell sichtbaren Kontakte oder den Verlauf.
- Die Einstellungen haben ein kompaktes Menü für schmale Fenster. Die Suche findet mehr Begriffe und öffnet mit Enter den ersten verfügbaren Treffer. Mit ⌘S oder Strg+S speicherst du Änderungen, mit Escape kehrst du bei einer Rückfrage zum Entwurf zurück.
- Die Kontoliste zeigt Standardkonto und Anmeldestatus. Weitere Verbindungsangaben und überwachte Nebenstellen lassen sich aufklappen. Du kannst einen Kontoentwurf direkt verwerfen. Ein deaktiviertes Konto bleibt beim Speichern deaktiviert.
- Ruf zeigt an, wenn gespeicherte Werte noch laden, nicht verfügbar sind oder nur ein Teil der Änderungen gespeichert wurde. Offene Änderungen kannst du erneut speichern. Die Einstellungen erklären auch, wann Ruf im Hintergrund startet und nach dem Schließen erreichbar bleibt.
- Eine Vorschau zeigt, welche Anruferdetails in Mitteilungen erscheinen. Wenn du die Details ausblendest und gleichzeitig Mitteilungen aktivierst, speichert Ruf zuerst die Datenschutzeinstellung. Schlägt das fehl, bleiben die Mitteilungen aus.
- Auch während eines Gesprächs kannst du die Kontaktanzeige und die Aufbewahrungsdauer ändern oder abgeschlossene Anrufe löschen. Eine kürzere Frist erfordert eine Bestätigung. Ob Ruf neue Anrufe im Verlauf speichert, änderst du nach Gesprächsende.
- Du kannst den gesamten Verlauf auch bei leerem Filterergebnis löschen. Nach der Bestätigung entfernt Ruf alle abgeschlossenen Anrufe unabhängig vom Filter.
- Teste den ausgewählten Klingelton zwei Sekunden lang mit der eingestellten Lautstärke auf dem gewünschten Ausgabegerät. Eingehende Anrufe verwenden bis zum Speichern die bisherigen Einstellungen.
- Das Zuklappen der Audiotests beendet den laufenden Test. Nach einem manuellen Stopp zeigt Ruf den bestätigten Abschluss oder einen Fehler an.
- Die Diagnose zeigt den Abrufzeitpunkt und behält bei einem fehlgeschlagenen Abruf den letzten erfolgreichen Bericht. Beim Kopieren erkennst du, ob du diesen Bericht oder einen neu abgerufenen erhältst.

## 0.2.0 · Vorschau

- Spiele einen kurzen lokalen Auflegeton ab, sobald das letzte verbundene Gespräch beendet ist.
- Verarbeite Verlaufssuchen fortlaufend mit einem temporären Kontaktindex, übernimm die GLib-Korrektur für String-Iteratoren und baue Windows-OpenSSL über eine festgelegte, gepflegte LTS-Rezeptur. Lehne veraltete Windows-TLS-SDKs ab und dokumentiere den richtigen Rustup-Aufruf für macOS-Stripping.
- Aktualisiere Rust, Tauri, SQLite, Übersetzung, Frontend-Werkzeuge und festgelegte CI-/Labor-Abhängigkeiten. Stelle inkompatible Hauptversionen zurück; das Dependency-Review dokumentiert verbleibende Wartungs- und OpenSSL-Supportlücken der Abhängigkeiten.
- Baue den nativen Linux-Desktop für GNU x64 oder ARM64 als DEB-, RPM- oder AppImage-Paket.
- Nutze unter Linux Secret Service für verschlüsselt gespeicherte Kontopasswörter, Desktop-Mitteilungen mit Annehmen/Ablehnen, Tray-/Hintergrundbetrieb und Autostart der installierten App.
- Wähle unter Linux Mikrofon, Gesprächs- und Klingelton-Ausgabe getrennt über PulseAudio oder pipewire-pulse. Feste Routen bleiben am gewählten Gerät; nach Freigabe fehlgeschlagener Vorgänge und Rückkehr des Geräts oder Audioservers funktionieren neue Tests und Anrufe wieder.
- Beobachte bis zu 32 Nebenstellen pro Konto über natives SIP-BLF. Zeige unbekannt, frei, klingelnd und besetzt an; die Telefonanlage muss Dialog-Abonnements unterstützen und erlauben.
- Baue Ruf nativ für Apple Silicon und Intel mit macOS 14 als Mindestversion. Ergänze ein experimentelles natives Windows-ARM64-Buildziel, das nicht in Release-Entwürfe aufgenommen wird.
- Verbessere native Windows-Audiofehler beim Start, die Verwendung des Standard-Kommunikationsgeräts und die Wiederherstellung nach Gerätefehlern. Ergänze Mikrofon- und Lautsprechertests ohne eingerichtetes SIP-Konto.
- Nutze eine kompaktere Telefonansicht, einen einfacheren Erststart und verbesserte Wiederherstellung von Fenstern, Tastatur- und Gesprächsaktionen.
- Aktualisiere die native baresip/libre-Engine auf 4.13.0 und verbessere Gesprächssynchronisierung und das Beenden der Engine.
- Vereinfache den macOS-DMG-Hintergrund zum Ziehen in den Programme-Ordner und behalte die Retina-Grafik bei.
- Begrenze PR-Prüfungen auf Linux x64, macOS ARM64 und Windows x64; Hauptbranch, manuelle Läufe und Releases behalten alle sechs nativen Ziele. Behalte Paket-, native Telefonie- und Sicherheitsprüfungen für die ausgewählten Plattformen bei.
- Bestätige echtes Mikrofonsignal und hörbares Sprachecho in Ubuntu/GNOME- und Fedora/KDE-ARM64-VMs. Physisches Abziehen/Wiederanschließen eines Linux-Headsets und die Windows-Hardware-Abnahme bleiben offen.

## 0.1.1 · Vorschau

- Kostenlose Developer Preview mit deutscher und englischer Telefonoberfläche, Einstellungen, nativen Menüs und App-Mitteilungen. Keine In-App-Käufe.
- Plattformspezifische Menü-Kompilierung korrigiert und synthetische Sprachtest-Abfragen für die Desktop-Ziele vereinheitlicht.
- Aktuelle UI-Medien, eine Anleitung für den ersten Testanruf und ein Formular für Kompatibilitätsberichte ergänzt.

## 0.1.0 · Vorschau

- Durchsuche Ruf mit ⌘K auf dem Mac oder Strg+K unter Windows nach Aktionen, freigegebenen Kontakten und früheren Anrufen. Ergebnisse öffnen vorhandene Details; ein Anruf startet nur über die ausdrückliche Anrufaktion. Tastenkombinationen und native Menüs bieten direkten Zugriff auf Gesprächsaktionen.
- Wähle formatierte Nummern mit Leerzeichen und führendem Plus und nutze Kontaktvorschläge während der Eingabe.
- Öffne während eines Gesprächs das Nummernfeld für Ziffern, Stern und Raute; Töne werden nativ über baresip gesendet.
- Zeige aktuelle Kontaktnamen für ausgehende und eingehende Anrufe, Mitteilungen und ältere Verlaufseinträge an, mit optionalem Abgleich deutscher nationaler und internationaler Nummern.

- Schalte Gespräche nativ stumm oder halte sie, mit getrennten Anzeigen für Halten durch die Gegenstelle und ausstehende Änderungen.
- Verbinde direkt weiter oder starte eine Rückfrage, wechsle zwischen beiden Gesprächen, kehre zur ursprünglichen Person zurück und schließe die Weiterleitung ab. Erfolg folgt der nativen Bestätigung; eingehende REFER-Anweisungen werden weiterhin abgelehnt.
- Speichere UDP/TCP/TLS-Transport, erforderliches SDES-SRTP mit TLS, eine separate Anmeldekennung und einen Outbound-Proxy pro Konto. Die Serverprüfung verwendet das Vertrauen des Betriebssystems ohne automatischen Rückfall auf Klartext. Die angezeigte Gesprächssicherheit folgt nativen Beobachtungen und garantiert keine Ende-zu-Ende-Verschlüsselung.

- Verwalte bis zu acht Telefonkonten, aktiviere oder deaktiviere jedes unabhängig und wähle das Konto für ausgehende Anrufe.
- Nutze acht Einstellungsbereiche mit Feldsuche, Tastaturnavigation und Schutz vor dem Verlust ungespeicherter Änderungen.
- Verbinde gespeicherte Konten nach einer ausstehenden Schlüsselbundfreigabe über „Erneut verbinden“.
- Wähle Mikrofon, Gesprächslautsprecher und Klingelton-Ausgabe getrennt; wähle zwischen drei Klingeltönen und passe die Klingellautstärke an.
- Teste das Mikrofon mit einer kurzen Pegelanzeige und den Lautsprecher mit einem zweisekündigen Ton. Eingehende Anrufe beenden aktive Audiotests.
- Prüfe Freigaben für Mitteilungen, Mikrofon und Kontakte und fordere anschließend ausdrücklich Zugriff an oder öffne bei Bedarf die Systemeinstellungen.
- Nimm eingehende Anrufe im Hintergrund über Systemmitteilungen an oder lehne sie ab, mit optionalem Ausblenden der Anruferdetails.
- Fordere nach fünf Sekunden eine neutrale Testmitteilung an. Fokus und Systemeinstellungen können die Anzeige weiterhin unterdrücken.
- Starte Ruf bei der Anmeldung mit oder ohne sichtbares Telefonfenster; beim manuellen Öffnen bleibt das Fenster sichtbar.
- Durchsuche und verwende macOS-Kontakte nach einer Freigabe zum Anrufen und stelle Favoritenreihenfolge und Firmenanzeige ein.
- Sieh frühere Anrufe mit Ergebnis und Dauer an und rufe über das ursprüngliche Konto zurück.
- Deaktiviere das Speichern künftiger Anrufe im Verlauf oder entferne abgeschlossene Einträge nach 30, 90 oder 365 Tagen; unbegrenzte Aufbewahrung bleibt der Standard.
- Unterscheide Anruferinformationen, Gesprächszustände und SIP-Fehler genauer. Nicht unterstützte Weiterleitungsanfragen werden ausdrücklich abgelehnt.
- Sieh einen Diagnosebericht ohne persönliche Konto-, Kontakt- oder Anruferdaten an und kopiere ihn ausdrücklich.
- Übernimm bestehende Einstellungen mit einer Sicherung der ursprünglichen Metadaten, mit verbesserter Darstellung langer Kontonamen, klaren Kontoaktionen und Suchfokus.
- Erste kostenlose Developer Preview mit deutscher/englischer Oberfläche und nativen Beschriftungen, Testanleitung und einem eigenen Formular für Kompatibilitätsberichte. Keine In-App-Käufe.
