import { NextResponse } from "next/server";
import { analyzeMarketById } from "@/lib/bot-engine";

// POST /api/analyze - Analyze a specific market
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { marketId } = body;

    if (!marketId) {
      return NextResponse.json({ error: "marketId is required" }, { status: 400 });
    }

    const result = await analyzeMarketById(marketId);
    if (!result) {
      return NextResponse.json({ error: "Market not found" }, { status: 404 });
    }

    return NextResponse.json({
      analysis: {
        estimatedProb: result.analysis.estimatedProb,
        confidence: result.analysis.confidence,
        reasoning: result.analysis.reasoning,
        keyFactors: result.analysis.keyFactors,
        recommendation: result.analysis.recommendation,
        edgeScore: result.analysis.edgeScore,
        riskAssessment: result.analysis.riskAssessment,
      },
      kelly: result.kelly,
    });
  } catch (error) {
    console.error("Error analyzing market:", error);
    return NextResponse.json({ error: "Failed to analyze market" }, { status: 500 });
  }
}
