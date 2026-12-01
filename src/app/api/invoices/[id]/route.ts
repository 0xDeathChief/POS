import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Invoice detail API is not implemented yet." },
    { status: 501 }
  );
}