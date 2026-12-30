export function Loading({ text = "Memuat data…" }: { text?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center text-sm text-neutral-600" role="status">
      <div className="flex items-center gap-3">
        <span className="size-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-500" />
        {text}
      </div>
    </div>
  );
}
