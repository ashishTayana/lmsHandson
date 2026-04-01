'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, ResponsiveContainer, LineChart, Line, Tooltip } from 'recharts';
import { Users, BookOpen, ClipboardCheck, TrendingUp, Award, Activity } from 'lucide-react';
import { UserStats, CourseStats, QuizStats } from '@/hooks/use-dashboard-data';

interface StatisticsPanelsProps {
  userStats: UserStats;
  courseStats: CourseStats;
  quizStats: QuizStats;
  isLoading?: boolean;
}

const COLORS = ['#22d3ee', '#34d399', '#fbbf24', '#a78bfa', '#f87171'];

const tooltipStyles = {
  contentStyle: {
    background: 'hsl(var(--card))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 12,
    color: 'hsl(var(--foreground))',
    boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
  },
  itemStyle: {
    color: 'hsl(var(--foreground))',
  },
  labelStyle: {
    color: 'hsl(var(--muted-foreground))',
  },
};

function UserStatisticsPanel({ userStats, isLoading }: { userStats: UserStats; isLoading?: boolean }) {
  if (isLoading) {
    return (
      <Card className="glass-panel">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-5 w-5 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 bg-slate-200 rounded w-32 animate-pulse" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="h-32 bg-slate-200 rounded animate-pulse" />
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-4 bg-slate-200 rounded animate-pulse" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-panel border-primary/10">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Users className="h-5 w-5 text-primary" />
          <span>User Statistics</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Role Distribution Chart */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground">Role Distribution</h4>
          <div className="flex items-center justify-between">
            <div className="h-32 w-32">
              <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                  <Pie
                    data={userStats.byRole}
                    dataKey="count"
                    nameKey="role"
                    cx="50%"
                    cy="50%"
                    innerRadius={20}
                    outerRadius={50}
                    paddingAngle={2}
                  >
                    {userStats.byRole.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...tooltipStyles} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 ml-4 space-y-2">
              {userStats.byRole.map((item, index) => (
                <div key={item.role} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="text-sm text-muted-foreground capitalize">{item.role}</span>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {item.count}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Active Users */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Active Users</span>
            <span className="text-lg font-semibold text-primary">
              {userStats.activeUsers.toLocaleString()}
            </span>
          </div>
          <Progress value={75} className="h-2" />
          <p className="text-xs text-muted-foreground">75% of total users active this month</p>
        </div>

        {/* Growth Metrics */}
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-lg font-semibold text-emerald-400">+{userStats.growth.weekly}</div>
            <div className="text-xs text-muted-foreground">This Week</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-sky-400">+{userStats.growth.monthly}</div>
            <div className="text-xs text-muted-foreground">This Month</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CoursePerformancePanel({ courseStats, isLoading }: { courseStats: CourseStats; isLoading?: boolean }) {
  if (isLoading) {
    return (
      <Card className="glass-panel">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-5 w-5 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 bg-slate-200 rounded w-32 animate-pulse" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-48 bg-slate-200 rounded animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-panel border-green-500/10">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <BookOpen className="h-5 w-5 text-emerald-400" />
          <span>Course Performance</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Completion Rates Chart */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground">Completion Rates Trend</h4>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={courseStats.completionRates}>
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                <YAxis hide />
                <Tooltip {...tooltipStyles} />
                <Line 
                  type="monotone" 
                  dataKey="rate" 
                  stroke="#34d399" 
                  strokeWidth={3} 
                  dot={{ fill: '#34d399', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Popular Courses */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground">Most Popular Courses</h4>
          <div className="space-y-3">
            {courseStats.popular.slice(0, 3).map((course, index) => (
              <div key={course.id} className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="text-sm font-medium text-foreground truncate">
                    {course.title}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {course.enrollments} enrollments
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-emerald-400">
                      {course.completionRate}%
                    </div>
                    <div className="text-xs text-muted-foreground">completion</div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    #{index + 1}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Course Stats */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/30">
          <div className="text-center">
            <div className="text-lg font-semibold text-emerald-400">
              {courseStats.totalPublished}
            </div>
            <div className="text-xs text-muted-foreground">Published</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-amber-400">
              {courseStats.averageRating.toFixed(1)}
            </div>
            <div className="text-xs text-muted-foreground">Avg Rating</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuizAnalyticsPanel({ quizStats, isLoading }: { quizStats: QuizStats; isLoading?: boolean }) {
  if (isLoading) {
    return (
      <Card className="glass-panel">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-5 w-5 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 bg-slate-200 rounded w-32 animate-pulse" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-48 bg-slate-200 rounded animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-panel border-amber-500/10">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <ClipboardCheck className="h-5 w-5 text-amber-400" />
          <span>Quiz Analytics</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Average Scores */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground">Average Scores</h4>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quizStats.averageScores}>
                <XAxis dataKey="quiz" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                <YAxis hide />
                <Tooltip {...tooltipStyles} />
                <Bar dataKey="score" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Performance */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground">Recent Performance</h4>
          <div className="space-y-3">
            {quizStats.averageScores.slice(0, 3).map((quiz, index) => (
              <div key={quiz.quiz} className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="text-sm font-medium text-foreground">
                    {quiz.quiz}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {quiz.attempts} attempts
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-amber-400">
                    {quiz.score}%
                  </div>
                  <div className="text-xs text-muted-foreground">avg score</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/30">
          <div className="text-center">
            <div className="text-lg font-semibold text-amber-400">
              {quizStats.totalQuizzes}
            </div>
            <div className="text-xs text-muted-foreground">Total Quizzes</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-primary">
              {quizStats.totalAttempts.toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground">Total Attempts</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function StatisticsPanels({ userStats, courseStats, quizStats, isLoading }: StatisticsPanelsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <UserStatisticsPanel userStats={userStats} isLoading={isLoading} />
      <CoursePerformancePanel courseStats={courseStats} isLoading={isLoading} />
      <QuizAnalyticsPanel quizStats={quizStats} isLoading={isLoading} />
    </div>
  );
}