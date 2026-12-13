import { EditorSelection, EditorState, Prec, StateEffect, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, WidgetType } from "@codemirror/view";
import {
  App,
  Component,
  editorInfoField,
  editorLivePreviewField,
  MarkdownRenderer,
  sanitizeHTMLToDom,
} from "obsidian";
import { findPreviewBlocks, isBlockSelected, PreviewBlock } from "./DetailsPreviewBlocks";

// Der DOM-Knoten kann für eine gleichwertige neue Widget-Instanz weiterverwendet werden.
const mounts = new WeakMap<HTMLElement, RenderMount>();

interface RenderMount {
  component: WidgetRenderComponent;
  body: HTMLElement;
  observer?: ResizeObserver;
  editorMounts: EditorRenderMounts | null;
}

const renderMounts = ViewPlugin.define(() => new EditorRenderMounts());

class EditorRenderMounts {
  readonly roots = new Set<HTMLElement>();

  destroy(): void {
    // Ältere CodeMirror-Versionen rufen beim Schließen nicht jedes Widget.destroy auf.
    for (const root of this.roots) {
      releaseMount(root);
    }
  }
}

class WidgetRenderComponent extends Component {
  private disposed = false;

  dispose(): void {
    this.disposed = true;
    this.unload();
  }

  addChild<T extends Component>(child: T): T {
    // Ein verspäteter Postprozessor darf keinen neuen Embed mehr laden.
    return this.disposed ? child : super.addChild(child);
  }

  register(cleanup: () => void): void {
    if (this.disposed) {
      cleanup();
    } else {
      super.register(cleanup);
    }
  }
}

class DetailsWidget extends WidgetType {
  constructor(
    private readonly app: App,
    private readonly path: string,
    private readonly block: PreviewBlock,
    private readonly resolveBlock: (state: EditorState) => PreviewBlock | undefined,
    private readonly renderFailed: StateEffect<PreviewBlock>,
  ) {
    super();
  }

  eq(other: DetailsWidget): boolean {
    return (
      this.path === other.path &&
      this.block.fold === other.block.fold &&
      this.block.source === other.block.source
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const root = view.dom.ownerDocument.createElement("div");
    root.className = "details-markdown-live-preview markdown-rendered";
    const details = sanitizeHTMLToDom(this.block.shell).querySelector("details") ??
      root.ownerDocument.createElement("details");
    if (this.block.fold.open !== undefined) {
      details.open = this.block.fold.open;
    }
    const edit = root.ownerDocument.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit block";
    edit.addEventListener("click", () => {
      const block = this.resolveBlock(view.state);
      if (block) {
        view.dispatch({ selection: EditorSelection.cursor(block.from), scrollIntoView: true });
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
        void this.app.workspace.openLinkText(href, this.path, event.ctrlKey || event.metaKey)
          .catch((error) => console.error("details-markdown: failed to open internal link", error));
      }
    });

    const component = new WidgetRenderComponent();
    const Observer = root.ownerDocument.defaultView?.ResizeObserver;
    const observer = Observer ? new Observer(() => {
      if (mounts.has(root) && root.isConnected) {
        view.requestMeasure();
      }
    }) : undefined;
    const editorMounts = view.plugin(renderMounts);
    const mount: RenderMount = { component, body, observer, editorMounts };
    editorMounts?.roots.add(root);
    mounts.set(root, mount);
    observer?.observe(root);
    component.load();
    // Bis zum Abschluss bleibt das Renderziel vom Widget getrennt.
    void Promise.resolve()
      .then(async () => {
        if (mounts.get(root) !== mount || !this.resolveBlock(view.state)) {
          return;
        }
        await MarkdownRenderer.render(this.app, this.block.body, body, this.path, component);
        if (mounts.get(root) !== mount) {
          return;
        }
        details.append(body);
        if (root.isConnected) {
          view.requestMeasure();
        }
      })
      .catch((error) => {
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

  destroy(dom: HTMLElement): void {
    // Ein unmittelbar vor der Entfernung anstehendes Toggle-Ereignis kann noch ausstehen.
    const details = dom.querySelector("details");
    if (details) {
      this.block.fold.open = details.open;
    }
    releaseMount(dom);
  }
}

function releaseMount(dom: HTMLElement): void {
  const mount = mounts.get(dom);
  if (mount) {
    mounts.delete(dom);
    mount.editorMounts?.roots.delete(dom);
    mount.observer?.disconnect();
    mount.body.remove();
    mount.component.dispose();
  }
}

export function createDetailsLivePreview(app: App): StateField<PreviewState> {
  const renderFailed = StateEffect.define<PreviewBlock>();
  const readContext = (state: EditorState): string | null =>
    state.field(editorLivePreviewField, false)
      ? state.field(editorInfoField, false)?.file?.path ?? null
      : null;

  const decorate = (state: EditorState, path: string | null, blocks: PreviewBlock[], failed: FailedBlocks): DecorationSet => {
    if (path === null) {
      return Decoration.none;
    }
    return Decoration.set(blocks.flatMap((block) => {
      if (failed.get(block.fold) === block.source || isBlockSelected(block, state.selection)) {
        return [];
      }
      // Auch an identischen Anfangspositionen muss die Ersetzung Obsidians HTML-Widget überdecken.
      const resolveBlock = (current: EditorState) => {
        const preview = current.field(field, false);
        return preview?.path === path ? preview.blocks.find((candidate) =>
          candidate.fold === block.fold && candidate.source === block.source) : undefined;
      };
      const widget = new DetailsWidget(app, path, block, resolveBlock, renderFailed.of(block));
      return Decoration.replace({ block: true, inclusive: true, widget })
        .range(block.from, block.to);
    }));
  };

  const field = StateField.define<PreviewState>({
    create(state) {
      const path = readContext(state);
      const blocks = path === null ? [] : findPreviewBlocks(state.doc);
      const failed: FailedBlocks = new Map();
      return { path, blocks, failed, decorations: decorate(state, path, blocks, failed) };
    },
    update(previous, tr) {
      const path = readContext(tr.state);
      const failures = tr.effects.filter((effect) => effect.is(renderFailed));
      if (path === previous.path && !tr.docChanged && !tr.selection && !failures.length) {
        return previous;
      }
      const blocks = path === null ? [] : tr.docChanged || path !== previous.path
        ? findPreviewBlocks(tr.state.doc, path === previous.path ? previous.blocks : [], tr.changes)
        : previous.blocks;
      let failed = previous.failed;
      if (path !== previous.path || (tr.docChanged && failed.size) || failures.length) {
        const reported = new Map(failures.map(({ value }) => [value.fold, value.source]));
        failed = new Map(blocks.filter((block) =>
          reported.get(block.fold) === block.source || previous.failed.get(block.fold) === block.source,
        ).map((block) => [block.fold, block.source]));
      }
      return { path, blocks, failed, decorations: decorate(tr.state, path, blocks, failed) };
    },
    // Der vollständige Block hat Vorrang vor Obsidians nativer HTML-Dekoration.
    provide: (field) => [renderMounts, Prec.highest(EditorView.decorations.from(field, (value) => value.decorations))],
  });
  return field;
}

type FailedBlocks = ReadonlyMap<PreviewBlock["fold"], string>;

interface PreviewState {
  path: string | null;
  blocks: PreviewBlock[];
  failed: FailedBlocks;
  decorations: DecorationSet;
}
