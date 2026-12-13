"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => DetailsMarkdownPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/DetailsTagPatterns.ts
var DetailsTagPatterns = class {
};
// WHAT (non-obvious regexes): opening tag on its own line, allowing any attributes
// (e.g. `open`, `class="..."`); single-line summary (attributes allowed) capturing its
// inner content; bare closing tag on its own line. `\s[^>]*` requires a space before the
// attribute list and stops at the first `>`, so `<detailsfoo>` is not matched.
DetailsTagPatterns.OPENING_LINE = /^<details(?:\s[^>]*)?>\s*$/i;
DetailsTagPatterns.SUMMARY_LINE = /^<summary(?:\s[^>]*)?>(.*)<\/summary>\s*$/i;
DetailsTagPatterns.CLOSING_LINE = /^<\/details>\s*$/i;
/** A fenced-code delimiter line (``` or ~~~, up to 3 leading spaces, per CommonMark). */
DetailsTagPatterns.FENCE_DELIMITER_LINE = /^ {0,3}(?:`{3,}|~{3,})/;

// src/DetailsBlockParser.ts
var DetailsBlockParser = class _DetailsBlockParser {
  /**
   * Parses a source snippet expected to contain exactly one supported block
   * (blank lines around the block are tolerated). Returns null for any
   * unsupported or malformed shape.
   */
  static parse(source) {
    const lines = _DetailsBlockParser.trimSurroundingBlankLines(source.split("\n"));
    if (lines.length < 2) {
      return null;
    }
    if (!DetailsTagPatterns.OPENING_LINE.test(lines[0])) {
      return null;
    }
    if (!DetailsTagPatterns.CLOSING_LINE.test(lines[lines.length - 1])) {
      return null;
    }
    const innerLines = lines.slice(1, lines.length - 1);
    const summaryMatch = innerLines.length > 0 ? innerLines[0].match(DetailsTagPatterns.SUMMARY_LINE) : null;
    if (summaryMatch === null && innerLines.length > 0 && /^<summary/i.test(innerLines[0].trim())) {
      return null;
    }
    const bodyLines = summaryMatch ? innerLines.slice(1) : innerLines;
    return {
      summaryText: summaryMatch ? summaryMatch[1] : null,
      bodyMarkdown: bodyLines.join("\n")
    };
  }
  static trimSurroundingBlankLines(lines) {
    let start = 0;
    let end = lines.length;
    while (start < end && lines[start].trim() === "") start++;
    while (end > start && lines[end - 1].trim() === "") end--;
    return lines.slice(start, end);
  }
};

// src/DetailsLivePreview.ts
var import_state2 = require("@codemirror/state");
var import_view = require("@codemirror/view");
var import_obsidian = require("obsidian");

// src/DetailsPreviewBlocks.ts
var import_state = require("@codemirror/state");

// src/DetailsRangeScanner.ts
var DetailsRangeScanner = class _DetailsRangeScanner {
  static scan(text) {
    const lines = text.split("\n");
    const inFence = _DetailsRangeScanner.computeFenceMask(lines);
    const ranges = [];
    let i = 0;
    while (i < lines.length) {
      if (!inFence[i] && DetailsTagPatterns.OPENING_LINE.test(lines[i])) {
        const endLine = _DetailsRangeScanner.findMatchingClose(lines, inFence, i);
        if (endLine !== -1) {
          ranges.push({ startLine: i, endLine });
          i = endLine + 1;
          continue;
        }
      }
      i++;
    }
    return ranges;
  }
  /** Line index of the close matching the opening at `openLine`, or -1 if unclosed. */
  static findMatchingClose(lines, inFence, openLine) {
    let depth = 1;
    for (let j = openLine + 1; j < lines.length; j++) {
      if (inFence[j]) {
        continue;
      }
      if (DetailsTagPatterns.OPENING_LINE.test(lines[j])) {
        depth++;
      } else if (DetailsTagPatterns.CLOSING_LINE.test(lines[j])) {
        depth--;
        if (depth === 0) {
          return j;
        }
      }
    }
    return -1;
  }
  /** True for lines inside (or delimiting) a fenced code block, so tags there are ignored. */
  static computeFenceMask(lines) {
    const mask = new Array(lines.length);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      if (DetailsTagPatterns.FENCE_DELIMITER_LINE.test(lines[i])) {
        mask[i] = true;
        inFence = !inFence;
      } else {
        mask[i] = inFence;
      }
    }
    return mask;
  }
};

// src/DetailsPreviewBlocks.ts
function findPreviewBlocks(doc, previous = [], changes) {
  const previousByStart = /* @__PURE__ */ new Map();
  if (changes) {
    for (const block of previous) {
      const start = changes.mapPos(block.from, 1, import_state.MapMode.TrackAfter);
      if (start !== null) {
        previousByStart.set(start, block);
      }
    }
  }
  const blocks = [];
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
      shell: `${opening.text}
${summary}
</details>`,
      body: parsed.bodyMarkdown,
      fold: previousBlock?.opening === opening.text ? previousBlock.fold : {}
    });
  }
  return blocks;
}
function isBlockSelected(block, selection) {
  return selection.ranges.some(({ from, to, empty }) => empty ? from >= block.from && from <= block.to : from < block.to && to > block.from);
}

// src/DetailsLivePreview.ts
var mounts = /* @__PURE__ */ new WeakMap();
var renderMounts = import_view.ViewPlugin.define(() => new EditorRenderMounts());
var EditorRenderMounts = class {
  constructor() {
    this.roots = /* @__PURE__ */ new Set();
  }
  destroy() {
    for (const root of this.roots) {
      releaseMount(root);
    }
  }
};
var WidgetRenderComponent = class extends import_obsidian.Component {
  constructor() {
    super(...arguments);
    this.disposed = false;
  }
  dispose() {
    this.disposed = true;
    this.unload();
  }
  addChild(child) {
    return this.disposed ? child : super.addChild(child);
  }
  register(cleanup) {
    if (this.disposed) {
      cleanup();
    } else {
      super.register(cleanup);
    }
  }
};
var DetailsWidget = class extends import_view.WidgetType {
  constructor(app, path, block, resolveBlock, renderFailed) {
    super();
    this.app = app;
    this.path = path;
    this.block = block;
    this.resolveBlock = resolveBlock;
    this.renderFailed = renderFailed;
  }
  eq(other) {
    return this.path === other.path && this.block.fold === other.block.fold && this.block.source === other.block.source;
  }
  toDOM(view) {
    const root = view.dom.ownerDocument.createElement("div");
    root.className = "details-markdown-live-preview markdown-rendered";
    const details = (0, import_obsidian.sanitizeHTMLToDom)(this.block.shell).querySelector("details") ?? root.ownerDocument.createElement("details");
    if (this.block.fold.open !== void 0) {
      details.open = this.block.fold.open;
    }
    const edit = root.ownerDocument.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit block";
    edit.addEventListener("click", () => {
      const block = this.resolveBlock(view.state);
      if (block) {
        view.dispatch({ selection: import_state2.EditorSelection.cursor(block.from), scrollIntoView: true });
        view.focus();
      }
    });
    root.append(edit, details);
    const body = root.ownerDocument.createElement("div");
    body.className = "details-markdown-body";
    details.addEventListener("toggle", () => {
      if (root.isConnected) {
        this.block.fold.open = details.open;
        view.requestMeasure();
      }
    });
    body.addEventListener("click", (event) => {
      const elementType = root.ownerDocument.defaultView?.Element;
      const target = event.target;
      if (!elementType || !(target instanceof elementType) || event.defaultPrevented || event.button !== 0) {
        return;
      }
      const link = target.closest("a.internal-link");
      const href = link?.getAttribute("data-href") ?? link?.getAttribute("href");
      if (href) {
        event.preventDefault();
        event.stopPropagation();
        void this.app.workspace.openLinkText(href, this.path, event.ctrlKey || event.metaKey).catch((error) => console.error("details-markdown: failed to open internal link", error));
      }
    });
    const component = new WidgetRenderComponent();
    const Observer = root.ownerDocument.defaultView?.ResizeObserver;
    const observer = Observer ? new Observer(() => {
      if (mounts.has(root) && root.isConnected) {
        view.requestMeasure();
      }
    }) : void 0;
    const editorMounts = view.plugin(renderMounts);
    const mount = { component, body, observer, editorMounts };
    editorMounts?.roots.add(root);
    mounts.set(root, mount);
    observer?.observe(root);
    component.load();
    void Promise.resolve().then(async () => {
      if (mounts.get(root) !== mount || !this.resolveBlock(view.state)) {
        return;
      }
      await import_obsidian.MarkdownRenderer.render(this.app, this.block.body, body, this.path, component);
      if (mounts.get(root) !== mount) {
        return;
      }
      details.append(body);
      if (root.isConnected) {
        view.requestMeasure();
      }
    }).catch((error) => {
      if (mounts.get(root) !== mount) {
        return;
      }
      console.error("details-markdown: Live Preview rendering failed", error);
      if (this.resolveBlock(view.state)) {
        view.dispatch({ effects: this.renderFailed });
      }
    });
    return root;
  }
  destroy(dom) {
    const details = dom.querySelector("details");
    if (details) {
      this.block.fold.open = details.open;
    }
    releaseMount(dom);
  }
};
function releaseMount(dom) {
  const mount = mounts.get(dom);
  if (mount) {
    mounts.delete(dom);
    mount.editorMounts?.roots.delete(dom);
    mount.observer?.disconnect();
    mount.body.remove();
    mount.component.dispose();
  }
}
function createDetailsLivePreview(app) {
  const renderFailed = import_state2.StateEffect.define();
  const readContext = (state) => state.field(import_obsidian.editorLivePreviewField, false) ? state.field(import_obsidian.editorInfoField, false)?.file?.path ?? null : null;
  const decorate = (state, path, blocks, failed) => {
    if (path === null) {
      return import_view.Decoration.none;
    }
    return import_view.Decoration.set(blocks.flatMap((block) => {
      if (failed.get(block.fold) === block.source || isBlockSelected(block, state.selection)) {
        return [];
      }
      const resolveBlock = (current) => {
        const preview = current.field(field, false);
        return preview?.path === path ? preview.blocks.find((candidate) => candidate.fold === block.fold && candidate.source === block.source) : void 0;
      };
      const widget = new DetailsWidget(app, path, block, resolveBlock, renderFailed.of(block));
      return import_view.Decoration.replace({ block: true, inclusive: true, widget }).range(block.from, block.to);
    }));
  };
  const field = import_state2.StateField.define({
    create(state) {
      const path = readContext(state);
      const blocks = path === null ? [] : findPreviewBlocks(state.doc);
      const failed = /* @__PURE__ */ new Map();
      return { path, blocks, failed, decorations: decorate(state, path, blocks, failed) };
    },
    update(previous, tr) {
      const path = readContext(tr.state);
      const failures = tr.effects.filter((effect) => effect.is(renderFailed));
      if (path === previous.path && !tr.docChanged && !tr.selection && !failures.length) {
        return previous;
      }
      const blocks = path === null ? [] : tr.docChanged || path !== previous.path ? findPreviewBlocks(tr.state.doc, path === previous.path ? previous.blocks : [], tr.changes) : previous.blocks;
      let failed = previous.failed;
      if (path !== previous.path || tr.docChanged && failed.size || failures.length) {
        const reported = new Map(failures.map(({ value }) => [value.fold, value.source]));
        failed = new Map(blocks.filter(
          (block) => reported.get(block.fold) === block.source || previous.failed.get(block.fold) === block.source
        ).map((block) => [block.fold, block.source]));
      }
      return { path, blocks, failed, decorations: decorate(tr.state, path, blocks, failed) };
    },
    // Der vollständige Block hat Vorrang vor Obsidians nativer HTML-Dekoration.
    provide: (field2) => [renderMounts, import_state2.Prec.highest(import_view.EditorView.decorations.from(field2, (value) => value.decorations))]
  });
  return field;
}

// src/SectionRoleClassifier.ts
var SectionRoleClassifier = class {
  static classify(ranges, lineStart, lineEnd) {
    for (const range of ranges) {
      if (lineStart === range.startLine) {
        return { kind: "opening", range };
      }
      const startsInside = lineStart > range.startLine && lineStart <= range.endLine;
      if (startsInside && lineEnd <= range.endLine) {
        return { kind: "fragment", range };
      }
    }
    return { kind: "none" };
  }
};

// src/main.ts
var DEFAULT_SETTINGS = {
  enabled: true
};
var RENDERED_ATTRIBUTE = "data-details-markdown-rendered";
var HIDDEN_FRAGMENT_CLASS = "details-markdown-hidden-fragment";
var FRAGMENT_SWEEP_MAX_TRIES = 10;
var DetailsMarkdownPlugin = class extends import_obsidian2.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
    this.blocksByPath = /* @__PURE__ */ new Map();
    this.renderGeneration = 0;
    this.livePreviewExtensions = [];
  }
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new DetailsMarkdownSettingTab(this.app, this));
    if (import_obsidian2.Platform.isDesktopApp) {
      this.configureLivePreview();
      this.registerEditorExtension(this.livePreviewExtensions);
    }
    this.registerMarkdownPostProcessor(async (el, ctx) => {
      if (!this.settings.enabled) {
        return;
      }
      try {
        await this.processSection(el, ctx);
      } catch (error) {
        console.error("details-markdown: failed to process section", error);
      }
    });
  }
  onunload() {
    this.resetTrackedBlocks();
    this.rerenderOpenMarkdownViews();
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /** Applies a settings toggle immediately: full re-render restores native or rendered state. */
  onEnabledSettingChanged() {
    this.resetTrackedBlocks();
    this.rerenderOpenMarkdownViews();
    if (import_obsidian2.Platform.isDesktopApp) {
      this.configureLivePreview();
      this.app.workspace.updateOptions();
    }
  }
  configureLivePreview() {
    if (this.settings.enabled) {
      if (!this.livePreviewExtensions.length) {
        this.livePreviewExtensions.push(createDetailsLivePreview(this.app));
      }
    } else {
      this.livePreviewExtensions.length = 0;
    }
  }
  resetTrackedBlocks() {
    this.renderGeneration++;
    for (const blocks of this.blocksByPath.values()) {
      for (const { el } of blocks.hidden) {
        el.classList.remove(HIDDEN_FRAGMENT_CLASS);
      }
    }
    this.blocksByPath.clear();
  }
  rerenderOpenMarkdownViews() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof import_obsidian2.MarkdownView) {
        view.previewMode?.rerender(true);
      }
    }
  }
  rerenderViewsForPath(path) {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof import_obsidian2.MarkdownView && view.file?.path === path) {
        view.previewMode?.rerender(true);
      }
    }
  }
  // ---------------------------------------------------------------------------
  // Section processing
  // ---------------------------------------------------------------------------
  async processSection(el, ctx) {
    const sectionInfo = ctx.getSectionInfo(el);
    if (sectionInfo === null) {
      return;
    }
    const lines = sectionInfo.text.split("\n");
    const ranges = DetailsRangeScanner.scan(sectionInfo.text);
    const generation = this.renderGeneration;
    await this.reconcileTrackedBlocks(ctx, ranges, lines);
    if (generation !== this.renderGeneration) {
      return;
    }
    const role = SectionRoleClassifier.classify(ranges, sectionInfo.lineStart, sectionInfo.lineEnd);
    if (role.kind === "opening") {
      await this.renderOpeningSection(el, ctx, role.range, lines);
    } else if (role.kind === "fragment") {
      this.hideFragmentIfBlockRendered(el, ctx, role.range);
    }
  }
  /** Renders the full block body (from raw source) into the section's <details> element. */
  async renderOpeningSection(sectionEl, ctx, range, lines) {
    const detailsEl = this.findSingleTopLevelDetails(sectionEl);
    if (detailsEl === null || detailsEl.hasAttribute(RENDERED_ATTRIBUTE)) {
      return;
    }
    const source = this.sliceRange(lines, range);
    const parsed = DetailsBlockParser.parse(source);
    if (parsed === null || parsed.bodyMarkdown === "") {
      return;
    }
    const generation = this.renderGeneration;
    const summaryEl = detailsEl.querySelector(":scope > summary");
    detailsEl.empty();
    if (summaryEl !== null) {
      detailsEl.appendChild(summaryEl);
    }
    const bodyContainer = detailsEl.createDiv({ cls: "details-markdown-body" });
    const lifecycleOwner = new import_obsidian2.MarkdownRenderChild(bodyContainer);
    ctx.addChild(lifecycleOwner);
    detailsEl.setAttribute(RENDERED_ATTRIBUTE, "true");
    await import_obsidian2.MarkdownRenderer.render(
      this.app,
      parsed.bodyMarkdown,
      bodyContainer,
      ctx.sourcePath,
      lifecycleOwner
    );
    if (generation !== this.renderGeneration) {
      return;
    }
    this.pathBlocks(ctx.sourcePath).rendered.push({
      sectionEl,
      detailsEl,
      bodyContainer,
      lifecycleOwner,
      renderedSource: source,
      everConnected: sectionEl.isConnected
    });
    this.scheduleFragmentSweep(sectionEl, ctx, FRAGMENT_SWEEP_MAX_TRIES);
  }
  /**
   * Hides an escaped fragment section, but only when its block's opening is actually
   * rendered — otherwise (e.g. opening glued into a list section) hiding would lose content.
   */
  hideFragmentIfBlockRendered(el, ctx, range) {
    const opening = this.findRenderedOpening(ctx, ctx.sourcePath, range.startLine);
    if (opening === null) {
      return;
    }
    this.hideFragment(el, ctx.sourcePath);
  }
  /** After the opening attaches, hides already-rendered sibling sections inside its block. */
  scheduleFragmentSweep(sectionEl, ctx, triesLeft) {
    if (triesLeft <= 0) {
      return;
    }
    const generation = this.renderGeneration;
    requestAnimationFrame(() => {
      try {
        const blocks = this.blocksByPath.get(ctx.sourcePath);
        if (generation !== this.renderGeneration || !blocks?.rendered.some((entry) => entry.sectionEl === sectionEl)) {
          return;
        }
        if (!sectionEl.isConnected) {
          this.scheduleFragmentSweep(sectionEl, ctx, triesLeft - 1);
          return;
        }
        this.sweepSiblingFragments(sectionEl, ctx);
      } catch (error) {
        console.error("details-markdown: fragment sweep failed", error);
      }
    });
  }
  sweepSiblingFragments(sectionEl, ctx) {
    const openingInfo = ctx.getSectionInfo(sectionEl);
    const parent = sectionEl.parentElement;
    if (openingInfo === null || parent === null) {
      return;
    }
    const ranges = DetailsRangeScanner.scan(openingInfo.text);
    for (const sibling of Array.from(parent.children)) {
      if (sibling === sectionEl || !(sibling instanceof HTMLElement) || sibling.classList.contains(HIDDEN_FRAGMENT_CLASS)) {
        continue;
      }
      const info = ctx.getSectionInfo(sibling);
      if (info === null) {
        continue;
      }
      const role = SectionRoleClassifier.classify(ranges, info.lineStart, info.lineEnd);
      if (role.kind === "fragment" && role.range.startLine === openingInfo.lineStart) {
        this.hideFragment(sibling, ctx.sourcePath);
      }
    }
  }
  // ---------------------------------------------------------------------------
  // Reconciliation: staleness after interior edits, unhiding, dead-entry cleanup
  // ---------------------------------------------------------------------------
  async reconcileTrackedBlocks(ctx, ranges, lines) {
    const path = ctx.sourcePath;
    const blocks = this.blocksByPath.get(path);
    if (blocks === void 0) {
      return;
    }
    for (const entry of [...blocks.rendered]) {
      entry.everConnected || (entry.everConnected = entry.sectionEl.isConnected);
      if (entry.everConnected && !entry.sectionEl.isConnected) {
        this.remove(blocks.rendered, entry);
        continue;
      }
      const info = ctx.getSectionInfo(entry.sectionEl);
      if (info === null) {
        continue;
      }
      const range = ranges.find((r) => r.startLine === info.lineStart);
      if (range === void 0) {
        this.remove(blocks.rendered, entry);
        this.rerenderViewsForPath(path);
        continue;
      }
      const source = this.sliceRange(lines, range);
      if (source !== entry.renderedSource) {
        await this.rerenderStaleBody(entry, source, ctx);
      }
    }
    for (const fragment of [...blocks.hidden]) {
      fragment.everConnected || (fragment.everConnected = fragment.el.isConnected);
      if (fragment.everConnected && !fragment.el.isConnected) {
        this.remove(blocks.hidden, fragment);
        continue;
      }
      const info = ctx.getSectionInfo(fragment.el);
      if (info === null) {
        continue;
      }
      const role = SectionRoleClassifier.classify(ranges, info.lineStart, info.lineEnd);
      if (role.kind !== "fragment") {
        fragment.el.classList.remove(HIDDEN_FRAGMENT_CLASS);
        this.remove(blocks.hidden, fragment);
      }
    }
  }
  /**
   * Re-renders a block body in place after an interior (blank-line-separated) edit:
   * Obsidian re-renders only the edited fragment section, never the opening one.
   */
  async rerenderStaleBody(entry, source, ctx) {
    const parsed = DetailsBlockParser.parse(source);
    if (parsed === null || parsed.bodyMarkdown === "") {
      this.remove(this.pathBlocks(ctx.sourcePath).rendered, entry);
      this.rerenderViewsForPath(ctx.sourcePath);
      return;
    }
    entry.lifecycleOwner.unload();
    entry.bodyContainer.empty();
    const lifecycleOwner = new import_obsidian2.MarkdownRenderChild(entry.bodyContainer);
    ctx.addChild(lifecycleOwner);
    entry.lifecycleOwner = lifecycleOwner;
    entry.renderedSource = source;
    await import_obsidian2.MarkdownRenderer.render(
      this.app,
      parsed.bodyMarkdown,
      entry.bodyContainer,
      ctx.sourcePath,
      lifecycleOwner
    );
  }
  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  findRenderedOpening(ctx, path, blockStartLine) {
    for (const entry of this.pathBlocks(path).rendered) {
      const info = ctx.getSectionInfo(entry.sectionEl);
      if (info !== null && info.lineStart === blockStartLine) {
        return entry;
      }
    }
    return null;
  }
  hideFragment(el, path) {
    el.classList.add(HIDDEN_FRAGMENT_CLASS);
    this.pathBlocks(path).hidden.push({ el, everConnected: el.isConnected });
  }
  /**
   * Returns the section's <details> element only when the section contains exactly
   * one top-level <details>; otherwise the section is not a supported opening.
   */
  findSingleTopLevelDetails(el) {
    const topLevel = Array.from(el.querySelectorAll("details")).filter(
      (d) => d.parentElement?.closest("details") === null
    );
    return topLevel.length === 1 ? topLevel[0] : null;
  }
  sliceRange(lines, range) {
    return lines.slice(range.startLine, range.endLine + 1).join("\n");
  }
  pathBlocks(path) {
    let blocks = this.blocksByPath.get(path);
    if (blocks === void 0) {
      blocks = { rendered: [], hidden: [] };
      this.blocksByPath.set(path, blocks);
    }
    return blocks;
  }
  remove(list, item) {
    const index = list.indexOf(item);
    if (index !== -1) {
      list.splice(index, 1);
    }
  }
};
var DetailsMarkdownSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    this.containerEl.empty();
    new import_obsidian2.Setting(this.containerEl).setName("Render Markdown inside <details> blocks").setDesc("When off, Obsidian's native (literal) behavior is restored.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enabled).onChange(async (value) => {
        this.plugin.settings.enabled = value;
        await this.plugin.saveSettings();
        this.plugin.onEnabledSettingChanged();
      })
    );
  }
};
