export class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface BuilderOption {
  label: string;
  priceGhs: number;
  isAvailable?: boolean;
}

export interface BuilderGroup {
  name: string;
  multi: boolean;
  required?: boolean;
  minSelections?: number;
  maxSelections?: number;
  allowQuantities?: boolean;
  minQtyPerOption?: number;
  maxQtyPerOption?: number;
  options: BuilderOption[];
}

export interface BuilderConfig {
  baseLabel?: string;
  basePriceGhs: number;
  groups: BuilderGroup[];
}

export type BuilderSelections = Record<string, Record<string, number>>;

export function parseBuilderSelectionToken(token: string): { qty: number; label: string } {
  const trimmed = token.trim();
  const match = trimmed.match(/^(\d+)\s*[×x]\s+(.+)$/i);
  if (!match) {
    return { qty: 1, label: trimmed };
  }
  const qty = Number(match[1]);
  const label = match[2].trim();
  if (!Number.isInteger(qty) || qty <= 0 || !label) {
    throw new OrderValidationError(`Invalid option quantity in "${trimmed}".`, 400);
  }
  return { qty, label };
}

export function formatBuilderSelections(
  config: BuilderConfig,
  selections: BuilderSelections
): string {
  const parts: string[] = [];
  for (const group of config.groups) {
    const groupSel = selections[group.name] ?? {};
    const chosen: string[] = [];
    for (const opt of group.options) {
      const qty = groupSel[opt.label] ?? 0;
      if (qty > 0) {
        chosen.push(qty === 1 ? opt.label : `${qty} × ${opt.label}`);
      }
    }
    if (chosen.length > 0) {
      parts.push(`${group.name}: ${chosen.join(", ")}`);
    }
  }
  return parts.join(" | ");
}

export function validateBuilderSelections(
  config: BuilderConfig,
  selections: BuilderSelections
): { valid: boolean; errors: string[]; unitPriceGhs: number } {
  const errors: string[] = [];
  let total = Number(config.basePriceGhs);
  if (!Number.isFinite(total) || total < 0) {
    errors.push("Invalid custom builder base price.");
    return { valid: false, errors, unitPriceGhs: 0 };
  }

  for (const group of config.groups) {
    const groupSel = selections[group.name] ?? {};
    const optionMap = new Map(group.options.map((o) => [o.label, o]));
    const selectedEntries = Object.entries(groupSel).filter(([, qty]) => qty > 0);
    const distinctCount = selectedEntries.length;

    if (!group.multi && distinctCount > 1) {
      errors.push(`Only one option may be selected for ${group.name}.`);
    }
    if (group.required && distinctCount === 0) {
      errors.push(`Please select at least one option for ${group.name}.`);
    }
    if (group.minSelections !== undefined && distinctCount < group.minSelections) {
      errors.push(`Select at least ${group.minSelections} option(s) for ${group.name}.`);
    }
    if (group.maxSelections !== undefined && distinctCount > group.maxSelections) {
      errors.push(`Select at most ${group.maxSelections} option(s) for ${group.name}.`);
    }

    for (const [label, qty] of selectedEntries) {
      const opt = optionMap.get(label);
      if (!opt) {
        errors.push(`Invalid option "${label}" for ${group.name}.`);
        continue;
      }
      if (opt.isAvailable === false) {
        errors.push(`Option "${label}" is currently unavailable in ${group.name}.`);
        continue;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        errors.push(`Invalid quantity for "${label}" in ${group.name}.`);
        continue;
      }
      if (!group.allowQuantities && qty > 1) {
        errors.push(`Multiple portions are not allowed for ${group.name}.`);
        continue;
      }
      const minQty = group.minQtyPerOption ?? 1;
      if (qty < minQty) {
        errors.push(`Minimum ${minQty} portion(s) required for "${label}" in ${group.name}.`);
        continue;
      }
      if (group.maxQtyPerOption !== undefined && qty > group.maxQtyPerOption) {
        errors.push(`Maximum ${group.maxQtyPerOption} portion(s) allowed for "${label}" in ${group.name}.`);
        continue;
      }
      total += Number(opt.priceGhs) * qty;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    unitPriceGhs: Math.round(total),
  };
}

export function computeServerBuilderPrice(
  builderConfigRaw: unknown,
  customNotes: string | undefined
): number {
  if (!builderConfigRaw || typeof builderConfigRaw !== "object") {
    throw new OrderValidationError("Custom builder configuration is missing.", 400);
  }
  const config = builderConfigRaw as BuilderConfig;
  if (!Array.isArray(config.groups)) {
    throw new OrderValidationError("Invalid custom builder groups configuration.", 400);
  }

  const groupMap = new Map(config.groups.map((g) => [g.name, g]));
  const selections: BuilderSelections = {};
  const trimmed = typeof customNotes === "string" ? customNotes.trim() : "";

  if (trimmed) {
    const segments = trimmed.split("|").map((s) => s.trim()).filter(Boolean);
    for (const segment of segments) {
      const colonIdx = segment.indexOf(":");
      if (colonIdx <= 0) {
        throw new OrderValidationError("Invalid custom builder selection format.", 400);
      }
      const groupName = segment.slice(0, colonIdx).trim();
      const chosenStr = segment.slice(colonIdx + 1).trim();
      const group = groupMap.get(groupName);
      if (!group) {
        throw new OrderValidationError(`Unknown custom builder group: ${groupName}.`, 400);
      }
      if (selections[groupName]) {
        throw new OrderValidationError(`Duplicate custom builder group: ${groupName}.`, 400);
      }

      const optionMap = new Map(group.options.map((o) => [o.label, o]));
      const tokens = chosenStr.split(",").map((l) => l.trim()).filter(Boolean);
      const groupSel: Record<string, number> = {};

      for (const token of tokens) {
        const { qty, label } = parseBuilderSelectionToken(token);
        if (!optionMap.has(label)) {
          throw new OrderValidationError(`Invalid option "${label}" for ${groupName}.`, 400);
        }
        if (groupSel[label] !== undefined) {
          throw new OrderValidationError(
            `Duplicate option "${label}" in ${groupName}. Use quantity notation instead.`,
            400
          );
        }
        groupSel[label] = qty;
      }

      selections[groupName] = groupSel;
    }
  }

  const result = validateBuilderSelections(config, selections);
  if (!result.valid) {
    throw new OrderValidationError(result.errors[0], 400);
  }
  return result.unitPriceGhs;
}

export function extractScheduledIsoFromNotes(notes: string | null | undefined): Date | null {
  if (!notes) return null;
  const match = notes.match(/\[Scheduled:\s*([^\]]+)\]/i);
  if (!match) return null;
  const parsed = new Date(match[1].trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
