import type { JSX } from "@solidjs/web";
import { onSettled } from "solid-js";
import { registerDocumentTransitionGuards } from "../log/document-transition";
import "./log-shell.css";

export function LogShell(props: { children?: JSX.Element }) {
  onSettled(() => registerDocumentTransitionGuards());
  return <div class="log-shell">{props.children}</div>;
}
