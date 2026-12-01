
import type { ReactNode } from "react";
import "./letterhead.css";

type LetterheadProps = {
  serialNo?: string | number;
  refNo?: string;
  date?: string;
  businessName?: string;
  phone?: string;
  email?: string;
  address?: string;
  website?: string;
  bgSrc?: string;
  bodyClassName?: string;
  children: ReactNode;
};

export default function Letterhead({
  refNo = "",
  date = "",
  bgSrc = "/invoice.jpg",
  bodyClassName = "",
  children,
}: LetterheadProps) {
  return (
    <div className="lh-page">
      <img
        className="lh-bg"
        src={bgSrc}
        alt=""
        draggable={false}
      />

      <span className="lh-ref">{refNo}</span>
      <span className="lh-date">{date}</span>

      <main className={`lh-body ${bodyClassName}`}>
        {children}
      </main>
    </div>
  );
}
