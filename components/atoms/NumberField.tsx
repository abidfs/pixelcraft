"use client";

const fieldClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none transition focus:border-accent";

export function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max = 12000,
  disabled = false
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-slate-600">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const nextValue = Number(event.target.value);
          onChange(Number.isFinite(nextValue) ? Math.max(min, Math.min(max, nextValue)) : min);
        }}
        className={`${fieldClass} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
      />
    </label>
  );
}
