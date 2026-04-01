'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiClient, PersonDto, Batch } from '@/lib/api-client';
import { toast } from 'sonner';
import { 
  Search, 
  UserPlus, 
  Users, 
  Mail, 
  ArrowLeft,
  X,
  Loader2,
  Plus,
  Check,
  AlertCircle
} from 'lucide-react';

interface LearnerDrawerProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  batch: Batch | null;
}

export function LearnerDrawer({ open, onClose, onSuccess, batch }: LearnerDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [availableLearners, setAvailableLearners] = useState<PersonDto[]>([]);
  const [selectedLearners, setSelectedLearners] = useState<PersonDto[]>([]);
  const [isLoadingLearners, setIsLoadingLearners] = useState(false);
  const [isAddingLearners, setIsAddingLearners] = useState(false);
  const [currentEnrollments, setCurrentEnrollments] = useState<string[]>([]);
  const [showAllSelectedChips, setShowAllSelectedChips] = useState(false);

  const MAX_VISIBLE_SELECTED = 3;
  const isShowingAllSelected = showAllSelectedChips || selectedLearners.length <= MAX_VISIBLE_SELECTED;
  const visibleSelectedLearners = isShowingAllSelected
    ? selectedLearners
    : selectedLearners.slice(0, MAX_VISIBLE_SELECTED);
  const hiddenSelectedCount = selectedLearners.length - visibleSelectedLearners.length;

  useEffect(() => {
    if (selectedLearners.length <= MAX_VISIBLE_SELECTED && showAllSelectedChips) {
      setShowAllSelectedChips(false);
    }
  }, [selectedLearners.length, showAllSelectedChips]);

  // Handle ESC key to close drawer
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        handleClose();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [open]);

  // Load current enrollments and all learners when drawer opens
  useEffect(() => {
    if (open && batch) {
      loadCurrentEnrollments();
      loadAllLearners(); // Load all learners immediately
    } else {
      // Reset state when closing
      setSearchQuery('');
      setAvailableLearners([]);
      setSelectedLearners([]);
      setCurrentEnrollments([]);
    }
  }, [open, batch]);

  // Search for learners with debouncing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim() && batch) {
        searchLearners(searchQuery);
      } else if (batch) {
        // If search is empty, load all learners instead of clearing
        loadAllLearners();
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, batch, currentEnrollments]);

  const loadCurrentEnrollments = async () => {
    if (!batch) return;
    
    try {
      const enrollments = await apiClient.getBatchEnrollments(batch.id);
      const enrolledPersonIds = enrollments.map(e => e.userId || e.personId).filter(Boolean) as string[];
      setCurrentEnrollments(enrolledPersonIds);
      
      // Pre-select currently enrolled learners by converting them to PersonDto format
      const enrolledLearners: PersonDto[] = enrollments
        .filter(e => e.user || e.person)
        .map(e => {
          const user = e.user || e.person;
          return {
            id: user!.id,
            name: user!.name,
            email: user!.email,
            role: user!.role || 'learner',
            status: 'LEARNER_ACTIVE' as const,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          } as PersonDto;
        });
      
      setSelectedLearners(enrolledLearners);
    } catch (error) {
      console.error('Failed to load current enrollments:', error);
      toast.error('Failed to load current enrollments');
    }
  };

  const loadAllLearners = async () => {
    if (!batch) return;
    
    try {
      setIsLoadingLearners(true);
      const response = await apiClient.searchPeople({ 
        search: '', // Empty search to get all
        limit: 100 
      });
      
      // Include all learners (including currently enrolled ones)
      const availableResults = response.people;
      setAvailableLearners(availableResults);
    } catch (error) {
      console.error('Failed to load all learners:', error);
      if (error instanceof Error && !error.message.includes('abort')) {
        toast.error('Failed to load learners');
      }
      setAvailableLearners([]);
    } finally {
      setIsLoadingLearners(false);
    }
  };

  const searchLearners = async (query: string) => {
    if (!batch) return;
    
    try {
      setIsLoadingLearners(true);
      const response = await apiClient.searchPeople({
        statuses: ['CANDIDATE_FREE', 'CANDIDATE_PAID'],
        search: query,
        page: 1,
        limit: 50
      });
      
      // Include all learners (including currently enrolled ones)
      const availableResults = response.people;
      
      setAvailableLearners(availableResults);
    } catch (error) {
      console.error('Error searching learners:', error);
      // Only show error if it's not just a network abort or similar
      if (error instanceof Error && !error.message.includes('abort')) {
        toast.error('Failed to search learners');
      }
      setAvailableLearners([]);
    } finally {
      setIsLoadingLearners(false);
    }
  };

  const toggleLearnerSelection = (learner: PersonDto) => {
    setSelectedLearners(prev => {
      const isSelected = prev.some(l => l.id === learner.id);
      if (isSelected) {
        return prev.filter(l => l.id !== learner.id);
      } else {
        return [...prev, learner];
      }
    });
  };

  const handleAddLearners = async () => {
    console.log('🔧 handleAddLearners called');
    if (!batch) {
      console.log('❌ No batch found');
      return;
    }

    // Find learners to add (selected but not currently enrolled)
    const newLearners = selectedLearners.filter(learner => !currentEnrollments.includes(learner.id));
    
    // Find learners to remove (currently enrolled but not selected)
    const learnersToRemove = currentEnrollments.filter(enrolledId => 
      !selectedLearners.some(selected => selected.id === enrolledId)
    );

    console.log('📊 Changes analysis:', {
      selectedLearners: selectedLearners.map(l => ({ id: l.id, name: l.name })),
      currentEnrollments,
      newLearners: newLearners.map(l => ({ id: l.id, name: l.name })),
      learnersToRemove,
      batchId: batch.id
    });

    // Check if there are any changes to make
    if (newLearners.length === 0 && learnersToRemove.length === 0) {
      console.log('ℹ️ No changes detected');
      toast.info('No changes to make');
      return;
    }

    // Check if adding NEW learners would exceed capacity
    const currentCount = batch.enrollmentCount || batch.currentEnrollments || 0;
    const finalCount = currentCount + newLearners.length - learnersToRemove.length;
    if (finalCount > batch.maxEnrollments) {
      toast.error(
        `Changes would exceed batch capacity. Current: ${currentCount}, Final: ${finalCount}, Max allowed: ${batch.maxEnrollments}`
      );
      return;
    }

    try {
      console.log('🚀 Starting enrollment update process');
      setIsAddingLearners(true);
      let addedCount = 0;
      let removedCount = 0;

      // Remove learners first
      if (learnersToRemove.length > 0) {
        console.log('🗑️ Removing learners:', learnersToRemove);
        for (const learnerIdToRemove of learnersToRemove) {
          console.log(`🗑️ Calling unenrollStudentFromBatch(${batch.id}, ${learnerIdToRemove})`);
          await apiClient.unenrollStudentFromBatch(batch.id, learnerIdToRemove);
          console.log(`✅ Successfully removed ${learnerIdToRemove}`);
          removedCount++;
        }
      }
      
      // Add new learners
      if (newLearners.length > 0) {
        const userIds = newLearners.map(learner => learner.id);
        console.log('➕ Adding learners:', userIds);
        console.log(`➕ Calling addBatchLearners(${batch.id}, [${userIds.join(', ')}])`);
        await apiClient.addBatchLearners(batch.id, userIds);
        console.log(`✅ Successfully added ${userIds.length} learners`);
        addedCount = userIds.length;
      }

      // Show success message based on what was done
      if (addedCount > 0 && removedCount > 0) {
        toast.success(`Successfully added ${addedCount} and removed ${removedCount} learner(s)`);
      } else if (addedCount > 0) {
        toast.success(`Successfully added ${addedCount} learner(s) to the batch`);
      } else if (removedCount > 0) {
        toast.success(`Successfully removed ${removedCount} learner(s) from the batch`);
      }
      
      // Reset form and close drawer
      setSelectedLearners([]);
      setSearchQuery('');
      setAvailableLearners([]);
      onSuccess();
    } catch (error) {
      console.error('❌ Error updating batch learners:', error);
      console.error('❌ Full error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        error
      });
      toast.error('Failed to update batch learners');
    } finally {
      console.log('🔄 Setting isAddingLearners to false');
      setIsAddingLearners(false);
    }
  };

  const handleSelectAll = () => {
    const isAllSelected = availableLearners.length > 0 && 
      availableLearners.every(learner => selectedLearners.some(s => s.id === learner.id));
    
    if (isAllSelected) {
      // Deselect all
      setSelectedLearners(prev => 
        prev.filter(selected => !availableLearners.some(available => available.id === selected.id))
      );
    } else {
      // Select all
      const newSelections = availableLearners.filter(learner => 
        !selectedLearners.some(s => s.id === learner.id)
      );
      setSelectedLearners(prev => [...prev, ...newSelections]);
    }
  };

  const handleClose = () => {
    if (!isAddingLearners) {
      const hasSelections = selectedLearners.length > 0;
      
      if (hasSelections) {
        if (!confirm('You have selected learners. Are you sure you want to close without adding them?')) {
          return;
        }
      }
      
      setSelectedLearners([]);
      setSearchQuery('');
      setAvailableLearners([]);
      onClose();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  if (!open || !batch) return null;

  const isAllSelected = availableLearners.length > 0 && 
    availableLearners.every(learner => selectedLearners.some(s => s.id === learner.id));

  const currentCount = batch.enrollmentCount || batch.currentEnrollments || 0;
  const remainingCapacity = batch.maxEnrollments - currentCount;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="bg-background border-border/50 max-w-[700px] max-h-[90vh] p-0 gap-0">
        <div className="flex flex-col h-full max-h-[90vh]">
          {/* Header */}
          <DialogHeader className="flex-shrink-0 p-4 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClose}
                  disabled={isAddingLearners}
                  className="p-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                  <DialogTitle className="text-xl font-bold text-foreground">Add Learners</DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Add learners to "{batch?.name}"
                  </DialogDescription>
                </div>
              </div>
            </div>
          </DialogHeader>

          {/* Batch Info */}
          <div className="flex-shrink-0 p-4 bg-muted/20 border-b border-border/50">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xl font-bold text-foreground">
                  {currentCount}/{batch.maxEnrollments || 0}
                </div>
                <div className="text-xs text-muted-foreground">Current Capacity</div>
              </div>
              <div>
                <div className="text-xl font-bold text-primary">
                  {remainingCapacity >= 0 ? remainingCapacity : 'N/A'}
                </div>
                <div className="text-xs text-muted-foreground">Available Spots</div>
              </div>
              <div>
                <div className="text-xl font-bold text-accent">
                  {selectedLearners.length}
                </div>
                <div className="text-xs text-muted-foreground">Selected</div>
              </div>
            </div>
            
            {remainingCapacity <= 5 && remainingCapacity > 0 && (
              <div className="mt-4 p-3 bg-warning/10 border border-warning/20 rounded-lg">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 text-warning" />
                  <span className="text-sm text-warning">
                    Only {remainingCapacity} spot{remainingCapacity !== 1 ? 's' : ''} remaining in this batch
                  </span>
                </div>
              </div>
            )}
            
            {remainingCapacity <= 0 && (
              <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-sm text-destructive">
                    This batch is at full capacity
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Search Section */}
          <div className="flex-shrink-0 p-3">
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 text-base border-border/50 focus:border-primary/50 bg-background"
                  disabled={isAddingLearners}
                />
              </div>
              
              {availableLearners.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {availableLearners.length} learner{availableLearners.length !== 1 ? 's' : ''} {searchQuery ? 'found' : 'available'}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={isAddingLearners}
                    className="text-xs"
                  >
                    {isAllSelected ? 'Deselect All' : 'Select All'}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Results Section */}
          <div className="flex-1 overflow-y-auto px-6">
            {isLoadingLearners ? (
              <div className="text-center py-12">
                <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin text-primary" />
                <p className="text-muted-foreground">Searching for learners...</p>
              </div>
            ) : availableLearners.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium mb-2">No learners found</p>
                <p className="text-sm">{searchQuery ? 'Try a different search term' : 'No learners available'}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {availableLearners.map((learner) => {
                  const isSelected = selectedLearners.some(l => l.id === learner.id);
                  const isAlreadyEnrolled = currentEnrollments.includes(learner.id);
                  return (
                    <div
                      key={learner.id}
                      className={`flex items-center space-x-4 p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                        isSelected 
                          ? isAlreadyEnrolled
                            ? 'border-green-500 bg-green-50 dark:bg-green-500/20 dark:text-foreground shadow-sm scale-[1.02]' 
                            : 'border-primary bg-primary/5 dark:bg-primary/20 dark:text-foreground shadow-sm scale-[1.02]' 
                          : 'border-border/50 hover:border-border hover:bg-muted/20'
                      }`}
                      onClick={() => toggleLearnerSelection(learner)}
                    >
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                        isSelected 
                          ? isAlreadyEnrolled
                            ? 'border-green-500 bg-green-500'
                            : 'border-primary bg-primary'
                          : 'border-border/50'
                      }`}>
                        {isSelected && (
                          <Check className="w-3 h-3 text-white" />
                        )}
                      </div>
                      
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={learner.avatar} alt={learner.name} />
                        <AvatarFallback>
                          {learner.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-foreground truncate">{learner.name}</div>
                        <div className="text-sm text-muted-foreground flex items-center space-x-1">
                          <Mail className="h-3 w-3" />
                          <span className="truncate">{learner.email}</span>
                        </div>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {(learner as any).role || 'learner'}
                          </Badge>
                          {isAlreadyEnrolled && (
                            <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-500/30 dark:text-green-50">
                              Already Enrolled
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <Badge 
                        variant={learner.status === 'CANDIDATE_PAID' ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {learner.status === 'CANDIDATE_PAID' ? 'Paid' : 'Free'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Learners Summary */}
          {selectedLearners.length > 0 && (
            <div className="flex-shrink-0 p-4 border-t border-border/50 bg-muted/10">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-foreground">
                    Selected Learners ({selectedLearners.length})
                  </h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedLearners([])}
                    disabled={isAddingLearners}
                    className="text-xs"
                  >
                    Clear All
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {visibleSelectedLearners.map((learner) => (
                    <Badge
                      key={learner.id}
                      variant="secondary"
                      className="cursor-pointer px-2 py-1 text-xs hover:bg-destructive/10 hover:text-destructive transition-colors"
                      onClick={() => toggleLearnerSelection(learner)}
                    >
                      {learner.name} ×
                    </Badge>
                  ))}
                  {hiddenSelectedCount > 0 && (
                    <Badge
                      variant="outline"
                      className="text-xs text-muted-foreground bg-background/80 px-2 py-1 cursor-pointer"
                      onClick={() => setShowAllSelectedChips(true)}
                    >
                      +{hiddenSelectedCount} more
                    </Badge>
                  )}
                </div>
                
                {showAllSelectedChips && selectedLearners.length > MAX_VISIBLE_SELECTED && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline"
                    onClick={() => setShowAllSelectedChips(false)}
                  >
                    Show less
                  </button>
                )}
                
                {selectedLearners.length > remainingCapacity && (
                  <div className="text-xs text-destructive">
                    ⚠️ You've selected {selectedLearners.length} learners but only {remainingCapacity} spots are available
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex-shrink-0 flex items-center justify-between p-4 border-t border-border/50 bg-muted/20">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isAddingLearners}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddLearners}
              disabled={isAddingLearners}
              className="min-w-[140px]"
            >
              {isAddingLearners ? (
                <div className="flex items-center space-x-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Updating...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <UserPlus className="h-4 w-4" />
                  <span>Update Enrollment</span>
                </div>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}