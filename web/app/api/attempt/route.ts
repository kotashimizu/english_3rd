import { NextRequest, NextResponse } from "next/server";

import { recordAttempt } from "@/lib/study-service";
import { Score } from "@/lib/types";

const isValidScore = (value: number): value is Score =>
  value === 0 || value === 1 || value === 2;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const scoreValue = typeof body.score === "string" ? Number.parseInt(body.score, 10) : body.score;
  const score = typeof scoreValue === "number" && Number.isFinite(scoreValue) ? scoreValue : NaN;

  if (typeof body.word !== "string" || !body.word.trim()) {
    return NextResponse.json({ error: "'word' is required" }, { status: 400 });
  }

  if (!isValidScore(score)) {
    return NextResponse.json({ error: "'score' must be 0, 1, or 2" }, { status: 400 });
  }

  try {
    const result = await recordAttempt({
      word: body.word.trim(),
      score,
      heardText: typeof body.heardText === "string" ? body.heardText : undefined,
      note: typeof body.note === "string" ? body.note : undefined,
    });

    return NextResponse.json({
      attempt: result.attempt,
      word: result.updated,
      reviewIntervalDays: result.reviewIntervalDays,
    });
  } catch (error) {
    console.error("Failed to record attempt", error);
    return NextResponse.json(
      { error: "Failed to record attempt" },
      { status: 500 },
    );
  }
}
