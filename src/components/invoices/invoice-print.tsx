"use client";

import Letterhead from "@/components/invoices/letterhead";

export type InvoiceItem = {
  id: number;
  itemId: number;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  pricingUnit: string;
  ratePerUnit: number;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
};

export type Invoice = {
  id: number;
  invoiceNo: string;
  date: string;
  customer: {
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  recipient: {
    label?: string;
    designation?: string;
    company: string;
    addressLine1?: string;
    addressLine2?: string;
    address?: string;
    site: string;
    subject: string;
  };
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  status: string;
};

type InvoicePrintProps = {
  invoice: Invoice;
  selectedBackground: string;
  onBackgroundChange: (value: string) => void;
  onBack: () => void;
  onPrint: () => void;
};

export const invoiceBackgrounds = [
  { name: "Original Letterhead", src: "/invoice.jpg" },
  { name: "Letterhead 2", src: "/invoice-2.jpg" },
  { name: "Letterhead 3", src: "/invoice-3.jpg" },
  { name: "Letterhead 4", src: "/invoice-4.jpg" },
];

const formatAmount = (value: number) =>
  Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const numberWords = (value: number): string => {
  const ones = [
    "Zero",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const convert = (num: number): string => {
    if (num < 20) return ones[num];

    if (num < 100) {
      return `${tens[Math.floor(num / 10)]}${
        num % 10 ? " " + ones[num % 10] : ""
      }`;
    }

    if (num < 1000) {
      return `${ones[Math.floor(num / 100)]} Hundred${
        num % 100 ? " " + convert(num % 100) : ""
      }`;
    }

    if (num < 100000) {
      return `${convert(Math.floor(num / 1000))} Thousand${
        num % 1000 ? " " + convert(num % 1000) : ""
      }`;
    }

    if (num < 10000000) {
      return `${convert(Math.floor(num / 100000))} Lakh${
        num % 100000 ? " " + convert(num % 100000) : ""
      }`;
    }

    return `${convert(Math.floor(num / 10000000))} Crore${
      num % 10000000 ? " " + convert(num % 10000000) : ""
    }`;
  };

  const safeValue = Math.max(0, Number(value) || 0);
  const taka = Math.floor(safeValue);
  const poisha = Math.round((safeValue - taka) * 100);

  let result = `${convert(taka)} Taka`;

  if (poisha > 0) {
    result += ` and ${convert(poisha)} Poisha`;
  }

  return `${result} Only`;
};

export default function InvoicePrint({
  invoice,
  selectedBackground,
  onBackgroundChange,
  onBack,
  onPrint,
}: InvoicePrintProps) {
  const recipientName =
    invoice.recipient?.company || invoice.customer?.name || "Customer";

  const recipientAddressLine1 =
    invoice.recipient?.addressLine1 ||
    invoice.recipient?.address ||
    invoice.customer?.address ||
    "";

  const recipientAddressLine2 = invoice.recipient?.addressLine2 || "";

  const isUploadedBackground =
    selectedBackground &&
    !invoiceBackgrounds.some(
      (background) => background.src === selectedBackground,
    );

  return (
    <main className="invoice-page">
      <div className="invoice-toolbar screen-only">
        <div>
          <h2>Invoice Preview</h2>
          <p>Automatic invoice generated from saved sales data.</p>
        </div>

        <div className="invoice-toolbar-actions">
          <button
            type="button"
            onClick={onBack}
            className="invoice-back-button"
          >
            ← Back
          </button>

          <select
            value={selectedBackground}
            onChange={(e) => onBackgroundChange(e.target.value)}
            className="invoice-background-select"
            aria-label="Choose invoice background"
          >
            {isUploadedBackground && (
              <option value={selectedBackground}>Uploaded Letterhead</option>
            )}

            {invoiceBackgrounds.map((background) => (
              <option key={background.src} value={background.src}>
                {background.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onPrint}
            className="invoice-print-button"
          >
            Print A4
          </button>
        </div>
      </div>

      <Letterhead
        refNo={invoice.invoiceNo}
        date={new Date(invoice.date).toLocaleDateString("en-GB")}
        bgSrc={selectedBackground}
        bodyClassName="inv-body"
      >
        <div className="inv">
          <div className="inv-top">
            <address className="inv-to">
              <div>{invoice.recipient?.label || "To"}</div>

              {invoice.recipient?.designation && (
                <div>{invoice.recipient.designation}</div>
              )}

              <strong>{recipientName}</strong>

              {recipientAddressLine1 && <div>{recipientAddressLine1}</div>}

              {invoice.recipient?.site && (
                <div>Site: {invoice.recipient.site}</div>
              )}

              {recipientAddressLine2 && <div>{recipientAddressLine2}</div>}
            </address>
          </div>

          {invoice.recipient?.subject && (
            <p className="inv-subject">
              Subject: <u>{invoice.recipient.subject}</u>
            </p>
          )}

          <br />
          <br />

          <p className="inv-dear">Dear Sir,</p>

          <p className="inv-intro">
            In the light of the above mentioned work, we are pleased to submit
            the details of supplied products and services for your kind
            information and necessary action.
          </p>

          <table className="inv-table">
            <thead>
              <tr>
                <th className="c-sl">Sl.No</th>
                <th className="c-desc">Description of Item</th>
                <th className="c-size">Size</th>
                <th className="c-qty">Qty</th>
                <th className="c-unit">Unit</th>
                <th className="c-rate">
                  Unit
                  <br />
                  Rate
                </th>
                <th className="c-amt">
                  Amount
                  <br />
                  (TK)
                </th>
              </tr>
            </thead>

            <tbody>
              {(invoice.items || []).map((item, index) => {
                const size =
                  item.widthInch && item.heightInch
                    ? `${item.widthInch} × ${item.heightInch}`
                    : "—";

                const unit =
                  item.pricingUnit?.toLowerCase() === "sq.inch"
                    ? "Nos"
                    : item.pricingUnit || "Nos";

                return (
                  <tr key={item.id}>
                    <td className="num">{index + 1}</td>
                    <td>{item.name}</td>
                    <td className="num">{size}</td>
                    <td className="num">{item.quantity}</td>
                    <td>{unit}</td>
                    <td className="num">{formatAmount(item.unitPrice)}</td>
                    <td className="num">{formatAmount(item.lineTotal)}</td>
                  </tr>
                );
              })}

              <tr className="sum total-row">
                <td colSpan={6} className="lbl">
                  Total Payable
                </td>
                <td className="num">{formatAmount(invoice.total)}</td>
              </tr>

              <tr className="sum">
                <td colSpan={6} className="lbl">
                  Due Amount
                </td>
                <td className="num">{formatAmount(invoice.due)}</td>
              </tr>

              <tr className="sum">
                <td colSpan={6} className="lbl">
                  Payable
                </td>
                <td className="num">{formatAmount(invoice.paid)}</td>
              </tr>

              <tr className="words">
                <td colSpan={7}>In Word: {numberWords(invoice.total)}</td>
              </tr>
            </tbody>
          </table>

          <p className="inv-thanks bold">
            Thanking you and assuring you of our best services at all times.
          </p>

          <p className="inv-remain">We remain,</p>
          <p className="inv-faith">Yours Faithfully,</p>

          <div className="inv-sign">
            <div className="inv-sign-box" />
            <div className="inv-sign-line" />

            <div className="inv-signer">
              <i>(Md. Faruq Miah)</i>
            </div>

            <div className="inv-signer">CEO/Managing Partner</div>

            <div className="inv-signer">Marvellous Engineers</div>
          </div>
        </div>
      </Letterhead>
    </main>
  );
}
