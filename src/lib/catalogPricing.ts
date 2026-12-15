export class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface BuilderOption {
  label: string;
  priceGhs: number;
}

interface BuilderGroup {
  name: string;
  multi: boolean;
  options: BuilderOption[];
}

interface BuilderConfig {
  baseLabel?: string;
  basePriceGhs: number;
  groups: BuilderGroup[];
}

export function computeServerBuilderPrice(
  builderConfigRaw: unknown,
  customNotes: string | undefined
): number {
  if (!builderConfigRaw || typeof builderConfigRaw !== "object") {
    throw new OrderValidationError("Custom builder configuration is missing.", 400);
  }
  const config = builderConfigRaw as BuilderConfig;
  let total = Number(config.basePriceGhs);
  if (!Number.isFinite(total) || total < 0) {
    throw new OrderValidationError("Invalid custom builder base price.", 400);
  }

  const trimmed = typeof customNotes === "string" ? customNotes.trim() : "";
  if (!trimmed) {
    return Math.round(total);
  }

  const groupMap = new Map(config.groups.map((g) => [g.name, g]));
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

    const optionMap = new Map(group.options.map((o) => [o.label, o]));
    const chosenLabels = chosenStr.split(",").map((l) => l.trim()).filter(Boolean);
    if (!group.multi && chosenLabels.length > 1) {
      throw new OrderValidationError(`Only one option may be selected for ${groupName}.`, 400);
    }

    for (const label of chosenLabels) {
      const opt = optionMap.get(label);
      if (!opt) {
        throw new OrderValidationError(`Invalid option "${label}" for ${groupName}.`, 400);
      }
      total += Number(opt.priceGhs);
    }
  }

  return Math.round(total);
}

export function extractScheduledIsoFromNotes(notes: string | null | undefined): Date | null {
  if (!notes) return null;
  const match = notes.match(/\[Scheduled:\s*([^\]]+)\]/i);
  if (!match) return null;
  const parsed = new Date(match[1].trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
