import { describe, expect, test } from "vite-plus/test";
import { parseSequence, renderSequence } from "./sequence";

const identity = (text: string) => text;

describe("parseSequence", () => {
  test("レーンは participants 行の順、その後は初登場順に並び、空の区切りは無視する", () => {
    const diagram = parseSequence(
      [
        "participants: あなた | きなこ | ",
        "きなこ -> Link: 作成",
        "Link --> きなこ: approved",
      ].join("\n"),
    );
    expect(diagram.lanes).toEqual(["あなた", "きなこ", "Link"]);
    expect(diagram.messages).toEqual([
      { from: 1, to: 2, kind: "request", warning: false, label: "作成" },
      { from: 2, to: 1, kind: "response", warning: false, label: "approved" },
    ]);
  });

  test("先頭の ! は警告のメッセージになる", () => {
    const diagram = parseSequence("! 店 -> きなこ: 偽の指示");
    expect(diagram.messages[0]?.warning).toBe(true);
  });

  test("メッセージでない行はエラーになる", () => {
    expect(() => parseSequence("ただの文")).toThrow("Invalid sequence line");
  });

  test("同じレーンへのメッセージはエラーになる", () => {
    expect(() => parseSequence("A -> A: self")).toThrow("two lanes");
  });
});

describe("renderSequence", () => {
  test("左向きの応答はまたぐレーンの範囲に置き、ライフラインは1行目から伸ばす", () => {
    const html = renderSequence(
      parseSequence("A -> B: req\nC --> A: res"),
      identity,
    );
    expect(html).toContain(
      'data-kind="response" data-direction="left" style="grid-column: 1 / 4; grid-row: 3; --sequence-span: 3"',
    );
    expect(html).toContain(
      'class="sequence-lifeline" aria-hidden="true" style="grid-column: 1; grid-row: 1 / 4"',
    );
  });

  test("HTML と Svelte の波括弧をエスケープし、インラインコードを描画する", () => {
    const html = renderSequence(
      parseSequence("A -> B: <b>{x}</b> `spt_123`"),
      identity,
    );
    expect(html).toContain(
      "&lt;b&gt;&#123;x&#125;&lt;/b&gt; <code>spt_123</code>",
    );
  });
});
