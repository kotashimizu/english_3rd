import { NextRequest, NextResponse } from "next/server";

import { getReviewQueue, listWords } from "@/lib/study-service";
import { summariseProgress } from "@/lib/leitner";

const parseBoolean = (value: string | null) =>
  value === "1" || value === "true" || value === "yes";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");
  const includeNewParam = searchParams.get("includeNew");
  const focusTag = searchParams.get("focusTag") ?? undefined;

  const parsedLimit = limitParam ? Number.parseInt(limitParam, 10) : Number.NaN;
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.max(1, parsedLimit) : undefined;
  const includeNew = includeNewParam ? parseBoolean(includeNewParam) : undefined;

  try {
    const [queue, words] = await Promise.all([
      getReviewQueue({ limit, includeNew, focusTag }),
      listWords(),
    ]);

    const summary = summariseProgress(words);

    return NextResponse.json({
      items: queue,
      summary,
      meta: {
        limit: limit ?? 15,
        includeNew: includeNew ?? false,
        focusTag,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Failed to build review queue", error);
    const detail =
      process.env.NODE_ENV !== "production" && error instanceof Error
        ? { message: error.message, stack: error.stack }
        : undefined;
    return NextResponse.json(
      { error: "Failed to build review queue", detail },
      { status: 500 },
    );
  }
}
