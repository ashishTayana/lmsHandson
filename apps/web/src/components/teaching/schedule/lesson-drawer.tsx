'use client';

import React from 'react';
import { X, Clock, Users, MapPin, Calendar, BookOpen, FileText, ExternalLink, Download } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface LessonMaterial {
  id: string;
  title: string;
  type: 'pdf' | 'video' | 'audio' | 'document' | 'link' | 'image';
  url?: string;
  description?: string;
  isRequired: boolean;
  sizeBytes?: number;
  duration?: number; // in minutes
}

interface LessonEvent {
  id: string;
  title: string;
  description?: string;
  start: Date;
  end: Date;
  type: string;
  status: string;
  courseId: string;
  batchId: string;
  lessonId?: string;
  courseName?: string;
  batchName?: string;
  location?: string;
  attendees?: number;
  totalStudents?: number;
  instructorName?: string;
  duration?: number;
  materials?: LessonMaterial[];
  learningObjectives?: string[];
  prerequisites?: string[];
  metadata?: {
    zoomLink?: string;
    recordingUrl?: string;
    assignmentIds?: string[];
  };
}

interface LessonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lesson: LessonEvent | null;
  onViewRoster?: (batchId: string) => void;
  onPreviewMaterial?: (material: LessonMaterial) => void;
  onDownloadMaterial?: (material: LessonMaterial) => void;
}

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'upcoming': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'completed': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function getTypeColor(type: string): string {
  switch (type.toLowerCase()) {
    case 'lesson': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    case 'assessment': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
    case 'lab': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'workshop': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function getMaterialIcon(type: string) {
  switch (type.toLowerCase()) {
    case 'pdf': return FileText;
    case 'video': return BookOpen;
    case 'audio': return BookOpen;
    case 'document': return FileText;
    case 'link': return ExternalLink;
    case 'image': return FileText;
    default: return FileText;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDateTime(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins > 0 ? `${mins}m` : ''}`;
  }
  return `${mins}m`;
}

export function LessonDrawer({ 
  isOpen, 
  onClose, 
  lesson, 
  onViewRoster, 
  onPreviewMaterial, 
  onDownloadMaterial 
}: LessonDrawerProps) {
  if (!lesson) return null;

  const attendanceRate = lesson.totalStudents ? 
    Math.round((lesson.attendees || 0) / lesson.totalStudents * 100) : 0;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full max-w-2xl bg-gradient-to-br from-gray-900 to-gray-800 border-gray-700">
        <SheetHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl font-bold text-white mb-2 pr-4">
                {lesson.title}
              </SheetTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className={cn("text-xs", getStatusColor(lesson.status))}>
                  {lesson.status}
                </Badge>
                <Badge variant="outline" className={cn("text-xs", getTypeColor(lesson.type))}>
                  {lesson.type}
                </Badge>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-gray-400 hover:text-white hover:bg-gray-700/50 ml-2"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          {/* Basic Information */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="bg-gray-800/40 border-gray-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4 text-cyan-400" />
                  <span className="text-sm font-medium text-gray-300">Schedule</span>
                </div>
                <div className="text-white text-sm">
                  {formatDateTime(lesson.start)}
                </div>
                <div className="text-gray-400 text-xs mt-1">
                  {lesson.duration && `Duration: ${formatDuration(lesson.duration)}`}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-800/40 border-gray-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4 text-purple-400" />
                  <span className="text-sm font-medium text-gray-300">Attendance</span>
                </div>
                <div className="text-white text-sm">
                  {lesson.attendees || 0} / {lesson.totalStudents || 0}
                </div>
                <div className="text-gray-400 text-xs mt-1">
                  {attendanceRate}% attendance rate
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Course and Batch Info */}
          <Card className="bg-gray-800/40 border-gray-700/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-300">Course Details</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-400 mb-1">Course</div>
                  <div className="text-white text-sm">{lesson.courseName}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 mb-1">Batch</div>
                  <div className="flex items-center gap-2">
                    <span className="text-white text-sm">{lesson.batchName}</span>
                    {onViewRoster && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onViewRoster(lesson.batchId)}
                        className="text-xs h-6 px-2 text-cyan-400 border-cyan-400/30 hover:bg-cyan-400/10"
                      >
                        View Roster
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              
              {lesson.location && (
                <div className="mt-4">
                  <div className="text-xs text-gray-400 mb-1">Location</div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-orange-400" />
                    <span className="text-white text-sm">{lesson.location}</span>
                  </div>
                </div>
              )}

              {lesson.instructorName && (
                <div className="mt-4">
                  <div className="text-xs text-gray-400 mb-1">Instructor</div>
                  <div className="text-white text-sm">{lesson.instructorName}</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Description */}
          {lesson.description && (
            <Card className="bg-gray-800/40 border-gray-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-gray-300">Description</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-white text-sm leading-relaxed">{lesson.description}</p>
              </CardContent>
            </Card>
          )}

          {/* Learning Objectives */}
          {lesson.learningObjectives && lesson.learningObjectives.length > 0 && (
            <Card className="bg-gray-800/40 border-gray-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-gray-300">Learning Objectives</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ul className="space-y-2">
                  {lesson.learningObjectives.map((objective, index) => (
                    <li key={index} className="flex items-start gap-2 text-white text-sm">
                      <span className="text-cyan-400 mt-1">•</span>
                      <span>{objective}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Materials */}
          {lesson.materials && lesson.materials.length > 0 && (
            <Card className="bg-gray-800/40 border-gray-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-gray-300">Materials & Resources</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-3">
                  {lesson.materials.map((material) => {
                    const Icon = getMaterialIcon(material.type);
                    return (
                      <div 
                        key={material.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-gray-700/50 border border-gray-600/30"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Icon className="h-4 w-4 text-cyan-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-white text-sm font-medium truncate">
                                {material.title}
                              </span>
                              {material.isRequired && (
                                <Badge variant="outline" className="text-xs text-red-400 border-red-400/30">
                                  Required
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 mt-1">
                              <span className="text-xs text-gray-400 capitalize">{material.type}</span>
                              {material.sizeBytes && (
                                <span className="text-xs text-gray-400">
                                  {formatFileSize(material.sizeBytes)}
                                </span>
                              )}
                              {material.duration && (
                                <span className="text-xs text-gray-400">
                                  {formatDuration(material.duration)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-3">
                          {onPreviewMaterial && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onPreviewMaterial(material)}
                              className="text-cyan-400 hover:bg-cyan-400/10 h-8 w-8 p-0"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          )}
                          {onDownloadMaterial && material.url && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDownloadMaterial(material)}
                              className="text-gray-400 hover:bg-gray-700/50 h-8 w-8 p-0"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quick Actions */}
          <Card className="bg-gray-800/40 border-gray-700/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-300">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 gap-3">
                {lesson.metadata?.zoomLink && (
                  <Button
                    variant="outline"
                    className="text-blue-400 border-blue-400/30 hover:bg-blue-400/10"
                    onClick={() => window.open(lesson.metadata?.zoomLink, '_blank')}
                  >
                    Join Meeting
                  </Button>
                )}
                {lesson.metadata?.recordingUrl && (
                  <Button
                    variant="outline"
                    className="text-purple-400 border-purple-400/30 hover:bg-purple-400/10"
                    onClick={() => window.open(lesson.metadata?.recordingUrl, '_blank')}
                  >
                    View Recording
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="text-green-400 border-green-400/30 hover:bg-green-400/10"
                >
                  Take Attendance
                </Button>
                <Button
                  variant="outline"
                  className="text-orange-400 border-orange-400/30 hover:bg-orange-400/10"
                >
                  Send Reminder
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
}