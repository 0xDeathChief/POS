
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface SettingRow extends RowDataPacket {
  setting_key: string;
  setting_value: string;
}

const BUSINESS_KEYS = [
  "business_name",
  "business_phone",
  "business_email",
  "business_address",
  "business_website",
] as const;

const emptyProfile = {
  businessName: "",
  phone: "",
  email: "",
  address: "",
  website: "",
};

function formatProfile(rows: SettingRow[]) {
  const settings = Object.fromEntries(
    rows.map((row) => [row.setting_key, row.setting_value])
  );

  return {
    businessName: settings.business_name || "",
    phone: settings.business_phone || "",
    email: settings.business_email || "",
    address: settings.business_address || "",
    website: settings.business_website || "",
  };
}

// GET business profile
export async function GET() {
  try {
    const placeholders = BUSINESS_KEYS.map(() => "?").join(", ");

    const [rows] = await db.execute<SettingRow[]>(
      `SELECT setting_key, setting_value
       FROM app_settings
       WHERE setting_key IN (${placeholders})`,
      [...BUSINESS_KEYS]
    );

    return NextResponse.json({
      success: true,
      profile: {
        ...emptyProfile,
        ...formatProfile(rows),
      },
    });
  } catch (error) {
    console.error("Business settings GET error:", error);

    return NextResponse.json(
      { error: "Could not load business profile." },
      { status: 500 }
    );
  }
}

// SAVE business profile
export async function PUT(request: Request) {
  try {
    const body = await request.json();

    const profile = {
      business_name: String(body.businessName ?? "").trim(),
      business_phone: String(body.phone ?? "").trim(),
      business_email: String(body.email ?? "").trim(),
      business_address: String(body.address ?? "").trim(),
      business_website: String(body.website ?? "").trim(),
    };

    if (!profile.business_name) {
      return NextResponse.json(
        { error: "Business name is required." },
        { status: 400 }
      );
    }

    if (
      profile.business_email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.business_email)
    ) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (
      profile.business_website &&
      !/^https?:\/\/.+/i.test(profile.business_website)
    ) {
      return NextResponse.json(
        { error: "Website must start with http:// or https://." },
        { status: 400 }
      );
    }

    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();

      for (const [key, value] of Object.entries(profile)) {
        await connection.execute(
          `INSERT INTO app_settings (setting_key, setting_value)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
          [key, value]
        );
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    return NextResponse.json({
      success: true,
      message: "Business profile saved successfully.",
      profile: {
        businessName: profile.business_name,
        phone: profile.business_phone,
        email: profile.business_email,
        address: profile.business_address,
        website: profile.business_website,
      },
    });
  } catch (error) {
    console.error("Business settings PUT error:", error);

    return NextResponse.json(
      { error: "Could not save business profile." },
      { status: 500 }
    );
  }
}
