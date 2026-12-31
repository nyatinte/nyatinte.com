import type { Component } from "svelte";

const deckPathPattern = /(?:^|\/)([^/]+)\/index\.md$/u;

const deckModules = import.meta.glob<{ default: Component }>(
  "../../content/slides/*/index.md",
  { eager: true },
);

export function deckIdFromPath(path: string) {
  const id = path.match(deckPathPattern)?.[1];
  if (!id) {
    throw new Error(
      `${path}: deck must be at src/content/slides/<id>/index.md`,
    );
  }
  return id;
}

const deckComponents = new Map(
  Object.entries(deckModules).map(([path, module]) => [
    deckIdFromPath(path),
    module.default,
  ]),
);

export function getDeckComponent(id: string) {
  return deckComponents.get(id);
}
