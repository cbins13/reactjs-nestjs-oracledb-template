'use client';

import type { ComponentProps } from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { MotionConfig } from 'motion/react';

/**
 * App-wide client providers.
 *  - Theme: class strategy (`.dark` on <html>), follows the OS until the user picks.
 *  - Motion: honours the OS "reduce motion" setting for every animation in the app.
 */
export function Providers({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange={false} {...props}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  );
}
