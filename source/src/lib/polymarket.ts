/**
 * Polymarket API Service Layer
 * 
 * In production, this would connect to the real Polymarket CLOB API.
 * For demo purposes, we use realistic mock data that simulates
 * live market conditions.
 */

export interface PolymarketMarket {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  description: string;
  endDate: string | null;
  active: boolean;
  closed: boolean;
  category: string;
  outcomes: string[];
  outcomePrices: number[];
  volume: number;
  liquidity: number;
}

// Realistic mock markets simulating Polymarket's active prediction markets
const MOCK_MARKETS: PolymarketMarket[] = [
  {
    id: "mkt-001",
    question: "Will Bitcoin reach $150,000 by end of 2026?",
    conditionId: "0xabc123",
    slug: "will-bitcoin-reach-150k-2026",
    description: "This market resolves to YES if Bitcoin (BTC) reaches or exceeds $150,000 USD on any major exchange before December 31, 2026 11:59 PM ET. The resolution source will be CoinGecko.",
    endDate: "2026-12-31T23:59:00Z",
    active: true,
    closed: false,
    category: "Crypto",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.42, 0.58],
    volume: 2450000,
    liquidity: 890000,
  },
  {
    id: "mkt-002",
    question: "Will the Fed cut interest rates in July 2026?",
    conditionId: "0xdef456",
    slug: "fed-rate-cut-july-2026",
    description: "This market resolves to YES if the Federal Reserve announces a reduction in the federal funds rate at the July 2026 FOMC meeting. Resolution based on the official FOMC statement.",
    endDate: "2026-07-31T23:59:00Z",
    active: true,
    closed: false,
    category: "Economics",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.31, 0.69],
    volume: 1820000,
    liquidity: 650000,
  },
  {
    id: "mkt-003",
    question: "Will Apple announce AR glasses at WWDC 2026?",
    conditionId: "0xghi789",
    slug: "apple-ar-glasses-wwdc-2026",
    description: "This market resolves to YES if Apple Inc. officially announces consumer AR glasses at WWDC 2026. The product must be explicitly named and demonstrated during the keynote.",
    endDate: "2026-06-30T23:59:00Z",
    active: true,
    closed: false,
    category: "Tech",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.23, 0.77],
    volume: 890000,
    liquidity: 340000,
  },
  {
    id: "mkt-004",
    question: "Will the S&P 500 close above 6500 on June 30, 2026?",
    conditionId: "0xjkl012",
    slug: "sp500-above-6500-june-2026",
    description: "This market resolves to YES if the S&P 500 index closes at or above 6,500 on June 30, 2026. Resolution based on the official closing price from Bloomberg.",
    endDate: "2026-06-30T20:00:00Z",
    active: true,
    closed: false,
    category: "Economics",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.55, 0.45],
    volume: 3200000,
    liquidity: 1100000,
  },
  {
    id: "mkt-005",
    question: "Will OpenAI release GPT-5 before September 2026?",
    conditionId: "0xmno345",
    slug: "openai-gpt5-september-2026",
    description: "This market resolves to YES if OpenAI publicly releases GPT-5 (or a model explicitly branded as GPT-5) for general availability before September 1, 2026.",
    endDate: "2026-08-31T23:59:00Z",
    active: true,
    closed: false,
    category: "AI",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.67, 0.33],
    volume: 4100000,
    liquidity: 1500000,
  },
  {
    id: "mkt-006",
    question: "Will Tesla stock exceed $400 by end of Q3 2026?",
    conditionId: "0xpqr678",
    slug: "tesla-stock-400-q3-2026",
    description: "This market resolves to YES if Tesla (TSLA) stock price exceeds $400 at market close on any trading day before October 1, 2026.",
    endDate: "2026-09-30T20:00:00Z",
    active: true,
    closed: false,
    category: "Stocks",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.38, 0.62],
    volume: 1650000,
    liquidity: 580000,
  },
  {
    id: "mkt-007",
    question: "Will there be a ceasefire in Ukraine before August 2026?",
    conditionId: "0xstu901",
    slug: "ukraine-ceasefire-august-2026",
    description: "This market resolves to YES if a formal ceasefire agreement between Russia and Ukraine is signed and announced before August 1, 2026.",
    endDate: "2026-07-31T23:59:00Z",
    active: true,
    closed: false,
    category: "Geopolitics",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.18, 0.82],
    volume: 2800000,
    liquidity: 950000,
  },
  {
    id: "mkt-008",
    question: "Will Ethereum exceed $5,000 by end of 2026?",
    conditionId: "0xvwx234",
    slug: "ethereum-5000-2026",
    description: "This market resolves to YES if Ethereum (ETH) reaches or exceeds $5,000 USD on any major exchange before December 31, 2026 11:59 PM ET.",
    endDate: "2026-12-31T23:59:00Z",
    active: true,
    closed: false,
    category: "Crypto",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.51, 0.49],
    volume: 1950000,
    liquidity: 720000,
  },
  {
    id: "mkt-009",
    question: "Will AI cause a major tech company layoff (>10,000) in 2026?",
    conditionId: "0xyzab567",
    slug: "ai-tech-layoffs-2026",
    description: "This market resolves to YES if any single major tech company (FAANG+) announces layoffs of 10,000+ employees specifically citing AI automation as a primary reason before December 31, 2026.",
    endDate: "2026-12-31T23:59:00Z",
    active: true,
    closed: false,
    category: "AI",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.29, 0.71],
    volume: 760000,
    liquidity: 280000,
  },
  {
    id: "mkt-010",
    question: "Will the US GDP growth exceed 3% in Q2 2026?",
    conditionId: "0xcde890",
    slug: "us-gdp-growth-q2-2026",
    description: "This market resolves to YES if the US real GDP growth rate for Q2 2026 (advance estimate) exceeds 3.0% annualized, as reported by the Bureau of Economic Analysis.",
    endDate: "2026-07-31T23:59:00Z",
    active: true,
    closed: false,
    category: "Economics",
    outcomes: ["Yes", "No"],
    outcomePrices: [0.44, 0.56],
    volume: 1200000,
    liquidity: 420000,
  },
];

// Simulate price fluctuations
function addNoise(prices: number[], magnitude: number = 0.03): number[] {
  return prices.map((p) => {
    const noise = (Math.random() - 0.5) * 2 * magnitude;
    return Math.max(0.01, Math.min(0.99, p + noise));
  });
}

/**
 * Fetch available markets from Polymarket
 * In production, this calls the real Polymarket CLOB API
 */
export async function fetchMarkets(): Promise<PolymarketMarket[]> {
  // Simulate slight price changes on each fetch
  return MOCK_MARKETS.map((m) => ({
    ...m,
    outcomePrices: addNoise(m.outcomePrices),
    volume: m.volume + Math.floor(Math.random() * 50000),
  }));
}

/**
 * Fetch a single market by condition ID
 */
export async function fetchMarket(conditionId: string): Promise<PolymarketMarket | null> {
  const markets = await fetchMarkets();
  return markets.find((m) => m.conditionId === conditionId) || null;
}

/**
 * Place an order on Polymarket
 * In production, this would sign and submit a CLOB order
 */
export async function placeOrder(params: {
  conditionId: string;
  outcome: "Yes" | "No";
  side: "BUY" | "SELL";
  amount: number;
  price: number;
}): Promise<{ success: boolean; orderId: string; message: string }> {
  // Simulate order placement
  const success = Math.random() > 0.05; // 95% success rate
  if (success) {
    return {
      success: true,
      orderId: `order-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      message: `Order placed: ${params.side} ${params.outcome} @ $${params.price.toFixed(2)} for $${params.amount.toFixed(2)}`,
    };
  }
  return {
    success: false,
    orderId: "",
    message: "Order failed: Insufficient liquidity at specified price",
  };
}

/**
 * Get market categories
 */
export function getCategories(): string[] {
  return ["All", "Crypto", "Economics", "Tech", "AI", "Stocks", "Geopolitics", "Sports", "Politics"];
}
