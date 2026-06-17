/**
 * Analysis Brain — Self-Improving Ensemble System
 * 
 * The Brain is a meta-learning layer that sits on top of all individual
 * strategies and learns which strategies perform best over time.
 * 
 * Key capabilities:
 * 1. Weighted ensemble: Combines signals from all strategies with learned weights
 * 2. Calibration tracking: Monitors how well-calibrated each strategy's predictions are
 * 3. Automatic weight adjustment: Increases weight of well-performing strategies
 * 4. Brier score tracking: Measures prediction quality using the gold standard metric
 * 5. Performance trending: Detects if strategies are improving or declining
 * 
 * The brain gets smarter over time as more predictions are resolved.
 */

import { db } from "@/lib/db";
import { calculateKelly } from "@/lib/kelly";

// --- Types ---

export interface StrategyPrediction {
  strategy: string;
  estimatedProb: number;
  confidence: number;
  edgeScore: number;
  signal: "BUY_YES" | "BUY_NO" | "PASS" | "STRONG_BUY_YES" | "STRONG_BUY_NO";
  strength: number;
  reasoning: string;
}

export interface EnsembleResult {
  combinedProb: number;
  combinedEdge: number;
  combinedConfidence: number;
  recommendation: "BUY_YES" | "BUY_NO" | "PASS";
  kellyResult: ReturnType<typeof calculateKelly> | null;
  strategyContributions: {
    strategy: string;
    weight: number;
    estimatedProb: number;
    signal: string;
  }[];
  reasoning: string;
  brainHealth: {
    totalPredictions: number;
    avgBrierScore: number;
    bestStrategy: string;
    worstStrategy: string;
    calibrationStatus: string;
  };
}

// --- Brier Score ---
// Brier score = (predicted_prob - actual_outcome)^2
// Lower is better. 0 = perfect, 0.25 = random, 1 = worst

function brierScore(predicted: number, actual: number): number {
  return (predicted - actual) ** 2;
}

// --- Brain Core ---

/**
 * Get current brain state for all strategies
 */
export async function getBrainStates(): Promise<Map<string, {
  weight: number;
  totalPredictions: number;
  correctPredictions: number;
  avgBrierScore: number;
  lastCalibration: number;
  recentAccuracy: number;
  performanceTrend: string;
}>> {
  const states = await db.brainState.findMany();
  const map = new Map<string, typeof states[0]>();
  for (const s of states) {
    map.set(s.strategy, {
      weight: s.weight,
      totalPredictions: s.totalPredictions,
      correctPredictions: s.correctPredictions,
      avgBrierScore: s.avgBrierScore,
      lastCalibration: s.lastCalibration,
      recentAccuracy: s.recentAccuracy,
      performanceTrend: s.performanceTrend,
    });
  }
  return map;
}

/**
 * Initialize brain state for a strategy if it doesn't exist
 */
export async function ensureBrainState(strategy: string): Promise<void> {
  const existing = await db.brainState.findUnique({ where: { strategy } });
  if (!existing) {
    await db.brainState.create({
      data: {
        strategy,
        weight: 0.25, // Equal weight initially
        totalPredictions: 0,
        correctPredictions: 0,
        avgBrierScore: 0.5,
        lastCalibration: 1.0,
        recentAccuracy: 0.5,
        performanceTrend: "stable",
      },
    });
  }
}

/**
 * Run the ensemble brain — combine all strategy signals into one prediction
 */
export async function runEnsemble(params: {
  marketId: string;
  marketQuestion: string;
  marketPrice: number;
  bankroll: number;
  kellyFraction: number;
  predictions: StrategyPrediction[];
}): Promise<EnsembleResult> {
  const { marketId, marketQuestion, marketPrice, bankroll, kellyFraction, predictions } = params;

  // Ensure all strategies have brain states
  for (const pred of predictions) {
    await ensureBrainState(pred.strategy);
  }

  const brainStates = await getBrainStates();

  // Calculate normalized weights
  let totalWeight = 0;
  const weightedContributions: EnsembleResult["strategyContributions"] = [];

  for (const pred of predictions) {
    const state = brainStates.get(pred.strategy);
    const weight = state?.weight || 0.25;
    totalWeight += weight;

    weightedContributions.push({
      strategy: pred.strategy,
      weight,
      estimatedProb: pred.estimatedProb,
      signal: pred.signal,
    });
  }

  // Normalize weights
  if (totalWeight === 0) totalWeight = 1;
  for (const c of weightedContributions) {
    c.weight = c.weight / totalWeight;
  }

  // Calculate weighted average probability
  let combinedProb = 0;
  let combinedConfidence = 0;

  for (let i = 0; i < predictions.length; i++) {
    const pred = predictions[i];
    const normalizedWeight = weightedContributions[i].weight;
    combinedProb += pred.estimatedProb * normalizedWeight;
    combinedConfidence += pred.confidence * normalizedWeight;
  }

  // Clamp combined probability
  combinedProb = Math.max(0.01, Math.min(0.99, combinedProb));
  combinedConfidence = Math.max(0.1, Math.min(1.0, combinedConfidence));

  const combinedEdge = combinedProb - marketPrice;

  // Determine recommendation
  let recommendation: "BUY_YES" | "BUY_NO" | "PASS";
  if (Math.abs(combinedEdge) < 0.03) {
    recommendation = "PASS";
  } else if (combinedEdge > 0) {
    recommendation = "BUY_YES";
  } else {
    recommendation = "BUY_NO";
  }

  // Calculate Kelly sizing based on ensemble prediction
  let kellyResult: ReturnType<typeof calculateKelly> | null = null;
  if (recommendation !== "PASS") {
    kellyResult = calculateKelly({
      marketPrice,
      estimatedProb: combinedProb,
      bankroll,
      kellyFraction,
    });
  }

  // Generate combined reasoning
  const buyYesCount = predictions.filter((p) => p.signal.includes("YES") || p.signal.includes("BUY_YES")).length;
  const buyNoCount = predictions.filter((p) => p.signal.includes("NO") || p.signal.includes("BUY_NO")).length;
  const passCount = predictions.filter((p) => p.signal === "PASS").length;

  const reasoning = buildEnsembleReasoning(
    marketQuestion,
    combinedProb,
    combinedEdge,
    combinedConfidence,
    recommendation,
    buyYesCount,
    buyNoCount,
    passCount,
    weightedContributions
  );

  // Calculate brain health metrics
  const brainHealth = await calculateBrainHealth(brainStates);

  // Record this prediction for future learning
  await recordPrediction(marketId, "ensemble", combinedProb, marketPrice, combinedEdge);

  return {
    combinedProb,
    combinedEdge,
    combinedConfidence,
    recommendation,
    kellyResult,
    strategyContributions: weightedContributions,
    reasoning,
    brainHealth,
  };
}

/**
 * Build human-readable ensemble reasoning
 */
function buildEnsembleReasoning(
  question: string,
  combinedProb: number,
  combinedEdge: number,
  confidence: number,
  recommendation: string,
  buyYesCount: number,
  buyNoCount: number,
  passCount: number,
  contributions: EnsembleResult["strategyContributions"]
): string {
  const strategySummaries = contributions
    .map((c) => `${c.strategy} (${(c.weight * 100).toFixed(0)}% weight): ${(c.estimatedProb * 100).toFixed(1)}% ${c.signal}`)
    .join("; ");

  const consensus = buyYesCount > buyNoCount + passCount
    ? "strong bullish consensus"
    : buyNoCount > buyYesCount + passCount
      ? "strong bearish consensus"
      : "mixed signals across strategies";

  return `The Analysis Brain combines ${contributions.length} strategies with learned weights to produce an ensemble prediction of ${(combinedProb * 100).toFixed(1)}% (market price: ${((combinedProb - combinedEdge) * 100).toFixed(1)}%). This represents an edge of ${combinedEdge > 0 ? "+" : ""}${(combinedEdge * 100).toFixed(1)}%. Strategy breakdown: ${strategySummaries}. The consensus is ${consensus}, with ${buyYesCount} strategies bullish, ${buyNoCount} bearish, and ${passCount} neutral. Confidence in this prediction is ${(confidence * 100).toFixed(0)}%. The Brain's weight assignments are continuously updated based on each strategy's historical Brier score and calibration performance.`;
}

/**
 * Calculate overall brain health metrics
 */
async function calculateBrainHealth(brainStates: Map<string, {
  totalPredictions: number;
  avgBrierScore: number;
  recentAccuracy: number;
  performanceTrend: string;
}>): Promise<EnsembleResult["brainHealth"]> {
  const strategies = Array.from(brainStates.entries());

  const totalPredictions = strategies.reduce((sum, [, s]) => sum + s.totalPredictions, 0);
  const avgBrierScore = strategies.length > 0
    ? strategies.reduce((sum, [, s]) => sum + s.avgBrierScore, 0) / strategies.length
    : 0.5;

  let bestStrategy = "none";
  let worstStrategy = "none";
  let bestBrier = Infinity;
  let worstBrier = -1;

  for (const [name, state] of strategies) {
    if (state.totalPredictions > 0) {
      if (state.avgBrierScore < bestBrier) {
        bestBrier = state.avgBrierScore;
        bestStrategy = name;
      }
      if (state.avgBrierScore > worstBrier) {
        worstBrier = state.avgBrierScore;
        worstStrategy = name;
      }
    }
  }

  const improvingCount = strategies.filter(([, s]) => s.performanceTrend === "improving").length;
  const decliningCount = strategies.filter(([, s]) => s.performanceTrend === "declining").length;

  let calibrationStatus: string;
  if (avgBrierScore < 0.1) {
    calibrationStatus = "Excellent";
  } else if (avgBrierScore < 0.2) {
    calibrationStatus = "Good";
  } else if (avgBrierScore < 0.3) {
    calibrationStatus = "Fair";
  } else {
    calibrationStatus = "Needs improvement";
  }

  if (improvingCount > decliningCount) {
    calibrationStatus += " (improving)";
  } else if (decliningCount > improvingCount) {
    calibrationStatus += " (declining)";
  }

  return {
    totalPredictions,
    avgBrierScore: Math.round(avgBrierScore * 1000) / 1000,
    bestStrategy,
    worstStrategy,
    calibrationStatus,
  };
}

/**
 * Record a prediction for future learning
 */
export async function recordPrediction(
  marketId: string,
  strategy: string,
  predictedProb: number,
  marketPriceAt: number,
  edgeAtPrediction: number
): Promise<void> {
  await db.predictionRecord.create({
    data: {
      marketId,
      strategy,
      predictedProb,
      marketPriceAt,
      edgeAtPrediction,
      resolved: false,
    },
  });
}

/**
 * Resolve predictions for a market and update brain states
 * Called when a market outcome is known
 */
export async function resolvePredictions(
  marketId: string,
  actualOutcome: "YES" | "NO"
): Promise<void> {
  const actualValue = actualOutcome === "YES" ? 1 : 0;

  // Get all unresolved predictions for this market
  const predictions = await db.predictionRecord.findMany({
    where: { marketId, resolved: false },
  });

  for (const pred of predictions) {
    const bs = brierScore(pred.predictedProb, actualValue);
    const correct = (actualOutcome === "YES" && pred.predictedProb > pred.marketPriceAt) ||
                    (actualOutcome === "NO" && pred.predictedProb < pred.marketPriceAt);

    // Update prediction record
    await db.predictionRecord.update({
      where: { id: pred.id },
      data: {
        actualOutcome,
        resolved: true,
        brierScore: bs,
        resolvedAt: new Date(),
      },
    });

    // Update brain state
    await updateBrainState(pred.strategy, bs, correct);
  }
}

/**
 * Update brain state with new prediction result
 */
async function updateBrainState(
  strategy: string,
  newBrierScore: number,
  correct: boolean
): Promise<void> {
  await ensureBrainState(strategy);

  const state = await db.brainState.findUnique({ where: { strategy } });
  if (!state) return;

  const totalPredictions = state.totalPredictions + 1;
  const correctPredictions = state.correctPredictions + (correct ? 1 : 0);

  // Exponential moving average for Brier score (recent predictions matter more)
  const alpha = 0.3; // Learning rate
  const avgBrierScore = state.avgBrierScore * (1 - alpha) + newBrierScore * alpha;

  // Recent accuracy (exponential moving average)
  const recentAccuracy = state.recentAccuracy * (1 - alpha) + (correct ? 1 : 0) * alpha;

  // Calculate new weight based on performance
  // Better Brier score = higher weight
  // Scale: 0.25 base, adjusted by relative performance
  const brierPerformance = 1 - avgBrierScore; // Higher = better
  const newWeight = Math.max(0.05, Math.min(0.60, 0.25 + (brierPerformance - 0.75) * 2));

  // Determine performance trend
  const adjustmentHistory = JSON.parse(state.adjustmentHistory || "[]") as number[];
  adjustmentHistory.push(newWeight);
  if (adjustmentHistory.length > 20) adjustmentHistory.shift();

  let performanceTrend = "stable";
  if (adjustmentHistory.length >= 5) {
    const recent = adjustmentHistory.slice(-5);
    const earlier = adjustmentHistory.slice(-10, -5);
    if (earlier.length > 0) {
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const earlierAvg = earlier.reduce((a, b) => a + b, 0) / earlier.length;
      if (recentAvg > earlierAvg + 0.02) performanceTrend = "improving";
      else if (recentAvg < earlierAvg - 0.02) performanceTrend = "declining";
    }
  }

  // Calculate calibration (how well predicted probs match actual frequencies)
  const lastCalibration = totalPredictions > 5
    ? correctPredictions / totalPredictions
    : 1.0;

  await db.brainState.update({
    where: { strategy },
    data: {
      totalPredictions,
      correctPredictions,
      avgBrierScore: Math.round(avgBrierScore * 1000) / 1000,
      recentAccuracy: Math.round(recentAccuracy * 1000) / 1000,
      weight: Math.round(newWeight * 1000) / 1000,
      lastCalibration: Math.round(lastCalibration * 1000) / 1000,
      performanceTrend,
      adjustmentHistory: JSON.stringify(adjustmentHistory),
    },
  });
}

/**
 * Manually trigger weight rebalancing across all strategies
 * Normalizes weights so they sum to 1.0
 */
export async function rebalanceWeights(): Promise<Record<string, number>> {
  const states = await db.brainState.findMany();
  const totalWeight = states.reduce((sum, s) => sum + s.weight, 0);

  if (totalWeight === 0) return {};

  const newWeights: Record<string, number> = {};
  for (const state of states) {
    const normalizedWeight = Math.round((state.weight / totalWeight) * 1000) / 1000;
    newWeights[state.strategy] = normalizedWeight;

    await db.brainState.update({
      where: { strategy: state.strategy },
      data: { weight: normalizedWeight },
    });
  }

  return newWeights;
}

/**
 * Get brain performance summary for the dashboard
 */
export async function getBrainSummary(): Promise<{
  strategies: {
    name: string;
    weight: number;
    totalPredictions: number;
    correctPredictions: number;
    accuracy: number;
    avgBrierScore: number;
    recentAccuracy: number;
    performanceTrend: string;
  }[];
  overall: {
    totalPredictions: number;
    avgBrierScore: number;
    bestStrategy: string;
    calibrationStatus: string;
  };
  recentPredictions: {
    id: string;
    marketId: string;
    strategy: string;
    predictedProb: number;
    marketPriceAt: number;
    edgeAtPrediction: number;
    resolved: boolean;
    actualOutcome: string | null;
    brierScore: number | null;
    createdAt: string;
  }[];
}> {
  const states = await db.brainState.findMany();

  const strategies = states.map((s) => ({
    name: s.strategy,
    weight: s.weight,
    totalPredictions: s.totalPredictions,
    correctPredictions: s.correctPredictions,
    accuracy: s.totalPredictions > 0
      ? Math.round((s.correctPredictions / s.totalPredictions) * 1000) / 10
      : 0,
    avgBrierScore: s.avgBrierScore,
    recentAccuracy: Math.round(s.recentAccuracy * 1000) / 10,
    performanceTrend: s.performanceTrend,
  }));

  const totalPreds = strategies.reduce((s, x) => s + x.totalPredictions, 0);
  const avgBrier = strategies.length > 0
    ? strategies.reduce((s, x) => s + x.avgBrierScore, 0) / strategies.length
    : 0.5;

  const best = strategies.reduce(
    (best, x) => (x.totalPredictions > 0 && x.avgBrierScore < (best?.avgBrierScore ?? Infinity) ? x : best),
    strategies[0] || null
  );

  const recentPredictions = await db.predictionRecord.findMany({
    take: 20,
    orderBy: { createdAt: "desc" },
  });

  return {
    strategies,
    overall: {
      totalPredictions: totalPreds,
      avgBrierScore: Math.round(avgBrier * 1000) / 1000,
      bestStrategy: best?.name || "none",
      calibrationStatus: avgBrier < 0.1 ? "Excellent" : avgBrier < 0.2 ? "Good" : avgBrier < 0.3 ? "Fair" : "Needs improvement",
    },
    recentPredictions: recentPredictions.map((p) => ({
      id: p.id,
      marketId: p.marketId,
      strategy: p.strategy,
      predictedProb: p.predictedProb,
      marketPriceAt: p.marketPriceAt,
      edgeAtPrediction: p.edgeAtPrediction,
      resolved: p.resolved,
      actualOutcome: p.actualOutcome,
      brierScore: p.brierScore,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}
