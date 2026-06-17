"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { MarketScanner } from "@/components/dashboard/market-scanner";
import { AnalysisPanel } from "@/components/dashboard/analysis-panel";
import { TradeSuggestions } from "@/components/dashboard/trade-suggestions";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { BotConfigPanel } from "@/components/dashboard/bot-config";
import { StrategiesPanel } from "@/components/strategies/strategies-panel";
import { BrainPanel } from "@/components/strategies/brain-panel";
import {
  BarChart3,
  Brain,
  DollarSign,
  Activity,
  Settings,
  GitBranch,
  Cpu,
} from "lucide-react";

interface MarketData {
  id: string;
  question: string;
  category: string;
  conditionId: string;
  slug: string;
  description: string;
  outcomePrices: string;
  volume: number;
  liquidity: number;
  endDate: string | null;
  active: boolean;
}

interface TradeData {
  id: string;
  marketId: string;
  side: string;
  outcome: string;
  amount: number;
  price: number;
  shares: number;
  status: string;
  createdAt: string;
  market: { question: string; category: string };
}

interface ActivityData {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
}

interface BotConfigData {
  bankroll: number;
  kellyFraction: number;
  maxPositionPct: number;
  maxCategoryPct: number;
  minEdge: number;
  autoTrade: boolean;
  scanInterval: number;
}

interface AnalysisData {
  estimatedProb: number;
  confidence: number;
  reasoning: string;
  keyFactors: string[];
  recommendation: string;
  edgeScore: number;
  riskAssessment: string;
}

interface KellyData {
  edge: number;
  fullKelly: number;
  adjustedKelly: number;
  suggestedStake: number;
  expectedReturn: number;
  riskLevel: string;
  recommendation: string;
}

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

interface BrainData {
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
}

export default function Home() {
  const queryClient = useQueryClient();

  const [analyzingMarketId, setAnalyzingMarketId] = useState<string | null>(null);
  const [analyzingMarketQuestion, setAnalyzingMarketQuestion] = useState("");
  const [analyzingMarketPrice, setAnalyzingMarketPrice] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [kelly, setKelly] = useState<KellyData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Queries
  const botStateQuery = useQuery({
    queryKey: ["botState"],
    queryFn: async () => {
      const res = await fetch("/api/bot");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const marketsQuery = useQuery({
    queryKey: ["markets"],
    queryFn: async () => {
      const res = await fetch("/api/markets");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      return data.markets as MarketData[];
    },
  });

  const tradesQuery = useQuery({
    queryKey: ["trades"],
    queryFn: async () => {
      const res = await fetch("/api/trade?status=all");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      return data.trades as TradeData[];
    },
  });

  const activitiesQuery = useQuery({
    queryKey: ["activities"],
    queryFn: async () => {
      const res = await fetch("/api/activity?limit=50");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      return data.activities as ActivityData[];
    },
  });

  const configQuery = useQuery({
    queryKey: ["config"],
    queryFn: async () => {
      const res = await fetch("/api/config");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      return data.config as BotConfigData;
    },
  });

  const strategiesQuery = useQuery({
    queryKey: ["strategies"],
    queryFn: async () => {
      const res = await fetch("/api/strategies");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      return data.signals as { statisticalArb: StrategySignal[]; oddsMomentum: StrategySignal[]; sentiment: StrategySignal[] };
    },
  });

  const brainQuery = useQuery({
    queryKey: ["brain"],
    queryFn: async () => {
      const res = await fetch("/api/brain");
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<BrainData>;
    },
  });

  // Mutations
  const scanMarketsMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/markets", { method: "POST" });
      if (!res.ok) throw new Error("Scan failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Scanned ${data.newMarkets + data.updatedMarkets} markets`);
      queryClient.invalidateQueries({ queryKey: ["markets"] });
      queryClient.invalidateQueries({ queryKey: ["botState"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["strategies"] });
      queryClient.invalidateQueries({ queryKey: ["brain"] });
    },
    onError: () => toast.error("Failed to scan markets"),
  });

  const analyzeMutation = useMutation({
    mutationFn: async (marketId: string) => {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketId }),
      });
      if (!res.ok) throw new Error("Analysis failed");
      return res.json();
    },
    onSuccess: (data) => {
      setAnalysis(data.analysis);
      setKelly(data.kelly);
      toast.success("Analysis complete!");
      queryClient.invalidateQueries({ queryKey: ["trades"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["botState"] });
      queryClient.invalidateQueries({ queryKey: ["brain"] });
    },
    onError: () => toast.error("Analysis failed - please try again"),
  });

  const tradeActionMutation = useMutation({
    mutationFn: async ({ tradeId, action }: { tradeId: string; action: "approve" | "reject" }) => {
      const res = await fetch("/api/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tradeId, action }),
      });
      if (!res.ok) throw new Error("Trade action failed");
      return res.json();
    },
    onSuccess: (data, variables) => {
      if (variables.action === "approve") {
        toast.success(data.success ? "Trade executed successfully!" : data.message || "Trade execution failed");
      } else {
        toast.info("Trade rejected");
      }
      queryClient.invalidateQueries({ queryKey: ["trades"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["botState"] });
    },
    onError: () => toast.error("Failed to process trade action"),
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (newConfig: Partial<BotConfigData>) => {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: newConfig }),
      });
      if (!res.ok) throw new Error("Save failed");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Configuration saved successfully");
      queryClient.invalidateQueries({ queryKey: ["config"] });
      queryClient.invalidateQueries({ queryKey: ["botState"] });
    },
    onError: () => toast.error("Failed to save configuration"),
  });

  const runStrategiesMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/strategies", { method: "GET" });
      if (!res.ok) throw new Error("Strategy scan failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Detected ${data.summary.totalSignals} signals across all strategies`);
      queryClient.invalidateQueries({ queryKey: ["strategies"] });
      queryClient.invalidateQueries({ queryKey: ["brain"] });
    },
    onError: () => toast.error("Failed to run strategy scan"),
  });

  const rebalanceMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rebalance" }),
      });
      if (!res.ok) throw new Error("Rebalance failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast.success("Brain weights rebalanced successfully");
      queryClient.invalidateQueries({ queryKey: ["brain"] });
    },
    onError: () => toast.error("Failed to rebalance brain"),
  });

  // Handlers
  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries();
    toast.success("Data refreshed");
  }, [queryClient]);

  const handleRunCycle = useCallback(() => {
    scanMarketsMutation.mutate();
  }, [scanMarketsMutation]);

  const handleAnalyze = useCallback((marketId: string) => {
    const market = marketsQuery.data?.find((m) => m.id === marketId);
    if (!market) return;
    setAnalyzingMarketId(marketId);
    setAnalyzingMarketQuestion(market.question);
    const prices = JSON.parse(market.outcomePrices) as number[];
    setAnalyzingMarketPrice(prices[0]);
    setIsAnalyzing(true);
    setAnalysis(null);
    setKelly(null);
    analyzeMutation.mutate(marketId, {
      onSettled: () => {
        setIsAnalyzing(false);
        setAnalyzingMarketId(null);
      },
    });
  }, [marketsQuery.data, analyzeMutation]);

  const handleApprove = useCallback((tradeId: string) => {
    tradeActionMutation.mutate({ tradeId, action: "approve" });
  }, [tradeActionMutation]);

  const handleReject = useCallback((tradeId: string) => {
    tradeActionMutation.mutate({ tradeId, action: "reject" });
  }, [tradeActionMutation]);

  const handleSaveConfig = useCallback((newConfig: Partial<BotConfigData>) => {
    saveConfigMutation.mutate(newConfig);
  }, [saveConfigMutation]);

  const handleRunStrategies = useCallback(() => {
    runStrategiesMutation.mutate();
  }, [runStrategiesMutation]);

  const handleRebalance = useCallback(() => {
    rebalanceMutation.mutate();
  }, [rebalanceMutation]);

  const isLoading = scanMarketsMutation.isPending || analyzeMutation.isPending || runStrategiesMutation.isPending;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <DashboardHeader
          botState={botStateQuery.data}
          onRunCycle={handleRunCycle}
          onRefresh={handleRefresh}
          isLoading={isLoading}
        />

        <Tabs defaultValue="scanner" className="w-full">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="scanner" className="text-xs sm:text-sm">
              <BarChart3 className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Markets</span>
            </TabsTrigger>
            <TabsTrigger value="analysis" className="text-xs sm:text-sm">
              <Brain className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Analysis</span>
            </TabsTrigger>
            <TabsTrigger value="strategies" className="text-xs sm:text-sm">
              <GitBranch className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Strategies</span>
            </TabsTrigger>
            <TabsTrigger value="brain" className="text-xs sm:text-sm">
              <Cpu className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Brain</span>
            </TabsTrigger>
            <TabsTrigger value="trades" className="text-xs sm:text-sm">
              <DollarSign className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Trades</span>
            </TabsTrigger>
            <TabsTrigger value="activity" className="text-xs sm:text-sm">
              <Activity className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Activity</span>
            </TabsTrigger>
            <TabsTrigger value="config" className="text-xs sm:text-sm">
              <Settings className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Config</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scanner" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <MarketScanner markets={marketsQuery.data || []} onAnalyze={handleAnalyze} analyzingId={analyzingMarketId} />
              </div>
              <div className="lg:col-span-2">
                <AnalysisPanel analysis={analysis} kelly={kelly} marketQuestion={analyzingMarketQuestion} marketPrice={analyzingMarketPrice} isLoading={isAnalyzing} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="analysis" className="mt-4">
            <AnalysisPanel analysis={analysis} kelly={kelly} marketQuestion={analyzingMarketQuestion} marketPrice={analyzingMarketPrice} isLoading={isAnalyzing} />
          </TabsContent>

          <TabsContent value="strategies" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <StrategiesPanel signals={strategiesQuery.data || null} isLoading={runStrategiesMutation.isPending} />
              </div>
              <div className="lg:col-span-2">
                <BrainPanel brainData={brainQuery.data || null} onRebalance={handleRebalance} isLoading={brainQuery.isLoading} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="brain" className="mt-4">
            <BrainPanel brainData={brainQuery.data || null} onRebalance={handleRebalance} isLoading={brainQuery.isLoading} />
          </TabsContent>

          <TabsContent value="trades" className="mt-4">
            <TradeSuggestions trades={tradesQuery.data || []} onApprove={handleApprove} onReject={handleReject} isLoading={tradeActionMutation.isPending} />
          </TabsContent>

          <TabsContent value="activity" className="mt-4">
            <ActivityFeed activities={activitiesQuery.data || []} />
          </TabsContent>

          <TabsContent value="config" className="mt-4">
            <BotConfigPanel config={configQuery.data || null} onSave={handleSaveConfig} isLoading={saveConfigMutation.isPending} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
