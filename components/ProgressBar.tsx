export function ProgressBar({ value, color = "bg-primary-500", track = "bg-neutral-100" }: { value: number; color?: string; track?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full ${track}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
