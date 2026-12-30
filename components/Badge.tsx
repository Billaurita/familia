import type { Status } from "@/models/types";

const TONE = {
  approved: "bg-approved-bg text-approved",
  revision: "bg-revision-bg text-revision",
  pending: "bg-pending-bg text-pending",
  empty: "bg-empty-bg text-empty",
  info: "bg-primary-50 text-primary-600",
  danger: "bg-[#ffe9e9] text-accent-red",
} as const;
type Tone = keyof typeof TONE;

export function Badge({ tone = "info", children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONE[tone]}`}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<Status, Tone> = { Disetujui: "approved", Revisi: "revision", Menunggu: "pending", Tersimpan: "approved", Kosong: "empty" };
export const StatusBadge = ({ status }: { status: Status }) => <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
