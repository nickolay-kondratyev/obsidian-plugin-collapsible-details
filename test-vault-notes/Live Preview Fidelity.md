# Desktop Live Preview — rendering fidelity and embeds (stage 3)

1. In a test vault, create two folders. In each, create a `Target Note.md`
   with distinguishable text and a `Fidelity.md` with the same block below.
2. Add and enable a CSS snippet containing
   `.probe-fold[open] > .probe-summary { color: rgb(17, 34, 51); }`.
   Compare Reading View and Live Preview: check the heading, list, table,
   blank line in the code fence, summary color and embedded text.
3. Open the two `Fidelity` notes side by side. The embed in each must show
   that folder's text. Click the relative link; it must open the target in
   the same folder.
4. Insert text above the block, switch between source editing and the preview,
   and scroll away and back in a long note. The block should remain in the
   correct place and show only one embed on return. Close and reopen the note:
   the embed should appear once again.

````markdown
Text before the fold

<details open class="probe-fold">
<summary class="probe-summary">Fidelity</summary>
### Heading

- Item

| A | B |
| --- | --- |
| 1 | 2 |

```python
first

second
```

[Relative link](./Target%20Note.md)

![[./Target Note]]
</details>
````

## Vertical spacing

Copy this example into a note. Open the fold in Live Preview with the cursor
outside the block, then compare it with the opened fold in Reading View. Check
the gaps around headings, between the contact and course lines, and between the
timestamps. At the same pane width, the spacing should match. The explicit
line break and the blank line inside the code block should remain visible.

````markdown
Text before the fold

<details>
<summary>Details</summary>

## Beschreibung
Hör auf, Code zu mergen.
## Meine Links
📩 Kontakt: kontakt@example.com
🎓 Programmieren & KI lernen: https://example.com (20% Rabatt)
## Kapitel
00:00 — Einführung
01:05 — Gedächtnisschicht für jeden Ordner
12:44 — Zusammenfassung

Absatz mit einem expliziten Zeilenumbruch.<br>
Nächste Zeile.

```text
erste  Zeile

zweite Zeile
```
</details>

Text after the fold
````
