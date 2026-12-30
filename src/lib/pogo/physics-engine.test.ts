import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { createPhysicsEngine } from "./physics-engine";
import { loadPhysics } from "./physics-load";

const directory = "src/lib/pogo/physics";

test("pogo.wasm と Rust ソースが記録済みハッシュと一致する", () => {
  const hash = createHash("sha256");
  for (const file of [
    "rust/Cargo.toml",
    "rust/Cargo.lock",
    "rust/.cargo/config.toml",
    "../../../../rust-toolchain.toml",
    "rust/src/lib.rs",
    "pogo.wasm",
  ]) {
    hash.update(readFileSync(`${directory}/${file}`));
  }
  expect(
    readFileSync(`${directory}/pogo.wasm.sha256`, "utf8").trim(),
    "pnpm pogo:wasm を実行して再生成する",
  ).toBe(hash.digest("hex"));
});

test("pogo.wasm が自身のメモリ外にアクセスできない", async () => {
  expect(WebAssembly.Module.imports(await loadPhysics())).toEqual([]);
});

test("薄い床を貫通した胴体は短い方向へ押し出される", async () => {
  const engine = createPhysicsEngine(await loadPhysics(), [
    {
      closed: false,
      points: [
        { x: -100, y: 0 },
        { x: 100, y: 0 },
      ],
    },
  ]);
  engine.torso.setTranslation({ x: 0, y: 0.1 });
  engine.stick.setTranslation({ x: 0, y: -0.36 });
  engine.step();
  expect(engine.torsoContacts()[0]?.normal).toEqual({ x: 0, y: -1 });
});
