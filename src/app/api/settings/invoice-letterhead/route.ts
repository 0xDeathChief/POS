import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

interface SettingRow extends RowDataPacket {
  setting_value: string;
}

export async function GET() {
  try {
    const [rows] = await db.execute<SettingRow[]>(
      `SELECT setting_value
       FROM app_settings
       WHERE setting_key = ?
       LIMIT 1`,
      ["invoice_letterhead_url"]
    );

    return NextResponse.json({
      backgroundUrl: rows[0]?.setting_value || null,
    });
  } catch (error) {
    console.error("Load invoice letterhead error:", error);
    return NextResponse.json(
      { error: "Could not load the invoice background." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let savedFilePath: string | null = null;

  try {
    const formData = await request.formData();
    const file = formData.get("background");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image first." },
        { status: 400 }
      );
    }

    const extension = ALLOWED_TYPES[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: "Only JPG, PNG and WEBP images are supported." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image size must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const uploadDirectory = path.join(
      process.cwd(),
      "public",
      "uploads",
      "invoice-letterheads"
    );
    await mkdir(uploadDirectory, { recursive: true });

    const filename = `${randomUUID()}.${extension}`;
    savedFilePath = path.join(uploadDirectory, filename);

    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(savedFilePath, bytes, { flag: "wx" });

    const backgroundUrl = `/uploads/invoice-letterheads/${filename}`;

    await db.execute(
      `INSERT INTO app_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      ["invoice_letterhead_url", backgroundUrl]
    );

    return NextResponse.json({
      message: "Invoice background uploaded and activated.",
      backgroundUrl,
    });
  } catch (error) {
    console.error("Upload invoice letterhead error:", error);
    return NextResponse.json(
      { error: "Could not upload the image. Check the database and uploads folder permissions." },
      { status: 500 }
    );
  }
}
