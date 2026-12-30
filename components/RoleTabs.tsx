import type { IconType } from "react-icons";

export interface RoleTab<R extends string> {
  role: R;
  label: string;
  icon: IconType;
}

export function RoleTabs<R extends string>({ tabs, value, onChange, label }: { tabs: readonly RoleTab<R>[]; value: R; onChange: (role: R) => void; label: string }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="mt-6 grid gap-1 rounded-2xl bg-neutral-100 p-1 short:mt-4"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => (
        <button
          key={t.role}
          type="button"
          role="tab"
          aria-selected={value === t.role}
          onClick={() => onChange(t.role)}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-medium sm:text-[13px] ${
            value === t.role ? "bg-white font-semibold text-primary-600 shadow-sm" : "text-neutral-600"
          }`}
        >
          <t.icon className="hidden size-4 sm:block" />
          {t.label}
        </button>
      ))}
    </div>
  );
}
