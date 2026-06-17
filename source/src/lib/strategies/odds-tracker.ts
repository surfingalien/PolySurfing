/**
 * Odds Movement Tracker & Momentum Detection
 * 
 * Tracks price changes over time and detects:
 * 1. Momentum: Sustained directional price movement
 * 2. Reversals: Sudden change in price direction
 * 3. Velocity: Rate of price change acceleration
 * 4. Volume-Price Divergence: Price moves without volume support (weak signal)
 */

export interface OddsMomentumSignal {
  type: "momentum" | "reversal" | "velocity" | "volume_divergence";
  marketId: string;
  marketQuestion: string;
  signal: "BUY_YES" | "BUY_NO" | "PASS" | "STRONG_BUY_YES" | "STRONG_BUY_NO";
  strength: number; // 0-1
  estimatedProb: number;
  edgeScore: number;
  reasoning: string;
  metadata: Record<string, unknown>;
}

export interface PricePoint {
  yesPrice: number;
  noPrice: number;
  volume: number;
  liquidity: number;
  createdAt: string;
}

export interface MarketWithHistory {
  id: string;
  question: string;
  category: string;
  currentYesPrice: number;
  currentNoPrice: number;
  currentVolume: number;
  currentLiquidity: number;
  priceHistory: PricePoint[];
}

/**
 * Calculate simple moving average of yes prices
 */
function sma(prices: number[], period: number): number {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  const slice = prices.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

/**
 * Calculate rate of change (momentum)
 */
function rateOfChange(prices: number[], period: number): number {
  if (prices.length < period + 1) return 0;
  const current = prices[prices.length - 1];
  const past = prices[prices.length - 1 - period];
  if (past === 0) return 0;
  return (current - past) / past;
}

/**
 * Detect momentum in price movement
 */
function detectMomentum(market: MarketWithHistory): OddsMomentumSignal | null {
  const { priceHistory } = market;
  if (priceHistory.length < 5) return null;

  const yesPrices = priceHistory.map((p) => p.yesPrice);
  const shortSMA = sma(yesPrices, 3);
  const longSMA = sma(yesPrices, Math.min(10, yesPrices.length));
  const roc = rateOfChange(yesPrices, Math.min(3, yesPrices.length - 1));

  // Momentum: short SMA crossing above/below long SMA
  const smaDiff = shortSMA - longSMA;
  const smaDiffPct = longSMA !== 0 ? smaDiff / longSMA : 0;

  if (Math.abs(smaDiffPct) > 0.05 && Math.abs(roc) > 0.03) {
    const bullish = smaDiff > 0;
    const edge = Math.abs(smaDiffPct) * 0.5;

    return {
      type: "momentum",
      marketId: market.id,
      marketQuestion: market.question,
      signal: bullish ? "BUY_YES" : "BUY_NO",
      strength: Math.min(Math.abs(smaDiffPct) * 5, 1),
      estimatedProb: bullish
        ? market.currentYesPrice + edge
        : market.currentYesPrice - edge,
      edgeScore: bullish ? edge : -edge,
      reasoning: `Momentum detected: The 3-period SMA (${(shortSMA * 100).toFixed(1)}%) has ${bullish ? "crossed above" : "fallen below"} the longer-term average (${(longSMA * 100).toFixed(1)}%), indicating ${bullish ? "bullish" : "bearish"} momentum. The rate of change over recent periods is ${(roc * 100).toFixed(1)}%, confirming the directional trend. Momentum strategies work best when backed by volume and can persist for several periods before reversing.`,
      metadata: {
        shortSMA,
        longSMA,
        roc,
        smaDiff,
        smaDiffPct,
        trendDirection: bullish ? "up" : "down",
      },
    };
  }

  return null;
}

/**
 * Detect potential reversals (overextended moves)
 */
function detectReversal(market: MarketWithHistory): OddsMomentumSignal | null {
  const { priceHistory } = market;
  if (priceHistory.length < 8) return null;

  const yesPrices = priceHistory.map((p) => p.yesPrice);
  const recentPrices = yesPrices.slice(-5);
  const olderPrices = yesPrices.slice(-10, -5);

  const recentAvg = recentPrices.reduce((a, b) => a + b, 0) / recentPrices.length;
  const olderAvg = olderPrices.length > 0
    ? olderPrices.reduce((a, b) => a + b, 0) / olderPrices.length
    : recentAvg;

  const trend = recentAvg - olderAvg;
  const trendPct = olderAvg !== 0 ? trend / olderAvg : 0;

  // Check for overextension (price moved too far too fast)
  const currentPrice = market.currentYesPrice;
  const isOverextendedUp = trendPct > 0.15 && currentPrice > 0.75;
  const isOverextendedDown = trendPct < -0.15 && currentPrice < 0.25;

  if (isOverextendedUp || isOverextendedDown) {
    const edge = Math.abs(trendPct) * 0.3;

    return {
      type: "reversal",
      marketId: market.id,
      marketQuestion: market.question,
      signal: isOverextendedUp ? "BUY_NO" : "BUY_YES",
      strength: Math.min(Math.abs(trendPct) * 3, 1),
      estimatedProb: isOverextendedUp
        ? currentPrice - edge
        : currentPrice + edge,
      edgeScore: isOverextendedUp ? -edge : edge,
      reasoning: `Potential reversal detected: YES price has moved ${(Math.abs(trendPct) * 100).toFixed(1)}% ${trend > 0 ? "up" : "down"} over recent periods, reaching ${isOverextendedUp ? "high" : "low"} levels at ${(currentPrice * 100).toFixed(1)}%. Historically, such overextended moves in prediction markets tend to retrace as new information or profit-taking corrects the extreme positioning. This is a contrarian signal — trade against the recent trend.`,
      metadata: {
        recentAvg,
        olderAvg,
        trend,
        trendPct,
        currentPrice,
        overextensionType: isOverextendedUp ? "overbought" : "oversold",
      },
    };
  }

  return null;
}

/**
 * Detect volume-price divergence
 */
function detectVolumeDivergence(market: MarketWithHistory): OddsMomentumSignal | null {
  const { priceHistory } = market;
  if (priceHistory.length < 5) return null;

  const recentHistory = priceHistory.slice(-5);
  const yesPrices = recentHistory.map((p) => p.yesPrice);
  const volumes = recentHistory.map((p) => p.volume);

  const priceTrend = yesPrices[yesPrices.length - 1] - yesPrices[0];
  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
  const recentVolume = volumes[volumes.length - 1];
  const volumeRatio = recentVolume / (avgVolume || 1);

  // Price moving but volume declining = weak move
  const priceMoving = Math.abs(priceTrend) > 0.02;
  const volumeDeclining = volumeRatio < 0.7;

  if (priceMoving && volumeDeclining) {
    const direction = priceTrend > 0 ? "up" : "down";

    return {
      type: "volume_divergence",
      marketId: market.id,
      marketQuestion: market.question,
      signal: priceTrend > 0 ? "BUY_NO" : "BUY_YES",
      strength: Math.min((1 - volumeRatio) * 2, 1),
      estimatedProb: market.currentYesPrice,
      edgeScore: 0,
      reasoning: `Volume-price divergence detected: YES price is moving ${direction} (${(Math.abs(priceTrend) * 100).toFixed(1)}% change) but volume is declining (current volume is ${((volumeRatio) * 100).toFixed(0)}% of average). This suggests the price move lacks conviction and may reverse. In prediction markets, volume-supported moves are more likely to persist than moves on declining volume. This is a cautionary signal against following the current trend.`,
      metadata: {
        priceTrend,
        volumeRatio,
        avgVolume,
        recentVolume,
        divergenceDirection: direction,
      },
    };
  }

  return null;
}

/**
 * Run all odds movement analysis
 */
export function runOddsAnalysis(
  markets: MarketWithHistory[]
): OddsMomentumSignal[] {
  const signals: OddsMomentumSignal[] = [];

  for (const market of markets) {
    const momentum = detectMomentum(market);
    if (momentum) signals.push(momentum);

    const reversal = detectReversal(market);
    if (reversal) signals.push(reversal);

    const volDiv = detectVolumeDivergence(market);
    if (volDiv) signals.push(volDiv);
  }

  return signals;
}

/**
 * Calculate velocity (rate of price change acceleration)
 */
export function calculateVelocity(priceHistory: PricePoint[]): {
  velocity: number;
  acceleration: number;
  direction: "up" | "down" | "flat";
} {
  if (priceHistory.length < 3) {
    return { velocity: 0, acceleration: 0, direction: "flat" };
  }

  const yesPrices = priceHistory.map((p) => p.yesPrice);
  const velocities: number[] = [];

  for (let i = 1; i < yesPrices.length; i++) {
    velocities.push(yesPrices[i] - yesPrices[i - 1]);
  }

  const currentVelocity = velocities[velocities.length - 1];
  const previousVelocity = velocities.length > 1 ? velocities[velocities.length - 2] : 0;
  const acceleration = currentVelocity - previousVelocity;

  return {
    velocity: currentVelocity,
    acceleration,
    direction: currentVelocity > 0.005 ? "up" : currentVelocity < -0.005 ? "down" : "flat",
  };
}
