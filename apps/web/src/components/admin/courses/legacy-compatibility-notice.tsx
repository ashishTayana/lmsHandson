'use client';

// Note: Using plain divs instead of Alert components for compatibility
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  AlertTriangle, 
  ArrowRight, 
  BookOpen, 
  Zap, 
  Database,
  RefreshCw
} from "lucide-react";
import { Course } from "@/lib/api-client";

interface LegacyCompatibilityNoticeProps {
  course: Course;
  onSwitchToCurriculum: () => void;
}

export function LegacyCompatibilityNotice({ 
  course, 
  onSwitchToCurriculum 
}: LegacyCompatibilityNoticeProps) {
  const hasLegacyContent = course.modules && course.modules.length > 0;
  
  return (
    <div className="space-y-6 p-6">
      {/* Main compatibility notice */}
      <div className="border border-amber-200 bg-amber-50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
          <div>
            <h4 className="text-amber-800 font-semibold mb-2">
              Legacy System Notice
            </h4>
            <div className="text-amber-700">
              The Modules/Lessons system has been replaced with the new{" "}
              <strong>Curriculum → Sections → Materials</strong> architecture.
              Please use the <strong>Curriculum tab</strong> to manage your course content.
            </div>
          </div>
        </div>
      </div>

      {/* Migration status */}
      {hasLegacyContent && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-blue-800 flex items-center gap-2">
              <Database className="h-5 w-5" />
              Migration Available
            </CardTitle>
            <CardDescription className="text-blue-700">
              We found {course.modules?.length || 0} legacy modules that can be migrated to the new system.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-lg border">
                <h4 className="font-medium text-gray-900 mb-2">Current Structure</h4>
                <div className="space-y-1 text-sm text-gray-600">
                  <div>📚 {course.modules?.length || 0} Modules</div>
                  <div>📝 {course.modules?.reduce((acc, mod) => acc + (mod.lessons?.length || 0), 0) || 0} Lessons</div>
                </div>
              </div>
              
              <div className="flex items-center justify-center">
                <ArrowRight className="h-8 w-8 text-blue-500" />
              </div>
              
              <div className="bg-white p-4 rounded-lg border">
                <h4 className="font-medium text-gray-900 mb-2">New Structure</h4>
                <div className="space-y-1 text-sm text-gray-600">
                  <div>📋 1 Default Curriculum</div>
                  <div>📄 {course.modules?.length || 0} Sections</div>
                  <div>📎 {course.modules?.reduce((acc, mod) => acc + (mod.lessons?.length || 0), 0) || 0} Materials</div>
                </div>
              </div>
            </div>
            
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Zap className="h-4 w-4 text-yellow-600 mt-0.5" />
                <div className="text-yellow-800 text-sm">
                  <strong>Migration Process:</strong> Each module becomes a section, and each lesson becomes a material within that section.
                  Due to the new one-material-per-section constraint, only the first lesson in each module will be migrated.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Button 
          onClick={onSwitchToCurriculum}
          size="lg"
          className="bg-blue-600 hover:bg-blue-700"
        >
          <BookOpen className="mr-2 h-5 w-5" />
          Go to Curriculum Tab
        </Button>
        
        {hasLegacyContent && (
          <Button 
            variant="outline" 
            size="lg"
            onClick={() => {
              // This would trigger the migration script
              alert('Migration script would be executed here. Please contact your system administrator.');
            }}
          >
            <RefreshCw className="mr-2 h-5 w-5" />
            Migrate Legacy Content
          </Button>
        )}
      </div>

      {/* Feature comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Why the New System is Better</CardTitle>
          <CardDescription>
            The new Curriculum system provides better organization and more flexible content management
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium text-gray-900 mb-3">Old System (Modules/Lessons)</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Fixed hierarchy: Course → Module → Lesson</li>
                <li>• Limited content types per lesson</li>
                <li>• Complex lesson management</li>
                <li>• No curriculum-level organization</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                New System (Curriculum) 
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  Recommended
                </Badge>
              </h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Flexible: Course → Curriculum → Section → Material</li>
                <li>• Rich material types (Video, PDF, HTML, Audio, etc.)</li>
                <li>• Streamlined content management</li>
                <li>• Better organization with curriculum-level control</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Contact information */}
      <div className="text-center text-sm text-gray-500">
        Need help with the migration? Contact your system administrator or check the documentation.
      </div>
    </div>
  );
}