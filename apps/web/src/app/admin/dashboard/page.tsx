'use client';

import React from 'react';
import { OverviewCards } from '@/components/admin/dashboard/overview-cards';
import { StatisticsPanels } from '@/components/admin/dashboard/statistics-panels';
import { ActivityFeed } from '@/components/admin/dashboard/activity-feed';
import { QuickActions } from '@/components/admin/dashboard/quick-actions';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, Download, BarChart3, Settings, AlertTriangle } from 'lucide-react';





export default function DashboardPage() {
  const { data, isLoading, error, lastRefresh, refreshData, permissionWarning } = useDashboardData();
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    // Add visual feedback delay
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-lg font-semibold text-foreground mb-2">
          Unable to load dashboard data
        </div>
        <p className="text-muted-foreground mb-4">
          {error}
        </p>
        <Button onClick={refreshData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {permissionWarning && (
        <div className="flex items-start space-x-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <div>
            {permissionWarning}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2 text-foreground">Welcome back!</h1>
          <p className="text-muted-foreground">
            Here's what's happening with your learning management system today.
          </p>
          {lastRefresh && (
            <p className="text-xs text-muted-foreground mt-1">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </p>
          )}
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
          <Button variant="outline" size="sm">
            <BarChart3 className="h-4 w-4 mr-2" />
            Analytics
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" className="border-primary/30">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <OverviewCards
        totalUsers={data?.overview.totalUsers || 0}
        publishedCourses={data?.overview.publishedCourses || 0}
        activeBatches={data?.overview.activeBatches || 0}
        certificatesThisMonth={data?.overview.certificatesThisMonth || 0}
        isLoading={isLoading}
      />

      {/* Statistics Panels */}
      <StatisticsPanels
        userStats={data?.userStats || { byRole: [], recent: [], activeUsers: 0, growth: { weekly: 0, monthly: 0 } }}
        courseStats={data?.courseStats || { popular: [], completionRates: [], totalPublished: 0, averageRating: 0 }}
        quizStats={data?.quizStats || { averageScores: [], completionRates: [], totalQuizzes: 0, totalAttempts: 0 }}
        isLoading={isLoading}
      />

      {/* Activity Feed and Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActivityFeed
            activities={data?.recentActivity || []}
            isLoading={isLoading}
            onRefresh={refreshData}
          />
        </div>
        <div>
          <QuickActions isLoading={isLoading} />
        </div>
      </div>

      {/* System Status */}
      <Card className="glass-panel border-border/20">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              <span>System Status</span>
            </div>
            <div className="text-xs text-muted-foreground">
              All systems operational
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {data?.systemHealth ? 
              Object.entries(data.systemHealth).map(([service, status]) => (
                <div key={service} className="flex items-center space-x-3">
                  <div className={`h-2 w-2 rounded-full ${
                    status === 'operational' ? 'bg-green-500' : 
                    status === 'degraded' ? 'bg-amber-500' : 'bg-red-500'
                  } animate-pulse`} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground capitalize">
                      {service.replace('Status', '').replace(/([A-Z])/g, ' $1').trim()}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">{status}</p>
                  </div>
                </div>
              )) :
              ['API Server', 'Database', 'Authentication', 'Storage'].map((service) => (
                <div key={service} className="flex items-center space-x-3">
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{service}</p>
                    <p className="text-xs text-muted-foreground">Operational</p>
                  </div>
                </div>
              ))
            }
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
