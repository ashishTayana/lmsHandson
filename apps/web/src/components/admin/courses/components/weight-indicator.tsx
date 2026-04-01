'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { 
  CheckCircle, 
  AlertTriangle, 
  AlertCircle,
  Info,
  TrendingUp,
  TrendingDown,
  Minus
} from 'lucide-react';
import {
  WeightValidation,
  formatWeight,
  getWeightStatusColor,
  getWeightStatusMessage,
} from '../utils/weight-validation';

interface WeightIndicatorProps {
  validation: WeightValidation;
  showDetails?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function WeightIndicator({ 
  validation, 
  showDetails = false,
  size = 'md' 
}: WeightIndicatorProps) {
  const getIcon = () => {
    if (!validation.hasLessons) {
      return <Minus className="h-3 w-3" />;
    }
    
    if (validation.isValid) {
      return <CheckCircle className="h-3 w-3" />;
    }
    
    if (validation.totalWeight > 100) {
      return <AlertTriangle className="h-3 w-3" />;
    }
    
    return <AlertCircle className="h-3 w-3" />;
  };

  const getBadgeVariant = () => {
    if (!validation.hasLessons) {
      return 'outline';
    }
    
    if (validation.isValid) {
      return 'default';
    }
    
    return 'destructive';
  };

  const getBadgeClassName = () => {
    if (!validation.hasLessons) {
      return 'bg-muted/10 text-muted-foreground border-muted/20';
    }
    
    if (validation.isValid) {
      return 'bg-success/10 text-success border-success/20';
    }
    
    if (validation.totalWeight > 100) {
      return 'bg-destructive/10 text-destructive border-destructive/20';
    }
    
    return 'bg-warning/10 text-warning border-warning/20';
  };

  const getProgressColor = () => {
    if (validation.isValid) return 'bg-success';
    if (validation.totalWeight > 100) return 'bg-destructive';
    return 'bg-warning';
  };

  const progressValue = Math.min(validation.totalWeight, 100);
  const isOverweight = validation.totalWeight > 100;

  const indicator = (
    <Badge 
      variant={getBadgeVariant()}
      className={`text-xs ${getBadgeClassName()}`}
    >
      {getIcon()}
      <span className="ml-1">{formatWeight(validation.totalWeight)}</span>
    </Badge>
  );

  if (!showDetails) {
    return indicator;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-auto p-0 hover:bg-transparent">
          {indicator}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 glass-panel" side="bottom" align="start">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">Weight Distribution</h4>
            <Badge 
              variant={getBadgeVariant()}
              className={getBadgeClassName()}
            >
              {getIcon()}
              <span className="ml-1">{formatWeight(validation.totalWeight)}</span>
            </Badge>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Progress</span>
              <span className={getWeightStatusColor(validation)}>
                {formatWeight(Math.min(validation.totalWeight, 100))} / 100%
              </span>
            </div>
            <div className="relative">
              <Progress 
                value={progressValue} 
                className="h-2"
              />
              {isOverweight && (
                <div 
                  className="absolute top-0 left-full h-2 bg-destructive/50 rounded-r"
                  style={{ 
                    width: `${((validation.totalWeight - 100) / 100) * 100}%`,
                    maxWidth: '50%'
                  }}
                />
              )}
            </div>
          </div>

          {/* Status Message */}
          <div className="flex items-start space-x-2">
            {validation.isValid ? (
              <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {getWeightStatusMessage(validation)}
              </p>
              {!validation.hasLessons && (
                <p className="text-xs text-muted-foreground">
                  Add lessons to this module to enable weight validation
                </p>
              )}
            </div>
          </div>

          {/* Statistics */}
          {validation.hasLessons && (
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/10">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Lessons</p>
                <p className="text-sm font-medium">{validation.lessonCount}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Average Weight</p>
                <p className="text-sm font-medium">
                  {formatWeight(validation.averageWeight)}
                </p>
              </div>
            </div>
          )}

          {/* Recommendations */}
          {!validation.isValid && validation.hasLessons && (
            <div className="space-y-2 pt-2 border-t border-border/10">
              <p className="text-xs font-medium text-muted-foreground">Recommendations:</p>
              <div className="space-y-1">
                {validation.totalWeight < 100 && (
                  <div className="flex items-center space-x-2 text-xs">
                    <TrendingUp className="h-3 w-3 text-warning" />
                    <span>Add {formatWeight(validation.missingWeight)} more weight</span>
                  </div>
                )}
                {validation.totalWeight > 100 && (
                  <div className="flex items-center space-x-2 text-xs">
                    <TrendingDown className="h-3 w-3 text-destructive" />
                    <span>Reduce by {formatWeight(validation.totalWeight - 100)}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2 text-xs">
                  <Info className="h-3 w-3 text-muted-foreground" />
                  <span>Target: {formatWeight(100 / validation.lessonCount)} per lesson</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}