"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Brain, Lightbulb, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

interface AnalysisPanelProps {
  analysis: {
    estimatedProb: number;
    confidence: number;
    reasoning: string;
    keyFactors: string[];
    recommendation: string;
    edgeScore: number;
    riskAssessment: string;
  } | null;
  kelly: {
    edge: number;
    fullKelly: number;
    adjustedKelly: number;
    suggestedStake: number;
    expectedReturn: number;
    riskLevel: string;
    recommendation: string;
  } | null;
  marketQuestion: string;
  marketPrice: number;
  isLoading: boolean;
}

export function AnalysisPanel({
  analysis,
  kelly,
  marketQuestion,
  marketPrice,
  isLoading,
}: AnalysisPanelProps) {
  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5 animate-pulse" />
            AI Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4" />
            <div className="h-4 bg-muted rounded w-1/2" />
            <div className="h-20 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-2/3" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Brain className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              Select a market and click &quot;Analyze&quot; to run AI-powered analysis
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const recColor =
    analysis.recommendation === "BUY_YES"
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200"
      : analysis.recommendation === "BUY_NO"
        ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 border-red-200"
        : "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-300 border-gray-200";

  const riskColor =
    kelly?.riskLevel === "LOW"
      ? "text-emerald-600"
      : kelly?.riskLevel === "MEDIUM"
        ? "text-amber-600"
        : kelly?.riskLevel === "HIGH"
          ? "text-orange-600"
          : "text-red-600";

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Brain className="h-5 w-5" />
          AI Analysis
        </CardTitle>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{marketQuestion}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recommendation Badge */}
        <div className="flex items-center justify-between">
          <Badge className={`text-sm px-3 py-1 border ${recColor}`}>
            {analysis.recommendation === "BUY_YES" && <CheckCircle2 className="h-4 w-4 mr-1" />}
            {analysis.recommendation === "BUY_NO" && <XCircle className="h-4 w-4 mr-1" />}
            {analysis.recommendation === "PASS" && <AlertTriangle className="h-4 w-4 mr-1" />}
            {analysis.recommendation.replace("_", " ")}
          </Badge>
          <span className={`text-sm font-semibold ${riskColor}`}>
            {kelly?.riskLevel} RISK
          </span>
        </div>

        {/* Probability Comparison */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Market Price</span>
            <span className="font-medium">{(marketPrice * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">AI Estimate</span>
            <span className="font-bold text-emerald-600">{(analysis.estimatedProb * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Edge</span>
            <span className={`font-medium ${(analysis.edgeScore) > 0 ? "text-emerald-600" : "text-red-500"}`}>
              {(analysis.edgeScore > 0 ? "+" : "")}{(analysis.edgeScore * 100).toFixed(1)}%
            </span>
          </div>
          <Progress value={analysis.estimatedProb * 100} className="h-2" />
        </div>

        {/* Confidence */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Confidence</span>
            <span className="font-medium">{(analysis.confidence * 100).toFixed(0)}%</span>
          </div>
          <Progress value={analysis.confidence * 100} className="h-1.5" />
        </div>

        {/* Kelly Sizing */}
        {kelly && (
          <div className="p-3 rounded-lg bg-muted/50 space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Kelly Criterion Sizing
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Full Kelly</span>
                <p className="font-medium">{(kelly.fullKelly * 100).toFixed(1)}%</p>
              </div>
              <div>
                <span className="text-muted-foreground">Adj. Kelly (¼)</span>
                <p className="font-medium">{(kelly.adjustedKelly * 100).toFixed(1)}%</p>
              </div>
              <div>
                <span className="text-muted-foreground">Suggested Stake</span>
                <p className="font-bold text-emerald-600">${kelly.suggestedStake.toFixed(2)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Expected Return</span>
                <p className="font-medium">${kelly.expectedReturn.toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Key Factors */}
        {analysis.keyFactors.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold">Key Factors</h4>
            <ul className="space-y-1">
              {analysis.keyFactors.map((factor, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                  <span className="text-emerald-500 mt-0.5">•</span>
                  {factor}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Reasoning */}
        <div className="space-y-1.5">
          <h4 className="text-sm font-semibold">AI Reasoning</h4>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {analysis.reasoning}
          </p>
        </div>

        {/* Risk Assessment */}
        <div className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30">
          <p className="text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 inline mr-1" />
            {analysis.riskAssessment}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
