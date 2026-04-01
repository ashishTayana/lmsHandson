'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { SunMedium, Moon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggle = () => {
    if (!mounted) return;
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        'relative h-9 w-9 rounded-full hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary glass-transition',
        className
      )}
      onClick={handleToggle}
      aria-label="Toggle theme"
    >
      {!mounted ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : (
        <>
          <SunMedium
            className={cn(
              'h-4 w-4 text-foreground transition-all duration-300',
              resolvedTheme === 'dark' ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
            )}
          />
          <Moon
            className={cn(
              'absolute h-4 w-4 text-foreground transition-all duration-300',
              resolvedTheme === 'dark' ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
            )}
          />
        </>
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}

