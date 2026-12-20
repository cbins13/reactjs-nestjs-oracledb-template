import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GeistSans } from 'geist/font/sans';
import { Providers } from '@/components/theme/theme-provider';
import { cn } from "@/lib/utils";



export const metadata: Metadata = {
  title: 'Next.js · NestJS · Oracle',
  description: 'Local Next.js frontend connected to the NestJS Oracle API.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", GeistSans.variable)} suppressHydrationWarning>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
