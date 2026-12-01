import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Service jobs API is not implemented yet." },
    { status: 501 }
  );
}