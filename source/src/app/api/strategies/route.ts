import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { runStatArbAnalysis, runOddsAnalysis, runSentimentAnalysis } from "@/lib/strategies";
import { runEnsemble, ensureBrainState } from "@/lib/brain/analysis-brain";

// GET /api/strategies — Get all strategy signals for markets
export async function GET() {
  try {
    // Ensure brain states exist
    for (const strategy of ["statistical_arb", "odds_momentum", "sentiment", "llm", "ensemble"]) {
      await ensureBrainState(strategy);
    }

    const markets = await db.market.findMany({
      where: { active: true },
      orderBy: { volume: "desc" },
      include: { priceHistory: { orderBy: { createdAt: "desc" }, take: 20 } },
    });

    // --- Statistical Arbitrage ---
    const statArbMarkets = markets.map((m) => {
      const prices = JSON.parse(m.outcomePrices) as number[];
      const avgYesPrice = m.priceHistory.length > 0
        ? m.priceHistory.reduce((s, p) => s + p.yesPrice, 0) / m.priceHistory.length
        : prices[0];
      return {
        id: m.id,
        question: m.question,
        category: m.category,
        yesPrice: prices[0],
        noPrice: prices[1] || 1 - prices[0],
        volume: m.volume,
        liquidity: m.liquidity,
        avgYesPrice,
        priceHistory: m.priceHistory.map((p) => ({ yesPrice: p.yesPrice, createdAt: p.createdAt.toISOString() })),
      };
    });
    const statArbSignals = runStatArbAnalysis(statArbMarkets);

    // --- Odds Movement ---
    const oddsMarkets = markets.map((m) => {
      const prices = JSON.parse(m.outcomePrices) as number[];
      return {
        id: m.id,
        question: m.question,
        category: m.category,
        currentYesPrice: prices[0],
        currentNoPrice: prices[1] || 1 - prices[0],
        currentVolume: m.volume,
        currentLiquidity: m.liquidity,
        priceHistory: m.priceHistory.map((p) => ({
          yesPrice: p.yesPrice,
          noPrice: p.noPrice,
          volume: p.volume,
          liquidity: p.liquidity,
          createdAt: p.createdAt.toISOString(),
        })),
      };
    });
    const oddsSignals = runOddsAnalysis(oddsMarkets);

    // --- Sentiment Analysis ---
    const sentimentMarkets = markets.map((m) => {
      const prices = JSON.parse(m.outcomePrices) as number[];
      return {
        id: m.id,
        question: m.question,
        description: m.description,
        category: m.category,
        yesPrice: prices[0],
        noPrice: prices[1] || 1 - prices[0],
        volume: m.volume,
        liquidity: m.liquidity,
      };
    });
    const sentimentSignals = runSentimentAnalysis(sentimentMarkets);

    // Save signals to DB
    for (const signal of [...statArbSignals, ...oddsSignals, ...sentimentSignals]) {
      await db.strategySignal.create({
        data: {
          marketId: signal.marketId,
          strategy: signal.type,
          signalType: signal.signal,
          strength: signal.strength,
          estimatedProb: signal.estimatedProb,
          edgeScore: signal.edgeScore,
          reasoning: signal.reasoning,
          metadata: JSON.stringify(signal.metadata),
        },
      });
    }

    // Group signals by market
    const marketSignals: Record<string, typeof statArbSignals> = {};
    for (const signal of [...statArbSignals, ...oddsSignals, ...sentimentSignals]) {
      if (!marketSignals[signal.marketId]) marketSignals[signal.marketId] = [];
      marketSignals[signal.marketId].push(signal);
    }

    return NextResponse.json({
      signals: {
        statisticalArb: statArbSignals,
        oddsMomentum: oddsSignals,
        sentiment: sentimentSignals,
      },
      marketSignals,
      summary: {
        totalSignals: statArbSignals.length + oddsSignals.length + sentimentSignals.length,
        statArbCount: statArbSignals.length,
        oddsCount: oddsSignals.length,
        sentimentCount: sentimentSignals.length,
      },
    });
  } catch (error) {
    console.error("Error running strategies:", error);
    return NextResponse.json({ error: "Failed to run strategies" }, { status: 500 });
  }
}

// POST /api/strategies — Run ensemble analysis for a specific market
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { marketId } = body;

    if (!marketId) {
      return NextResponse.json({ error: "marketId is required" }, { status: 400 });
    }

    const market = await db.market.findUnique({
      where: { id: marketId },
      include: { priceHistory: { orderBy: { createdAt: "desc" }, take: 20 } },
    });

    if (!market) {
      return NextResponse.json({ error: "Market not found" }, { status: 404 });
    }

    const prices = JSON.parse(market.outcomePrices) as number[];

    // Run each strategy
    const statArbSignals = runStatArbAnalysis([{
      id: market.id,
      question: market.question,
      category: market.category,
      yesPrice: prices[0],
      noPrice: prices[1] || 1 - prices[0],
      volume: market.volume,
      liquidity: market.liquidity,
      avgYesPrice: market.priceHistory.length > 0
        ? market.priceHistory.reduce((s, p) => s + p.yesPrice, 0) / market.priceHistory.length
        : prices[0],
      priceHistory: market.priceHistory.map((p) => ({ yesPrice: p.yesPrice, createdAt: p.createdAt.toISOString() })),
    }]);

    const oddsSignals = runOddsAnalysis([{
      id: market.id,
      question: market.question,
      category: market.category,
      currentYesPrice: prices[0],
      currentNoPrice: prices[1] || 1 - prices[0],
      currentVolume: market.volume,
      currentLiquidity: market.liquidity,
      priceHistory: market.priceHistory.map((p) => ({
        yesPrice: p.yesPrice,
        noPrice: p.noPrice,
        volume: p.volume,
        liquidity: p.liquidity,
        createdAt: p.createdAt.toISOString(),
      })),
    }]);

    const sentimentSignals = runSentimentAnalysis([{
      id: market.id,
      question: market.question,
      description: market.description,
      category: market.category,
      yesPrice: prices[0],
      noPrice: prices[1] || 1 - prices[0],
      volume: market.volume,
      liquidity: market.liquidity,
    }]);

    // Combine all strategy predictions for the ensemble
    const allSignals = [...statArbSignals, ...oddsSignals, ...sentimentSignals];

    // Get bot config for bankroll
    const configData = await db.botConfig.findMany();
    const configMap = Object.fromEntries(configData.map((c) => [c.key, c.value]));
    const bankroll = Number(configMap.bankroll) || 1000;
    const kellyFraction = Number(configMap.kellyFraction) || 0.25;

    // Build predictions array for the brain
    const predictions = allSignals.map((signal) => ({
      strategy: signal.type,
      estimatedProb: signal.estimatedProb,
      confidence: signal.strength,
      edgeScore: signal.edgeScore,
      signal: signal.signal,
      strength: signal.strength,
      reasoning: signal.reasoning,
    }));

    // Add a default LLM-like prediction based on market price
    if (predictions.length === 0) {
      predictions.push({
        strategy: "llm",
        estimatedProb: prices[0],
        confidence: 0.3,
        edgeScore: 0,
        signal: "PASS" as const,
        strength: 0.1,
        reasoning: "No strong signals detected from other strategies. Defaulting to market price.",
      });
    }

    // Run the ensemble brain
    const ensemble = await runEnsemble({
      marketId: market.id,
      marketQuestion: market.question,
      marketPrice: prices[0],
      bankroll,
      kellyFraction,
      predictions,
    });

    // Save strategy signals
    for (const signal of allSignals) {
      await db.strategySignal.create({
        data: {
          marketId: signal.marketId,
          strategy: signal.type,
          signalType: signal.signal,
          strength: signal.strength,
          estimatedProb: signal.estimatedProb,
          edgeScore: signal.edgeScore,
          reasoning: signal.reasoning,
          metadata: JSON.stringify(signal.metadata),
        },
      });
    }

    return NextResponse.json({
      marketId: market.id,
      question: market.question,
      marketPrice: prices[0],
      individualSignals: {
        statisticalArb: statArbSignals,
        oddsMomentum: oddsSignals,
        sentiment: sentimentSignals,
      },
      ensemble,
    });
  } catch (error) {
    console.error("Error running ensemble analysis:", error);
    return NextResponse.json({ error: "Failed to run ensemble analysis" }, { status: 500 });
  }
}
