import "../../styles/pogo/pogo-tune.css";
import {
  POGO_TUNE_FIELDS,
  type PogoTunables,
  type PogoTuneOverrides,
} from "../pogo/tune";

export type PogoTuneUi = {
  readonly element: HTMLElement;
  setValues(values: PogoTunables): void;
};

export type PogoTuneUiOptions = {
  readonly onChange: (patch: PogoTuneOverrides) => void;
  readonly onReset: () => void;
  readonly values: PogoTunables;
};

function formatValue(value: number, unit: string): string {
  return unit ? `${value} ${unit}` : String(value);
}

export function mountPogoTuneUi(options: PogoTuneUiOptions): PogoTuneUi {
  const element = document.createElement("aside");
  element.className = "pogo-tune";
  element.dataset.pogoTune = "true";

  const header = document.createElement("header");
  header.className = "pogo-tune-header";
  const heading = document.createElement("h2");
  heading.textContent = "チューニング";
  const resetButton = document.createElement("button");
  resetButton.dataset.tuneReset = "";
  resetButton.type = "button";
  resetButton.textContent = "既定値に戻す";
  resetButton.addEventListener("click", () => options.onReset());
  header.insertBefore(heading, null);
  header.insertBefore(resetButton, null);

  const list = document.createElement("div");
  list.className = "pogo-tune-list";

  const inputs = new Map<keyof PogoTunables, HTMLInputElement>();
  const valueLabels = new Map<keyof PogoTunables, HTMLSpanElement>();

  for (const field of POGO_TUNE_FIELDS) {
    const row = document.createElement("label");
    row.className = "pogo-tune-row";

    const label = document.createElement("span");
    label.className = "pogo-tune-label";
    label.textContent = field.label;

    const input = document.createElement("input");
    input.dataset.tuneKey = field.key;
    input.max = String(field.max);
    input.min = String(field.min);
    input.step = String(field.step);
    input.type = "range";
    input.value = String(options.values[field.key]);
    input.addEventListener("input", () => {
      const value = Number(input.value);
      if (!Number.isFinite(value)) {
        return;
      }
      options.onChange({ [field.key]: value });
    });

    const valueLabel = document.createElement("span");
    valueLabel.className = "pogo-tune-value";
    valueLabel.dataset.tuneValue = field.key;
    valueLabel.textContent = formatValue(options.values[field.key], field.unit);

    row.insertBefore(label, null);
    row.insertBefore(input, null);
    row.insertBefore(valueLabel, null);
    list.insertBefore(row, null);
    inputs.set(field.key, input);
    valueLabels.set(field.key, valueLabel);
  }

  element.insertBefore(header, null);
  element.insertBefore(list, null);

  return {
    element,
    setValues(values: PogoTunables): void {
      for (const field of POGO_TUNE_FIELDS) {
        const input = inputs.get(field.key);
        if (input) {
          input.value = String(values[field.key]);
        }
        const valueLabel = valueLabels.get(field.key);
        if (valueLabel) {
          valueLabel.textContent = formatValue(values[field.key], field.unit);
        }
      }
    },
  };
}
