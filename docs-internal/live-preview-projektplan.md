# Projektplan: `<details>` in Obsidian Live Preview

**Status:** Etappen 0–4 abgeschlossen. Desktop Live Preview ist abgenommen; Mobil bleibt zurückgestellt.  
**Aufwand:** Grob 1–2 Arbeitstage bis zum Prototyp (Etappen 0–1), insgesamt 3–5 Arbeitstage bis zur abgenommenen ersten Version. Nach dem Prototyp neu schätzen, falls Obsidian-Klickverhalten oder Mobiltests mehr Arbeit erfordern.

## Ziel und Umfang

Vollständige, unterstützte `<details>`-Blöcke zeigen in Live Preview gerendertes Markdown, solange Cursor und Auswahl außerhalb liegen. Sobald sie in den Block reichen, lässt sich der Quelltext mit den normalen Editorfunktionen bearbeiten. Nach dem Verlassen erscheint wieder die Vorschau. Klappen lassen sich öffnen und schließen; Tabellen, interne Links und Embeds funktionieren auch im Widget. Die Markdown-Datei wird durch die Darstellung nicht verändert.

Maßgeblich ist [Phase 2 in `req.md`](../req.md#functional-requirements), einschließlich des unterstützten Blockformats und der Abnahmekriterien. Reading View soll weiterhin wie bisher funktionieren; im Quelltextmodus wird kein Widget angezeigt. Der bestehende Ein/Aus-Schalter bleibt die einzige Einstellung. Markdown in `<summary>`, erweiterte Unterstützung für verschachtelte Klappen und PDF-Export sind nicht Teil dieser Etappe.

**Plattform:** Live Preview wird vorerst nur auf dem Desktop aktiviert. Umsetzung und Abnahme auf Mobilgeräten sind zurückgestellt.

## Technischer Ansatz

- [`DetailsRangeScanner`](../src/DetailsRangeScanner.ts) und [`DetailsBlockParser`](../src/DetailsBlockParser.ts) weiterverwenden. Die Zeilenbereiche werden aus dem aktuellen CodeMirror-Dokument in Zeichenpositionen übersetzt. Der Reading-View-Postprozessor und sein `SectionRoleClassifier` bleiben für die Reading View zuständig.
- Eine separate CodeMirror-6-Erweiterung über `registerEditorExtension` einbinden. Den Live-Preview-Modus und den Dateipfad des **jeweiligen Editors** über die öffentlichen Obsidian-Editorfelder prüfen; bei fehlendem Dateikontext nativ bleiben. So verwenden gleichzeitig geöffnete Notizen den jeweils richtigen Pfad für relative Links und Embeds.
- Vollständige Blöcke durch mehrzeilige Block-Widgets ersetzen. Die Block-Decorations direkt aus dem Editorzustand bereitstellen (`StateField`), damit CodeMirror die Zeilenhöhe vor dem Layout berücksichtigen kann. Blockbereiche nur bei Dokumentänderungen neu ermitteln; Cursor- und Auswahlwechsel verwenden die vorhandenen Bereiche. Die Grenzen so setzen, dass benachbarte Zeilen sichtbar und erreichbar bleiben.
- Pro Widget ein natives `<details>` mit optionalem `<summary>` erzeugen. Attribute und Zusammenfassung über einen sanitisierten Pfad übernehmen; ungeprüften Notiztext nicht als HTML ins DOM setzen. Den Body mit `MarkdownRenderer.render` und einem eigenen Obsidian-Lebenszyklus pro Widget rendern.

## Etappen

### 0. Ausgangslage und Testumgebung prüfen

- [x] `npm test` und `npm run build` ausführen. Die [vorhandene Testnotiz](../test-vault-notes/Details%20Markdown%20Acceptance.md) samt [Test-Zielnotiz](../test-vault-notes/Target%20Note.md) in einem Test-Vault öffnen.
- [x] Reading View prüfen, insbesondere Leerzeilen und Code-Fences sowie ungeschlossene Blöcke (Fälle 8 und 9). Phase 2 erst beginnen, wenn Phase 1.5 die Abnahme aus `req.md` erfüllt.
- [x] Die öffentlichen Editorfelder und deren Verfügbarkeit ab der aktuellen [`minAppVersion`](../manifest.json) prüfen. Testversionen für Desktop und Mobil festhalten.

**Abnahme:** Ausgangslage, Testversionen und etwaige Blocker sind dokumentiert; Phase 1.5 ist bestätigt.

**Ergebnis:** `npm test` (38/38) und `npm run build` erfolgreich. Die Reading-View-Fälle 1, 4–10 wurden in einer isolierten Vault-Kopie mit **Obsidian Desktop 1.15.1 (Windows)** am gerenderten DOM geprüft. Der interne Link öffnet die Zielnotiz und der Embed erscheint nach Wiederöffnen einmal. Fall 8 zeigt Absätze und Code-Fence vollständig in der Klappe und übernimmt eine Bearbeitung nach Rückkehr in die Reading View. In Fall 9 bleibt der Folgeabsatz sichtbar.

Beim ersten Test blieben in Fall 7 beim Ausschalten Abschnittselemente ausgeblendet. Der Reading-View-Reset entfernt nun die Ausblendung von wiederverwendeten Elementen und verwirft veraltete Renderdurchläufe. Die erneute Abnahme bestätigte, dass Absatz und Code-Fence beim Ausschalten wieder sichtbar sind.

**API und offene Tests:** Die veröffentlichte Typdeklaration von [`obsidian@1.4.0`](https://www.npmjs.com/package/obsidian/v/1.4.0) enthält `editorInfoField`, `editorLivePreviewField`, `Plugin.registerEditorExtension`, `Workspace.updateOptions` und `MarkdownRenderer.render`. Daraus ergibt sich kein Anlass, die Mindestversion für den geplanten Ansatz anzuheben. Ein Laufzeittest auf der Mindestversion steht aus. Für Mobil war kein Testgerät oder Emulator verfügbar; Plattform und Version bei der Mobilabnahme erfassen. Das blockiert den Desktop-Prototyp nicht.

### 1. Prototyp: Rendering und Interaktion nachweisen

- [x] Einen vollständigen Block als natives `<details>`-Widget mit gerendertem Body anzeigen; bei Cursor oder Auswahl im Block den Quelltext freigeben. Prüfen, dass CodeMirror und Obsidian benachbarte Zeilen und Widget-Höhen korrekt behandeln.
- [x] In derselben Klappe drei Aktionen ausprobieren: auf- und zuklappen, einen internen Link öffnen, gezielt in den Quelltext wechseln. Den Block von beiden Seiten per Pfeiltaste erreichen und per Maus über „Edit block“ in den Quelltext wechseln.
- [x] Einen Embed im Widget aufrufen und den Widget-Lebenszyklus beim Entfernen erproben.

**Abnahme:** Die drei Aktionen funktionieren im selben Desktop-Testblock reproduzierbar. Das Widget bleibt auf Live Preview beschränkt. Danach Interaktionsweg und Restaufwand festhalten.

**Ergebnis:** In Obsidian Desktop 1.15.1 (Windows) mit Maus- und Tastatureingaben im isolierten Test-Vault bestätigt. Die Zusammenfassung bedient die native Klappe, interne Links öffnen die Zielnotiz und „Edit block“ setzt den Cursor an das öffnende Tag. Mit `→` von der vorherigen Zeile und `←` von der nachfolgenden Zeile lässt sich der Quelltext ebenfalls erreichen. Der Embed lädt, beim Entfernen des Widgets wird seine Render-Komponente entladen, und nach dem erneuten Anzeigen erscheint genau ein Embed. Die Vorschau verschwindet im Quelltextmodus und beim Ausschalten des Plugins. Der Widget-Bereich muss inklusive seiner Grenzen ersetzt werden, damit Obsidian nicht stattdessen seine native HTML-Darstellung einsetzt.

**Restaufwand:** Grob 2–3 Arbeitstage für die Desktop-Etappen 2–4. Insbesondere Blockgrenzen, Klappzustand beim Übergang zwischen Vorschau und Bearbeitung und zusätzliche Lebenszyklusfälle absichern.

### 2. Blockwechsel, Editorzustand und Einstellungen vervollständigen

- [x] Die Auswahlregel für alle Auswahlbereiche anwenden, einschließlich Mehrfachcursor und Auswahl über einen Block hinweg. Block am Dokumentanfang/-ende, direkt aufeinanderfolgende Blöcke und Einfügen/Löschen an Blockgrenzen berücksichtigen. Ungeschlossene oder vom Parser abgelehnte Blöcke nativ belassen.
- [x] Initial den `open`-Wert übernehmen; manuelle Klappzustände pro Editor und Block beim Wechsel in den editierbaren Block und zurück erhalten. Die Zuordnung bei Positionsverschiebungen und Löschen prüfen.
- [x] Live-Preview-Wechsel und bestehenden Plugin-Schalter sofort wirksam machen, auch in mehreren geöffneten Editoren. Entfernen der Erweiterung muss die native Darstellung sofort wiederherstellen.
- [x] Automatisierte Tests für Bereichsgrenzen, Auswahl und Zustandszuordnung ergänzen. Die Testnotiz um Editorfälle erweitern.

**Abnahme:** Mehrere Blöcke funktionieren unabhängig. Cursorwechsel, Undo/Redo, Moduswechsel und Plugin-Schalter zeigen den erwarteten Zustand; bei kaputten Blockgrenzen bleibt der nachfolgende Text sichtbar.

**Ergebnis:** In Obsidian Desktop 1.15.1 (Windows) bestätigt, einschließlich Blöcken direkt nebeneinander und an beiden Dokumentenden, Mehrfachcursor, Undo/Redo, Löschen eines Blocks und seines schließenden Tags sowie Ein-/Ausschalten und Plugin-Entladen in geteilten Ansichten. Der manuelle Klappzustand folgt im jeweiligen Editor dem öffnenden Tag, auch wenn sich seine Position verschiebt. Änderungen am öffnenden Tag, der Wechsel aus Live Preview und das Abschalten des Plugins setzen den Zustand zurück; beim erneuten Rendern gilt dann das `open`-Attribut. Build und 45 Unit-Tests erfolgreich.

### 3. Markdown-Treue und Lebenszyklus absichern

- [x] Tabellen, Code-Fences samt Leerzeilen, interne Links, relative Pfade und Embeds prüfen. Das Format und die Darstellung mit Reading View vergleichen; `<details>`- und `<summary>`-Klassen mit einem CSS-Snippet testen.
- [x] Render-Komponenten beim Entfernen des Widgets freigeben. Verspätete Ergebnisse asynchroner Renders dürfen entfernte oder ersetzte Widgets nicht wieder befüllen. Bei Renderfehlern den betroffenen Block wieder nativ anzeigen, damit der Inhalt erreichbar bleibt.
- [x] Schnelle Cursorwechsel und größere Notizen ausprobieren. Bei unverändertem Inhalt vorhandene Widgets möglichst weiterverwenden, damit Embeds nicht unnötig neu laden und die Ansicht beim Scrollen nicht springt.

**Abnahme:** Wiederholtes Bearbeiten, Scrollen, Moduswechseln und Schließen hinterlässt keine doppelten Inhalte oder aktiven Render-Komponenten. Links und Embeds gehören auch in geteilten Ansichten zur richtigen Notiz.

**Ergebnis:** In Obsidian Desktop 1.15.1 (Windows) geprüft. Die Reading View und Live Preview erzeugten für den Testblock dieselben Markdown-Inhalte; auch die Leerzeile im Code-Fence und der Stil über die beiden HTML-Klassen blieben erhalten. In geteilten Ansichten lösten relative Links und Embeds jeweils das richtige Ziel auf, auch bei gleichnamigen Zieldateien. Bei Cursorbewegungen außerhalb des Blocks und beim Einfügen von Text davor blieben Widget und Embed im sichtbaren Bereich dieselben DOM-Elemente. Nach dem Scrollen durch eine rund 1.000 Zeilen lange Testnotiz war beim Zurückkehren genau ein Embed vorhanden.

Ein absichtlich verzögerter Renderlauf konnte ein ersetztes Widget weder wieder befüllen noch neue Komponenten laden. Ein erzwungener Fehler setzte nur den betroffenen Block auf die native Darstellung zurück; nach einer Quelltextänderung renderte er wieder. Beim Schließen der Ansichten wurden alle beobachteten Editor-Render-Komponenten entladen.

### 4. Abnahme und Dokumentation

- [x] `npm test` und `npm run build` ausführen.
- [x] Die Desktop-Abnahmefälle aus `req.md` prüfen, einschließlich Maus, Tastatur, Quelltextmodus, geteilten Ansichten und Reading View. Mobil- und Touch-Abnahme bleibt zurückgestellt.
- [x] `README.md` und Plugin-Beschreibung aktualisieren; Bearbeitungsweg und geprüfte Desktop-Versionen dokumentieren.

**Abnahme:** Die geprüften Desktop-Plattformen und Ergebnisse sind festgehalten. Die Erweiterung erfüllt dort die Kriterien aus `req.md`; die Reading View zeigt keine Regression.

**Ergebnis:** Auf Windows mit Obsidian **1.4.16 und 1.15.1** in isolierten Vaults geprüft. Live Preview, Quelltextmodus, geteilte Ansichten und Reading View bestanden. Auf 1.4.16 hat CodeMirror beim Schließen einer Ansicht nicht jedes Widget separat entladen. Daher räumt die Editor-Erweiterung beim Schließen zusätzlich alle verbleibenden Render-Komponenten auf; der Test bestätigt die Freigabe auf beiden Versionen. Alle 45 Unit-Tests und der Produktionsbuild sind erfolgreich.

Die deklarierte Mindestversion bleibt **1.4.0**: Die benötigten APIs sind in ihren Typdeklarationen vorhanden. Der exakte Laufzeittest für 1.4.0 war nicht möglich, weil der Launcher diese Beta nur mit Insiders-Zugang herunterlädt. 1.4.16 ist die älteste hier im Laufzeittest bestätigte Version.

## Arbeitsweise für die schrittweise Umsetzung

Die geplanten Desktop-Etappen sind abgeschlossen. Ein eigener Mobil-Schritt kann später an die vorhandenen Testnotizen anknüpfen.
