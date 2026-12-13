# Details Markdown

An Obsidian plugin that renders Markdown inside native HTML
[`<details>`/`<summary>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details)
blocks. Obsidian intentionally does not parse Markdown inside raw HTML blocks, so
headings, lists, tables, internal links, and embeds inside a `<details>` fold show
as literal text. This plugin fixes that: the body renders as real Markdown, visually
identical to the same content written outside the block.

Rendering works in **Reading view** and in **Live Preview on desktop**. On mobile,
the plugin renders blocks in Reading view only. Source mode uses Obsidian's native
display.

## Using Live Preview

- Click the summary to open or close the fold. The `open` attribute controls its
  initial state.
- Click **Edit block** to edit its Markdown. You can also move the cursor into the
  block with the arrow keys or select across it. The preview returns when the
  cursor and selection leave the block.
- Each editor pane remembers its own fold state while you edit in Live Preview.
  Opening a new pane starts from the `open` attribute again.

## Supported block shape

```
<details>
<summary>Summary text</summary>
### Any markdown body
- lists, [[internal links]], tables, embeds, code fences

blank lines in the body are supported (incl. inside code fences)
</details>
```

- `<details>` on its own line; an `open` attribute is allowed.
- `<summary>...</summary>` is optional and single-line, immediately after `<details>`.
- The body is everything up to `</details>`, on its own line.
- Unsupported, malformed, or unclosed blocks are left untouched (native behavior).
- Rendering the `<summary>` text itself as Markdown is out of scope.

## Settings

A single toggle enables or disables the plugin. When off, Obsidian's native
(literal) behavior returns with nothing left behind.

## Installation

### From the Community Plugins directory

Settings → Community plugins → Browse → search for "Details Markdown" → Install →
Enable.

### Manual

Copy `manifest.json`, `main.js`, and `styles.css` into
`<vault>/.obsidian/plugins/details-markdown/`, then enable the plugin in
Settings → Community plugins.

Desktop Live Preview was verified on Windows with Obsidian 1.4.16 and 1.15.1.

## Development

```bash
npm install
npm test
npm run build   # typecheck + bundle -> main.js
npm run dev     # watch mode
```

Manual acceptance tests: [Reading view and desktop Live Preview](test-vault-notes/Details%20Markdown%20Acceptance.md)
and [rendering fidelity and embeds](test-vault-notes/Live%20Preview%20Fidelity.md).

### How it works

Obsidian ends an HTML block at the first blank line, so a `<details>` body with
blank lines is split across several render sections and its tail "escapes" the
fold. The plugin re-assembles blocks from **raw source** (never from rendered DOM):

- `DetailsRangeScanner` scans the full note text for supported block line ranges
  (fence-aware, nesting-aware; unclosed blocks yield no range).
- `SectionRoleClassifier` decides per rendered section: **opening** (starts a
  block) → render the whole body via `MarkdownRenderer.render` into the existing
  `<details>` element (native `<summary>` and `open` attribute preserved);
  **fragment** (escaped content inside a block) → hidden, but only once its block's
  opening actually rendered, so content can never be lost.
- A `MarkdownRenderChild` registered via `ctx.addChild` ties embeds/lifecycles to
  the note, so nothing leaks when the note closes. A registry reconciles edits:
  interior edits re-render the fold body in place; deleting a block boundary
  restores native output.
- In desktop Live Preview, a CodeMirror extension replaces the block with a
  widget while the cursor and selection are outside it. The widget renders the
  body with the current note's path and disposes its embeds when removed.

## License

[MIT](LICENSE)
