export interface SequenceMessage {
  from: number;
  to: number;
  kind: "request" | "response";
  warning: boolean;
  label: string;
}

export interface SequenceDiagram {
  lanes: Array<string>;
  messages: Array<SequenceMessage>;
}

const participantsPattern = /^participants:\s*(.+)$/u;
const messagePattern = /^(!)?\s*(.+?)\s*(-->|->)\s*(.+?)\s*:\s*(.+)$/u;

function laneIndex(lanes: Array<string>, name: string) {
  const index = lanes.indexOf(name);
  if (index !== -1) {
    return index;
  }
  lanes.push(name);
  return lanes.length - 1;
}

export function parseSequence(source: string): SequenceDiagram {
  const lanes: Array<string> = [];
  const messages: Array<SequenceMessage> = [];
  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (line === "") {
      continue;
    }
    const participants = line.match(participantsPattern);
    if (participants) {
      for (const name of (participants[1] ?? "").split("|")) {
        const trimmed = name.trim();
        if (trimmed !== "") {
          laneIndex(lanes, trimmed);
        }
      }
      continue;
    }
    const match = line.match(messagePattern);
    if (!match) {
      throw new Error("Invalid sequence line: " + line);
    }
    const [, warning, fromName = "", arrow, toName = "", label = ""] = match;
    const from = laneIndex(lanes, fromName);
    const to = laneIndex(lanes, toName);
    if (from === to) {
      throw new Error("Sequence message needs two lanes: " + line);
    }
    messages.push({
      from,
      to,
      kind: arrow === "-->" ? "response" : "request",
      warning: warning === "!",
      label,
    });
  }
  return { lanes, messages };
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}

function renderInline(text: string, decorate: (text: string) => string) {
  return escapeHtml(text)
    .split("`")
    .map((part, index) =>
      index % 2 === 1 ? "<code>" + part + "</code>" : decorate(part),
    )
    .join("");
}

export function renderSequence(
  { lanes, messages }: SequenceDiagram,
  decorate: (text: string) => string,
) {
  const rowCount = messages.length + 1;
  const header = lanes
    .map(
      (name, index) =>
        '<span class="sequence-lane" style="grid-column: ' +
        (index + 1) +
        '">' +
        renderInline(name, decorate) +
        "</span>" +
        '<span class="sequence-lifeline" aria-hidden="true" style="grid-column: ' +
        (index + 1) +
        "; grid-row: 1 / " +
        (rowCount + 1) +
        '"></span>',
    )
    .join("");
  const rows = messages
    .map((message, index) => {
      const start = Math.min(message.from, message.to);
      const end = Math.max(message.from, message.to);
      const direction = message.to > message.from ? "right" : "left";
      const warning = message.warning ? ' data-tone="ng"' : "";
      return (
        '<div class="sequence-message" data-kind="' +
        message.kind +
        '" data-direction="' +
        direction +
        '"' +
        warning +
        ' style="grid-column: ' +
        (start + 1) +
        " / " +
        (end + 2) +
        "; grid-row: " +
        (index + 2) +
        "; --sequence-span: " +
        (end - start + 1) +
        '">' +
        '<span class="sequence-label">' +
        renderInline(message.label, decorate) +
        "</span></div>"
      );
    })
    .join("");
  return (
    '<div class="sequence" style="--sequence-lanes: ' +
    lanes.length +
    '">' +
    header +
    rows +
    "</div>"
  );
}
