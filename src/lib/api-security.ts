import { NextResponse } from "next/server";

export function protectBrowserMutation(request: Request): NextResponse | null {
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");

  let sourceUrl: URL | null = null;

  try {
    if (originHeader) {
      sourceUrl = new URL(originHeader);
    } else if (refererHeader) {
      sourceUrl = new URL(refererHeader);
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  if (!sourceUrl) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  // Only allow HTTP and HTTPS browser requests.
  if (!["http:", "https:"].includes(sourceUrl.protocol)) {
    return NextResponse.json(
      { error: "Invalid request protocol." },
      { status: 403 },
    );
  }

  // Use the actual host received by the server.
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    .trim();

  const requestHost =
    forwardedHost || request.headers.get("host") || new URL(request.url).host;

  if (sourceUrl.host.toLowerCase() !== requestHost.toLowerCase()) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 },
    );
  }

  return null;
}