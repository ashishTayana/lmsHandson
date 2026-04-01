'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  CheckCircle, 
  AlertTriangle, 
  AlertCircle,
  ChevronDown,
  ChevronRight,
  BarChart3,
  Target,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { Course } from '@/lib/api-client';
import {
  CourseWeightValidation,
  calculateCourseWeightValidation,
  getPublishingValidation,
  formatWeight,
} from '../utils/weight-validation';
import { WeightIndicator } from './weight-indicator';

interface CourseWeightSummaryProps {
  course: Course;
  expanded?: boolean;
}

export function CourseWeightSummary({ 
  course,
  expanded: defaultExpanded = false 
}: CourseWeightSummaryProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  
  const courseValidation = calculateCourseWeightValidation(course);
  const publishingValidation = getPublishingValidation(course);

  const completionPercentage = courseValidation.totalModules > 0 
    ? (courseValidation.validModules / courseValidation.totalModules) * 100 
    : 0;

  const getOverallStatusIcon = () => {
    if (courseValidation.isOverallValid) {
      return <CheckCircle className="h-5 w-5 text-success" />;
    }
    
    if (courseValidation.validModules === 0) {
      return <AlertTriangle className="h-5 w-5 text-destructive" />;
    }
    
    return <AlertCircle className="h-5 w-5 text-warning" />;
  };

  const getOverallStatusText = () => {
    if (courseValidation.isOverallValid) {
      return 'All modules validated';
    }
    
    if (courseValidation.validModules === 0) {
      return 'No valid modules';
    }
    
    return `${courseValidation.validModules} of ${courseValidation.totalModules} modules valid`;
  };

  const getOverallStatusColor = () => {
    if (courseValidation.isOverallValid) return 'text-success';
    if (courseValidation.validModules === 0) return 'text-destructive';
    return 'text-warning';
  };

  return (
    <Card className="glass-panel border-primary/10">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {getOverallStatusIcon()}
            <div>
              <CardTitle className="text-lg">Weight Validation</CardTitle>
              <CardDescription className={getOverallStatusColor()}>
                {getOverallStatusText()}
              </CardDescription>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Publishing Status */}
            <Badge 
              variant={publishingValidation.canPublish ? "default" : "destructive"}
              className={
                publishingValidation.canPublish 
                  ? 'bg-success/10 text-success border-success/20'
                  : 'bg-destructive/10 text-destructive border-destructive/20'
              }
            >
              {publishingValidation.canPublish ? 'Ready to Publish' : 'Not Ready'}
            </Badge>
            
            {/* Expand/Collapse Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Overall Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Module Validation Progress</span>
            <span className={getOverallStatusColor()}>
              {courseValidation.validModules} / {courseValidation.totalModules} modules
            </span>
          </div>
          <Progress 
            value={completionPercentage} 
            className="h-2"
          />
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">
              {courseValidation.totalModules}
            </div>
            <p className="text-xs text-muted-foreground">Total Modules</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-success">
              {courseValidation.validModules}
            </div>
            <p className="text-xs text-muted-foreground">Valid Modules</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-accent">
              {Math.round(completionPercentage)}%
            </div>
            <p className="text-xs text-muted-foreground">Complete</p>
          </div>
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="space-y-4 pt-4 border-t border-border/10">
            {/* Module Details */}
            {course.modules && course.modules.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium flex items-center space-x-2">
                  <BarChart3 className="h-4 w-4" />
                  <span>Module Weight Status</span>
                </h4>
                
                <div className="space-y-2">
                  {course.modules.map((module, index) => {
                    const validation = courseValidation.moduleValidations[module.id];
                    if (!validation) return null;

                    return (
                      <div 
                        key={module.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border/30 bg-surface-50/30"
                      >
                        <div className="flex items-center space-x-3">
                          <Badge variant="outline" className="text-xs">
                            Module {index + 1}
                          </Badge>
                          <span className="text-sm font-medium">{module.title}</span>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <span className="text-xs text-muted-foreground">
                            {validation.lessonCount} lessons
                          </span>
                          <WeightIndicator 
                            validation={validation} 
                            showDetails={true}
                            size="sm"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Publishing Issues */}
            {!publishingValidation.canPublish && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium flex items-center space-x-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <span>Publishing Issues</span>
                </h4>
                
                <div className="space-y-2">
                  {publishingValidation.issues.map((issue, index) => (
                    <div 
                      key={index}
                      className="flex items-start space-x-2 p-3 rounded-lg bg-destructive/5 border border-destructive/20"
                    >
                      <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-destructive">{issue}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {publishingValidation.recommendations.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium flex items-center space-x-2">
                  <Target className="h-4 w-4 text-accent" />
                  <span>Recommendations</span>
                </h4>
                
                <div className="space-y-2">
                  {publishingValidation.recommendations.map((recommendation, index) => (
                    <div 
                      key={index}
                      className="flex items-start space-x-2 p-3 rounded-lg bg-accent/5 border border-accent/20"
                    >
                      <TrendingUp className="h-4 w-4 text-accent mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-accent">{recommendation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Success Message */}
            {publishingValidation.canPublish && (
              <div className="p-4 rounded-lg bg-success/5 border border-success/20">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-success" />
                  <div>
                    <p className="text-sm font-medium text-success">Ready for Publishing</p>
                    <p className="text-xs text-success/80">
                      All modules have valid weight distribution and are ready to be published.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}