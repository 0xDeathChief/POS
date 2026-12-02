import { FileText } from "lucide-react";

type RecentSale = {
  invoiceNo: string;
  customer: string;
  total: string | number;
  status: "PAID" | "DUE" | "VOID";
  date: string;
};

type RecentInvoicesProps = {
  recentSales: RecentSale[];
};

const money = (value: number) =>
  `৳${value.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function RecentInvoices({ recentSales }: RecentInvoicesProps) {
  return (
    <div className="dashboard-panel-content">
      <div className="panel-heading">
        <div>
          <h3>Recent invoices</h3>
          <p>Your latest sales transactions</p>
        </div>

        <span className="chart-legend">Latest 5</span>
      </div>

      {recentSales.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>INVOICE</th>
                <th>CUSTOMER</th>
                <th>DATE</th>
                <th>AMOUNT</th>
                <th>STATUS</th>
              </tr>
            </thead>

            <tbody>
              {recentSales.map((sale) => (
                <tr key={sale.invoiceNo}>
                  <td className="table-strong">{sale.invoiceNo}</td>

                  <td>{sale.customer}</td>

                  <td>{sale.date}</td>

                  <td className="table-amount">{money(Number(sale.total))}</td>

                  <td>
                    <span
                      className={`status-pill ${sale.status.toLowerCase()}`}
                    >
                      {sale.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-empty">
          <FileText size={24} />

          <strong>No invoices yet</strong>

          <span>New sales will appear here after checkout.</span>
        </div>
      )}
    </div>
  );
}
