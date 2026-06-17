import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/activity - Get activity logs
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const type = searchParams.get("type") || "all";

    const where: Record<string, unknown> = {};
    if (type !== "all") {
      where.type = type;
    }

    const activities = await db.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({ activities });
  } catch (error) {
    console.error("Error fetching activities:", error);
    return NextResponse.json({ error: "Failed to fetch activities" }, { status: 500 });
  }
}
