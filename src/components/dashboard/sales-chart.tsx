
type SalesDay = {
  dayKey: string;
  label: string;
  revenue: number;
};

type SalesChartProps = {
  salesDays: SalesDay[];
  totalRevenue: number;
};

const money = (value: number) =>
  `৳${value.toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

export default function SalesChart({
  salesDays,
  totalRevenue,
}: SalesChartProps) {
  const maxDailyRevenue = Math.max(
    1,
    ...salesDays.map((day) => day.revenue)
  );

  return (
    <section className="glass-panel dashboard-panel sales-panel">
      <div className="panel-heading">
        <div>
          <h3>Sales activity</h3>
          <p>Daily revenue for the last seven days</p>
        </div>

        <span className="chart-legend">
          <i />
          Sales
        </span>
      </div>

      <div
        className="sales-chart"
        role="img"
        aria-label="Daily sales chart for the last seven days"
      >
        <div className="chart-y-labels">
          <span>High</span>
          <span>Mid</span>
          <span>Low</span>
        </div>

        <div className="chart-columns">
          {salesDays.map((day) => {
            const height =
              day.revenue > 0
                ? Math.max(
                    7,
                    (day.revenue / maxDailyRevenue) * 100
                  )
                : 3;

            return (
              <div className="chart-column" key={day.dayKey}>
                <div className="chart-bar-track">
                  <div
                    className="chart-bar"
                    style={{ height: `${height}%` }}
                    title={money(day.revenue)}
                  />
                </div>

                <span>{day.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="chart-footnote">
        <span>
          <i />
          Daily sales
        </span>

        <strong>
          {money(totalRevenue)}
          <small>30-day total</small>
        </strong>
      </div>
    </section>
  );
}
