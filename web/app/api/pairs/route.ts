import { NextRequest, NextResponse } from "next/server";

import { listPairs } from "@/lib/study-service";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const focus = searchParams.get("focus")?.toLowerCase();

  try {
    const pairs = await listPairs();
    const items = focus
      ? pairs.filter((pair) => pair.focus.toLowerCase().includes(focus))
      : pairs;

    return NextResponse.json({ items, count: items.length });
  } catch (error) {
    console.error("Failed to load minimal pairs", error);
    const detail =
      process.env.NODE_ENV !== "production" && error instanceof Error
        ? { message: error.message, stack: error.stack }
        : undefined;
    return NextResponse.json(
      { error: "Failed to load minimal pairs", detail },
      { status: 500 },
    );
  }
}
