export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`rounded-[20px] bg-white p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}

export function CardHeader({ title, action }: { title: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {action}
    </div>
  );
}
