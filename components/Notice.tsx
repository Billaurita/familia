import { LuShield } from "react-icons/lu";

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" }) {
  const cls = tone === "warn" ? "bg-pending-bg text-pending" : "bg-primary-50 text-primary-700";
  return (
    <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${cls}`}>
      <LuShield className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
