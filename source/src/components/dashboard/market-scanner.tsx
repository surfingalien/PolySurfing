"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, BarChart3, Brain, TrendingUp } from "lucide-react";

interface Market {
  id: string;
  question: string;
  category: string;
  outcomePrices: string;
  volume: number;
  liquidity: number;
  endDate: string | null;
  active: boolean;
}

interface MarketScannerProps {
  markets: Market[];
  onAnalyze: (marketId: string) => void;
  analyzingId: string | null;
}

const CATEGORY_COLORS: Record<string, string> = {
  Crypto: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
  Economics: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  Tech: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
  AI: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  Stocks: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  Geopolitics: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  Sports: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  Politics: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  General: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300",
};

export function MarketScanner({ markets, onAnalyze, analyzingId }: MarketScannerProps) {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");

  const filteredMarkets = markets.filter((m) => {
    const matchesCategory = category === "All" || m.category === category;
    const matchesSearch = m.question.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const categories = ["All", ...Array.from(new Set(markets.map((m) => m.category)))];

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Market Scanner
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {filteredMarkets.length} markets
          </Badge>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mt-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search markets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full sm:w-[140px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[500px]">
          <div className="space-y-2">
            {filteredMarkets.map((market) => {
              const prices = JSON.parse(market.outcomePrices) as number[];
              const yesPrice = prices[0];
              const isAnalyzing = analyzingId === market.id;

              return (
                <div
                  key={market.id}
                  className="p-3 rounded-lg border hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-snug line-clamp-2">
                        {market.question}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <Badge
                          variant="secondary"
                          className={`text-[10px] px-1.5 py-0 ${CATEGORY_COLORS[market.category] || CATEGORY_COLORS.General}`}
                        >
                          {market.category}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          Vol: ${(market.volume / 1e6).toFixed(1)}M
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <div className="text-right">
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-muted-foreground">YES</span>
                            <span className="text-sm font-bold text-emerald-600">
                              {(yesPrice * 100).toFixed(0)}¢
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-muted-foreground">NO</span>
                            <span className="text-sm font-bold text-red-500">
                              {((1 - yesPrice) * 100).toFixed(0)}¢
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => onAnalyze(market.id)}
                        disabled={isAnalyzing}
                      >
                        {isAnalyzing ? (
                          <>
                            <Brain className="h-3 w-3 mr-1 animate-pulse" />
                            Analyzing
                          </>
                        ) : (
                          <>
                            <Brain className="h-3 w-3 mr-1" />
                            Analyze
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  {/* Probability bar */}
                  <div className="mt-2 h-1.5 rounded-full bg-red-200 dark:bg-red-900/30 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${yesPrice * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {filteredMarkets.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No markets found. Run a scan to fetch markets.
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
