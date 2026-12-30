export function DataTable({ head, children, minWidth = 640 }: { head: React.ReactNode[]; children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto rounded-[20px] bg-white p-2 shadow-card">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="text-[13px] text-neutral-600">
            {head.map((h, i) => (
              <th key={i} className={`bg-neutral-50 px-3 py-3 font-medium first:rounded-l-xl last:rounded-r-xl`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className = "" }: { children?: React.ReactNode; className?: string }) => (
  <td className={`px-3 py-3.5 align-middle ${className}`}>{children}</td>
);
