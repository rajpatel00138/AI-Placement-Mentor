import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  computeWordCount,
  computeFillerCount,
  computeWpm,
} from "@/lib/communication/metrics";
import { evaluateSelfIntroWithGemini } from "@/lib/communication/gemini";
import { resolveDbUserId } from "@/lib/communication/resolveUser";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbUserId = await resolveDbUserId(session.user);
    if (!dbUserId) {
      return NextResponse.json(
        { error: "User record not found." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawTranscript = body?.transcript;
    const rawInputMode = body?.inputMode;
    const rawDurationSec = body?.durationSec;

    if (typeof rawTranscript !== "string") {
      return NextResponse.json(
        { error: "Transcript must be a string." },
        { status: 400 }
      );
    }

    const trimmedTranscript = rawTranscript.trim();
    if (trimmedTranscript.length < 20 || trimmedTranscript.length > 5000) {
      return NextResponse.json(
        {
          error:
            "Transcript must be between 20 and 5000 characters.",
        },
        { status: 400 }
      );
    }

    const inputMode = rawInputMode === "voice" ? "voice" : "text";
    const durationSec =
      inputMode === "voice" &&
      typeof rawDurationSec === "number" &&
      Number.isFinite(rawDurationSec) &&
      rawDurationSec > 0
        ? Math.round(rawDurationSec)
        : null;

    const wordCount = computeWordCount(trimmedTranscript);
    const fillerCount = computeFillerCount(trimmedTranscript);
    const wpm = inputMode === "voice" ? computeWpm(wordCount, durationSec) : null;

    let evaluation;
    try {
      evaluation = await evaluateSelfIntroWithGemini(trimmedTranscript);
    } catch (evalErr) {
      console.error("Communication Lab Gemini evaluation failed:", evalErr);
      return NextResponse.json(
        { error: "Evaluation failed, please try again." },
        { status: 502 }
      );
    }

    const saved = await prisma.communicationSession.create({
      data: {
        userId: dbUserId,
        module: "self_intro",
        inputMode,
        transcript: trimmedTranscript,
        durationSec,
        wordCount,
        fillerCount,
        wpm,
        scores: evaluation.scores as unknown as object,
        feedback: evaluation.feedback as unknown as object,
      },
    });

    return NextResponse.json({
      success: true,
      session: saved,
    });
  } catch (error) {
    console.error("POST /api/communication/evaluate error:", error);
    return NextResponse.json(
      { error: "Internal server error while evaluating introduction." },
      { status: 500 }
    );
  }
}
