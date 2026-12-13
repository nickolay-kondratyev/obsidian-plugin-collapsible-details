import { ChangeDesc, EditorSelection, MapMode, Text } from "@codemirror/state";
import { DetailsBlockParser } from "./DetailsBlockParser";
import { DetailsRangeScanner } from "./DetailsRangeScanner";

interface FoldState {
  open?: boolean;
}

export interface PreviewBlock {
  from: number;
  to: number;
  opening: string;
  source: string;
  shell: string;
  body: string;
  fold: FoldState;
}

export function findPreviewBlocks(
  doc: Text,
  previous: readonly PreviewBlock[] = [],
  changes?: ChangeDesc,
): PreviewBlock[] {
  const previousByStart = new Map<number, PreviewBlock>();
  if (changes) {
    for (const block of previous) {
      // Der Zustand folgt dem öffnenden Tag. Wird es gelöscht, erbt ein Nachbar ihn nicht.
      const start = changes.mapPos(block.from, 1, MapMode.TrackAfter);
      if (start !== null) {
        previousByStart.set(start, block);
      }
    }
  }

  const blocks: PreviewBlock[] = [];
  for (const { startLine, endLine } of DetailsRangeScanner.scan(doc.toString())) {
    const opening = doc.line(startLine + 1);
    const closing = doc.line(endLine + 1);
    const source = doc.sliceString(opening.from, closing.to);
    const parsed = DetailsBlockParser.parse(source);
    if (!parsed?.bodyMarkdown) {
      continue;
    }
    const summary = parsed.summaryText === null ? "" : doc.line(startLine + 2).text;
    const previousBlock = previousByStart.get(opening.from);
    blocks.push({
      from: opening.from,
      to: closing.to,
      opening: opening.text,
      source,
      shell: `${opening.text}\n${summary}\n</details>`,
      body: parsed.bodyMarkdown,
      fold: previousBlock?.opening === opening.text ? previousBlock.fold : {},
    });
  }
  return blocks;
}

export function isBlockSelected(block: PreviewBlock, selection: EditorSelection): boolean {
  return selection.ranges.some(({ from, to, empty }) => empty
    // Ein Cursor darf auch direkt hinter dem schließenden Tag noch bearbeiten.
    ? from >= block.from && from <= block.to
    : from < block.to && to > block.from);
}
