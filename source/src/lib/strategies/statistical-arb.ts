/**
 * Statistical Arbitrage Strategy
 * 
 * Detects mispricings between related markets and within
 * the same market by analyzing probability consistency.
 * 
 * Types of arbitrage detected:
 * 1. Internal arbitrage: YES + NO prices don't sum to ~1.00
 * 2. Cross-market arbitrage: Related markets have inconsistent implied probabilities
 * 3. Mean reversion: Price deviates significantly from historical average
 */

export interface StatArbSignal {
  type: "internal_arb" | "cross_market_arb" | "mean_reversion";
  marketId: string;
  marketQuestion: string;
  signal: "BUY_YES" | "BUY_NO" | "PASS" | "STRONG_BUY_YES" | "STRONG_BUY_NO";
  strength: number; // 0-1
  estimatedProb: number;
  edgeScore: number;
  reasoning: string;
  metadata: Record<string, unknown>;
}

export interface MarketSnapshot {
  id: string;
  question: string;
  category: string;
  yesPrice: number;
  noPrice: number;
  volume: number;
  liquidity: number;
  avgYesPrice?: number; // Historical average
  priceHistory?: { yesPrice: number; createdAt: string }[];
}

// Related market groups for cross-market arbitrage
const RELATED_MARKETS: Record<string, string[]> = {
  Crypto: ["bitcoin", "ethereum", "crypto", "btc", "eth"],
  Economics: ["fed", "interest rate", "gdp", "inflation", "s&p", "sp 500", "recession"],
  AI: ["gpt", "openai", "ai", "artificial intelligence", "llm"],
  Geopolitics: ["ukraine", "russia", "ceasefire", "war", "conflict"],
  Stocks: ["tesla", "apple", "nvidia", "stock", "share price"],
  Tech: ["apple", "google", "meta", "amazon", "wwdc"],
};

/**
 * Detect internal arbitrage (YES + NO != 1.00)
 */
function detectInternalArb(market: MarketSnapshot): StatArbSignal | null {
  const sum = market.yesPrice + market.noPrice;
  const deviation = Math.abs(sum - 1.0);

  if (deviation > 0.03) {
    // Significant pricing inefficiency
    const buyYes = market.yesPrice < 1.0 - market.noPrice;
    const edge = deviation;
    return {
      type: "internal_arb",
      marketId: market.id,
      marketQuestion: market.question,
      signal: buyYes ? "STRONG_BUY_YES" : "STRONG_BUY_NO",
      strength: Math.min(deviation * 10, 1),
      estimatedProb: buyYes ? market.yesPrice + edge / 2 : market.noPrice + edge / 2,
      edgeScore: edge,
      reasoning: `Internal arbitrage detected: YES (${(market.yesPrice * 100).toFixed(1)}%) + NO (${(market.noPrice * 100).toFixed(1)}%) = ${(sum * 100).toFixed(1)}% (should be 100%). This creates a risk-free arbitrage opportunity of ${(edge * 100).toFixed(1)}%. The market is inefficient and the mispricing is likely to be corrected quickly by other traders or market makers.`,
      metadata: { sum, deviation, yesPrice: market.yesPrice, noPrice: market.noPrice },
    };
  }

  return null;
}

/**
 * Detect cross-market arbitrage between related markets
 */
function detectCrossMarketArb(markets: MarketSnapshot[]): StatArbSignal[] {
  const signals: StatArbSignal[] = [];

  // Group markets by category
  const byCategory: Record<string, MarketSnapshot[]> = {};
  for (const m of markets) {
    const cat = m.category;
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(m);
  }

  // For each category with multiple markets, check for inconsistencies
  for (const [category, categoryMarkets] of Object.entries(byCategory)) {
    if (categoryMarkets.length < 2) continue;

    const keywords = RELATED_MARKETS[category] || [];
    if (keywords.length === 0) continue;

    // Find related pairs by keyword overlap
    for (let i = 0; i < categoryMarkets.length; i++) {
      for (let j = i + 1; j < categoryMarkets.length; j++) {
        const m1 = categoryMarkets[i];
        const m2 = categoryMarkets[j];

        const q1 = m1.question.toLowerCase();
        const q2 = m2.question.toLowerCase();

        const hasOverlap = keywords.some(
          (kw) => q1.includes(kw) && q2.includes(kw)
        );

        if (hasOverlap) {
          // Check if implied probabilities are inconsistent
          const priceDiff = Math.abs(m1.yesPrice - m2.yesPrice);

          if (priceDiff > 0.15) {
            // Large divergence in related markets
            const cheaper = m1.yesPrice < m2.yesPrice ? m1 : m2;
            const edge = priceDiff / 2;

            signals.push({
              type: "cross_market_arb",
              marketId: cheaper.id,
              marketQuestion: cheaper.question,
              signal: "BUY_YES",
              strength: Math.min(priceDiff * 3, 1),
              estimatedProb: cheaper.yesPrice + edge,
              edgeScore: edge,
              reasoning: `Cross-market divergence detected between related ${category} markets. "${m1.question.slice(0, 40)}..." implies ${(m1.yesPrice * 100).toFixed(1)}% while "${m2.question.slice(0, 40)}..." implies ${(m2.yesPrice * 100).toFixed(1)}% — a ${(priceDiff * 100).toFixed(1)}% gap. This suggests one market is mispriced relative to the other. The cheaper market (${cheaper.yesPrice < m2.yesPrice ? "first" : "second"}) may offer value, as related outcomes tend to converge over time as information flows between markets.`,
              metadata: {
                relatedMarketId: m2.id,
                relatedQuestion: m2.question,
                priceDiff,
                category,
              },
            });
          }
        }
      }
    }
  }

  return signals;
}

/**
 * Detect mean reversion opportunities
 */
function detectMeanReversion(market: MarketSnapshot): StatArbSignal | null {
  if (!market.avgYesPrice || !market.priceHistory || market.priceHistory.length < 3) {
    return null;
  }

  const deviation = market.yesPrice - market.avgYesPrice;
  const deviationPct = deviation / market.avgYesPrice;

  // Significant deviation from mean (>10% relative deviation)
  if (Math.abs(deviationPct) > 0.10) {
    const revertingUp = deviation < 0; // Price below mean, expect reversion up
    const edge = Math.abs(deviation) * 0.5; // Conservative: assume only half reversion

    return {
      type: "mean_reversion",
      marketId: market.id,
      marketQuestion: market.question,
      signal: revertingUp ? "BUY_YES" : "BUY_NO",
      strength: Math.min(Math.abs(deviationPct) * 3, 1),
      estimatedProb: revertingUp ? market.yesPrice + edge : market.yesPrice - edge,
      edgeScore: revertingUp ? edge : -edge,
      reasoning: `Mean reversion signal: Current YES price (${(market.yesPrice * 100).toFixed(1)}%) has deviated ${(Math.abs(deviationPct) * 100).toFixed(1)}% from the historical average of ${(market.avgYesPrice * 100).toFixed(1)}%. Statistical mean reversion suggests prices tend to return to their average over time. The current price is ${deviation > 0 ? "above" : "below"} the mean, suggesting a ${revertingUp ? "buy YES" : "buy NO"} opportunity. Note: mean reversion works best in range-bound markets and can fail during trend breaks.`,
      metadata: {
        avgPrice: market.avgYesPrice,
        currentPrice: market.yesPrice,
        deviation,
        deviationPct,
        historyLength: market.priceHistory.length,
      },
    };
  }

  return null;
}

/**
 * Run all statistical arbitrage checks
 */
export function runStatArbAnalysis(
  markets: MarketSnapshot[]
): StatArbSignal[] {
  const signals: StatArbSignal[] = [];

  // Check each market for internal arb and mean reversion
  for (const market of markets) {
    const internalArb = detectInternalArb(market);
    if (internalArb) signals.push(internalArb);

    const meanRev = detectMeanReversion(market);
    if (meanRev) signals.push(meanRev);
  }

  // Cross-market arbitrage
  const crossMarketSignals = detectCrossMarketArb(markets);
  signals.push(...crossMarketSignals);

  return signals;
}
