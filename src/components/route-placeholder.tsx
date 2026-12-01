import { ArrowLeft, Construction } from "lucide-react";
import Link from "next/link";

export default function RoutePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="glass-panel" style={{ maxWidth: 720, padding: 28 }}>
      <span className="section-kicker">AIRDESK / WORKSPACE</span>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16 }}>
        <span className="customer-stat-icon blue"><Construction size={19} /></span>
        <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
      </div>
      <p style={{ color: "var(--muted)", fontSize: 12, lineHeight: 1.7 }}>
        {description}
      </p>
      <Link href="/" className="text-link">
        <ArrowLeft size={14} /> Back to dashboard
      </Link>
    </section>
  );
}
