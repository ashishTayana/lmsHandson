import { Card, CardContent, CardHeader } from '@/components/ui/card';

export default function CourseDetailLoading() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="h-9 w-24 bg-surface-100 rounded animate-pulse" />
          <div className="space-y-2">
            <div className="h-8 w-64 bg-surface-100 rounded animate-pulse" />
            <div className="h-4 w-96 bg-surface-100 rounded animate-pulse" />
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <div className="h-8 w-8 bg-surface-100 rounded animate-pulse" />
        </div>
      </div>

      {/* Quick Stats Skeleton */}
      <div className="grid gap-6 md:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="glass-panel">
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <div className="h-8 w-8 bg-surface-100 rounded animate-pulse" />
                <div className="space-y-1">
                  <div className="h-6 w-12 bg-surface-100 rounded animate-pulse" />
                  <div className="h-3 w-16 bg-surface-100 rounded animate-pulse" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabbed Content Skeleton */}
      <Card className="glass-panel border-primary/10">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-9 w-72 bg-surface-100 rounded animate-pulse" />
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-6">
            {/* Content area skeleton */}
            <div className="space-y-4">
              <div className="h-32 bg-surface-100 rounded animate-pulse" />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="h-24 bg-surface-100 rounded animate-pulse" />
                <div className="h-24 bg-surface-100 rounded animate-pulse" />
              </div>
              <div className="h-48 bg-surface-100 rounded animate-pulse" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}