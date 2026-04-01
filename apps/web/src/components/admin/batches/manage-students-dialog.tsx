'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { Search, UserPlus, UserMinus, Users, Mail, Calendar } from 'lucide-react';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  enrolledAt?: string;
  status: 'active' | 'inactive';
  progress: number;
}

interface Batch {
  id: string;
  name: string;
  studentCount: number;
  maxStudents: number;
  courseName: string;
}

interface ManageStudentsDialogProps {
  open: boolean;
  batch: Batch | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function ManageStudentsDialog({ open, batch, onClose, onSuccess }: ManageStudentsDialogProps) {
  const [enrolledStudents, setEnrolledStudents] = useState<Student[]>([]);
  const [availableStudents, setAvailableStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (open && batch) {
      fetchStudents();
    }
  }, [open, batch]);

  const fetchStudents = async () => {
    if (!batch) return;
    
    setIsLoading(true);
    try {
      // Fetch enrolled students for this batch
      const enrolled = await apiClient.getBatchStudents(batch.id);
      setEnrolledStudents(enrolled?.map(enrollment => {
        const user = enrollment.user;
        const nameParts = user.name?.split(' ') || ['', ''];
        return {
          id: user.id,
          firstName: nameParts[0] || '',
          lastName: nameParts.slice(1).join(' ') || '',
          email: user.email,
          status: 'active' as const,
          progress: enrollment.progressPct || 0,
          enrolledAt: enrollment.createdAt
        };
      }) || []);
      
      // Fetch available students (not enrolled in this batch)
      const available = await apiClient.getAvailableStudents(batch.id);
      setAvailableStudents(available?.map(person => {
        const nameParts = person.name?.split(' ') || ['', ''];
        return {
          id: person.id,
          firstName: nameParts[0] || '',
          lastName: nameParts.slice(1).join(' ') || '',
          email: person.email,
          avatar: person.avatar,
          status: 'active' as const,
          progress: 0
        };
      }) || []);
    } catch (error) {
      console.error('Failed to load students:', error);
      toast.error('Failed to load students. Please try again.');
      // Set empty arrays on error
      setEnrolledStudents([]);
      setAvailableStudents([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnrollStudent = async (student: Student) => {
    if (!batch) return;
    
    try {
      await apiClient.enrollStudentInBatch(batch.id, student.id);
      
      // Update local state optimistically
      setAvailableStudents(prev => prev.filter(s => s.id !== student.id));
      setEnrolledStudents(prev => [...prev, { ...student, enrolledAt: new Date().toISOString(), progress: 0 }]);
      
      toast.success(`${student.firstName} ${student.lastName} has been enrolled in the batch.`);
      onSuccess(); // Trigger parent component refresh
    } catch (error) {
      console.error('Failed to enroll student:', error);
      toast.error('Failed to enroll student. Please try again.');
    }
  };

  const handleUnenrollStudent = async (student: Student) => {
    if (!batch) return;
    
    try {
      await apiClient.unenrollStudentFromBatch(batch.id, student.id);
      
      // Update local state optimistically
      setEnrolledStudents(prev => prev.filter(s => s.id !== student.id));
      setAvailableStudents(prev => [...prev, { ...student, enrolledAt: undefined, progress: 0 }]);
      toast.success(`${student.firstName} ${student.lastName} has been removed from the batch.`);
    } catch (error) {
      toast.error('Failed to remove student');
    }
  };

  const filteredAvailableStudents = availableStudents.filter(student =>
    !searchQuery || 
    student.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredEnrolledStudents = enrolledStudents.filter(student =>
    !searchQuery || 
    student.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const StudentCard = ({ student, isEnrolled, onAction }: { 
    student: Student; 
    isEnrolled: boolean; 
    onAction: (student: Student) => void; 
  }) => (
    <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 hover:bg-surface-100/30 transition-colors">
      <div className="flex items-center space-x-3">
        <Avatar className="h-10 w-10">
          <AvatarImage src={student.avatar} alt={student.email} />
          <AvatarFallback className="bg-primary/10 border border-primary/20 text-primary">
            {student.firstName.charAt(0)}{student.lastName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="font-medium text-foreground">
            {student.firstName} {student.lastName}
          </div>
          <div className="text-sm text-muted-foreground flex items-center space-x-2">
            <Mail className="h-3 w-3" />
            <span>{student.email}</span>
          </div>
          {isEnrolled && student.enrolledAt && (
            <div className="text-xs text-muted-foreground flex items-center space-x-2 mt-1">
              <Calendar className="h-3 w-3" />
              <span>Enrolled: {new Date(student.enrolledAt).toLocaleDateString()}</span>
              {student.progress > 0 && (
                <>
                  <span>•</span>
                  <span>Progress: {student.progress}%</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <Button
        size="sm"
        variant={isEnrolled ? "destructive" : "default"}
        onClick={() => onAction(student)}
        className=""
      >
        {isEnrolled ? (
          <>
            <UserMinus className="h-4 w-4 mr-2" />
            Remove
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4 mr-2" />
            Enroll
          </>
        )}
      </Button>
    </div>
  );

  if (!batch) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-stone-50 border-gray-200 max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Manage Learners</DialogTitle>
          <DialogDescription>
            Enroll or remove learners from <span className="font-medium">{batch.name}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Batch Info */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-surface-100/50 border border-border/30">
            <div className="flex items-center space-x-3">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <div className="font-medium">{batch.courseName}</div>
                <div className="text-sm text-muted-foreground">
                  {enrolledStudents.length} / {batch.maxStudents} students enrolled
                </div>
              </div>
            </div>
            <Badge variant="outline" className="border-primary/30 text-primary">
              {Math.round((enrolledStudents.length / batch.maxStudents) * 100)}% Capacity
            </Badge>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search students by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-surface-100 border-border/50 focus:border-primary/50"
            />
          </div>

          {/* Tabs */}
          <Tabs defaultValue="enrolled" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-surface-100">
              <TabsTrigger value="enrolled" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Enrolled ({enrolledStudents.length})
              </TabsTrigger>
              <TabsTrigger value="available" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Available ({availableStudents.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="enrolled" className="space-y-3 max-h-96 overflow-y-auto">
              {filteredEnrolledStudents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'No enrolled learners match your search' : 'No learners enrolled yet'}
                </div>
              ) : (
                filteredEnrolledStudents.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    isEnrolled={true}
                    onAction={handleUnenrollStudent}
                  />
                ))
              )}
            </TabsContent>

            <TabsContent value="available" className="space-y-3 max-h-96 overflow-y-auto">
              {filteredAvailableStudents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'No available learners match your search' : 'No learners available for enrollment'}
                </div>
              ) : (
                filteredAvailableStudents.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    isEnrolled={false}
                    onAction={handleEnrollStudent}
                  />
                ))
              )}
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}