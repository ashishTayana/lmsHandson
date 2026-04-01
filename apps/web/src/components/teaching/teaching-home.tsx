'use client';

import React, { useMemo } from 'react';
import { Clock, Users, BookOpen, TrendingUp, Calendar, ChevronRight, Play, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useInstructorCourses } from '@/hooks/use-instructor-courses';
import { useInstructorBatches } from '@/hooks/use-instructor-batches';
import { useLearnerProgress } from '@/hooks/use-learner-progress';
import { useTeachingSchedule } from '@/hooks/use-teaching-schedule';

interface StatsCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  isLoading?: boolean;
}

function StatsCard({ title, value, description, icon, trend, isLoading }: StatsCardProps) {
  if (isLoading) {
    return (
      <Card className="relative overflow-hidden bg-stone-50 border border-gray-200">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-5 rounded" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-1" />
          <Skeleton className="h-3 w-24" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="relative overflow-hidden bg-stone-50 border border-gray-200 hover:border-slate-300 transition-all duration-300">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-slate-700">{title}</CardTitle>
        <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
        <p className="text-xs text-slate-600">{description}</p>
        {trend && (
          <div className={`flex items-center mt-2 text-xs ${trend.isPositive ? 'text-green-400' : 'text-red-400'}`}>
            <TrendingUp className="h-3 w-3 mr-1" />
            {trend.isPositive ? '+' : ''}{trend.value}% from last week
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface TodaysScheduleProps {
  isLoading: boolean;
  events: any[];
}

function TodaysSchedule({ isLoading, events }: TodaysScheduleProps) {
  const todaysEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return events.filter(event => {
      const eventDate = new Date(event.startDate);
      return eventDate >= today && eventDate < tomorrow;
    }).slice(0, 5); // Show max 5 events
  }, [events]);

  if (isLoading) {
    return (
      <Card className="bg-stone-50 border border-gray-200">
        <CardHeader>
          <CardTitle className="text-slate-900 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-slate-600" />
            Today's Schedule
          </CardTitle>
          <CardDescription className="text-slate-600">
            Your upcoming lessons and activities
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-100">
              <Skeleton className="h-10 w-10 rounded" />
              <div className="flex-1">
                <Skeleton className="h-4 w-32 mb-2" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-6 w-16" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-stone-50 border border-gray-200">
      <CardHeader>
        <CardTitle className="text-slate-900 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-slate-600" />
          Today's Schedule
        </CardTitle>
        <CardDescription className="text-slate-600">
          {todaysEvents.length === 0 ? 'No lessons scheduled for today' : 'Your upcoming lessons and activities'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {todaysEvents.length === 0 ? (
          <div className="text-center py-8">
            <Calendar className="h-12 w-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-600 mb-4">No lessons scheduled for today</p>
            <Button variant="outline" size="sm" className="text-slate-600 border-slate-300 hover:bg-slate-100">
              View Full Schedule
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {todaysEvents.map((event) => (
              <div 
                key={event.id} 
                className="flex items-center gap-3 p-3 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer group"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                  <Play className="h-4 w-4 text-slate-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{event.title}</p>
                  <p className="text-xs text-slate-600">{event.courseName} • {event.batchName}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Clock className="h-3 w-3 text-slate-500" />
                    <span className="text-xs text-slate-500">
                      {new Date(event.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - 
                      {new Date(event.endDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
                <Badge variant={event.status === 'upcoming' ? 'default' : 'secondary'} className="bg-slate-100 text-slate-600 border-cyan-500/30">
                  {event.status}
                </Badge>
                <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-slate-600 transition-colors" />
              </div>
            ))}
            {todaysEvents.length >= 5 && (
              <Button variant="ghost" className="w-full text-slate-600 hover:bg-cyan-400/10" size="sm">
                View All Today's Lessons
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ContinueTeachingProps {
  isLoading: boolean;
  recentLessons: any[];
}

function ContinueTeaching({ isLoading, recentLessons }: ContinueTeachingProps) {
  if (isLoading) {
    return (
      <Card className="bg-stone-50 border border-gray-200">
        <CardHeader>
          <CardTitle className="text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-purple-400" />
            Continue Teaching
          </CardTitle>
          <CardDescription className="text-slate-600">
            Pick up where you left off
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-100">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-3 w-32 mb-3" />
                <Skeleton className="h-2 w-full mb-2" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const recentItems = recentLessons.slice(0, 4);

  return (
    <Card className="bg-stone-50 border border-gray-200">
      <CardHeader>
        <CardTitle className="text-slate-900 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-purple-400" />
          Continue Teaching
        </CardTitle>
        <CardDescription className="text-slate-600">
          Pick up where you left off
        </CardDescription>
      </CardHeader>
      <CardContent>
        {recentItems.length === 0 ? (
          <div className="text-center py-8">
            <BookOpen className="h-12 w-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-600 mb-4">No recent teaching activity</p>
            <Button variant="outline" size="sm" className="text-purple-400 border-purple-400/30 hover:bg-purple-400/10">
              Browse Courses
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentItems.map((lesson, index) => (
              <div 
                key={index} 
                className="p-3 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer group"
              >
                <h4 className="text-sm font-medium text-slate-900 mb-1">{lesson.title}</h4>
                <p className="text-xs text-slate-600 mb-3">{lesson.courseName}</p>
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-slate-600 mb-1">
                    <span>Progress</span>
                    <span>{lesson.progress}%</span>
                  </div>
                  <Progress value={lesson.progress} className="h-2 bg-gray-700">
                    <div 
                      className="h-full bg-gradient-to-r from-purple-500 to-purple-600 transition-all duration-300"
                      style={{ width: `${lesson.progress}%` }}
                    />
                  </Progress>
                </div>
                <Button size="sm" variant="outline" className="w-full text-purple-400 border-purple-400/30 hover:bg-purple-400/10 group-hover:border-purple-400/50">
                  Continue
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TeachingHome() {
  const { 
    courses, 
    isLoading: coursesLoading, 
    activeCourses, 
    totalCourses 
  } = useInstructorCourses();
  
  const { 
    batches, 
    isLoading: batchesLoading, 
    activeBatches, 
    totalBatches 
  } = useInstructorBatches();
  
  const { 
    analytics, 
    isLoading: progressLoading, 
    filteredLearners 
  } = useLearnerProgress();
  
  const { 
    events, 
    isLoading: scheduleLoading 
  } = useTeachingSchedule();

  // Calculate statistics
  const stats = useMemo(() => {
    const totalLearners = filteredLearners.length;
    const activeLearners = filteredLearners.filter(l => l.isActive).length;
    const averageProgress = analytics?.averageProgress || 0;
    const learnersNeedingAttention = analytics?.learnersNeedingAttention || 0;

    return {
      totalCourses,
      activeCourses,
      totalBatches,
      activeBatches,
      totalLearners,
      activeLearners,
      averageProgress: Math.round(averageProgress),
      learnersNeedingAttention
    };
  }, [totalCourses, activeCourses, totalBatches, activeBatches, filteredLearners, analytics]);

  // Mock recent lessons data (would come from API in real implementation)
  const recentLessons = useMemo(() => [
    {
      title: "Introduction to React Hooks",
      courseName: "Advanced React Development",
      progress: 75,
      lastAccessed: new Date()
    },
    {
      title: "Database Design Principles",
      courseName: "Backend Development",
      progress: 45,
      lastAccessed: new Date()
    },
    {
      title: "User Experience Research",
      courseName: "UX/UI Design Fundamentals",
      progress: 90,
      lastAccessed: new Date()
    },
    {
      title: "API Security Best Practices",
      courseName: "Web Security",
      progress: 30,
      lastAccessed: new Date()
    }
  ], []);

  const isLoading = coursesLoading || batchesLoading || progressLoading || scheduleLoading;

  return (
    <div className="p-6 space-y-6">
      {/* Welcome Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome back! 👋</h1>
          <p className="text-slate-600">Here's what's happening with your courses today.</p>
        </div>
        <Button className="bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 text-slate-900 shadow-lg">
          <BarChart3 className="h-4 w-4 mr-2" />
          View Analytics
        </Button>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Courses"
          value={stats.activeCourses}
          description={`${stats.totalCourses} total courses`}
          icon={<BookOpen className="h-4 w-4" />}
          trend={{ value: 12, isPositive: true }}
          isLoading={isLoading}
        />
        <StatsCard
          title="Active Batches"
          value={stats.activeBatches.length}
          description={`${stats.totalBatches} total batches`}
          icon={<Users className="h-4 w-4" />}
          trend={{ value: 8, isPositive: true }}
          isLoading={isLoading}
        />
        <StatsCard
          title="Active Learners"
          value={stats.activeLearners}
          description={`${stats.totalLearners} total learners`}
          icon={<Users className="h-4 w-4" />}
          trend={{ value: 15, isPositive: true }}
          isLoading={isLoading}
        />
        <StatsCard
          title="Avg. Progress"
          value={`${stats.averageProgress}%`}
          description={`${stats.learnersNeedingAttention} need attention`}
          icon={<TrendingUp className="h-4 w-4" />}
          trend={{ value: 5, isPositive: true }}
          isLoading={isLoading}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <TodaysSchedule isLoading={scheduleLoading} events={events} />
        
        {/* Continue Teaching */}
        <ContinueTeaching isLoading={isLoading} recentLessons={recentLessons} />
      </div>

      {/* Quick Actions */}
      <Card className="bg-stone-50 border border-gray-200">
        <CardHeader>
          <CardTitle className="text-slate-900">Quick Actions</CardTitle>
          <CardDescription className="text-slate-600">
            Common tasks to get you started
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button variant="outline" className="h-auto p-4 flex flex-col items-center gap-2 text-gray-300 border-gray-600 hover:bg-slate-100 hover:border-cyan-400/50 hover:text-slate-600">
              <Calendar className="h-6 w-6" />
              <span className="font-medium">View Full Schedule</span>
              <span className="text-xs text-slate-500">See all upcoming lessons</span>
            </Button>
            <Button variant="outline" className="h-auto p-4 flex flex-col items-center gap-2 text-gray-300 border-gray-600 hover:bg-slate-100 hover:border-purple-400/50 hover:text-purple-400">
              <Users className="h-6 w-6" />
              <span className="font-medium">Learner Progress</span>
              <span className="text-xs text-slate-500">Track learner performance</span>
            </Button>
            <Button variant="outline" className="h-auto p-4 flex flex-col items-center gap-2 text-gray-300 border-gray-600 hover:bg-slate-100 hover:border-green-400/50 hover:text-green-400">
              <BookOpen className="h-6 w-6" />
              <span className="font-medium">Course Materials</span>
              <span className="text-xs text-slate-500">Manage content and resources</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}