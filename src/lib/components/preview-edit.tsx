import diffIcon from "@tabler/icons/outline/file-diff.svg?url";
import editIcon from "@tabler/icons/outline/edit.svg?url";
import resetIcon from "@tabler/icons/outline/restore.svg?url";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
} from "solid-js";
import { z } from "zod/v4";
import {
  applyEdits,
  createArticlePatch,
  extractBlocks,
  normalizeSource,
} from "../log/preview-edit";
import type { ArticleBlock } from "../log/preview-edit";
import { CopyButton } from "./copy-button";
import "./preview-edit.css";

const draftSchema = z.record(z.string(), z.string());

function EditableBlock(props: {
  block: ArticleBlock;
  index: number;
  value: string;
  onInput: (index: number, original: string, value: string) => void;
}) {
  const [element, setElement] = createSignal<HTMLTextAreaElement>();

  createEffect(
    () => ({ node: element(), value: props.value }),
    ({ node, value }) => {
      if (!node) {
        return;
      }
      if (node.value !== value) {
        node.value = value;
      }
      node.style.height = "auto";
      node.style.height = `${node.scrollHeight}px`;
    },
  );

  return (
    <label class="block">
      <span class="block-label">ブロック {props.index + 1}</span>
      <textarea
        onInput={(event) => {
          props.onInput(
            props.index,
            props.block.text,
            event.currentTarget.value,
          );
        }}
        ref={(node) => {
          setElement(node);
        }}
        value={props.value}
      />
    </label>
  );
}

export default function PreviewEdit(props: {
  extension: "md" | "mdx";
  slug: string;
  source: string;
}) {
  const storageKey = `nyatinte-preview-edit:${props.slug}:${__PREVIEW_SHA__}:${__PREVIEW_PR__}`;
  const blocks = createMemo(() => extractBlocks(props.source));
  const [editing, setEditing] = createSignal(false);
  const [edits, setEdits] = createSignal<Record<string, string>>({});

  const changedCount = createMemo(() =>
    blocks().reduce((count, block, index) => {
      const draft = edits()[String(index)];
      return draft !== undefined && draft !== block.text ? count + 1 : count;
    }, 0),
  );

  const editedBlocks = createMemo(
    () =>
      new Map(
        Object.entries(edits())
          .map(([index, text]) => [Number(index), text] as const)
          .filter(([index, text]) => blocks()[index]?.text !== text),
      ),
  );

  const patch = createMemo(() =>
    createArticlePatch({
      after: applyEdits(props.source, editedBlocks()),
      before: normalizeSource(props.source),
      extension: props.extension,
      pr: __PREVIEW_PR__,
      sha: __PREVIEW_SHA__,
      slug: props.slug,
    }),
  );

  function readDrafts(key: string) {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return {};
    }
    try {
      const parsed = draftSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return {};
      }
      return Object.fromEntries(
        Object.entries(parsed.data).filter(
          ([index]) => blocks()[Number(index)]?.editable,
        ),
      );
    } catch {
      return {};
    }
  }

  function saveDrafts(next: Record<string, string>) {
    localStorage.setItem(storageKey, JSON.stringify(next));
  }

  function update(index: number, original: string, value: string) {
    const next = { ...edits() };
    if (value === original) {
      delete next[String(index)];
    } else {
      next[String(index)] = value;
    }
    setEdits(next);
    saveDrafts(next);
  }

  function reset() {
    if (!confirm("下書きを破棄しますか？")) {
      return;
    }
    localStorage.removeItem(storageKey);
    setEdits({});
  }

  onSettled(() => {
    setEdits(readDrafts(storageKey));
  });

  return (
    <section aria-label="記事の編集" class="editor">
      <div class="toolbar">
        <button
          aria-expanded={editing() ? "true" : "false"}
          class="share-action"
          onClick={() => {
            setEditing(!editing());
          }}
          type="button"
        >
          <span
            aria-hidden="true"
            class="share-action-icon"
            style={{ "mask-image": `url("${editIcon}")` }}
          />
          <span>{editing() ? "編集を閉じる" : "編集"}</span>
        </button>
        <Show when={editing()}>
          <p class="count">変更 {changedCount()} 件</p>
          <button class="share-action" onClick={reset} type="button">
            <span
              aria-hidden="true"
              class="share-action-icon"
              style={{ "mask-image": `url("${resetIcon}")` }}
            />
            <span>リセット</span>
          </button>
          <Show
            fallback={
              <Show when={patch()}>
                {(text) => (
                  <CopyButton
                    icon={diffIcon}
                    label="差分をコピー"
                    text={text()}
                  />
                )}
              </Show>
            }
            when={changedCount() === 0}
          >
            <p class="notice">変更はありません</p>
          </Show>
        </Show>
      </div>
      <Show when={editing()}>
        <div class="blocks">
          <For each={blocks()}>
            {(block, index) => (
              <Show
                fallback={
                  <details class="block readonly">
                    <summary>編集できないブロック</summary>
                    <pre>{block.text}</pre>
                  </details>
                }
                when={block.editable}
              >
                <EditableBlock
                  block={block}
                  index={index()}
                  onInput={update}
                  value={edits()[String(index())] ?? block.text}
                />
              </Show>
            )}
          </For>
        </div>
      </Show>
    </section>
  );
}
