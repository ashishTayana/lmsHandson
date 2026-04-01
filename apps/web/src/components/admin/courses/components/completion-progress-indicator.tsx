import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CompletionProgressIndicatorProps {
  completionPercent: number
  isComplete: boolean
  isCompletable: boolean
  totalMaterials?: number
  completedMaterials?: number
  validationIssues?: string[]
  size?: 'sm' | 'md' | 'lg'
  showDetails?: boolean
  className?: string
}

export function CompletionProgressIndicator({
  completionPercent,
  isComplete,
  isCompletable,
  totalMaterials,
  completedMaterials,
  validationIssues = [],
  size = 'md',
  showDetails = false,
  className
}: CompletionProgressIndicatorProps) {
  const getStatusIcon = () => {
    if (isComplete) {
      return <CheckCircle2 className="h-4 w-4 text-green-600" />
    }
    if (validationIssues.length > 0) {
      return <XCircle className="h-4 w-4 text-red-600" />
    }
    if (isCompletable) {
      return <Clock className="h-4 w-4 text-blue-600" />
    }
    return <AlertTriangle className="h-4 w-4 text-amber-600" />
  }

  const getStatusBadge = () => {
    if (isComplete) {
      return <Badge variant="secondary" className="bg-green-100 text-green-700 hover:bg-green-100">Complete</Badge>
    }
    if (validationIssues.length > 0) {
      return <Badge variant="destructive" className="bg-red-100 text-red-700 hover:bg-red-100">Issues</Badge>
    }
    if (isCompletable && completionPercent === 100) {
      return <Badge variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-100">Ready</Badge>
    }
    return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">In Progress</Badge>
  }

  const getProgressColor = () => {
    if (isComplete) return 'bg-green-600'
    if (validationIssues.length > 0) return 'bg-red-600'
    if (completionPercent === 100) return 'bg-blue-600'
    return 'bg-amber-600'
  }

  const sizeClasses = {
    sm: 'gap-1',
    md: 'gap-2',
    lg: 'gap-3'
  }

  return (
    <div className={cn('flex items-center', sizeClasses[size], className)}>
      {/* Status Icon */}
      {getStatusIcon()}

      {/* Progress Bar */}
      <div className="flex-1 min-w-0">
        <Progress 
          value={completionPercent} 
          className="h-2"
          style={{
            '--progress-background': getProgressColor()
          } as React.CSSProperties}
        />
      </div>

      {/* Completion Percentage */}
      <div className="text-sm font-medium text-muted-foreground whitespace-nowrap">
        {Math.round(completionPercent)}%
      </div>

      {/* Status Badge */}
      {size !== 'sm' && getStatusBadge()}

      {/* Material Count (if provided) */}
      {showDetails && totalMaterials !== undefined && completedMaterials !== undefined && (
        <div className="text-xs text-muted-foreground whitespace-nowrap">
          {completedMaterials}/{totalMaterials} items
        </div>
      )}
    </div>
  )
}

interface CompletionRequirementsIndicatorProps {
  requirements: {
    allMaterialsReady: boolean
    completionPercentageValid: boolean
    noValidationErrors: boolean
  }
  nextRequiredActions?: string[]
  className?: string
}

export function CompletionRequirementsIndicator({ 
  requirements, 
  nextRequiredActions = [],
  className 
}: CompletionRequirementsIndicatorProps) {
  const allRequirementsMet = requirements.allMaterialsReady && 
    requirements.completionPercentageValid && 
    requirements.noValidationErrors

  return (
    <div className={cn('space-y-2', className)}>
      {/* Requirements checklist */}
      <div className="space-y-1">
        <RequirementItem 
          met={requirements.allMaterialsReady}
          text="All materials ready for completion"
        />
        <RequirementItem 
          met={requirements.completionPercentageValid}
          text="Completion percentages total 100%"
        />
        <RequirementItem 
          met={requirements.noValidationErrors}
          text="No validation errors"
        />
      </div>

      {/* Next actions */}
      {nextRequiredActions.length > 0 && (
        <div className="pt-2 border-t">
          <p className="text-xs font-medium text-muted-foreground mb-1">Next Actions:</p>
          <div className="space-y-1">
            {nextRequiredActions.map((action, index) => (
              <div key={index} className="flex items-center gap-1 text-xs text-muted-foreground">
                <AlertTriangle className="h-3 w-3 text-amber-500 flex-shrink-0" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Overall status */}
      {allRequirementsMet && (
        <div className="flex items-center gap-1 text-xs text-green-700 bg-green-50 px-2 py-1 rounded">
          <CheckCircle2 className="h-3 w-3" />
          <span>Ready for completion</span>
        </div>
      )}
    </div>
  )
}

interface RequirementItemProps {
  met: boolean
  text: string
}

function RequirementItem({ met, text }: RequirementItemProps) {
  return (
    <div className="flex items-center gap-2 text-xs">
      {met ? (
        <CheckCircle2 className="h-3 w-3 text-green-600" />
      ) : (
        <XCircle className="h-3 w-3 text-red-600" />
      )}
      <span className={cn(met ? 'text-green-700' : 'text-red-700')}>{text}</span>
    </div>
  )
}