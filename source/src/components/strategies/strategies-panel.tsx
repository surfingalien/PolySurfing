"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GitBranch,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  MessageSquare,
  ArrowUpCircle,
  ArrowDownCircle,
  MinusCircle,
} from "lucide-react";

interface StrategySignal {
  type: string;
  marketId: string;
  marketQuestion: string;
  signal: string;
  strength: number;
  estimatedProb: number;
  edgeScore: number;
  reasoning: string;
  metadata: Record<string, unknown>;
}

interface StrategiesPanelProps {
  signals: {
    statisticalArb: StrategySignal[];
    oddsMomentum: StrategySignal[];
    sentiment: StrategySignal[];
  } | null;
  isLoading: boolean;
}

const STRATEGY_ICONS: Record<string, React.ElementType> = {
  internal_arb: BarChart3,
  cross_market_arb: GitBranch,
  mean_reversion: TrendingDown,
  momentum: TrendingUp,
  reversal: TrendingDown,
  velocity: Activity,
  volume_divergence: Activity,
  text_sentiment: MessageSquare,
  category_bias: BarChart3,
  contrarian: TrendingDown,
  framing_effect: MessageSquare,
};

const SIGNAL_STYLES: Record<string, string> = {
  BUY_YES: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  STRONG_BUY_YES: "bg-emerald-200 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
  BUY_NO: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  STRONG_BUY_NO: "bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-200",
  PASS: "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-300",
};

function SignalIcon({ signal }: { signal: string }) {
  if (signal.includes("YES")) return <ArrowUpCircle className="h-3.5 w-3.5 text-emerald-500" />;
  if (signal.includes("NO")) return <ArrowDownCircle className="h-3.5 w-3.5 text-red-500" />;
  return <MinusCircle className="h-3.5 w-3.5 text-gray-400" />;
}

function SignalCard({ signal }: { signal: StrategySignal }) {
  const Icon = STRATEGY_ICONS[signal.type] || Activity;
  const strengthPct = Math.round(signal.strength * 100);

  return (
    <div className="p-3 rounded-lg border hover:bg-accent/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <Icon className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${SIGNAL_STYLES[signal.signal] || ""}`}>
                <SignalIcon signal={signal.signal} />
                {signal.signal.replace(/_/g, " ")}
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                {signal.type.replace(/_/g, " ")}
              </span>
            </div>
            <p className="text-xs font-medium line-clamp-2">{signal.marketQuestion}</p>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-[10px] text-muted-foreground">
                Est: {(signal.estimatedProb * 100).toFixed(1)}%
              </span>
              <span className={`text-[10px] font-medium ${signal.edgeScore > 0 ? "text-emerald-600" : "text-red-500"}`}>
                Edge: {signal.edgeScore > 0 ? "+" : ""}{(signal.edgeScore * 100).toFixed(1)}%
              </span>
              <span className="text-[10px] text-muted-foreground">
                Strength: {strengthPct}%
              </span>
            </div>
            {/* Strength bar */}
            <div className="mt-1.5 h-1 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${strengthPct}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground line-clamp-2 mt-1.5 leading-relaxed">
              {signal.reasoning.slice(0, 200)}{signal.reasoning.length > 200 ? "..." : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StrategiesPanel({ signals, isLoading }: StrategiesPanelProps) {
  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <GitBranch className="h-5 w-5 animate-pulse" />
            Strategy Signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!signals) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Strategy Signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <GitBranch className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              Run a strategy scan to detect arbitrage, momentum, and sentiment signals
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { statisticalArb, oddsMomentum, sentiment } = signals;
  const total = statisticalArb.length + oddsMomentum.length + sentiment.length;

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Strategy Signals
          </CardTitle>
          <Badge variant="secondary" className="text-xs">{total} signals</Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <Tabs defaultValue="statarb">
          <TabsList className="grid w-full grid-cols-3 mb-3">
            <TabsTrigger value="statarb" className="text-xs">
              Stat Arb ({statisticalArb.length})
            </TabsTrigger>
            <TabsTrigger value="odds" className="text-xs">
              Odds ({oddsMomentum.length})
            </TabsTrigger>
            <TabsTrigger value="sentiment" className="text-xs">
              Sentiment ({sentiment.length})
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[450px]">
            <TabsContent value="statarb" className="mt-0">
              <div className="space-y-2">
                {statisticalArb.length > 0 ? (
                  statisticalArb.map((s, i) => <SignalCard key={i} signal={s} />)
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No statistical arbitrage signals detected. Markets appear efficiently priced.
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="odds" className="mt-0">
              <div className="space-y-2">
                {oddsMomentum.length > 0 ? (
                  oddsMomentum.map((s, i) => <SignalCard key={i} signal={s} />)
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No odds movement signals detected. Markets are stable.
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="sentiment" className="mt-0">
              <div className="space-y-2">
                {sentiment.length > 0 ? (
                  sentiment.map((s, i) => <SignalCard key={i} signal={s} />)
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No sentiment signals detected.
                  </p>
                )}
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </CardContent>
    </Card>
  );
}
