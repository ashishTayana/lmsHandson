"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/contexts/msal-auth-provider";
import { Loader2, Shield, Zap, Users } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function LoginPage() {
  const { login, isLoading, isAuthenticated, error } = useAuth();
  const router = useRouter();
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const checkExistingSession = async () => {
      try {
        const currentUser = await apiClient.getCurrentUser();
        if (!isMounted) return;

        if (currentUser.role === "admin" || currentUser.role === "instructor") {
          router.replace("/admin/dashboard");
          return;
        }
      } catch (err) {
        console.debug("No active admin session detected", err);
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    };

    checkExistingSession();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push("/admin/dashboard");
    }
  }, [isAuthenticated, router]);

  const handleLogin = async () => {
    await login();
  };

  if (isCheckingSession || isAuthenticated) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="flex items-center space-x-2 text-primary">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>
            {isCheckingSession
              ? "Checking your session..."
              : "Redirecting to admin dashboard..."}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-surface-100 to-surface-200">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-lg space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20">
            <Shield className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold">Orion Admin Portal</h1>
            <p className="text-muted-foreground">
              Secure access to the Learning Management System
            </p>
          </div>
        </div>

        {/* Login Card */}
        <Card className="glass-card border border-border/30 shadow-2xl">
          <CardHeader className="text-center space-y-4">
            <CardTitle className="text-2xl font-semibold">
              Administrator Login
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Sign in with your Microsoft account to access the admin interface
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                {error}
              </div>
            )}

            <Button
              onClick={handleLogin}
              disabled={isLoading}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-medium transition-all duration-200"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Signing in...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zm12.6 0H12.6V0H24v11.4z" />
                  </svg>
                  <span>Sign in with Microsoft</span>
                </div>
              )}
            </Button>

            {/* Features */}
            <div className="pt-6 border-t border-border/50">
              <div className="grid grid-cols-1 gap-4 text-sm">
                <div className="flex items-center space-x-3 text-muted-foreground">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Users className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium text-foreground">
                      User Management
                    </div>
                    <div className="text-xs">
                      Manage learners, instructors, and administrators
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-3 text-muted-foreground">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-accent" />
                  </div>
                  <div>
                    <div className="font-medium text-foreground">
                      Course Analytics
                    </div>
                    <div className="text-xs">
                      Track performance and engagement metrics
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-3 text-muted-foreground">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                    <Shield className="w-4 h-4 text-success" />
                  </div>
                  <div>
                    <div className="font-medium text-foreground">
                      Secure Access
                    </div>
                    <div className="text-xs">
                      Role-based permissions and audit logging
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-sm text-muted-foreground">
          <p>Orion Learning Management System</p>
          <p className="text-xs mt-1">Powered by cutting-edge technology</p>
        </div>
      </div>
    </div>
  );
}
