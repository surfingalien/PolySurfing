import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { approveTrade, rejectTrade } from "@/lib/bot-engine";

// GET /api/trade - List trades
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";

    const where: Record<string, unknown> = {};
    if (status !== "all") {
      where.status = status;
    }

    const trades = await db.trade.findMany({
      where,
      include: { market: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ trades });
  } catch (error) {
    console.error("Error fetching trades:", error);
    return NextResponse.json({ error: "Failed to fetch trades" }, { status: 500 });
  }
}

// POST /api/trade - Approve or reject a trade
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tradeId, action } = body;

    if (!tradeId || !action) {
      return NextResponse.json({ error: "tradeId and action are required" }, { status: 400 });
    }

    if (action === "approve") {
      const result = await approveTrade(tradeId);
      return NextResponse.json(result);
    } else if (action === "reject") {
      await rejectTrade(tradeId);
      return NextResponse.json({ success: true, message: "Trade rejected" });
    } else {
      return NextResponse.json({ error: "Invalid action. Use 'approve' or 'reject'" }, { status: 400 });
    }
  } catch (error) {
    console.error("Error processing trade action:", error);
    return NextResponse.json({ error: "Failed to process trade" }, { status: 500 });
  }
}
