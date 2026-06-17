/**
 * Sentiment Analysis Strategy
 * 
 * Analyzes market descriptions and questions for sentiment signals
 * using keyword analysis, category-specific patterns, and text-based
 * heuristics to estimate market direction.
 * 
 * In production, this would integrate with:
 * - Twitter/X API for real-time social sentiment
 * - News API for headline analysis
 * - Reddit API for community sentiment
 * - NLP models for deeper text understanding
 */

export interface SentimentSignal {
  type: "text_sentiment" | "category_bias" | "contrarian" | "framing_effect";
  marketId: string;
  marketQuestion: string;
  signal: "BUY_YES" | "BUY_NO" | "PASS" | "STRONG_BUY_YES" | "STRONG_BUY_NO";
  strength: number; // 0-1
  estimatedProb: number;
  edgeScore: number;
  reasoning: string;
  metadata: Record<string, unknown>;
}

export interface MarketForSentiment {
  id: string;
  question: string;
  description: string;
  category: string;
  yesPrice: number;
  noPrice: number;
  volume: number;
  liquidity: number;
}

// Sentiment keyword dictionaries
const BULLISH_KEYWORDS: Record<string, number> = {
  "breakthrough": 0.15, "surge": 0.12, "rally": 0.10, "boom": 0.12,
  "exceed": 0.08, "surpass": 0.08, "outperform": 0.10, "record high": 0.15,
  "all-time high": 0.15, "strong growth": 0.10, "bullish": 0.12,
  "upgrade": 0.08, "beat expectations": 0.10, "above target": 0.08,
  "positive trend": 0.08, "recovery": 0.10, "expand": 0.06,
  "announce": 0.05, "launch": 0.08, "release": 0.06, "approve": 0.10,
  "deal": 0.08, "agreement": 0.06, "settle": 0.05, "resolve": 0.06,
};

const BEARISH_KEYWORDS: Record<string, number> = {
  "crash": 0.15, "collapse": 0.15, "plunge": 0.12, "crisis": 0.12,
  "recession": 0.10, "layoff": 0.10, "cut": 0.06, "decline": 0.08,
  "drop": 0.06, "fall": 0.05, "bearish": 0.12, "below": 0.04,
  "miss": 0.06, "fail": 0.10, "delay": 0.08, "cancel": 0.12,
  "ban": 0.12, "restrict": 0.08, "regulate": 0.06, "sanction": 0.10,
  "conflict": 0.08, "war": 0.10, "default": 0.12, "bankrupt": 0.15,
};

const UNCERTAINTY_KEYWORDS: Record<string, number> = {
  "may": 0.02, "might": 0.02, "could": 0.02, "possibly": 0.03,
  "uncertain": 0.04, "unclear": 0.04, "risk": 0.03, "volatility": 0.03,
  "speculate": 0.04, "unknown": 0.05, "unpredictable": 0.05,
};

// Category-specific base rate adjustments
const CATEGORY_BASE_RATES: Record<string, { yesBias: number; description: string }> = {
  Crypto: { yesBias: 0.05, description: "Crypto markets tend to be overoptimistic — adjust downward" },
  Economics: { yesBias: -0.02, description: "Economic predictions tend to be slightly pessimistic — adjust upward" },
  Tech: { yesBias: 0.03, description: "Tech product announcements are often overhyped — adjust downward" },
  AI: { yesBias: 0.07, description: "AI predictions are heavily biased toward YES — adjust downward significantly" },
  Geopolitics: { yesBias: -0.05, description: "Geopolitical YES outcomes are rarer than expected — adjust upward for NO" },
  Stocks: { yesBias: 0.02, description: "Stock price targets tend to be optimistic — slight downward adjustment" },
  Politics: { yesBias: -0.03, description: "Political prediction markets can be partisan-biased — moderate adjustment" },
  Sports: { yesBias: 0.00, description: "Sports markets are generally well-calibrated — minimal adjustment" },
  General: { yesBias: 0.00, description: "No category-specific bias detected" },
};

/**
 * Analyze text sentiment from question and description
 */
function analyzeTextSentiment(market: MarketForSentiment): SentimentSignal {
  const text = `${market.question} ${market.description}`.toLowerCase();

  let bullishScore = 0;
  let bearishScore = 0;
  let uncertaintyScore = 0;

  const foundBullish: string[] = [];
  const foundBearish: string[] = [];
  const foundUncertain: string[] = [];

  for (const [keyword, score] of Object.entries(BULLISH_KEYWORDS)) {
    if (text.includes(keyword)) {
      bullishScore += score;
      foundBullish.push(keyword);
    }
  }

  for (const [keyword, score] of Object.entries(BEARISH_KEYWORDS)) {
    if (text.includes(keyword)) {
      bearishScore += score;
      foundBearish.push(keyword);
    }
  }

  for (const [keyword, score] of Object.entries(UNCERTAINTY_KEYWORDS)) {
    if (text.includes(keyword)) {
      uncertaintyScore += score;
      foundUncertain.push(keyword);
    }
  }

  const netSentiment = bullishScore - bearishScore;
  const totalSignal = bullishScore + bearishScore + uncertaintyScore;

  // Adjust estimated probability based on sentiment
  const sentimentAdjustment = netSentiment * 0.5; // Scale down sentiment impact
  const estimatedProb = Math.max(0.05, Math.min(0.95, market.yesPrice + sentimentAdjustment));
  const edge = estimatedProb - market.yesPrice;

  let signal: SentimentSignal["signal"];
  let strength: number;

  if (Math.abs(netSentiment) < 0.05) {
    signal = "PASS";
    strength = 0.1;
  } else if (netSentiment > 0.15) {
    signal = "STRONG_BUY_YES";
    strength = Math.min(netSentiment * 2, 1);
  } else if (netSentiment > 0.05) {
    signal = "BUY_YES";
    strength = Math.min(netSentiment * 3, 0.7);
  } else if (netSentiment < -0.15) {
    signal = "STRONG_BUY_NO";
    strength = Math.min(Math.abs(netSentiment) * 2, 1);
  } else {
    signal = "BUY_NO";
    strength = Math.min(Math.abs(netSentiment) * 3, 0.7);
  }

  return {
    type: "text_sentiment",
    marketId: market.id,
    marketQuestion: market.question,
    signal,
    strength,
    estimatedProb,
    edgeScore: edge,
    reasoning: `Text sentiment analysis found ${foundBullish.length} bullish keywords (${foundBullish.slice(0, 3).join(", ") || "none"}), ${foundBearish.length} bearish keywords (${foundBearish.slice(0, 3).join(", ") || "none"}), and ${foundUncertain.length} uncertainty markers (${foundUncertain.slice(0, 3).join(", ") || "none"}). Net sentiment score: ${netSentiment > 0 ? "+" : ""}${netSentiment.toFixed(2)}, suggesting the market description is ${netSentiment > 0.05 ? "tilted toward a positive outcome" : netSentiment < -0.05 ? "tilted toward a negative outcome" : "relatively neutral"}. ${uncertaintyScore > 0.1 ? "High uncertainty language detected — predictions should be more conservative." : ""}`,
    metadata: {
      bullishScore,
      bearishScore,
      uncertaintyScore,
      netSentiment,
      foundBullish,
      foundBearish,
      foundUncertain,
    },
  };
}

/**
 * Apply category-specific base rate adjustments
 */
function applyCategoryBias(market: MarketForSentiment): SentimentSignal | null {
  const categoryConfig = CATEGORY_BASE_RATES[market.category] || CATEGORY_BASE_RATES.General;
  const bias = categoryConfig.yesBias;

  if (Math.abs(bias) < 0.01) return null;

  const adjustedProb = Math.max(0.05, Math.min(0.95, market.yesPrice - bias));
  const edge = adjustedProb - market.yesPrice;

  return {
    type: "category_bias",
    marketId: market.id,
    marketQuestion: market.question,
    signal: bias > 0 ? "BUY_NO" : "BUY_YES",
    strength: Math.min(Math.abs(bias) * 5, 0.5),
    estimatedProb: adjustedProb,
    edgeScore: edge,
    reasoning: `Category bias correction: ${market.category} markets have a documented ${bias > 0 ? "optimistic" : "pessimistic"} bias. ${categoryConfig.description}. Applying a ${Math.abs(bias) * 100 > 5 ? "significant" : "modest"} ${(Math.abs(bias) * 100).toFixed(1)}% correction to the market price to account for this systematic bias. This adjustment is based on historical prediction market performance by category.`,
    metadata: {
      category: market.category,
      bias,
      baseRate: categoryConfig.description,
    },
  };
}

/**
 * Detect contrarian opportunity (market heavily one-sided)
 */
function detectContrarian(market: MarketForSentiment): SentimentSignal | null {
  const extremeYes = market.yesPrice > 0.85;
  const extremeNo = market.yesPrice < 0.15;

  if (!extremeYes && !extremeNo) return null;

  // Extreme markets often overprice the obvious outcome
  const contrarianEdge = extremeYes
    ? -(market.yesPrice - 0.80) * 0.3
    : (0.20 - market.yesPrice) * 0.3;

  if (Math.abs(contrarianEdge) < 0.01) return null;

  return {
    type: "contrarian",
    marketId: market.id,
    marketQuestion: market.question,
    signal: extremeYes ? "BUY_NO" : "BUY_YES",
    strength: Math.min(Math.abs(contrarianEdge) * 5, 0.6),
    estimatedProb: market.yesPrice + contrarianEdge,
    edgeScore: contrarianEdge,
    reasoning: `Contrarian signal: Market is ${extremeYes ? "heavily favoring YES" : "heavily favoring NO"} at ${(market.yesPrice * 100).toFixed(0)}%, which creates a potential contrarian opportunity. Research shows that extreme predictions in prediction markets often overestimate the probability of the favored outcome. The crowd can be wrong when the outcome seems "obvious" — black swan events and surprise outcomes are more common than markets imply at extreme prices. This is a high-risk, high-reward position.`,
    metadata: {
      currentPrice: market.yesPrice,
      extremeType: extremeYes ? "overbought" : "oversold",
      contrarianEdge,
    },
  };
}

/**
 * Detect framing effects in question wording
 */
function detectFramingEffect(market: MarketForSentiment): SentimentSignal | null {
  const question = market.question.toLowerCase();

  // Questions framed as "Will X happen?" tend to overprice YES
  // Questions framed as "Will X fail/prevent?" tend to overprice NO
  const positiveFraming = question.startsWith("will") && !question.includes("fail") && !question.includes("prevent") && !question.includes("stop");
  const negativeFraming = question.includes("fail") || question.includes("prevent") || question.includes("stop") || question.includes("crash") || question.includes("collapse");

  if (!positiveFraming && !negativeFraming) return null;

  const framingBias = positiveFraming ? -0.02 : 0.02; // Small correction
  const adjustedProb = market.yesPrice + framingBias;

  return {
    type: "framing_effect",
    marketId: market.id,
    marketQuestion: market.question,
    signal: positiveFraming ? "BUY_NO" : "BUY_YES",
    strength: 0.2,
    estimatedProb: adjustedProb,
    edgeScore: framingBias,
    reasoning: `Framing effect detected: The question is ${positiveFraming ? "positively framed (\"Will X happen?\") which tends to inflate YES prices due to optimism bias" : "negatively framed, which tends to inflate NO prices due to loss aversion"}. Behavioral economics research shows that prediction market participants are systematically influenced by question framing. A small correction of ${Math.abs(framingBias * 100).toFixed(1)}% is applied to account for this cognitive bias.`,
    metadata: {
      framingType: positiveFraming ? "positive" : "negative",
      framingBias,
    },
  };
}

/**
 * Run all sentiment analysis strategies
 */
export function runSentimentAnalysis(
  markets: MarketForSentiment[]
): SentimentSignal[] {
  const signals: SentimentSignal[] = [];

  for (const market of markets) {
    const textSentiment = analyzeTextSentiment(market);
    if (textSentiment.signal !== "PASS" && textSentiment.strength > 0.15) {
      signals.push(textSentiment);
    }

    const categoryBias = applyCategoryBias(market);
    if (categoryBias) signals.push(categoryBias);

    const contrarian = detectContrarian(market);
    if (contrarian) signals.push(contrarian);

    const framing = detectFramingEffect(market);
    if (framing) signals.push(framing);
  }

  return signals;
}
