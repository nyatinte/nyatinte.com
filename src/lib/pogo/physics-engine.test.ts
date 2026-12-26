import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { createPhysicsEngine } from "./physics-engine";
import { loadPhysics } from "./physics-load";

const directory = "src/lib/pogo/physics";

test("pogo.wasm and its Rust source match the recorded hash", () => {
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
    "run pnpm pogo:wasm",
  ).toBe(hash.digest("hex"));
});

test("pogo.wasm cannot reach anything outside its own memory", async () => {
  expect(WebAssembly.Module.imports(await loadPhysics())).toEqual([]);
});

test("a torso crossing a thin floor is pushed out the short way", async () => {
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
