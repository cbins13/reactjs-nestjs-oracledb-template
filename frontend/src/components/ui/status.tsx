'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { ErrorIcon, InfoIcon, SuccessIcon, WarningIcon, type LucideIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/**
 * One vocabulary for every state the UI can be in. Colours come from the
 * --success / --warning / --info / --destructive tokens in globals.css, so every
 * status adapts to light and dark mode automatically.
 */
export type Status = 'info' | 'success' | 'warning' | 'error' | 'loading';

const TONE: Record<Status, { box: string; text: string; solid: string; icon: LucideIcon | null; role: 'alert' | 'status' }> = {
  info:    { box: 'border-info/25 bg-info-muted',               text: 'text-info',        solid: 'bg-info',        icon: InfoIcon,    role: 'status' },
  success: { box: 'border-success/25 bg-success-muted',         text: 'text-success',     solid: 'bg-success',     icon: SuccessIcon, role: 'status' },
  warning: { box: 'border-warning/40 bg-warning-muted',         text: 'text-warning',     solid: 'bg-warning',     icon: WarningIcon, role: 'alert' },
  error:   { box: 'border-destructive/25 bg-destructive-muted', text: 'text-destructive', solid: 'bg-destructive', icon: ErrorIcon,   role: 'alert' },
  loading: { box: 'border-border bg-muted/60',                  text: 'text-primary',     solid: 'bg-primary',     icon: null,        role: 'status' },
};

function StatusGlyph({ status, className }: { status: Status; className?: string }) {
  const { icon, text } = TONE[status];
  return icon ? <Icon icon={icon} className={cn(text, className)} /> : <Spinner className={cn(text, className)} />;
}

/** Inline message banner. Animates in/out, and the error variant gives a short shake. */
export function StatusAlert({ status, title, children, className, id }: {
  status: Status; title?: string; children?: ReactNode; className?: string; id?: string;
}) {
  const tone = TONE[status];
  return (
    <motion.div
      id={id}
      role={tone.role}
      layout
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, x: status === 'error' ? [0, -5, 5, -3, 3, 0] : 0 }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={cn('flex gap-2.5 rounded-lg border p-3 text-sm leading-5', tone.box, className)}
    >
      <StatusGlyph status={status} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        {title && <p className={cn('font-medium', tone.text)}>{title}</p>}
        {children && <div className={cn(title ? 'text-muted-foreground' : 'text-foreground')}>{children}</div>}
      </div>
    </motion.div>
  );
}

/** Mount/unmount wrapper so alerts can animate out as well as in. */
export function StatusAlertPresence({ children }: { children: ReactNode }) {
  return <AnimatePresence initial={false} mode="popLayout">{children}</AnimatePresence>;
}

/** Small coloured dot; `pulse` adds a radar ping (use for live / in-progress states). */
export function StatusDot({ status, pulse = false, className }: { status: Status; pulse?: boolean; className?: string }) {
  const { solid } = TONE[status];
  return (
    <span className={cn('relative inline-flex size-2 shrink-0', className)} aria-hidden>
      {pulse && <span className={cn('absolute inset-0 animate-status-pulse rounded-full', solid)} />}
      <span className={cn('relative size-2 rounded-full', solid)} />
    </span>
  );
}

/** Pill with dot + label, e.g. <StatusPill status="success" pulse>Online</StatusPill>. */
export function StatusPill({ status, pulse, children, className }: { status: Status; pulse?: boolean; children: ReactNode; className?: string }) {
  const tone = TONE[status];
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium', tone.box, tone.text, className)}>
      {status === 'loading' ? <Spinner className="size-3" /> : <StatusDot status={status} pulse={pulse} />}
      {children}
    </span>
  );
}

/** Thin progress bar. Omit `value` for the indeterminate sweep. */
export function ProgressBar({ value, status = 'loading', className, label = 'Loading' }: {
  value?: number; status?: Status; className?: string; label?: string;
}) {
  const indeterminate = value === undefined;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={indeterminate ? undefined : Math.round(value)}
      className={cn('relative h-1 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-300', TONE[status].solid, indeterminate && 'w-1/3 animate-indeterminate')}
        style={indeterminate ? undefined : { width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
