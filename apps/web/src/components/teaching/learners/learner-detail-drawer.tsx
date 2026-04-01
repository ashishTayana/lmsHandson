'use client';

import React, { useState, useMemo } from 'react';
import { 
  X, 
  User, 
  Mail, 
  Calendar, 
  Clock, 
  Trophy, 
  TrendingUp, 
  AlertCircle, 
  BookOpen, 
  FileText,
  Play,
  CheckCircle,
  XCircle,
  Pause,
  BarChart3,
  MessageSquare,
  Phone,
  MapPin,
  Download
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface LearnerProgressData {
  userId: string;
  userName: string;
  userEmail: string;
  avatar?: string;
  enrollmentId: string;
  enrollmentStatus: string;
  enrolledAt: Date;
  courseId: string;
  courseName: string;
  batchId: string;
  batchName: string;
  overallProgress: number;
  lessonsCompleted: number;
  totalLessons: number;
  materialsCompleted: number;
  totalMaterials: number;
  quizzesCompleted: number;
  totalQuizzes: number;
  assignmentsCompleted: number;
  totalAssignments: number;
  timeSpent: number;
  lastActivity: Date;
  estimatedCompletion?: Date;
  averageScore?: number;
  completionRate: number;
  engagementScore: number;
  isActive: boolean;
  hasOverdueItems: boolean;
  needsAttention: boolean;
  isAheadOfSchedule: boolean;
  isBehindSchedule: boolean;
  currentLesson?: string;
  currentModule?: string;
  certificatesEarned: number;
  badgesEarned: number;
  milestonesReached: number;
  loginStreak: number;
  totalLogins: number;
  updatedAt: Date;
}

interface CurriculumSection {
  id: string;
  title: string;
  description?: string;
  order: number;
  lessons: CurriculumLesson[];
  progress: number;
  completed: boolean;
}

interface CurriculumLesson {
  id: string;
  title: string;
  description?: string;
  type: 'video' | 'text' | 'quiz' | 'assignment' | 'lab';
  duration?: number;
  order: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'skipped';
  progress: number;
  score?: number;
  attempts: number;
  timeSpent: number;
  lastAccessed?: Date;
  completedAt?: Date;
  materials: Material[];
}

interface Material {
  id: string;
  title: string;
  type: string;
  url?: string;
  status: 'not_started' | 'in_progress' | 'completed';
  timeSpent: number;
}

interface ActivityLogEntry {
  id: string;
  timestamp: Date;
  action: string;
  resourceType?: string;
  resourceId?: string;
  resourceTitle?: string;
  details?: Record<string, any>;
  duration?: number;
}

interface LearnerDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  learner: LearnerProgressData | null;
  curriculum?: CurriculumSection[];
  activityLog?: ActivityLogEntry[];
  onSendMessage?: (learnerId: string) => void;
  onDownloadReport?: (learnerId: string) => void;
  onUpdateProgress?: (learnerId: string, lessonId: string, progress: number) => void;
}

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'completed': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'suspended': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'withdrawn': return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'pending': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function getLessonStatusIcon(status: string, className?: string) {
  switch (status) {
    case 'completed': return <CheckCircle className={cn("text-green-400", className)} />;
    case 'in_progress': return <Play className={cn("text-yellow-400", className)} />;
    case 'skipped': return <XCircle className={cn("text-gray-400", className)} />;
    default: return <Pause className={cn("text-gray-500", className)} />;
  }
}

function formatTimeSpent(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins > 0 ? `${mins}m` : ''}`;
  }
  return `${mins}m`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatDateTime(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function CurriculumTree({ 
  sections, 
  onLessonClick 
}: { 
  sections: CurriculumSection[]; 
  onLessonClick: (lesson: CurriculumLesson) => void;
}) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <Card key={section.id} className="bg-gray-800/40 border-gray-700/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-white">
                {section.title}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Progress value={section.progress} className="w-20 h-2" />
                <span className="text-xs text-gray-400">{Math.round(section.progress)}%</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {section.lessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors",
                    "hover:bg-gray-700/50 border border-gray-600/30"
                  )}
                  onClick={() => onLessonClick(lesson)}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    {getLessonStatusIcon(lesson.status, "h-4 w-4")}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-white truncate">
                          {lesson.title}
                        </span>
                        <Badge variant="outline" className="text-xs capitalize">
                          {lesson.type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-400">
                        {lesson.duration && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatTimeSpent(lesson.duration)}
                          </span>
                        )}
                        <span>Progress: {lesson.progress}%</span>
                        {lesson.score !== undefined && (
                          <span>Score: {lesson.score}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400">
                      {lesson.timeSpent > 0 && `${formatTimeSpent(lesson.timeSpent)} spent`}
                    </div>
                    {lesson.lastAccessed && (
                      <div className="text-xs text-gray-500">
                        {formatDate(lesson.lastAccessed)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ActivityTimeline({ activities }: { activities: ActivityLogEntry[] }) {
  const groupedActivities = useMemo(() => {
    const groups: Record<string, ActivityLogEntry[]> = {};
    activities.forEach(activity => {
      const date = activity.timestamp.toDateString();
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(activity);
    });
    return groups;
  }, [activities]);

  const sortedDates = Object.keys(groupedActivities).sort((a, b) => 
    new Date(b).getTime() - new Date(a).getTime()
  );

  return (
    <div className="space-y-6">
      {sortedDates.map((date) => (
        <div key={date}>
          <div className="flex items-center gap-2 mb-3">
            <h4 className="text-sm font-medium text-gray-300">
              {formatDate(new Date(date))}
            </h4>
            <div className="flex-1 h-px bg-gray-700" />
            <span className="text-xs text-gray-500">
              {groupedActivities[date]?.length || 0} activities
            </span>
          </div>
          <div className="space-y-3 ml-4">
            {groupedActivities[date]?.map((activity) => (
              <div 
                key={activity.id}
                className="flex items-start gap-3 p-3 rounded-lg bg-gray-800/30 border border-gray-700/30"
              >
                <div className="flex-shrink-0 w-2 h-2 rounded-full bg-cyan-400 mt-2" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-white">
                      {activity.action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </span>
                    <span className="text-xs text-gray-400">
                      {activity.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </span>
                  </div>
                  {activity.resourceTitle && (
                    <div className="text-sm text-gray-300 mb-1">
                      {activity.resourceTitle}
                    </div>
                  )}
                  {activity.duration && (
                    <div className="text-xs text-gray-400">
                      Duration: {formatTimeSpent(activity.duration)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function LearnerDetailDrawer({
  isOpen,
  onClose,
  learner,
  curriculum = [],
  activityLog = [],
  onSendMessage,
  onDownloadReport,
  onUpdateProgress
}: LearnerDetailDrawerProps) {
  const [selectedLesson, setSelectedLesson] = useState<CurriculumLesson | null>(null);

  const learnerStats = useMemo(() => {
    if (!learner) return null;

    const totalActivities = learner.lessonsCompleted + learner.materialsCompleted + 
                          learner.quizzesCompleted + learner.assignmentsCompleted;
    const totalPossible = learner.totalLessons + learner.totalMaterials + 
                         learner.totalQuizzes + learner.totalAssignments;

    return {
      completionRate: totalPossible > 0 ? (totalActivities / totalPossible) * 100 : 0,
      averageTimePerActivity: totalActivities > 0 ? learner.timeSpent / totalActivities : 0,
      daysEnrolled: Math.floor((new Date().getTime() - learner.enrolledAt.getTime()) / (1000 * 60 * 60 * 24)),
      daysSinceLastActivity: Math.floor((new Date().getTime() - learner.lastActivity.getTime()) / (1000 * 60 * 60 * 24))
    };
  }, [learner]);

  if (!learner) return null;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full max-w-4xl bg-gradient-to-br from-gray-900 to-gray-800 border-gray-700 overflow-hidden flex flex-col">
        <SheetHeader className="flex-shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={learner.avatar} alt={learner.userName} />
                <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-purple-500 text-white text-lg">
                  {learner.userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <SheetTitle className="text-xl font-bold text-white mb-1">
                  {learner.userName}
                </SheetTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className={cn("text-xs", getStatusColor(learner.enrollmentStatus))}>
                    {learner.enrollmentStatus}
                  </Badge>
                  {learner.needsAttention && (
                    <Badge variant="outline" className="text-xs text-red-400 border-red-400/30">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Needs Attention
                    </Badge>
                  )}
                  {learner.isAheadOfSchedule && (
                    <Badge variant="outline" className="text-xs text-green-400 border-green-400/30">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      Ahead of Schedule
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-gray-400 hover:text-white hover:bg-gray-700/50"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="overview" className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-4 mb-6">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
              <TabsTrigger value="details">Details</TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-hidden">
              <TabsContent value="overview" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-6 pr-4">
                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card className="bg-gray-800/40 border-gray-700/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-2xl font-bold text-white">{learner.overallProgress}%</p>
                              <p className="text-xs text-gray-400">Overall Progress</p>
                            </div>
                            <BarChart3 className="h-8 w-8 text-cyan-400" />
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="bg-gray-800/40 border-gray-700/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-2xl font-bold text-white">{learner.averageScore || 0}%</p>
                              <p className="text-xs text-gray-400">Average Score</p>
                            </div>
                            <Trophy className="h-8 w-8 text-yellow-400" />
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="bg-gray-800/40 border-gray-700/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-2xl font-bold text-white">{formatTimeSpent(learner.timeSpent)}</p>
                              <p className="text-xs text-gray-400">Time Spent</p>
                            </div>
                            <Clock className="h-8 w-8 text-green-400" />
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="bg-gray-800/40 border-gray-700/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-2xl font-bold text-white">{learner.engagementScore}%</p>
                              <p className="text-xs text-gray-400">Engagement</p>
                            </div>
                            <TrendingUp className="h-8 w-8 text-purple-400" />
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Progress Breakdown */}
                    <Card className="bg-gray-800/40 border-gray-700/50">
                      <CardHeader>
                        <CardTitle className="text-white">Progress Breakdown</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-6">
                          <div className="space-y-4">
                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-300">Lessons</span>
                                <span className="text-white">{learner.lessonsCompleted}/{learner.totalLessons}</span>
                              </div>
                              <Progress 
                                value={learner.totalLessons > 0 ? (learner.lessonsCompleted / learner.totalLessons) * 100 : 0} 
                                className="h-2" 
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-300">Materials</span>
                                <span className="text-white">{learner.materialsCompleted}/{learner.totalMaterials}</span>
                              </div>
                              <Progress 
                                value={learner.totalMaterials > 0 ? (learner.materialsCompleted / learner.totalMaterials) * 100 : 0} 
                                className="h-2" 
                              />
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-300">Quizzes</span>
                                <span className="text-white">{learner.quizzesCompleted}/{learner.totalQuizzes}</span>
                              </div>
                              <Progress 
                                value={learner.totalQuizzes > 0 ? (learner.quizzesCompleted / learner.totalQuizzes) * 100 : 0} 
                                className="h-2" 
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-300">Assignments</span>
                                <span className="text-white">{learner.assignmentsCompleted}/{learner.totalAssignments}</span>
                              </div>
                              <Progress 
                                value={learner.totalAssignments > 0 ? (learner.assignmentsCompleted / learner.totalAssignments) * 100 : 0} 
                                className="h-2" 
                              />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Course Information */}
                    <Card className="bg-gray-800/40 border-gray-700/50">
                      <CardHeader>
                        <CardTitle className="text-white">Course Information</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Course</div>
                            <div className="text-white font-medium">{learner.courseName}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Batch</div>
                            <div className="text-white font-medium">{learner.batchName}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Enrolled</div>
                            <div className="text-white">{formatDate(learner.enrolledAt)}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Last Activity</div>
                            <div className="text-white">{formatDate(learner.lastActivity)}</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Quick Actions */}
                    <Card className="bg-gray-800/40 border-gray-700/50">
                      <CardHeader>
                        <CardTitle className="text-white">Quick Actions</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-3">
                          {onSendMessage && (
                            <Button
                              variant="outline"
                              onClick={() => onSendMessage(learner.userId)}
                              className="text-blue-400 border-blue-400/30 hover:bg-blue-400/10"
                            >
                              <MessageSquare className="h-4 w-4 mr-2" />
                              Send Message
                            </Button>
                          )}
                          
                          {onDownloadReport && (
                            <Button
                              variant="outline"
                              onClick={() => onDownloadReport(learner.userId)}
                              className="text-green-400 border-green-400/30 hover:bg-green-400/10"
                            >
                              <Download className="h-4 w-4 mr-2" />
                              Download Report
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="curriculum" className="h-full">
                <ScrollArea className="h-full">
                  <div className="pr-4">
                    {curriculum.length > 0 ? (
                      <CurriculumTree 
                        sections={curriculum} 
                        onLessonClick={setSelectedLesson}
                      />
                    ) : (
                      <div className="text-center py-12">
                        <BookOpen className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                        <p className="text-gray-400">No curriculum data available</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="activity" className="h-full">
                <ScrollArea className="h-full">
                  <div className="pr-4">
                    {activityLog.length > 0 ? (
                      <ActivityTimeline activities={activityLog} />
                    ) : (
                      <div className="text-center py-12">
                        <Clock className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                        <p className="text-gray-400">No activity data available</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="details" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-6 pr-4">
                    {/* Contact Information */}
                    <Card className="bg-gray-800/40 border-gray-700/50">
                      <CardHeader>
                        <CardTitle className="text-white">Contact Information</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex items-center gap-3">
                            <Mail className="h-4 w-4 text-cyan-400" />
                            <span className="text-white">{learner.userEmail}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Learning Statistics */}
                    <Card className="bg-gray-800/40 border-gray-700/50">
                      <CardHeader>
                        <CardTitle className="text-white">Learning Statistics</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Login Streak</div>
                            <div className="text-white font-medium">{learner.loginStreak} days</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Total Logins</div>
                            <div className="text-white font-medium">{learner.totalLogins}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Certificates Earned</div>
                            <div className="text-white font-medium">{learner.certificatesEarned}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-400 mb-1">Badges Earned</div>
                            <div className="text-white font-medium">{learner.badgesEarned}</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {learnerStats && (
                      <Card className="bg-gray-800/40 border-gray-700/50">
                        <CardHeader>
                          <CardTitle className="text-white">Additional Insights</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <div className="text-xs text-gray-400 mb-1">Days Enrolled</div>
                              <div className="text-white font-medium">{learnerStats.daysEnrolled}</div>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400 mb-1">Days Since Last Activity</div>
                              <div className="text-white font-medium">{learnerStats.daysSinceLastActivity}</div>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400 mb-1">Avg Time Per Activity</div>
                              <div className="text-white font-medium">{formatTimeSpent(learnerStats.averageTimePerActivity)}</div>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400 mb-1">Completion Rate</div>
                              <div className="text-white font-medium">{Math.round(learnerStats.completionRate)}%</div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}