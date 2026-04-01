import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CheckCircle2, Clock, AlertTriangle, RefreshCw } from 'lucide-react'
import { CompletionProgressIndicator, CompletionRequirementsIndicator } from './completion-progress-indicator'
import { useLessonCompletionStatus, useLessonProgressBreakdown } from '@/hooks/use-completion-status'
import { cn } from '@/lib/utils'

interface LessonCompletionPanelProps {
  lessonId: string
  lessonTitle?: string
  onCompletionChange?: (isComplete: boolean) => void
  className?: string
}

export function LessonCompletionPanel({
  lessonId,
  lessonTitle = 'Lesson',
  onCompletionChange,
  className
}: LessonCompletionPanelProps) {
  const {
    status,
    isLoading: statusLoading,
    error: statusError,
    refetch: refetchStatus,
    markLessonComplete,
    markMaterialComplete
  } = useLessonCompletionStatus(lessonId)

  const {
    progress,
    isLoading: progressLoading,
    error: progressError,
    refetch: refetchProgress
  } = useLessonProgressBreakdown(lessonId)

  const isLoading = statusLoading || progressLoading
  const hasError = statusError || progressError

  const handleCompleteLesson = async () => {
    const success = await markLessonComplete()
    if (success) {
      onCompletionChange?.(true)
      refetchProgress()
    }
  }

  const handleCompleteMaterial = async (materialId: string) => {
    const success = await markMaterialComplete(materialId)
    if (success) {
      refetchProgress()
    }
  }

  const handleRefresh = () => {
    refetchStatus()
    refetchProgress()
  }

  if (hasError) {
    return (
      <Card className={cn('border-red-200', className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-sm">Failed to load completion data</span>
            <Button variant="ghost" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-3 w-3" />
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (isLoading || !status || !progress) {
    return (
      <Card className={cn('', className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="text-sm">Loading completion data...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={cn('', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">{lessonTitle} Completion</CardTitle>
          <Button variant="ghost" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-3 w-3" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Overall Progress */}
        <div>
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium">Overall Progress</span>
            <span className="text-muted-foreground">{status.completedMaterials}/{status.totalMaterials} items</span>
          </div>
          <CompletionProgressIndicator
            completionPercent={status.completionPercent}
            isComplete={status.isComplete}
            isCompletable={status.isCompletable}
            totalMaterials={status.totalMaterials}
            completedMaterials={status.completedMaterials}
            validationIssues={status.validationIssues}
            showDetails={true}
            size="lg"
          />
        </div>

        <Separator />

        {/* Materials/Items Progress */}
        <div>
          <h4 className="text-sm font-medium mb-3">Lesson Items Progress</h4>
          <div className="space-y-2">
            {progress.materialProgress.map((material) => (
              <div key={material.id} className="flex items-center justify-between p-2 rounded-lg border bg-card">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium">{material.title}</span>
                    <Badge variant={material.isComplete ? 'secondary' : 'outline'} className="text-xs">
                      {material.completionPercent}%
                    </Badge>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1">
                    <div 
                      className={cn(
                        'h-1 rounded-full transition-all duration-200',
                        material.isComplete ? 'bg-green-600' : 'bg-amber-600'
                      )}
                      style={{ width: `${material.isComplete ? 100 : 60}%` }}
                    />
                  </div>
                </div>
                
                <div className="ml-3 flex items-center gap-2">
                  {material.isComplete ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCompleteMaterial(material.id)}
                      className="text-xs"
                    >
                      Mark Complete
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Completion Requirements */}
        <div>
          <h4 className="text-sm font-medium mb-3">Completion Requirements</h4>
          <CompletionRequirementsIndicator
            requirements={progress.completionRequirements}
            nextRequiredActions={status.nextRequiredActions}
          />
        </div>

        {/* Validation Issues */}
        {status.validationIssues.length > 0 && (
          <>
            <Separator />
            <div>
              <h4 className="text-sm font-medium text-red-600 mb-2">Validation Issues</h4>
              <div className="space-y-1">
                {status.validationIssues.map((issue, index) => (
                  <div key={index} className="flex items-center gap-2 text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
                    <AlertTriangle className="h-3 w-3" />
                    <span>{issue}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Complete Lesson Button */}
        <div className="flex items-center gap-3">
          <Button
            onClick={handleCompleteLesson}
            disabled={!status.canBeCompleted || status.isComplete}
            className={cn(
              'flex-1',
              status.canBeCompleted && !status.isComplete ? 'bg-green-600 hover:bg-green-700' : ''
            )}
            variant={status.canBeCompleted && !status.isComplete ? 'default' : 'outline'}
          >
            {status.isComplete ? (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Lesson Completed
              </>
            ) : status.canBeCompleted ? (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Complete Lesson
              </>
            ) : (
              <>
                <Clock className="h-4 w-4 mr-2" />
                Complete Requirements First
              </>
            )}
          </Button>

          {status.isComplete && status.completedAt && (
            <div className="text-xs text-muted-foreground">
              Completed: {new Date(status.completedAt).toLocaleDateString()}
            </div>
          )}
        </div>

        {/* Estimated Time */}
        {progress.estimatedTimeToComplete && !status.isComplete && (
          <div className="text-xs text-muted-foreground text-center">
            Estimated time to complete: {progress.estimatedTimeToComplete} minutes
          </div>
        )}
      </CardContent>
    </Card>
  )
}