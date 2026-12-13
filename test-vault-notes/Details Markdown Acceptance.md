# Details Markdown — acceptance tests

Copy this note and `Target Note.md` into a vault with the plugin installed.
Phases 1 and 1.5: verify in Reading mode.

## Test 1 — summary + heading + bullet list

Expected: renders as a real heading and list, not literal text.

<details>
<summary>Test 1: heading and list</summary>
### A rendered heading
- bullet one
- bullet two
</details>

## Test 4 — open attribute

Expected: starts expanded; manual expand/collapse still works.

<details open>
<summary>Test 4: starts open</summary>
This body is visible immediately because of the open attribute.
</details>

## Test 5 — table, internal link, embed

Expected: table renders, link resolves and is clickable, embed loads.
Close and reopen the note: nothing duplicated, nothing leaked.

<details>
<summary>Test 5: table, link, embed</summary>
| Column A | Column B |
| -------- | -------- |
| 1        | 2        |
[[Target Note]]
![[Target Note]]
</details>

## Test 6 — two independent blocks

Expected: both render independently.

<details>
<summary>Test 6a: first block</summary>
- first block content
</details>

<details>
<summary>Test 6b: second block</summary>
- second block content
</details>

## Test 7 — settings toggle

Turn the plugin's setting off: all blocks above revert to native literal text with
no leftovers. In Test 8 below, the paragraph after the blank line and the code
fence must become visible in their native positions. Turn the setting back on:
they render inside the fold again, with no duplicate content below it.

## Test 8 — blank lines in body, incl. code fence (Phase 1.5)

Expected: everything below renders INSIDE the fold — both paragraphs and the full
code fence with its blank lines. No escaped fragments visible below the fold, no
duplication. Edit a line after a blank line, switch back to Reading mode: the fold
updates (no stale body).

<details>
<summary>Test 8: blank lines and a Python fence</summary>
paragraph before blank

paragraph after blank
```python
some code

some more code, code will have empty lines
```
</details>

## Test 10 — attributes on details and summary

Expected: renders as a real heading and list (not literal text); the `class`
attributes are preserved on the rendered `<details>`/`<summary>` for CSS snippets.

<details class="bordered-when-open">
<summary class="central-thought-centered">Use goals to set direction. Rely on systems to make progress.</summary>
### Goals and Systems Simplified
- **Consistency beats intensity:** small, regular actions.
- **Enjoy the journey:** process over outcome.
</details>

## Test 9 — unclosed block (malformed, must not crash)

Expected: left as-is (native behavior), no crash, and the trailing text below is
NOT hidden.

<details>
<summary>Test 9: no closing tag</summary>
this block never closes

This trailing paragraph must stay visible.

## Desktop Live Preview — prototype (tests 2 and 3)

1. In Live Preview, place the cursor on the heading before Test 5. Click the
   fold's summary to open and close it. When open, the table and the embed's
   paragraph should appear inside the fold.
2. Click **Edit block**. The cursor moves to `<details>` and the block becomes
   editable. Press Left to leave the opening line, then Right to re-enter. Also
   try Left from the start of the line immediately after `</details>`. The
   preview should return whenever the cursor and selection leave the block.
3. Leave the block, open the fold again, and click the internal link. It should
   open `Target Note`. Return to this note and confirm there is only one embed.
4. In Test 8, place the cursor on the paragraph after the blank line. The raw
   block should be visible. Move out of the block: both paragraphs and the
   complete code fence should be back inside the preview fold.
5. Switch to Source mode, then back to Live Preview. The plugin widget should
   appear only in Live Preview. Turn off the plugin's setting to remove it.

## Desktop Live Preview — block boundaries and editor state (stage 2)

Copy the contents of this code block into a new note. Put the first `<details>`
at the start of the note and remove any newline after the final `</details>`.

```markdown
<details>
<summary>A</summary>
**A content**
</details>
<details open>
<summary>B</summary>
**B content**
</details>
Text between B and C
<details>
<summary>C</summary>
**C content**
</details>
```

1. Put the cursor on the text between B and C. A and C start closed, and B
   starts open. Open A and close B; each fold changes independently.
2. Use a second cursor inside A while keeping the primary cursor outside. Only
   A shows source. Edit the body of A and move out again: A stays open and the
   edited content renders. Undo and redo the edit, moving the cursor out again
   to check the preview after each action.
3. Insert a line above A and verify that both A and B keep their states. Delete
   A, including the newline before B: B stays closed. Delete the final
   `</details>`: only C loses its widget, and nearby text stays visible.
4. Open the same note in a split. B starts open in the new editor and stays
   closed in the original editor. Toggle the plugin setting off and on and
   check that both editors update. Disable the community plugin entirely and
   check that both editors immediately return to Obsidian's native display.

For stage 3, see [Desktop Live Preview — rendering fidelity and embeds](Live%20Preview%20Fidelity.md).
