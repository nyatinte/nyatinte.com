import outlineNodes from "@tabler/icons/tabler-nodes-outline.json" with { type: "json" };
import { array, parse, record, string, tuple } from "valibot";

const iconNodesSchema = record(
  string(),
  array(tuple([string(), record(string(), string())])),
);

const iconNodes = parse(iconNodesSchema, outlineNodes);

const statusIcons = {
  ng: { name: "circle-x", tone: "ng" },
  ok: { name: "circle-check", tone: "ok" },
} as const;

type StatusIconName = keyof typeof statusIcons;

function isStatusIconName(value: string): value is StatusIconName {
  return Object.hasOwn(statusIcons, value);
}

function renderNode([tag, attributes]: [string, Record<string, string>]) {
  const attributeText = Object.entries(attributes)
    .filter(([key]) => key !== "key")
    .map(([key, value]) => `${key}="${value}"`)
    .join(" ");
  return `<${tag} ${attributeText}/>`;
}

function resolveIcon(name: string) {
  const status = isStatusIconName(name) ? statusIcons[name] : undefined;
  const iconName = status?.name ?? name;
  const nodes = iconNodes[iconName];
  if (!nodes) {
    throw new Error(`Unknown slide icon: ${name}`);
  }
  return { iconName, nodes, status };
}

export function assertSlideIcon(name: string) {
  resolveIcon(name);
}

export function renderSlideIcon(name: string) {
  const { iconName, nodes, status } = resolveIcon(name);
  const toneAttribute = status ? ` data-tone="${status.tone}"` : "";
  return `<svg class="slide-icon" data-icon="${iconName}"${toneAttribute} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${nodes.map(renderNode).join("")}</svg>`;
}
