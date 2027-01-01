// View Transition 中はブラウザがクリックのヒットテストを HTML に丸めるため、終了後に本来の要素へクリックを再生する。
export async function replayBlockedClick(
  event: MouseEvent,
  transition: ViewTransition,
): Promise<void> {
  if (!event.isTrusted || event.target !== document.documentElement) {
    return;
  }
  const { clientX, clientY } = event;
  event.preventDefault();
  event.stopPropagation();
  transition.skipTransition();
  await transition.finished.catch(() => undefined);
  const target = document.elementFromPoint(clientX, clientY);
  if (!target || target === document.documentElement) {
    return;
  }
  target.dispatchEvent(new MouseEvent("click", event));
}
