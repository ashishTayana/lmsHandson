import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import Link from 'next/link';

export default function CourseNotFound() {
  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Button 
          variant="ghost" 
          asChild
          className="text-muted-foreground hover:text-foreground"
        >
          <Link href="/admin/courses">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Courses
          </Link>
        </Button>
      </div>

      <Card className="glass-panel border-destructive/20">
        <CardContent className="p-16 text-center">
          <div className="flex flex-col items-center space-y-6">
            <AlertTriangle className="h-16 w-16 text-destructive" />
            <div className="space-y-2">
              <h2 className="text-2xl font-bold">Course Not Found</h2>
              <p className="text-muted-foreground max-w-md">
                The course you're looking for doesn't exist or may have been removed. 
                Please check the URL and try again.
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <Button asChild variant="outline">
                <Link href="/admin/courses">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Courses
                </Link>
              </Button>
              <Button asChild>
                <Link href="/admin/dashboard">
                  <Home className="h-4 w-4 mr-2" />
                  Go to Dashboard
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}