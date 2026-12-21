import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveDbUserId } from "@/lib/communication/resolveUser";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbUserId = await resolveDbUserId(session.user);
    if (!dbUserId) {
      return NextResponse.json({
        success: true,
        sessions: [],
      });
    }

    const sessions = await prisma.communicationSession.findMany({
      where: { userId: dbUserId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      success: true,
      sessions,
    });
  } catch (error) {
    console.error("GET /api/communication/sessions error:", error);
    return NextResponse.json(
      { error: "Internal server error while fetching communication sessions." },
      { status: 500 }
    );
  }
}
