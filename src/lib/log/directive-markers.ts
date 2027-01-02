const DIRECTIVE_OPEN =
  /^[ \t]*:{3,}[A-Za-z][\w-]*(?:\[.*\])?(?:\{[\s\S]*\})?[ \t]*$/u;
const DIRECTIVE_CLOSE = /^[ \t]*:{3,}[ \t]*$/u;
const FENCE_START = /^ {0,3}(`{3,}|~{3,})/u;
const FENCE_END = /^ {0,3}(`+|~+)[ \t]*$/u;
const INDENTED_CODE = /^(?: {4}|\t)/u;
const LINE_ENDING = /\r?\n$/u;
const LINE_SPLIT = /(?<=\n)/u;
const ATTRIBUTE_VALUE = /(?:"([^"]*)"|'([^']*)'|=\s*([^\s}"']+))/gu;

function lineContent(line: string) {
  return line.replace(LINE_ENDING, "");
}

function openingFence(content: string) {
  const marker = content.match(FENCE_START)?.[1];
  if (!marker) {
    return null;
  }
  return { character: marker[0] ?? "", length: marker.length };
}

function closesFence(
  content: string,
  fence: { character: string; length: number },
) {
  const marker = content.match(FENCE_END)?.[1];
  return marker?.[0] === fence.character && marker.length >= fence.length;
}

function attributeValues(line: string) {
  const values: Array<string> = [];
  for (const match of line.matchAll(ATTRIBUTE_VALUE)) {
    const value = match[1] ?? match[2] ?? match[3] ?? "";
    if (value) {
      values.push(value);
    }
  }
  return values.join(" ");
}

export function stripDirectiveMarkers(source: string) {
  let fence: { character: string; length: number } | null = null;
  let inIndentedCode = false;
  let previousBlank = true;
  const lines: Array<string> = [];
  for (const line of source.split(LINE_SPLIT)) {
    const content = lineContent(line);
    if (fence) {
      lines.push(line);
      if (closesFence(content, fence)) {
        fence = null;
      }
      previousBlank = content.trim() === "";
      continue;
    }
    if (inIndentedCode) {
      if (content.trim() === "" || INDENTED_CODE.test(content)) {
        lines.push(line);
        previousBlank = content.trim() === "";
        continue;
      }
      inIndentedCode = false;
    }
    const fenceMarker = openingFence(content);
    if (fenceMarker) {
      fence = fenceMarker;
      lines.push(line);
      previousBlank = false;
      continue;
    }
    if (previousBlank && INDENTED_CODE.test(content)) {
      inIndentedCode = true;
      lines.push(line);
      previousBlank = false;
      continue;
    }
    if (DIRECTIVE_CLOSE.test(content)) {
      previousBlank = true;
      continue;
    }
    if (DIRECTIVE_OPEN.test(content)) {
      const values = attributeValues(content);
      if (values) {
        lines.push(`${values}\n`);
      }
      previousBlank = true;
      continue;
    }
    lines.push(line);
    previousBlank = content.trim() === "";
  }
  return lines.join("");
}
