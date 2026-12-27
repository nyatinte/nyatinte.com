import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkListRoleInDir, checkSvelteListRole } from "./check-list-role.mjs";

function withStyle(markup, css) {
  return `${markup}\n<style>\n${css}\n</style>\n`;
}

test("class 指定のリストで list-style: none を検出する", () => {
  assert.equal(
    checkSvelteListRole(
      withStyle('<ul class="links"></ul>', ".links { list-style: none; }"),
    ).length,
    1,
  );
  assert.equal(
    checkSvelteListRole(
      withStyle(
        '<ol class="timeline-list"></ol>',
        ".article-timeline .timeline-list { list-style: none; }",
      ),
    ).length,
    1,
  );
});

test("タグ指定のリストで list-style: none を検出する", () => {
  assert.equal(
    checkSvelteListRole(withStyle("<ol></ol>", "ol { list-style: none; }"))
      .length,
    1,
  );
  assert.equal(
    checkSvelteListRole(
      withStyle("<nav><ul></ul></nav>", "nav ul { list-style: none; }"),
    ).length,
    1,
  );
  assert.equal(
    checkSvelteListRole(
      withStyle(
        "<section><ol></ol></section>",
        ".section > ol { list-style: none; }",
      ),
    ).length,
    1,
  );
});

test("入れ子 CSS のリストで list-style: none を検出する", () => {
  assert.equal(
    checkSvelteListRole(
      withStyle(
        '<ul class="links"></ul>',
        ".links { list-style: none; li { margin: 0; } }",
      ),
    ).length,
    1,
  );
  assert.equal(
    checkSvelteListRole(
      withStyle(
        '<ol class="section items"></ol>',
        ".section { &.items { list-style: none; } }",
      ),
    ).length,
    1,
  );
});

test("role=list がある場合は検出しない", () => {
  const cases = [
    withStyle(
      '<ul class="links" role="list"></ul>',
      ".links { list-style: none; }",
    ),
    withStyle(
      '<ol class="timeline-list" role="list"></ol>',
      ".article-timeline .timeline-list { list-style: none; }",
    ),
    withStyle('<ol role="list"></ol>', "ol { list-style: none; }"),
  ];
  for (const source of cases) {
    assert.deepEqual(checkSvelteListRole(source), []);
  }
});

test("対象外の指定や要素は検出しない", () => {
  const cases = [
    withStyle('<ul class="links"></ul>', ".links { list-style: disc; }"),
    withStyle('<ul class="links"></ul>', ".other { list-style: none; }"),
    withStyle(
      '<ul class="links"></ul>',
      "li.links, :global(.links), ul[data-plain] { list-style: none; }",
    ),
    withStyle(
      '<ul class="links" role="tablist"></ul>',
      ".links { list-style: none; }",
    ),
  ];
  for (const source of cases) {
    assert.deepEqual(checkSvelteListRole(source), []);
  }
});

test("slides 配下は除外する", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-list-role-"));
  try {
    const source = withStyle(
      '<ul class="links"></ul>',
      ".links { list-style: none; }",
    );
    for (const relPath of [
      "src/lib/slides/bad.svelte",
      "src/content/slides/bad.svelte",
      "src/lib/components/bad.svelte",
    ]) {
      const fullPath = join(dir, relPath);
      mkdirSync(join(fullPath, ".."), { recursive: true });
      writeFileSync(fullPath, source);
    }
    const violations = checkListRoleInDir(dir);
    assert.equal(violations.length, 1);
    assert.equal(violations[0].file, "src/lib/components/bad.svelte");
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("CLI は違反なしで 0、違反ありで非 0 を返す", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-list-role-cli-"));
  try {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(
      join(dir, "src/ok.svelte"),
      withStyle("<ol></ol>", "ol { color: red; }"),
    );
    const clean = spawnSync(process.execPath, [
      "scripts/check-list-role.mjs",
      dir,
    ]);
    assert.equal(clean.status, 0);

    writeFileSync(
      join(dir, "src/bad.svelte"),
      withStyle('<ul class="links"></ul>', ".links { list-style: none; }"),
    );
    const failed = spawnSync(process.execPath, [
      "scripts/check-list-role.mjs",
      dir,
    ]);
    assert.notEqual(failed.status, 0);
    assert.match(String(failed.stderr), /src\/bad\.svelte:1/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
