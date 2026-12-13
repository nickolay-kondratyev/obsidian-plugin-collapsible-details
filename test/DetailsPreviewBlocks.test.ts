import { ChangeSet, EditorSelection, Text } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { findPreviewBlocks, isBlockSelected } from "../src/DetailsPreviewBlocks";

const fold = "<details>\n<summary>A</summary>\n**body**\n</details>";
const text = (value: string) => Text.of(value.split("\n"));

describe("Live-Preview-Blockbereiche", () => {
  it("lässt bei direkt benachbarten Blöcken vom Dokumentanfang bis zum Ende den Zeilenumbruch frei", () => {
    const doc = text(`${fold}\n${fold}`);
    const [first, second] = findPreviewBlocks(doc);
    expect(first.from).toBe(0);
    expect(doc.sliceString(first.to, second.from)).toBe("\n");
    expect(second.to).toBe(doc.length);
  });

  it("unterscheidet Cursorpositionen an den Grenzen von einer Auswahl, die nur angrenzt", () => {
    const [block] = findPreviewBlocks(text(`vorher\n${fold}\nnachher`));
    const isActive = (anchor: number, head = anchor) => isBlockSelected(block, EditorSelection.single(anchor, head));
    expect(isActive(block.from - 1)).toBe(false);
    expect(isActive(block.from)).toBe(true);
    expect(isActive(block.to)).toBe(true);
    expect(isActive(block.to + 1)).toBe(false);
    expect(isActive(0, block.from)).toBe(false);
    expect(isActive(block.to + 1, block.to)).toBe(false);
    expect(isActive(block.to + 1, 0)).toBe(true);
  });

  it("berücksichtigt auch einen nicht primären Cursor im Block", () => {
    const [block] = findPreviewBlocks(text(`vorher\n${fold}\nnachher`));
    const selection = EditorSelection.create([EditorSelection.cursor(0), EditorSelection.cursor(block.from)], 0);
    expect(isBlockSelected(block, selection)).toBe(true);
  });

  it("übernimmt den Klappzustand bei einer Positionsverschiebung und einer Änderung im Body", () => {
    const doc = text(fold);
    const [prior] = findPreviewBlocks(doc);
    prior.fold.open = true;
    const changes = ChangeSet.of([
      { from: 0, insert: "vorher\n" },
      { from: fold.indexOf("body"), to: fold.indexOf("body") + 4, insert: "geändert" },
    ], doc.length);
    const [after] = findPreviewBlocks(changes.apply(doc), [prior], changes);
    expect(after.from).toBe(7);
    expect(after.body).toBe("**geändert**");
    expect(after.fold.open).toBe(true);
  });

  it("überträgt den Zustand eines gelöschten Blocks nicht auf einen identischen Nachbarn", () => {
    const doc = text(`${fold}\n${fold}`);
    const blocks = findPreviewBlocks(doc);
    blocks[0].fold.open = true;
    blocks[1].fold.open = false;
    const changes = ChangeSet.of({ from: 0, to: blocks[1].from }, doc.length);
    const [remaining] = findPreviewBlocks(changes.apply(doc), blocks, changes);
    expect(remaining.from).toBe(0);
    expect(remaining.fold).toBe(blocks[1].fold);
    expect(remaining.fold.open).toBe(false);
  });

  it("verwirft den alten Zustand bei einer Änderung am öffnenden Tag", () => {
    const doc = text(fold);
    const [prior] = findPreviewBlocks(doc);
    prior.fold.open = false;
    const changes = ChangeSet.of({ from: "<details".length, insert: " open" }, doc.length);
    const [after] = findPreviewBlocks(changes.apply(doc), [prior], changes);
    expect(after.shell).toContain("<details open>");
    expect(after.fold.open).toBeUndefined();
  });

  it("lässt einen Block ohne schließenden Tag oder mit ungültigem Summary nativ", () => {
    expect(findPreviewBlocks(text(`${fold.replace("</details>", "")}\nFolgetext`))).toEqual([]);
    expect(findPreviewBlocks(text(fold.replace("A</summary>", "A\n</summary>")))).toEqual([]);
  });
});
