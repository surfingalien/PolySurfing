"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Brain,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  Target,
  BarChart3,
  Zap,
} from "lucide-react";

interface StrategyPerf {
  name: string;
  weight: number;
  totalPredictions: number;
  correctPredictions: number;
  accuracy: number;
  avgBrierScore: number;
  recentAccuracy: number;
  performanceTrend: string;
}

interface BrainPanelProps {
  brainData: {
    strategies: StrategyPerf[];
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
  } | null;
  onRebalance: () => void;
  isLoading: boolean;
}

const TREND_ICONS: Record<string, React.ElementType> = {
  improving: TrendingUp,
  stable: Minus,
  declining: TrendingDown,
};

const TREND_COLORS: Record<string, string> = {
  improving: "text-emerald-500",
  stable: "text-amber-500",
  declining: "text-red-500",
};

const STRATEGY_LABELS: Record<string, string> = {
  statistical_arb: "Statistical Arb",
  odds_momentum: "Odds Momentum",
  sentiment: "Sentiment",
  llm: "LLM Analysis",
  ensemble: "Ensemble (Brain)",
};

function brierToQuality(brier: number): { label: string; color: string } {
  if (brier < 0.1) return { label: "Excellent", color: "text-emerald-600" };
  if (brier < 0.2) return { label: "Good", color: "text-emerald-500" };
  if (brier < 0.3) return { label: "Fair", color: "text-amber-500" };
  return { label: "Poor", color: "text-red-500" };
}

export function BrainPanel({ brainData, onRebalance, isLoading }: BrainPanelProps) {
  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5 animate-pulse" />
            Analysis Brain
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!brainData) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Analysis Brain
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Brain className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              The Analysis Brain learns which strategies perform best over time.
              Run some analyses to start building the brain.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { strategies, overall, recentPredictions } = brainData;

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Analysis Brain
          </CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onRebalance}>
            <RefreshCw className="h-3 w-3 mr-1" />
            Rebalance
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {/* Overall Health */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-lg bg-muted/50 text-center">
            <Target className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className="text-lg font-bold">{overall.totalPredictions}</p>
            <p className="text-[10px] text-muted-foreground">Predictions</p>
          </div>
          <div className="p-2.5 rounded-lg bg-muted/50 text-center">
            <BarChart3 className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className="text-lg font-bold">{overall.avgBrierScore.toFixed(3)}</p>
            <p className="text-[10px] text-muted-foreground">Brier Score</p>
          </div>
          <div className="p-2.5 rounded-lg bg-muted/50 text-center">
            <Zap className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className={`text-sm font-bold ${brierToQuality(overall.avgBrierScore).color}`}>
              {overall.calibrationStatus}
            </p>
            <p className="text-[10px] text-muted-foreground">Calibration</p>
          </div>
        </div>

        {/* Strategy Performance Table */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-muted-foreground">Strategy Weights & Performance</h4>
          {strategies.map((strategy) => {
            const TrendIcon = TREND_ICONS[strategy.performanceTrend] || Minus;
            const trendColor = TREND_COLORS[strategy.performanceTrend] || "text-gray-500";
            const brierQuality = brierToQuality(strategy.avgBrierScore);
            const weightPct = Math.round(strategy.weight * 100);
            const label = STRATEGY_LABELS[strategy.name] || strategy.name;

            return (
              <div key={strategy.name} className="p-2.5 rounded-lg border">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{label}</span>
                    <TrendIcon className={`h-3.5 w-3.5 ${trendColor}`} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[9px] px-1 py-0">
                      {weightPct}% weight
                    </Badge>
                    <span className={`text-[10px] font-medium ${brierQuality.color}`}>
                      Brier: {strategy.avgBrierScore.toFixed(3)}
                    </span>
                  </div>
                </div>
                <Progress value={weightPct} className="h-1.5 mb-1.5" />
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                  <span>{strategy.totalPredictions} preds</span>
                  <span>{strategy.accuracy.toFixed(1)}% accuracy</span>
                  <span>Recent: {strategy.recentAccuracy.toFixed(1)}%</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* How the Brain works */}
        <div className="p-3 rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30">
          <h4 className="text-xs font-semibold text-violet-800 dark:text-violet-200 mb-1">
            How the Brain Learns
          </h4>
          <p className="text-[10px] text-violet-700 dark:text-violet-300 leading-relaxed">
            The Brain tracks each strategy&apos;s Brier score (prediction accuracy) and automatically adjusts ensemble weights.
            Better-performing strategies get higher weights, while underperformers are deprioritized.
            Weights are rebalanced continuously as predictions are resolved.
            The brain improves over time as more data accumulates.
          </p>
        </div>

        {/* Recent Predictions */}
        {recentPredictions.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase text-muted-foreground">Recent Predictions</h4>
            <ScrollArea className="h-[150px]">
              <div className="space-y-1">
                {recentPredictions.slice(0, 15).map((pred) => (
                  <div key={pred.id} className="flex items-center justify-between py-1 px-2 rounded text-[10px] hover:bg-accent/30">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[8px] px-1 py-0">
                        {STRATEGY_LABELS[pred.strategy] || pred.strategy}
                      </Badge>
                      <span className="text-muted-foreground">
                        {(pred.predictedProb * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {pred.resolved ? (
                        <span className={pred.brierScore !== null && pred.brierScore < 0.2 ? "text-emerald-600" : "text-amber-600"}>
                          Brier: {pred.brierScore?.toFixed(3)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Pending</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
