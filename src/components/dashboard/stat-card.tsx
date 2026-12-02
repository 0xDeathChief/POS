import type { ReactNode } from "react";

type StatCardProps = {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
  color: "blue" | "cyan" | "violet" | "amber";
};

export default function StatCard({
  title,
  value,
  description,
  icon,
  color,
}: StatCardProps) {
  return (
    <article className={`metric-card metric-${color}`}>
      <div className="metric-top">
        <span>{title}</span>

        <span className="metric-icon" aria-hidden="true">
          {icon}
        </span>
      </div>

      <strong>{value}</strong>

      <small>{description}</small>
    </article>
  );
}
