import check from "@tabler/icons/outline/check.svg?url";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
} from "solid-js";
import { copyFeedback, copyText } from "../clipboard";
import "./copy-button.css";

const resetDelay = 2000;

export function CopyButton(props: {
  icon: string;
  label: string;
  text: string | (() => Promise<string>);
}) {
  const [result, setResult] = createSignal<{
    message: string;
    text: string;
  } | null>(null);
  const fixedText = createMemo(() =>
    typeof props.text === "string" ? props.text : undefined,
  );
  const message = createMemo(() => {
    const current = result();
    const text = fixedText();
    if (!current || (text !== undefined && current.text !== text)) {
      return "";
    }
    return current.message;
  });
  const currentIcon = createMemo(() =>
    message() === copyFeedback.success ? check : props.icon,
  );
  const currentLabel = createMemo(() => message() || props.label);
  const labels = createMemo(() => [
    props.label,
    copyFeedback.success,
    copyFeedback.failure,
  ]);

  let timer: ReturnType<typeof setTimeout> | undefined;

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  createEffect(
    () => message(),
    (current) => {
      clearTimer();
      if (!current) {
        return;
      }
      timer = setTimeout(() => {
        setResult(null);
        timer = undefined;
      }, resetDelay);
    },
  );

  onCleanup(clearTimer);

  async function copy() {
    const target =
      typeof props.text === "string" ? props.text : await props.text();
    const next = await copyText(target);
    if (fixedText() !== undefined && props.text !== target) {
      return;
    }
    setResult({ message: next, text: target });
  }

  return (
    <>
      <button class="share-action" onClick={copy} type="button">
        <span
          aria-hidden="true"
          class="share-action-icon"
          style={{ "mask-image": `url("${currentIcon()}")` }}
        />
        <span class="share-action-labels">
          <For each={labels()}>
            {(candidate) => (
              <span
                aria-hidden={candidate === currentLabel() ? undefined : "true"}
                class={{
                  "share-action-label": true,
                  "is-current": candidate === currentLabel(),
                }}
              >
                {candidate}
              </span>
            )}
          </For>
        </span>
      </button>
      <p aria-live="polite" class="share-action-status">
        {message()}
      </p>
    </>
  );
}
