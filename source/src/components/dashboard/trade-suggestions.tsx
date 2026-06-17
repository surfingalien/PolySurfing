"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CheckCircle, XCircle, ArrowUpCircle, ArrowDownCircle, Clock, DollarSign } from "lucide-react";

interface Trade {
  id: string;
  marketId: string;
  side: string;
  outcome: string;
  amount: number;
  price: number;
  shares: number;
  status: string;
  createdAt: string;
  market: {
    question: string;
    category: string;
  };
}

interface TradeSuggestionsProps {
  trades: Trade[];
  onApprove: (tradeId: string) => void;
  onReject: (tradeId: string) => void;
  isLoading: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  suggested: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  executed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  failed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-300",
};

export function TradeSuggestions({ trades, onApprove, onReject, isLoading }: TradeSuggestionsProps) {
  const suggestedTrades = trades.filter((t) => t.status === "suggested");
  const otherTrades = trades.filter((t) => t.status !== "suggested");

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Trade Suggestions
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {suggestedTrades.length} pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[500px]">
          <div className="space-y-2">
            {/* Pending trades that need approval */}
            {suggestedTrades.map((trade) => {
              const isBuyYes = trade.side === "BUY_YES";
              return (
                <div
                  key={trade.id}
                  className="p-3 rounded-lg border-2 border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-clamp-2">
                        {trade.market.question}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge
                          variant="outline"
                          className={`text-xs ${isBuyYes ? "border-emerald-300 text-emerald-700" : "border-red-300 text-red-700"}`}
                        >
                          {isBuyYes ? (
                            <ArrowUpCircle className="h-3 w-3 mr-0.5" />
                          ) : (
                            <ArrowDownCircle className="h-3 w-3 mr-0.5" />
                          )}
                          {trade.side.replace("_", " ")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {trade.outcome} @ ${(trade.price * 100).toFixed(0)}¢
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold">${trade.amount.toFixed(2)}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {trade.shares.toFixed(1)} shares
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          className="flex-1 h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                          disabled={isLoading}
                        >
                          <CheckCircle className="h-3.5 w-3.5 mr-1" />
                          Approve
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Confirm Trade</AlertDialogTitle>
                          <AlertDialogDescription>
                            You are about to execute: <strong>{trade.side.replace("_", " ")}</strong> on &quot;{trade.market.question}&quot; for <strong>${trade.amount.toFixed(2)}</strong> at <strong>${(trade.price * 100).toFixed(0)}¢</strong> per share.
                            This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => onApprove(trade.id)}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            Execute Trade
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8 text-xs border-red-200 text-red-600 hover:bg-red-50"
                      onClick={() => onReject(trade.id)}
                      disabled={isLoading}
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1" />
                      Reject
                    </Button>
                  </div>
                </div>
              );
            })}

            {/* Other trades (history) */}
            {otherTrades.length > 0 && (
              <>
                <div className="pt-2 pb-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase">History</p>
                </div>
                {otherTrades.slice(0, 10).map((trade) => (
                  <div
                    key={trade.id}
                    className="p-2.5 rounded-lg border bg-card"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium line-clamp-1">
                          {trade.market.question}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-muted-foreground">
                            {trade.side.replace("_", " ")} {trade.outcome}
                          </span>
                          <Badge
                            variant="secondary"
                            className={`text-[9px] px-1 py-0 ${STATUS_STYLES[trade.status] || ""}`}
                          >
                            {trade.status}
                          </Badge>
                        </div>
                      </div>
                      <span className="text-xs font-medium">${trade.amount.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </>
            )}

            {trades.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm">
                <Clock className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p>No trades yet. Run analysis to generate suggestions.</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
