import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getStudentAnalytics } from "@/lib/analytics/service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in to access student analytics." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "Invalid student identifier provided." },
        { status: 400 }
      );
    }

    const sessionUser = session.user as { id?: string; role?: string };
    const userRole = sessionUser.role || "student";
    const userId = sessionUser.id;

    // Role-based Access Control: only recruiters or the student themselves (by ID, never by email)
    if (userRole !== "recruiter") {
      if (!userId || id.includes("@") || (id !== userId && id !== "me")) {
        return NextResponse.json(
          { error: "Forbidden: Students are only permitted to view their own analytics." },
          { status: 403 }
        );
      }
    }

    const targetId = id === "me" ? userId : id;
    if (!targetId) {
      return NextResponse.json(
        { error: "Unauthorized. Missing user ID in session." },
        { status: 401 }
      );
    }

    const student = await getStudentAnalytics(targetId);

    if (!student) {
      return NextResponse.json(
        { error: `Student with ID or email '${id}' not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: student.id,
        name: student.name,
        email: student.email,
        college: student.college,
        collegeId: student.collegeId,
        branch: student.branch,
        batch: student.batch,
        graduationYear: student.graduationYear,
        targetRole: student.targetRole,
        targetCompany: student.targetCompany,
        scores: {
          dsa: student.dsaScore,
          coding: student.codingScore,
          interview: student.interviewScore,
          resume: student.resumeScore,
          aptitude: student.aptitudeScore,
        },
        readinessScore: student.readinessScore,
        placementProbability: student.placementProbability,
        rank: student.rank,
        strengths: student.strengths,
        weaknesses: student.weaknesses,
      },
    });
  } catch (error) {
    console.error("Error in GET /api/analytics/student/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error while processing student analytics." },
      { status: 500 }
    );
  }
}
