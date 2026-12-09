import type { JSX } from "@solidjs/web";
import { LogShell } from "../lib/components/log-shell";

export default function LogLayout(props: { children?: JSX.Element }) {
  return <LogShell>{props.children}</LogShell>;
}
