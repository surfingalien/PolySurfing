/**
 * Kelly Criterion Position Sizing Calculator
 * 
 * The Kelly Criterion calculates the optimal fraction of bankroll to wager
 * based on the estimated edge over the market.
 * 
 * Formula: f* = (bp - q) / b
 * Where:
 *   f* = fraction of bankroll to wager
 *   b  = net odds (e.g., for 0.60 price: b = 1/0.60 - 1 = 0.667)
 *   p  = estimated probability of winning
 *   q  = 1 - p (probability of losing)
 * 
 * For prediction markets:
 *   If buying YES at price P with estimated probability p_est:
 *     edge = p_est - P
 *     kelly_fraction = edge / (1 - P)   (simplified for binary markets)
 * 
 * We also apply a fractional Kelly (default 25%) for risk management.
 */

export interface KellyInput {
  marketPrice: number;      // Current market price (0-1)
  estimatedProb: number;    // Our estimated probability (0-1)
  bankroll: number;         // Total bankroll in USDC
  kellyFraction?: number;   // Fraction of Kelly to use (0.25 = quarter Kelly)
}

export interface KellyResult {
  edge: number;             // Estimated edge (p_est - market_price)
  fullKelly: number;        // Full Kelly fraction
  adjustedKelly: number;    // Kelly * fraction (e.g., quarter Kelly)
  suggestedStake: number;   // Suggested USDC amount to wager
  expectedReturn: number;   // Expected value of the bet
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "VERY HIGH";
  recommendation: string;
}

/**
 * Calculate Kelly Criterion position sizing
 */
export function calculateKelly(input: KellyInput): KellyResult {
  const { marketPrice, estimatedProb, bankroll, kellyFraction = 0.25 } = input;

  // Calculate edge
  const edge = estimatedProb - marketPrice;

  // Full Kelly for binary prediction market
  // If buying YES: f* = (p - q/p) where p is our estimate, q = 1-p
  // Simplified: f* = edge / (1 - marketPrice) for YES, edge / marketPrice for NO
  let fullKelly: number;

  if (edge > 0) {
    // We think YES is underpriced
    fullKelly = edge / (1 - marketPrice);
  } else if (edge < 0) {
    // We think NO is underpriced (edge is negative, meaning market overprices YES)
    fullKelly = Math.abs(edge) / marketPrice;
  } else {
    fullKelly = 0;
  }

  // Cap full Kelly at 1 (100% of bankroll)
  fullKelly = Math.min(fullKelly, 1);

  // Apply fractional Kelly for risk management
  const adjustedKelly = fullKelly * kellyFraction;

  // Calculate suggested stake
  const suggestedStake = Math.round(adjustedKelly * bankroll * 100) / 100;

  // Calculate expected return
  const expectedReturn = Math.abs(edge) * suggestedStake;

  // Determine risk level
  let riskLevel: KellyResult["riskLevel"];
  if (adjustedKelly < 0.02) {
    riskLevel = "LOW";
  } else if (adjustedKelly < 0.05) {
    riskLevel = "MEDIUM";
  } else if (adjustedKelly < 0.1) {
    riskLevel = "HIGH";
  } else {
    riskLevel = "VERY HIGH";
  }

  // Generate recommendation text
  let recommendation: string;
  if (Math.abs(edge) < 0.02) {
    recommendation = "PASS — Edge too small to justify a trade";
  } else if (edge > 0) {
    recommendation = `BUY YES — Market underprices this outcome by ${(edge * 100).toFixed(1)}%`;
  } else {
    recommendation = `BUY NO — Market overprices this outcome by ${(Math.abs(edge) * 100).toFixed(1)}%`;
  }

  return {
    edge,
    fullKelly,
    adjustedKelly,
    suggestedStake,
    expectedReturn,
    riskLevel,
    recommendation,
  };
}

/**
 * Calculate portfolio-level position limits
 */
export function calculatePositionLimits(params: {
  bankroll: number;
  maxPositionPct: number;    // Max % of bankroll per position
  maxCategoryPct: number;    // Max % of bankroll per category
  currentPositions: { category: string; value: number }[];
  targetCategory: string;
}): { maxAllowed: number; categoryAvailable: number } {
  const { bankroll, maxPositionPct, maxCategoryPct, currentPositions, targetCategory } = params;

  // Max per position
  const positionLimit = bankroll * maxPositionPct;

  // Current exposure in target category
  const categoryExposure = currentPositions
    .filter((p) => p.category === targetCategory)
    .reduce((sum, p) => sum + p.value, 0);

  const categoryLimit = bankroll * maxCategoryPct;
  const categoryAvailable = Math.max(0, categoryLimit - categoryExposure);

  // The max allowed is the lesser of position limit and category availability
  const maxAllowed = Math.min(positionLimit, categoryAvailable);

  return {
    maxAllowed: Math.round(maxAllowed * 100) / 100,
    categoryAvailable: Math.round(categoryAvailable * 100) / 100,
  };
}
