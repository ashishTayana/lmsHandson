'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiClient, TrainerLearnerOverview } from '@/lib/api-client';
import { LearnerNotesPanel } from './learner-notes-panel';
import { ArrowLeft, BadgeCheck, BookOpen, CalendarDays, Loader2, Mail, Phone, Trash2, UserPlus, Users } from 'lucide-react';
import { formatInvitationStatus, formatJoinedBy } from '@/lib/learner-status';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/error';

interface LearnerProfileViewProps {
  learnerId: string;
  backHref?: string;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function formatPhone(phone?: string | null) {
  return phone ? phone : 'Not provided';
}

export function LearnerProfileView({ learnerId, backHref = '/admin/learners' }: LearnerProfileViewProps) {
  const router = useRouter();
  const [data, setData] = useState<TrainerLearnerOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const overview = await apiClient.getLearnerOverview(learnerId);
        if (!isMounted) return;
        setData(overview);
      } catch (err) {
        console.error('[LearnerProfileView] Failed to load learner overview', err);
        if (isMounted) {
          setError('Unable to load learner overview. Please try again later.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [learnerId]);

  const handleGoBack = () => {
    router.push(backHref);
  };

  const handleDeleteLearner = async () => {
    setIsDeleting(true);
    try {
      await apiClient.deleteUser(learnerId);
      toast.success('Learner deleted successfully.');
      setIsDeleteDialogOpen(false);
      router.push(backHref);
    } catch (err) {
      console.error('[LearnerProfileView] Failed to delete learner', err);
      toast.error(getApiErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        <p>Loading learner profile…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">{error ?? 'Learner data is unavailable.'}</p>
        <Button onClick={handleGoBack} variant="outline" size="sm" className="w-fit">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to learners
        </Button>
      </div>
    );
  }

  const { learner, summary, batches } = data;
  const joinedAt = learner.createdAt ? dateFormatter.format(new Date(learner.createdAt)) : 'Unknown';
  const joinedByLabel = formatJoinedBy(learner.joinedBy);
  const invitationStatusLabel = formatInvitationStatus(learner.joinedBy, learner.joiningStatus);
  const stats = [
    { label: 'Total Batches', value: summary.totalBatches, description: 'Active and historical batch enrollments.' },
    { label: 'Courses Completed', value: summary.coursesCompleted, description: 'Completed enrollments across assigned courses.' },
    { label: 'In-progress Courses', value: summary.inProgressCourses, description: 'Courses currently underway.' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={handleGoBack} className="h-auto px-2 text-primary hover:text-primary">
            <ArrowLeft className="h-4 w-4" />
            <span className="sr-only">Back to learners</span>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Learner Profile</h1>
            <p className="text-sm text-muted-foreground">Detailed progress and engagement overview.</p>
          </div>
        </div>
        <Button variant="destructive" size="sm" onClick={() => setIsDeleteDialogOpen(true)}>
          {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
          Delete Learner
        </Button>
      </div>

      <Card className="shadow-sm border-muted/40">
        <CardContent className="flex flex-col gap-6 py-6 md:flex-row md:items-center">
          <Avatar className="h-20 w-20 border border-primary/20">
            <AvatarImage src={learner.avatarUrl ?? undefined} alt={learner.name} />
            <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
              {learner.name?.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'L'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <h2 className="text-xl font-semibold text-foreground">{learner.name}</h2>
            <div className="space-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Mail className="h-4 w-4" />{learner.email}</span>
              <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{formatPhone(learner.phone)}</span>
              <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />Joined {joinedAt}</span>
              <span className="flex items-center gap-1"><UserPlus className="h-4 w-4" />Joined By {joinedByLabel}</span>
              <span className="flex items-center gap-1"><BadgeCheck className="h-4 w-4" />Invitation Status {invitationStatusLabel}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label} className="border-muted/40">
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-3xl font-semibold">{stat.value}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-sm text-muted-foreground">{stat.description}</CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Overview</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="space-y-4 pt-4">
          <Card className="border-muted/40">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Batch Enrollment Overview
              </CardTitle>
              <CardDescription>
                Track progress by batch and understand where the learner is thriving or needs support.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {batches.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
                  <BookOpen className="h-6 w-6" />
                  <p>No batch enrollments found for this learner.</p>
                </div>
              ) : (
                batches.map((batch) => {
                  const progress = Math.max(0, Math.min(100, Math.round(batch.progress ?? 0)));
                  const statusLabel = batch.status.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
                  return (
                    <div key={`${batch.id}-${batch.courseId}`} className="rounded-lg border border-muted/40 bg-muted/10 p-4 shadow-sm space-y-3">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-foreground">{batch.name}</h3>
                          <p className="text-sm text-muted-foreground">Course: {batch.courseTitle}</p>
                          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                            {batch.startDate && <span>Start: {dateFormatter.format(new Date(batch.startDate))}</span>}
                            {batch.endDate && <span>End: {dateFormatter.format(new Date(batch.endDate))}</span>}
                            <span>Status: {statusLabel}</span>
                          </div>
                        </div>
                        <span className="text-sm font-medium text-muted-foreground">{progress}% complete</span>
                      </div>
                      <div className="space-y-2">
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-muted-foreground">
                          {progress === 100 ? 'Great job! This course is completed.' : 'Learner is actively progressing through this course.'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="notes" className="pt-4">
          <LearnerNotesPanel learnerId={learnerId} />
        </TabsContent>
      </Tabs>
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete learner account</DialogTitle>
            <DialogDescription>
              This action will permanently remove the learner and all of their associated records. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteLearner} disabled={isDeleting}>
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete learner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default LearnerProfileView;
