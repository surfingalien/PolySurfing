"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Activity,
  Info,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Bot,
} from "lucide-react";

interface ActivityItem {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
}

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string }> = {
  info: { icon: Info, color: "text-blue-500" },
  trade: { icon: TrendingUp, color: "text-amber-500" },
  analysis: { icon: Bot, color: "text-violet-500" },
  error: { icon: AlertCircle, color: "text-red-500" },
  success: { icon: CheckCircle2, color: "text-emerald-500" },
};

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);

  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Activity Feed
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {activities.length} events
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[500px]">
          <div className="space-y-1">
            {activities.map((activity) => {
              const config = TYPE_CONFIG[activity.type] || TYPE_CONFIG.info;
              const Icon = config.icon;

              return (
                <div
                  key={activity.id}
                  className="flex gap-2.5 p-2 rounded-lg hover:bg-accent/50 transition-colors"
                >
                  <div className={`mt-0.5 ${config.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium">{activity.title}</p>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                        {timeAgo(activity.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                      {activity.message}
                    </p>
                  </div>
                </div>
              );
            })}
            {activities.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm">
                <Activity className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p>No activity yet. Start by scanning markets.</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
