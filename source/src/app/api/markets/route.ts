import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { scanMarkets } from "@/lib/bot-engine";

// GET /api/markets - List all markets
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "All";
    const search = searchParams.get("search") || "";

    const where: Record<string, unknown> = { active: true };
    if (category && category !== "All") {
      where.category = category;
    }
    if (search) {
      where.question = { contains: search };
    }

    const markets = await db.market.findMany({
      where,
      orderBy: { volume: "desc" },
    });

    return NextResponse.json({ markets });
  } catch (error) {
    console.error("Error fetching markets:", error);
    return NextResponse.json({ error: "Failed to fetch markets" }, { status: 500 });
  }
}

// POST /api/markets - Scan and update markets
export async function POST() {
  try {
    const result = await scanMarkets();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error scanning markets:", error);
    return NextResponse.json({ error: "Failed to scan markets" }, { status: 500 });
  }
}
