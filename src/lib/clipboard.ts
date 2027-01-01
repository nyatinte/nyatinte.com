export const copyFeedback = {
  failure: "コピーできませんでした",
  success: "コピーしました",
} as const;

export type ClipboardWriter = (text: string) => Promise<void>;

export type ClipboardSource = string | Promise<string | undefined>;

export async function copyText(text: ClipboardSource, write?: ClipboardWriter) {
  try {
    if (write) {
      const value = await text;
      if (value === undefined) {
        return copyFeedback.failure;
      }
      await write(value);
      return copyFeedback.success;
    }
    if (
      typeof ClipboardItem !== "undefined" &&
      typeof navigator.clipboard?.write === "function"
    ) {
      const blob = Promise.resolve(text).then((value) => {
        if (value === undefined) {
          throw new Error("nothing to copy");
        }
        return new Blob([value], { type: "text/plain" });
      });
      await navigator.clipboard.write([
        new ClipboardItem({ "text/plain": blob }),
      ]);
      return copyFeedback.success;
    }
    const value = await text;
    if (value === undefined) {
      return copyFeedback.failure;
    }
    await navigator.clipboard.writeText(value);
    return copyFeedback.success;
  } catch {
    return copyFeedback.failure;
  }
}
