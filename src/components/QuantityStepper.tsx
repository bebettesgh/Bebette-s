"use client";

export default function QuantityStepper({
  qty,
  min = 1,
  max,
  disabled = false,
  label,
  onChange,
}: {
  qty: number;
  min?: number;
  max?: number | null;
  disabled?: boolean;
  label: string;
  onChange: (nextQty: number) => void;
}) {
  const canDecrease = !disabled && qty > min;
  const canIncrease = !disabled && (max === null || max === undefined || qty < max);

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <button
        type="button"
        className="chip"
        aria-label={`Decrease ${label} quantity`}
        disabled={!canDecrease}
        style={{ minHeight: 36, minWidth: 32, padding: "4px 10px", fontSize: 15, lineHeight: 1 }}
        onClick={() => onChange(Math.max(min, qty - 1))}
      >
        −
      </button>
      <strong style={{ minWidth: 18, textAlign: "center", fontSize: 14 }}>{qty}</strong>
      <button
        type="button"
        className="chip"
        aria-label={`Increase ${label} quantity`}
        disabled={!canIncrease}
        style={{ minHeight: 36, minWidth: 32, padding: "4px 10px", fontSize: 15, lineHeight: 1 }}
        onClick={() =>
          onChange(
            max !== null && max !== undefined ? Math.min(max, qty + 1) : qty + 1
          )
        }
      >
        +
      </button>
    </span>
  );
}
