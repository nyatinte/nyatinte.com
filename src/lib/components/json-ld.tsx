import { Script } from "@solidjs/meta";
import { For } from "solid-js";
import type { JsonLdGraph } from "../server/agent-ready/json-ld";

export function JsonLd(props: { graphs: ReadonlyArray<JsonLdGraph> }) {
  return (
    <For each={props.graphs}>
      {(graph) => (
        <Script type="application/ld+json">
          {JSON.stringify(graph).replaceAll("<", String.raw`\u003c`)}
        </Script>
      )}
    </For>
  );
}
