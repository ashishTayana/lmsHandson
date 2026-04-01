"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Activity,
  Users,
  BookOpen,
  GraduationCap,
  Award,
  ClipboardCheck,
  UserPlus,
  Eye,
  Filter,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { RecentActivity } from "@/hooks/use-dashboard-data";

interface ActivityFeedProps {
  activities: RecentActivity[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

const activityIcons = {
  user: <Users className="h-4 w-4" />,
  course: <BookOpen className="h-4 w-4" />,
  batch: <GraduationCap className="h-4 w-4" />,
  certificate: <Award className="h-4 w-4" />,
  enrollment: <UserPlus className="h-4 w-4" />,
  quiz: <ClipboardCheck className="h-4 w-4" />,
  default: <Activity className="h-4 w-4" />,
};

const activityColors = {
  user: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  course: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  batch: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  certificate: "bg-amber-400/15 text-amber-200 border-amber-400/30",
  enrollment: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  quiz: "bg-rose-500/15 text-rose-200 border-rose-500/30",
  default: "bg-muted/20 text-muted-foreground border-border/40",
};

const activityTypeLabels = {
  user: "User",
  course: "Course",
  batch: "Batch",
  certificate: "Certificate",
  enrollment: "Enrollment",
  quiz: "Quiz",
};

function ActivityItem({ activity }: { activity: RecentActivity }) {
  const icon = activityIcons[activity.type] || activityIcons.default;
  const colorClass = activityColors[activity.type] || activityColors.default;

  return (
    <div className="flex items-start space-x-4 p-4 rounded-lg hover:bg-white/5 transition-colors group">
      <div
        className={`flex-shrink-0 w-10 h-10 rounded-xl border flex items-center justify-center ${colorClass} group-hover:scale-105 transition-transform duration-200`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <p className="text-sm font-medium text-foreground truncate">
              {activity.description}
            </p>
            <Badge
              variant="outline"
              className="text-xs border-border/50 text-muted-foreground"
            >
              {activityTypeLabels[activity.type] || activity.type}
            </Badge>
          </div>
        </div>
        <div className="flex items-center space-x-4 mt-1">
          <p className="text-xs text-muted-foreground">by {activity.user}</p>
          <span className="text-xs text-muted-foreground/70">•</span>
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(activity.timestamp), {
              addSuffix: true,
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ActivityFeed({
  activities,
  isLoading,
  onRefresh,
}: ActivityFeedProps) {
  const [filter, setFilter] = useState<string>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredActivities =
    filter === "all"
      ? activities
      : activities.filter((activity) => activity.type === filter);

  const handleRefresh = async () => {
    if (onRefresh) {
      setIsRefreshing(true);
      await onRefresh();
      // Add a small delay for visual feedback
      setTimeout(() => setIsRefreshing(false), 1000);
    }
  };

  const filterOptions = [
    { value: "all", label: "All Activity" },
    { value: "user", label: "Users" },
    { value: "course", label: "Courses" },
    { value: "batch", label: "Batches" },
    { value: "certificate", label: "Certificates" },
    { value: "enrollment", label: "Enrollments" },
    { value: "quiz", label: "Quizzes" },
  ];

  if (isLoading) {
    return (
      <Card className="glass-panel border-border/30">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-5 w-5 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 bg-slate-200 rounded w-32 animate-pulse" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <div className="h-10 w-10 bg-slate-200 rounded-xl animate-pulse" />
                <div className="flex-1">
                  <div className="h-4 bg-slate-200 rounded w-3/4 mb-2 animate-pulse" />
                  <div className="h-3 bg-slate-200 rounded w-1/2 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-stone-50 border-gray-200">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5 text-primary" />
            <span>Recent Activity</span>
          </CardTitle>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="h-8 w-8 p-0"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {filterOptions.map((option) => (
            <Button
              key={option.value}
              variant={filter === option.value ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(option.value)}
              className="h-7 text-xs border-border/40"
            >
              {option.label}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {filteredActivities.length > 0 ? (
            filteredActivities.map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No recent activity</p>
              <p className="text-xs mt-1 text-muted-foreground/80">
                {filter === "all"
                  ? "Activity will appear here as users interact with the system"
                  : `No ${filter} activity found`}
              </p>
            </div>
          )}
        </div>

        {filteredActivities.length > 0 && (
          <>
            <Separator className="my-4 bg-border/50" />
            <div className="flex justify-center">
              <Button variant="ghost" size="sm" className="text-xs">
                <Eye className="h-4 w-4 mr-2" />
                View All Activity
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
