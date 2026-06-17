import { NextResponse } from "next/server";
import { getBrainSummary, rebalanceWeights, resolvePredictions } from "@/lib/brain/analysis-brain";

// GET /api/brain — Get brain performance summary
export async function GET() {
  try {
    const summary = await getBrainSummary();
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Error fetching brain summary:", error);
    return NextResponse.json({ error: "Failed to fetch brain summary" }, { status: 500 });
  }
}

// POST /api/brain — Brain actions (rebalance, resolve)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, marketId, outcome } = body;

    switch (action) {
      case "rebalance": {
        const weights = await rebalanceWeights();
        return NextResponse.json({ success: true, weights });
      }
      case "resolve": {
        if (!marketId || !outcome) {
          return NextResponse.json({ error: "marketId and outcome are required" }, { status: 400 });
        }
        await resolvePredictions(marketId, outcome);
        return NextResponse.json({ success: true, message: `Resolved predictions for market ${marketId}` });
      }
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("Error running brain action:", error);
    return NextResponse.json({ error: "Failed to run brain action" }, { status: 500 });
  }
}
