# Polymarket Prediction Market Bot

AI-powered prediction market analysis and trading bot with multi-strategy engine and self-improving analysis brain.

## Quick Start

```bash
# 1. Install dependencies
bun install

# 2. Set up database
bun run db:push

# 3. Start development server
bun run dev

# 4. Open http://localhost:3000
```

## Architecture

```
├── prisma/schema.prisma              # Database schema (SQLite)
├── src/
│   ├── lib/
│   │   ├── polymarket.ts             # Market data service (mock/real API)
│   │   ├── kelly.ts                  # Kelly Criterion position sizing
│   │   ├── analysis-engine.ts        # LLM analysis engine (z-ai-web-dev-sdk)
│   │   ├── bot-engine.ts             # Main orchestration layer
│   │   ├── db.ts                     # Prisma client singleton
│   │   ├── utils.ts                  # Utility functions
│   │   ├── brain/
│   │   │   └── analysis-brain.ts     # Self-improving ensemble brain
│   │   └── strategies/
│   │       ├── index.ts              # Strategy re-exports
│   │       ├── statistical-arb.ts    # Statistical arbitrage
│   │       ├── odds-tracker.ts       # Odds movement & momentum
│   │       └── sentiment.ts          # Sentiment analysis
│   ├── app/
│   │   ├── page.tsx                  # Main dashboard (7 tabs)
│   │   ├── layout.tsx                # Root layout
│   │   ├── providers.tsx             # QueryClientProvider
│   │   ├── globals.css               # Global styles
│   │   └── api/
│   │       ├── markets/route.ts      # Market scanning & listing
│   │       ├── analyze/route.ts      # AI analysis endpoint
│   │       ├── strategies/route.ts   # Multi-strategy signals
│   │       ├── brain/route.ts        # Brain performance & rebalancing
│   │       ├── trade/route.ts        # Trade approval/rejection
│   │       ├── config/route.ts       # Bot configuration
│   │       ├── activity/route.ts     # Activity log
│   │       └── bot/route.ts          # Bot state & full cycle
│   └── components/
│       ├── dashboard/
│       │   ├── dashboard-header.tsx   # Status bar & controls
│       │   ├── market-scanner.tsx     # Market list with filters
│       │   ├── analysis-panel.tsx     # AI analysis display
│       │   ├── trade-suggestions.tsx  # Trade approve/reject
│       │   ├── activity-feed.tsx      # Activity log feed
│       │   └── bot-config.tsx         # Configuration panel
│       ├── strategies/
│       │   ├── strategies-panel.tsx   # Multi-strategy signals
│       │   └── brain-panel.tsx        # Brain performance panel
│       └── ui/                        # shadcn/ui components
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
└── .env                              # Environment variables
```

## Strategies

### 1. Statistical Arbitrage
- **Internal arb**: Detects when YES + NO prices don't sum to ~1.00
- **Cross-market arb**: Finds inconsistent probabilities between related markets
- **Mean reversion**: Prices deviating significantly from historical averages

### 2. Odds Movement Tracker
- **Momentum**: SMA crossover signals (short vs long-term moving averages)
- **Reversals**: Overextended price moves likely to retrace
- **Volume divergence**: Price moves without volume support (weak signal)

### 3. Sentiment Analysis
- **Keyword sentiment**: Bullish/bearish language detection in market descriptions
- **Category bias corrections**: Known systematic biases per category
- **Contrarian signals**: Opportunities at extreme prices (>85% or <15%)
- **Framing effects**: How question wording biases predictions

## Self-Improving Brain

The Brain combines all strategy signals using learned weights:
- Starts with equal 25% weights across all strategies
- Tracks Brier scores (prediction accuracy metric, lower = better)
- Automatically adjusts weights based on historical performance
- Detects performance trends (improving/stable/declining)
- Gets smarter as more predictions are resolved

## Kelly Criterion

Position sizing uses fractional Kelly (default 25% / quarter Kelly):
- Full Kelly can be aggressive and lead to large drawdowns
- Quarter Kelly provides 92% of optimal growth with much lower variance
- Position limits: max 10% per position, 25% per category

## Dashboard Tabs

1. **Markets** — Scan and browse prediction markets with search/filter
2. **Analysis** — AI-powered probability estimation with Kelly sizing
3. **Strategies** — Multi-strategy signal detection (Stat Arb / Odds / Sentiment)
4. **Brain** — Self-improving ensemble weights and performance tracking
5. **Trades** — Semi-auto trade suggestions with approve/reject flow
6. **Activity** — Real-time activity feed with timestamps
7. **Config** — Bankroll, Kelly fraction, position limits, scan intervals

## Production Setup

To connect to real Polymarket:

1. Replace mock data in `src/lib/polymarket.ts` with real CLOB API calls
2. Add your Polymarket API key and wallet private key to `.env`
3. Set `autoTrade: true` in config for fully automatic trading
4. Add web search integration for real-time news in the analysis engine

## Tech Stack

- Next.js 16 with App Router
- TypeScript 5
- Prisma ORM with SQLite
- TanStack React Query
- shadcn/ui + Tailwind CSS 4
- z-ai-web-dev-sdk for LLM analysis
- Recharts for data visualization
