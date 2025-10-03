import { NextRequest, NextResponse } from "next/server";

import { listSentences } from "@/lib/study-service";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const word = searchParams.get("word")?.toLowerCase();

  try {
    const sentences = await listSentences();
    const items = word
      ? sentences.filter((sentence) => sentence.word.toLowerCase() === word)
      : sentences;

    if (word && items.length === 0) {
      return NextResponse.json(
        { error: `No sentence found for word: ${word}` },
        { status: 404 },
      );
    }

    return NextResponse.json({ items, count: items.length });
  } catch (error) {
    console.error("Failed to load sentences", error);
    const detail =
      process.env.NODE_ENV !== "production" && error instanceof Error
        ? { message: error.message, stack: error.stack }
        : undefined;
    return NextResponse.json(
      { error: "Failed to load sentences", detail },
      { status: 500 },
    );
  }
}
