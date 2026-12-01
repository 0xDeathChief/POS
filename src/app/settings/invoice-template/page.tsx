
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import InvoiceTemplateClient from "./invoice-template-client";

export const dynamic = "force-dynamic";

interface SettingRow extends RowDataPacket {
  setting_value: string;
}

export default async function InvoiceTemplatePage() {
  let backgroundUrl: string | null = null;
  let databaseError = false;

  try {
    const [rows] = await db.execute<SettingRow[]>(
      `SELECT setting_value
       FROM app_settings
       WHERE setting_key = ?
       LIMIT 1`,
      ["invoice_letterhead_url"]
    );

    backgroundUrl = rows[0]?.setting_value || null;
  } catch (error) {
    console.error("Invoice background settings error:", error);
    databaseError = true;
  }

  return (
    <InvoiceTemplateClient
      initialBackgroundUrl={backgroundUrl}
      databaseError={databaseError}
    />
  );
}
