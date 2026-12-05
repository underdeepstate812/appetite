interface StatCardProps {
  label: string;
  value: string;
  tone?: "primary" | "success" | "warning" | "muted";
}

export function StatCard({ label, value, tone = "muted" }: StatCardProps) {
  return (
    <div className="card stat">
      <p className="stat-label">{label}</p>
      <p className={`stat-value is-${tone}`}>{value}</p>
    </div>
  );
}
