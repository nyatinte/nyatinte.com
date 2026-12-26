import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { createPhysicsEngine } from "./physics-engine";
import { loadPhysics } from "./physics-load";

const directory = "src/lib/pogo/physics";

test("pogo.wasm is built from the committed Blood source", () => {
  const hash = createHash("sha256");
  for (const file of ["package.blood", "pogo.blood"]) {
    hash.update(readFileSync(`${directory}/blood/${file}`));
  }
  expect(
    readFileSync(`${directory}/pogo.wasm.source-sha256`, "utf8").trim(),
    "run pnpm pogo:wasm",
  ).toBe(hash.digest("hex"));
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
