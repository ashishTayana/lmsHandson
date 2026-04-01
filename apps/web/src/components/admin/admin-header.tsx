'use client';

import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { 
  Menu, 
  Search, 
  Bell, 
  Settings, 
  User, 
  LogOut, 
  Command 
} from 'lucide-react';
import { useAuth } from '@/contexts/msal-auth-provider';

interface AdminHeaderProps {
  onMenuClick: () => void;
}

const getPageTitle = (pathname: string): string => {
  const segments = pathname.split('/').filter(Boolean);
  const page = segments[segments.length - 1];
  
  switch (page) {
    case 'dashboard':
      return 'Dashboard';
    case 'courses':
      return 'Course Management';
    case 'batches':
      return 'Batch Management';
    case 'users':
      return 'User Management';
    case 'assignments':
      return 'Assignment Management';
    case 'assessments':
      return 'Assessment Management';
    case 'audit':
      return 'Audit Logs';
    case 'settings':
      return 'Settings';
    default:
      return 'Admin Portal';
  }
};

const getPageDescription = (pathname: string): string => {
  const segments = pathname.split('/').filter(Boolean);
  const page = segments[segments.length - 1];
  
  switch (page) {
    case 'dashboard':
      return 'Overview and system analytics';
    case 'courses':
      return 'Manage courses, lessons, and content';
    case 'batches':
      return 'Organize learners into learning groups';
    case 'users':
      return 'Manage learners, instructors, and administrators';
    case 'assignments':
      return 'Distribute and track assignment completion';
    case 'assessments':
      return 'Create and manage tests and quizzes';
    case 'audit':
      return 'Monitor system activity and changes';
    case 'settings':
      return 'Configure system preferences';
    default:
      return 'Administrative interface';
  }
};

export function AdminHeader({ onMenuClick }: AdminHeaderProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const pageTitle = getPageTitle(pathname);
  const pageDescription = getPageDescription(pathname);

  const handleLogout = async () => {
    sessionStorage.removeItem('msal_cb_done');
    await logout();
  };

  const userInitials = user ? 
    user.name ? user.name.split(' ').map(n => n.charAt(0)).join('').toUpperCase() :
    user.email ? user.email.charAt(0).toUpperCase() : 'AD' : 
    'AD';

  return (
    <header className="sticky top-0 z-30 glass-card border-b border-border/30 backdrop-blur">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left section */}
        <div className="flex items-center space-x-4">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onMenuClick}
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Page title */}
          <div className="hidden sm:block">
            <div className="flex items-center space-x-4">
              <div>
                <h1 className="text-xl font-semibold text-foreground">{pageTitle}</h1>
                <p className="text-sm text-muted-foreground">{pageDescription}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Center section - Search */}
        <div className="flex-1 max-w-2xl mx-8 hidden md:block">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search users, courses, assessments... (⌘K)"
              className="pl-10 pr-4 border-border/50 focus:border-primary/40 bg-background"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Badge variant="outline" className="text-xs border-border/50 bg-muted/40">
                <Command className="h-3 w-3 mr-1" />
                K
              </Badge>
            </div>
          </div>
        </div>

        {/* Right section */}
        <div className="flex items-center space-x-2">
          {/* Search button for mobile */}
          <Button variant="ghost" size="icon" className="md:hidden hover:glass-card glass-transition">
            <Search className="h-4 w-4" />
          </Button>

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative hover:glass-card glass-transition">
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 h-2 w-2 bg-destructive rounded-full" />
          </Button>

          <ThemeToggle />

          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-10 w-auto px-2 hover:glass-card glass-transition">
                <div className="flex items-center space-x-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src="" alt={user?.email} />
                    <AvatarFallback className="text-xs bg-primary/10 border border-primary/30 text-primary glass-hover glass-transition">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden lg:block text-left">
                    <p className="text-sm font-medium text-foreground">{user?.name || user?.email}</p>
                    <p className="text-xs text-muted-foreground">{user?.role}</p>
                  </div>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 glass-panel border-border/30">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium text-foreground">{user?.name || user?.email}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                  <Badge variant="outline" className="w-fit text-xs h-5 border-primary/40 text-primary bg-primary/5 glass-transition hover:bg-primary/10 mt-1">
                    {user?.role.toUpperCase()}
                  </Badge>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border/30" />
              <DropdownMenuItem>
                <User className="mr-2 h-4 w-4" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border/30" />
              <DropdownMenuItem 
                onClick={handleLogout}
                className="text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}