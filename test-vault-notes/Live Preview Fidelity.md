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
