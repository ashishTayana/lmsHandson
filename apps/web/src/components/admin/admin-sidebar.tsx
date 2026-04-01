'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { 
  LayoutDashboard, 
  BookOpen, 
  Users, 
  User, 
  GraduationCap, 
  ClipboardCheck, 
  Shield, 
  Settings,
  LogOut,
  Zap,
  Database,
  X,
  FileText,
  TrendingUp
} from 'lucide-react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { UserRole } from '@/lib/api-client';

interface AdminSidebarProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
}

const navigationItems = [
  {
    name: 'Dashboard',
    href: '/admin/dashboard',
    icon: LayoutDashboard,
    description: 'Overview & Analytics',
    adminOnly: true
  },
  {
    name: 'Courses',
    href: '/admin/courses',
    icon: BookOpen,
    description: 'Course Management',
    adminOnly: false // Instructors can manage courses
  },
  {
    name: 'Batches',
    href: '/admin/batches',
    icon: GraduationCap,
    description: 'Learners Batches'
  },
  {
    name: 'Learners',
    href: '/admin/learners',
    icon: User,
    description: 'Learner Directory',
  },
  {
    name: 'Learner Progress',
    href: '/admin/learner_progress',
    icon: TrendingUp,
    description: 'Track Progress',
    adminOnly: false // Both admins and instructors can access
  },
  {
    name: 'Users',
    href: '/admin/users',
    icon: Users,
    description: 'User Management',
    adminOnly: true
  },
  {
    name: 'Assignments',
    href: '/admin/assignments',
    icon: FileText,
    description: 'Assignment Management',
    adminOnly: false // Instructors can manage assignments
  },
  // {
  //   name: 'Assessments',
  //   href: '/admin/assessments',
  //   icon: ClipboardCheck,
  //   description: 'Tests & Quizzes',
  //   adminOnly: false // Instructors can manage assessments
  // },
  // {
  //   name: 'Audit Logs',
  //   href: '/admin/audit',
  //   icon: Database,
  //   description: 'System Activity',
  //   adminOnly: true
  // },
  // {
  //   name: 'Settings',
  //   href: '/admin/settings',
  //   icon: Settings,
  //   description: 'Configuration',
  //   adminOnly: true
  // },
];

export function AdminSidebar({ open, onClose, pathname }: AdminSidebarProps) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    sessionStorage.removeItem('msal_cb_done')
    await logout();
  };

  return (
    <>
      {/* Fixed sidebar */}
      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex h-full flex-col glass-panel border-r border-border/30 backdrop-blur">
          {/* Header */}
          <div className="flex h-16 items-center justify-between px-6 border-b border-border/30">
            <div className="flex items-center space-x-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 border border-primary/30">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-foreground">Tayana</span>
                <span className="text-xs text-muted-foreground">Admin Portal</span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* User info */}
          <div className="px-6 py-4 border-b border-border/30">
            <div className="flex items-center space-x-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 border border-primary/30">
                <Shield className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {user?.name || user?.email}
                </p>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline" className="text-xs h-5 border-primary/40 text-primary bg-primary/5 hover:bg-primary/10">
                    {user?.role.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
            {navigationItems
              .filter((item) => {
                // Hide admin-only items from instructors and assessors
                if (item.adminOnly && user?.role !== UserRole.ADMIN) {
                  return false;
                }
                return true;
              })
              .map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} onClick={onClose}>
                  <div className={cn(
                    'group flex items-center px-3 py-3 text-sm font-medium rounded-xl transition-colors',
                    isActive
                      ? 'bg-primary/5 text-primary border border-primary/30'
                      : 'text-muted-foreground hover:text-foreground hover:bg-primary/5'
                  )}>
                    <item.icon className={cn(
                      'mr-3 h-5 w-5 flex-shrink-0 transition-colors',
                      isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                    )} />
                    <div className="flex-1">
                      <div className={cn(
                        'font-medium',
                        isActive ? 'text-primary' : 'group-hover:text-foreground'
                      )}>
                        {item.name}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {item.description}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="px-4 py-4 border-t border-border/50">
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={handleLogout}
            >
              <LogOut className="mr-3 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
