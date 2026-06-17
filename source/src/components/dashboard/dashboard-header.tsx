"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, Bot, Wallet, AlertCircle, Play, RefreshCw } from "lucide-react";

interface DashboardHeaderProps {
  botState: {
    status: string;
    lastScan: string | null;
    marketsScanned: number;
    pendingTrades: number;
    totalPnl: number;
    bankroll: number;
  } | null;
  onRunCycle: () => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export function DashboardHeader({ botState, onRunCycle, onRefresh, isLoading }: DashboardHeaderProps) {
  const statusColor = botState?.status === "ready" ? "bg-emerald-500" : "bg-amber-500";
  const pnlColor = (botState?.totalPnl || 0) >= 0 ? "text-emerald-600" : "text-red-500";

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
            <Bot className="h-6 w-6 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Polymarket Bot</h1>
            <p className="text-sm text-muted-foreground">AI-powered prediction market analysis & trading</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={onRunCycle}
            disabled={isLoading}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            <Play className="h-4 w-4 mr-1" />
            Run Full Cycle
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <div className={`h-2.5 w-2.5 rounded-full ${statusColor} animate-pulse`} />
              <span className="text-xs font-medium text-muted-foreground uppercase">Status</span>
            </div>
            <p className="text-lg font-semibold mt-1 capitalize">{botState?.status || "Loading..."}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase">Bankroll</span>
            </div>
            <p className="text-lg font-semibold mt-1">${botState?.bankroll?.toFixed(2) || "0.00"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase">Total P&L</span>
            </div>
            <p className={`text-lg font-semibold mt-1 ${pnlColor}`}>
              {(botState?.totalPnl || 0) >= 0 ? "+" : ""}
              ${botState?.totalPnl?.toFixed(2) || "0.00"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase">Pending</span>
            </div>
            <p className="text-lg font-semibold mt-1">{botState?.pendingTrades || 0} trades</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
