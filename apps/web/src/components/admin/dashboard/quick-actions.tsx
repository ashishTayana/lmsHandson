'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Plus, 
  Users, 
  BookOpen, 
  GraduationCap,
  ClipboardCheck,
  Settings,
  FileText,
  BarChart3,
  UserPlus,
  Upload,
  Zap,
  ArrowRight
} from 'lucide-react';

interface QuickActionProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  color: 'primary' | 'success' | 'warning' | 'info' | 'purple';
  href: string;
  onClick?: () => void;
}

const colorClasses = {
  primary: {
    bg: 'bg-primary/15',
    text: 'text-primary',
    border: 'border-primary/30',
    hover: 'hover:bg-primary/20'
  },
  success: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/30',
    hover: 'hover:bg-emerald-500/20'
  },
  warning: {
    bg: 'bg-amber-400/15',
    text: 'text-amber-200',
    border: 'border-amber-400/30',
    hover: 'hover:bg-amber-400/20'
  },
  info: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-200',
    border: 'border-sky-500/30',
    hover: 'hover:bg-sky-500/20'
  },
  purple: {
    bg: 'bg-violet-500/15',
    text: 'text-violet-200',
    border: 'border-violet-500/30',
    hover: 'hover:bg-violet-500/20'
  }
};

function QuickActionCard({ title, description, icon, color, href, onClick }: QuickActionProps) {
  const router = useRouter();
  const colors = colorClasses[color];

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      router.push(href);
    }
  };

  return (
    <div 
      className={`group relative rounded-xl border p-4 cursor-pointer transition-all duration-200 ${colors.bg} ${colors.border} ${colors.hover} hover:shadow-lg hover:scale-[1.02]`}
      onClick={handleClick}
    >
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center border border-white/10 bg-white/5 group-hover:scale-110 transition-transform duration-200">
          <div className={colors.text}>
            {icon}
          </div>
        </div>
        
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-foreground mb-1">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>

        <ArrowRight className="h-4 w-4 text-muted-foreground/70 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
      </div>
    </div>
  );
}

interface QuickActionsProps {
  isLoading?: boolean;
}

export function QuickActions({ isLoading }: QuickActionsProps) {
  if (isLoading) {
    return (
      <Card className="bg-stone-50 border-gray-200">
        <CardHeader>
          <div className="flex items-center space-x-2">
            <div className="h-5 w-5 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 bg-slate-200 rounded w-32 animate-pulse" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-20 bg-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const quickActions = [
    {
      title: 'Create New Course',
      description: 'Add a new learning program with modules and lessons',
      icon: <Plus className="h-5 w-5" />,
      color: 'primary' as const,
      href: '/admin/courses?action=create'
    },
    {
      title: 'Manage Users',
      description: 'Add learners, instructors, or admin users to the system',
      icon: <UserPlus className="h-5 w-5" />,
      color: 'info' as const,
      href: '/admin/users'
    },
    {
      title: 'Create Batch',
      description: 'Organize learners into learning groups for courses',
      icon: <GraduationCap className="h-5 w-5" />,
      color: 'success' as const,
      href: '/admin/batches?action=create'
    },
    {
      title: 'New Assessment',
      description: 'Create quizzes and tests to evaluate learner progress',
      icon: <ClipboardCheck className="h-5 w-5" />,
      color: 'warning' as const,
      href: '/admin/assessments?action=create'
    },
    {
      title: 'Bulk Import',
      description: 'Import users, courses, or enrollment data from CSV files',
      icon: <Upload className="h-5 w-5" />,
      color: 'purple' as const,
      href: '/admin/import'
    },
    {
      title: 'System Reports',
      description: 'Generate detailed analytics and performance reports',
      icon: <BarChart3 className="h-5 w-5" />,
      color: 'info' as const,
      href: '/admin/reports'
    },
    {
      title: 'Platform Settings',
      description: 'Configure system preferences and platform settings',
      icon: <Settings className="h-5 w-5" />,
      color: 'primary' as const,
      href: '/admin/settings'
    },
    {
      title: 'Documentation',
      description: 'Access admin guides and platform documentation',
      icon: <FileText className="h-5 w-5" />,
      color: 'success' as const,
      href: '/admin/docs'
    }
  ];

  return (
    <Card className="glass-panel border-border/30">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Zap className="h-5 w-5 text-primary" />
          <span>Quick Actions</span>
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Common administrative tasks and shortcuts
        </p>
      </CardHeader>
      
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quickActions.map((action, index) => (
            <QuickActionCard
              key={index}
              {...action}
            />
          ))}
        </div>

        {/* Additional Quick Stats */}
        <div className="mt-6 pt-6 border-t border-border/30">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-lg font-semibold text-primary">99.9%</div>
              <div className="text-xs text-muted-foreground">Uptime</div>
            </div>
            <div>
              <div className="text-lg font-semibold text-emerald-300">2.1s</div>
              <div className="text-xs text-muted-foreground">Avg Response</div>
            </div>
            <div>
              <div className="text-lg font-semibold text-amber-200">4.8/5</div>
              <div className="text-xs text-muted-foreground">User Rating</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}