
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_EXTENSIONS: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function getUploadDirectory() {
  const dataDirectory =
    process.env.AIRDESK_DATA_DIR ||
    path.join(process.cwd(), "data");

  return path.join(
    dataDirectory,
    "uploads",
    "invoice-letterheads"
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;

    // Only accept UUID-based image filenames
    const validFilename =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

    if (!validFilename.test(filename)) {
      return NextResponse.json(
        { error: "Invalid image filename." },
        { status: 400 }
      );
    }

    const extension = path.extname(filename).slice(1).toLowerCase();
    const contentType = ALLOWED_EXTENSIONS[extension];

    if (!contentType) {
      return NextResponse.json(
        { error: "Unsupported image format." },
        { status: 400 }
      );
    }

    const filePath = path.join(
      getUploadDirectory(),
      filename
    );

    const image = await readFile(filePath);

    return new NextResponse(new Uint8Array(image), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Serve invoice letterhead error:", error);

    return NextResponse.json(
      { error: "Invoice background image not found." },
      { status: 404 }
    );
  }
}
