'use client';

import { useMemo } from 'react';
import { Toaster } from 'sonner';
import { useTheme } from 'next-themes';

export function ThemeToaster() {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';

  const style = useMemo(
    () => ({
      background: 'hsl(var(--card))',
      border: '1px solid hsl(var(--border))',
      color: 'hsl(var(--foreground))',
    }),
    []
  );

  return (
    <Toaster
      theme={theme}
      position="top-right"
      toastOptions={{
        style,
      }}
    />
  );
}

