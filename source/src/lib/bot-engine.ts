/**
 * Bot Engine - Main orchestration layer
 * 
 * Coordinates market scanning, analysis, Kelly sizing,
 * and trade suggestion generation.
 */

import { db } from "@/lib/db";
import { fetchMarkets, placeOrder, type PolymarketMarket } from "@/lib/polymarket";
import { calculateKelly } from "@/lib/kelly";
import { analyzeMarket, type AnalysisResult } from "@/lib/analysis-engine";

export interface BotState {
  status: "idle" | "scanning" | "analyzing" | "ready";
  lastScan: Date | null;
  marketsScanned: number;
  pendingTrades: number;
  totalPnl: number;
  bankroll: number;
}

export interface TradeSuggestion {
  id: string;
  marketId: string;
  marketQuestion: string;
  category: string;
  currentPrice: number;
  estimatedProb: number;
  edge: number;
  kellyFraction: number;
  suggestedStake: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "VERY HIGH";
  recommendation: "BUY_YES" | "BUY_NO" | "PASS";
  reasoning: string;
  keyFactors: string[];
  confidence: number;
  status: "pending" | "approved" | "rejected" | "expired";
  createdAt: Date;
}

/**
 * Get current bot state
 */
export async function getBotState(): Promise<BotState> {
  const config = await getBotConfig();
  const pendingTrades = await db.trade.count({ where: { status: "suggested" } });
  const executedTrades = await db.trade.findMany({ where: { status: "executed" } });
  const totalPnl = executedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);

  return {
    status: "ready",
    lastScan: new Date(),
    marketsScanned: await db.market.count({ where: { active: true } }),
    pendingTrades,
    totalPnl,
    bankroll: config.bankroll,
  };
}

/**
 * Get bot configuration with defaults
 */
export async function getBotConfig() {
  const defaults = {
    bankroll: 1000,
    kellyFraction: 0.25,
    maxPositionPct: 0.10,
    maxCategoryPct: 0.25,
    minEdge: 0.03,
    autoTrade: false,
    scanInterval: 300, // seconds
  };

  const configs = await db.botConfig.findMany();
  const configMap = Object.fromEntries(configs.map((c) => [c.key, c.value]));

  return {
    bankroll: Math.round((Number(configMap.bankroll) || defaults.bankroll) * 100) / 100,
    kellyFraction: Math.round((Number(configMap.kellyFraction) || defaults.kellyFraction) * 100) / 100,
    maxPositionPct: Math.round((Number(configMap.maxPositionPct) || defaults.maxPositionPct) * 100) / 100,
    maxCategoryPct: Math.round((Number(configMap.maxCategoryPct) || defaults.maxCategoryPct) * 100) / 100,
    minEdge: Math.round((Number(configMap.minEdge) || defaults.minEdge) * 100) / 100,
    autoTrade: configMap.autoTrade === "true",
    scanInterval: Math.round(Number(configMap.scanInterval) || defaults.scanInterval),
  };
}

/**
 * Scan markets and update database
 */
export async function scanMarkets(): Promise<{ newMarkets: number; updatedMarkets: number }> {
  const markets = await fetchMarkets();
  let newMarkets = 0;
  let updatedMarkets = 0;

  for (const market of markets) {
    const existing = await db.market.findUnique({
      where: { conditionId: market.conditionId },
    });

    if (existing) {
      await db.market.update({
        where: { conditionId: market.conditionId },
        data: {
          question: market.question,
          description: market.description,
          outcomePrices: JSON.stringify(market.outcomePrices),
          volume: market.volume,
          liquidity: market.liquidity,
          active: market.active,
        },
      });
      // Record price history snapshot
      await db.priceHistory.create({
        data: {
          marketId: existing.id,
          yesPrice: market.outcomePrices[0],
          noPrice: market.outcomePrices[1] || 1 - market.outcomePrices[0],
          volume: market.volume,
          liquidity: market.liquidity,
          source: "scan",
        },
      });
      updatedMarkets++;
    } else {
      const newMarket = await db.market.create({
        data: {
          conditionId: market.conditionId,
          question: market.question,
          description: market.description,
          slug: market.slug,
          endDate: market.endDate ? new Date(market.endDate) : null,
          category: market.category,
          active: market.active,
          outcomes: JSON.stringify(market.outcomes),
          outcomePrices: JSON.stringify(market.outcomePrices),
          volume: market.volume,
          liquidity: market.liquidity,
        },
      });
      // Record initial price history
      await db.priceHistory.create({
        data: {
          marketId: newMarket.id,
          yesPrice: market.outcomePrices[0],
          noPrice: market.outcomePrices[1] || 1 - market.outcomePrices[0],
          volume: market.volume,
          liquidity: market.liquidity,
          source: "scan",
        },
      });
      newMarkets++;
    }
  }

  await logActivity("info", "Market Scan Complete", `Scanned ${markets.length} markets: ${newMarkets} new, ${updatedMarkets} updated`);

  return { newMarkets, updatedMarkets };
}

/**
 * Analyze a specific market
 */
export async function analyzeMarketById(marketId: string): Promise<{
  analysis: AnalysisResult;
  kelly: ReturnType<typeof calculateKelly>;
} | null> {
  const market = await db.market.findUnique({ where: { id: marketId } });
  if (!market) return null;

  const config = await getBotConfig();
  const outcomePrices = JSON.parse(market.outcomePrices) as number[];
  const outcomes = JSON.parse(market.outcomes) as string[];

  // Run LLM analysis
  const analysis = await analyzeMarket({
    question: market.question,
    description: market.description,
    category: market.category,
    marketPrice: outcomePrices[0], // YES price
    outcomes,
    volume: market.volume,
    liquidity: market.liquidity,
    endDate: market.endDate?.toISOString() || null,
  });

  // Calculate Kelly sizing
  const kelly = calculateKelly({
    marketPrice: outcomePrices[0],
    estimatedProb: analysis.estimatedProb,
    bankroll: config.bankroll,
    kellyFraction: config.kellyFraction,
  });

  // Save analysis to database
  const savedAnalysis = await db.analysis.create({
    data: {
      marketId: market.id,
      estimatedProb: analysis.estimatedProb,
      confidence: analysis.confidence,
      reasoning: analysis.reasoning,
      recommendation: analysis.recommendation,
      edgeScore: analysis.edgeScore,
      kellyFraction: kelly.adjustedKelly,
      suggestedStake: kelly.suggestedStake,
      modelType: "llm",
      status: "pending",
    },
  });

  // Create trade suggestion if edge exceeds minimum
  if (Math.abs(analysis.edgeScore) >= config.minEdge && analysis.recommendation !== "PASS") {
    const side = analysis.recommendation === "BUY_YES" ? "BUY_YES" : "BUY_NO";
    const price = side === "BUY_YES" ? outcomePrices[0] : outcomePrices[1] || (1 - outcomePrices[0]);
    const outcome = side === "BUY_YES" ? "Yes" : "No";
    const shares = kelly.suggestedStake / price;

    await db.trade.create({
      data: {
        marketId: market.id,
        analysisId: savedAnalysis.id,
        side,
        outcome,
        amount: kelly.suggestedStake,
        price,
        shares: Math.round(shares * 100) / 100,
        status: "suggested",
      },
    });

    await logActivity(
      "trade",
      `Trade Suggested: ${side} on ${market.question.slice(0, 50)}...`,
      `Edge: ${(Math.abs(analysis.edgeScore) * 100).toFixed(1)}% | Stake: $${kelly.suggestedStake.toFixed(2)} | Risk: ${kelly.riskLevel}`,
      market.id
    );
  } else {
    await logActivity(
      "analysis",
      `Analysis: ${market.question.slice(0, 50)}...`,
      `Recommendation: ${analysis.recommendation} | Edge: ${(Math.abs(analysis.edgeScore) * 100).toFixed(1)}% (below ${config.minEdge * 100}% threshold)`,
      market.id
    );
  }

  return { analysis, kelly };
}

/**
 * Get pending trade suggestions
 */
export async function getTradeSuggestions(): Promise<TradeSuggestion[]> {
  const trades = await db.trade.findMany({
    where: { status: "suggested" },
    include: { market: true },
    orderBy: { createdAt: "desc" },
  });

  return trades.map((trade) => {
    const analysis = trade.analysisId
      ? undefined // We'd need to join, but for simplicity
      : undefined;
    
    return {
      id: trade.id,
      marketId: trade.marketId,
      marketQuestion: trade.market.question,
      category: trade.market.category,
      currentPrice: trade.price,
      estimatedProb: 0, // Will be filled from analysis
      edge: 0,
      kellyFraction: 0,
      suggestedStake: trade.amount,
      riskLevel: trade.amount > 50 ? "HIGH" : trade.amount > 20 ? "MEDIUM" : "LOW",
      recommendation: trade.side === "BUY_YES" ? "BUY_YES" : "BUY_NO",
      reasoning: "",
      keyFactors: [],
      confidence: 0,
      status: trade.status as TradeSuggestion["status"],
      createdAt: trade.createdAt,
    };
  });
}

/**
 * Approve and execute a trade
 */
export async function approveTrade(tradeId: string): Promise<{
  success: boolean;
  message: string;
}> {
  const trade = await db.trade.findUnique({
    where: { id: tradeId },
    include: { market: true },
  });

  if (!trade) {
    return { success: false, message: "Trade not found" };
  }

  if (trade.status !== "suggested") {
    return { success: false, message: `Trade already ${trade.status}` };
  }

  // Update status to approved
  await db.trade.update({
    where: { id: tradeId },
    data: { status: "approved" },
  });

  // Execute the trade
  const result = await placeOrder({
    conditionId: trade.market.conditionId,
    outcome: trade.outcome as "Yes" | "No",
    side: trade.side.startsWith("BUY") ? "BUY" : "SELL",
    amount: trade.amount,
    price: trade.price,
  });

  if (result.success) {
    await db.trade.update({
      where: { id: tradeId },
      data: {
        status: "executed",
        executedAt: new Date(),
      },
    });

    await logActivity(
      "success",
      `Trade Executed: ${trade.side} ${trade.outcome}`,
      `${trade.side} ${trade.outcome} on "${trade.market.question.slice(0, 40)}..." for $${trade.amount.toFixed(2)} @ $${trade.price.toFixed(2)}`,
      trade.marketId
    );

    return { success: true, message: result.message };
  } else {
    await db.trade.update({
      where: { id: tradeId },
      data: { status: "failed" },
    });

    await logActivity(
      "error",
      `Trade Failed: ${trade.side} ${trade.outcome}`,
      result.message,
      trade.marketId
    );

    return { success: false, message: result.message };
  }
}

/**
 * Reject a trade suggestion
 */
export async function rejectTrade(tradeId: string): Promise<void> {
  await db.trade.update({
    where: { id: tradeId },
    data: { status: "cancelled" },
  });

  await logActivity("info", "Trade Rejected", `Trade ${tradeId} was rejected by user`);
}

/**
 * Run full scan + analysis cycle
 */
export async function runFullCycle(): Promise<{
  marketsScanned: number;
  analysesRun: number;
  tradesSuggested: number;
}> {
  // Step 1: Scan markets
  const scanResult = await scanMarkets();
  
  // Step 2: Get active markets that haven't been analyzed recently
  const markets = await db.market.findMany({
    where: { active: true },
    take: 10,
    orderBy: { volume: "desc" },
  });

  let analysesRun = 0;
  let tradesSuggested = 0;

  // Step 3: Analyze each market
  for (const market of markets) {
    const result = await analyzeMarketById(market.id);
    if (result) {
      analysesRun++;
      if (result.analysis.recommendation !== "PASS") {
        tradesSuggested++;
      }
    }
  }

  await logActivity(
    "info",
    "Full Cycle Complete",
    `Scanned ${scanResult.newMarkets + scanResult.updatedMarkets} markets, ran ${analysesRun} analyses, suggested ${tradesSuggested} trades`
  );

  return {
    marketsScanned: scanResult.newMarkets + scanResult.updatedMarkets,
    analysesRun,
    tradesSuggested,
  };
}

/**
 * Log activity to database
 */
async function logActivity(
  type: string,
  title: string,
  message: string,
  marketId?: string
) {
  await db.activityLog.create({
    data: {
      type,
      title,
      message,
      marketId,
    },
  });
}
