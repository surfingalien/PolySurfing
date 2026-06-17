"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Settings, Save, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface BotConfig {
  bankroll: number;
  kellyFraction: number;
  maxPositionPct: number;
  maxCategoryPct: number;
  minEdge: number;
  autoTrade: boolean;
  scanInterval: number;
}

interface BotConfigPanelProps {
  config: BotConfig | null;
  onSave: (config: Partial<BotConfig>) => void;
  isLoading: boolean;
}

const DEFAULT_CONFIG: BotConfig = {
  bankroll: 1000,
  kellyFraction: 0.25,
  maxPositionPct: 0.10,
  maxCategoryPct: 0.25,
  minEdge: 0.03,
  autoTrade: false,
  scanInterval: 300,
};

function roundTo(num: number, decimals: number): number {
  return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

function cleanConfig(config: BotConfig): BotConfig {
  return {
    bankroll: roundTo(config.bankroll, 2),
    kellyFraction: roundTo(config.kellyFraction, 2),
    maxPositionPct: roundTo(config.maxPositionPct, 2),
    maxCategoryPct: roundTo(config.maxCategoryPct, 2),
    minEdge: roundTo(config.minEdge, 2),
    autoTrade: config.autoTrade,
    scanInterval: roundTo(config.scanInterval, 0),
  };
}

export function BotConfigPanel({ config, onSave, isLoading }: BotConfigPanelProps) {
  const source = useMemo(() => cleanConfig(config || DEFAULT_CONFIG), [config]);
  const [formState, setFormState] = useState<BotConfig>(source);
  const [hasChanges, setHasChanges] = useState(false);

  // Detect if the source config changed (e.g., after save)
  const sourceKey = JSON.stringify(source);
  const currentSourceKey = JSON.stringify(formState);
  // If source changed externally and no local changes, reset
  if (sourceKey !== currentSourceKey && !hasChanges) {
    setFormState(source);
  }

  const updateField = <K extends keyof BotConfig>(key: K, value: BotConfig[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    onSave(formState);
    setHasChanges(false);
    toast.success("Configuration saved successfully");
  };

  const handleReset = () => {
    setFormState(DEFAULT_CONFIG);
    setHasChanges(true);
  };

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Bot Configuration
          </CardTitle>
          {hasChanges && (
            <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700">
              Unsaved changes
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-0">
        {/* Bankroll */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Bankroll (USDC)</Label>
          <Input
            type="number"
            value={formState.bankroll}
            onChange={(e) => updateField("bankroll", Number(e.target.value))}
            min={0}
            step={100}
          />
          <p className="text-xs text-muted-foreground">
            Total USDC available for trading.
          </p>
        </div>

        <Separator />

        {/* Kelly Fraction */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Kelly Fraction</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              value={formState.kellyFraction}
              onChange={(e) => updateField("kellyFraction", roundTo(Number(e.target.value), 2))}
              min={0.05}
              max={1}
              step={0.05}
            />
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              ({(formState.kellyFraction * 100).toFixed(0)}% Kelly)
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Fraction of Kelly Criterion to use. 25% (quarter Kelly) is recommended for risk management.
            Full Kelly (100%) is aggressive and can lead to large drawdowns.
          </p>
        </div>

        {/* Min Edge */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Minimum Edge Threshold</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              value={formState.minEdge}
              onChange={(e) => updateField("minEdge", roundTo(Number(e.target.value), 2))}
              min={0}
              max={0.5}
              step={0.01}
            />
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              ({(formState.minEdge * 100).toFixed(0)}%)
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Minimum edge required to suggest a trade. Trades with edge below this threshold will be marked as PASS.
          </p>
        </div>

        <Separator />

        {/* Position Limits */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">Position Limits</Label>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Max Per Position</span>
              <Input
                type="number"
                value={formState.maxPositionPct}
                onChange={(e) => updateField("maxPositionPct", roundTo(Number(e.target.value), 2))}
                min={0.01}
                max={1}
                step={0.01}
              />
              <span className="text-[10px] text-muted-foreground">
                {(formState.maxPositionPct * 100).toFixed(0)}% of bankroll
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Max Per Category</span>
              <Input
                type="number"
                value={formState.maxCategoryPct}
                onChange={(e) => updateField("maxCategoryPct", roundTo(Number(e.target.value), 2))}
                min={0.01}
                max={1}
                step={0.01}
              />
              <span className="text-[10px] text-muted-foreground">
                {(formState.maxCategoryPct * 100).toFixed(0)}% of bankroll
              </span>
            </div>
          </div>
        </div>

        <Separator />

        {/* Auto Trade Toggle */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Auto-Trade Mode</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              When enabled, approved Kelly trades execute automatically
            </p>
          </div>
          <Switch
            checked={formState.autoTrade}
            onCheckedChange={(checked) => updateField("autoTrade", checked)}
          />
        </div>

        <div className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30">
          <p className="text-xs text-amber-800 dark:text-amber-200">
            Currently in semi-auto mode. All trades require manual approval before execution.
          </p>
        </div>

        {/* Scan Interval */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Scan Interval (seconds)</Label>
          <Input
            type="number"
            value={formState.scanInterval}
            onChange={(e) => updateField("scanInterval", Number(e.target.value))}
            min={60}
            max={3600}
            step={60}
          />
        </div>

        <Separator />

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isLoading}
            className="flex-1 bg-emerald-600 hover:bg-emerald-700"
          >
            <Save className="h-4 w-4 mr-1" />
            Save Configuration
          </Button>
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={isLoading}
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
