"use client";

export function Slider({
  label,
  value,
  min,
  max,
  suffix = "",
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between text-sm font-medium text-ink">
        {label}<span className="font-normal tabular-nums text-muted">{value}{suffix}</span>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer"
      />
      <span className="mt-1 flex justify-between text-[11px] text-slate-400"><span>{min}{suffix}</span><span>{max}{suffix}</span></span>
    </label>
  );
}
