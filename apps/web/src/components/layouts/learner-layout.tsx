"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useLearnerAuth } from "@/contexts/learner-auth-provider";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import {
  BookOpen,
  Menu,
  X,
  Home,
  GraduationCap,
  Trophy,
  User,
  FileText,
  BarChart3,
  LogOut,
  Bell,
  Search,
  Loader2,
} from "lucide-react";

interface LearnerLayoutProps {
  children: React.ReactNode;
}

const navigationItems = [
  { name: "Home", href: "/app/dashboard", icon: Home },
  { name: "My Courses", href: "/app/courses", icon: BookOpen },
  { name: "Quizzes", href: "/app/quizzes", icon: FileText },
  { name: "Certificates", href: "/app/certificates", icon: Trophy },
  { name: "Progress", href: "/app/progress", icon: BarChart3 },
  { name: "Profile", href: "/app/profile", icon: User },
];

export function LearnerLayout({ children }: LearnerLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useLearnerAuth();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200 flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-md lg:hidden glass-transition"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } flex-shrink-0`}
      >
        <div className="flex h-full flex-col glass-panel border-r border-border/20 shadow-2xl">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between px-4 border-b border-border/20">
            <Link href="/app/dashboard" className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <div className="text-left">
                <div className="text-sm font-bold text-foreground">
                  Tayana Academy
                </div>
                <div className="text-xs text-muted-foreground">
                  Learners Portal
                </div>
              </div>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg hover:glass-card transition-colors"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-2 p-4">
            {navigationItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium glass-transition ${
                    isActive
                      ? "glass-card border border-primary/20 text-primary shadow-[0_4px_12px_rgba(0,209,255,0.15)]"
                      : "text-muted-foreground hover:glass-hover hover:text-foreground"
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* User section */}
          <div className="border-t border-border/20 p-4">
            <div className="flex items-center space-x-3">
              <Avatar className="h-10 w-10 border border-border/20">
                <AvatarImage src={user?.id || ""} alt={user?.name || ""} />
                <AvatarFallback className="bg-primary/10 text-primary font-medium">
                  {user?.name?.charAt(0)?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground truncate">
                  {user?.name || "Learner"}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {user?.email || "learner@tayana.com"}
                </div>
              </div>
            </div>
          </div>

          {/* Logout at bottom */}
          <div className="border-t border-border/20 p-4 mt-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="w-full justify-start glass-card text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content area - with left margin for fixed sidebar */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 glass-card border-b border-border/20 shadow-sm">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:glass-card transition-colors"
              >
                <Menu className="h-5 w-5 text-muted-foreground" />
              </button>

              {/* Search bar */}
              <div className="hidden sm:flex items-center space-x-2 glass-subtle rounded-lg px-3 py-2 min-w-0 flex-1 max-w-lg">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search courses, lessons, or certificates..."
                  className="flex-1 bg-transparent border-none outline-none placeholder:text-muted-foreground text-sm"
                />
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <button className="relative p-2 rounded-lg hover:glass-card transition-colors">
                <Bell className="h-5 w-5 text-muted-foreground" />
                <span className="absolute top-1 right-1 h-2 w-2 bg-primary rounded-full"></span>
              </button>

              <ThemeToggle />

              {/* User profile */}
              <Link
                href="/app/profile"
                className="flex items-center space-x-2 hover:glass-card rounded-lg p-2 transition-colors"
              >
                <Avatar className="h-8 w-8 border border-border/20">
                  <AvatarImage src={user?.id || ""} alt={user?.name || ""} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs">
                    {user?.name?.charAt(0)?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block text-left">
                  <div className="text-sm font-medium text-foreground">
                    {user?.name || "Learner"}
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </header>

        {/* Page content - centered with max-width and design tokens */}
        <main className="w-full max-w-6xl mx-auto px-[var(--pad-page-x)] md:px-[var(--pad-page-x-md)] py-[var(--gap-section)] md:py-[var(--gap-section-md)]">
          <div className="animate-fade-in space-y-[var(--gap-section)] md:space-y-[var(--gap-section-md)]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
