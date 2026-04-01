'use client';

import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  Menu, 
  Settings, 
  User, 
  LogOut,
  ChevronDown
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/msal-auth-provider';

interface TeachingHeaderProps {
  onMenuClick: () => void;
  selectedBatch?: string;
  onBatchChange?: (batchId: string) => void;
  batches?: Array<{ id: string; name: string; courseId: string; courseName: string }>;
}

const getPageTitle = (pathname: string): string => {
  const segments = pathname.split('/').filter(Boolean);
  const page = segments[segments.length - 1];
  
  switch (page) {
    case 'teaching':
      return 'Trainer Dashboard';
    case 'schedule':
      return 'Trainer Schedule';
    case 'learners':
      return 'Learner Progress';
    default:
      return 'Trainer Portal';
  }
};

const getPageDescription = (pathname: string): string => {
  const segments = pathname.split('/').filter(Boolean);
  const page = segments[segments.length - 1];
  
  switch (page) {
    case 'teaching':
      return 'Overview of your teaching activities and learner progress';
    case 'schedule':
      return 'Manage your class schedule and lesson planning';
    case 'learners':
      return 'Track and monitor individual learner progress';
    default:
      return 'Instructor and assessor workspace';
  }
};

const getRoleLabel = (role: string) => {
  return role === 'instructor' ? 'Trainer' : 'Assessor';
};

export function TeachingHeader({ 
  onMenuClick, 
  selectedBatch, 
  onBatchChange, 
  batches = [] 
}: TeachingHeaderProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const pageTitle = getPageTitle(pathname);
  const pageDescription = getPageDescription(pathname);

  const handleLogout = async () => {
    await logout();
  };

  return (
    <header className="sticky top-0 z-30 bg-stone-50 border-b border-gray-200">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left side - Mobile menu button and page title */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onMenuClick}
            className="lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </Button>
          
          <div>
            <h1 className="text-xl font-semibold text-foreground">{pageTitle}</h1>
            <p className="text-sm text-muted-foreground">{pageDescription}</p>
          </div>
        </div>

        {/* Center - Batch Selector (if on learners or schedule page) */}
        {(pathname.includes('/learners') || pathname.includes('/schedule')) && batches.length > 0 && (
          <div className="hidden md:flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">Batch:</span>
            <Select value={selectedBatch || ''} onValueChange={onBatchChange}>
              <SelectTrigger className="w-64 bg-gray-800/50 border-gray-600 text-white">
                <SelectValue placeholder="Select a batch..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Batches</SelectItem>
                {batches.map((batch) => (
                  <SelectItem key={batch.id} value={batch.id}>
                    <div className="flex flex-col">
                      <span>{batch.name}</span>
                      <span className="text-xs text-muted-foreground">{batch.courseName}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Right side - User menu */}
        <div className="flex items-center space-x-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={undefined} alt={user?.name} />
                  <AvatarFallback className="bg-primary/10 text-primary">
                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user?.name}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user?.email}
                  </p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user?.role ? getRoleLabel(user.role) : 'Instructor'}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <User className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="mr-2 h-4 w-4" />
                <span>Settings</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}