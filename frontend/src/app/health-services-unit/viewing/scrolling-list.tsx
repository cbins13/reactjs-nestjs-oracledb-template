'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const TICK_MS = 100;
const PIXELS_PER_TICK = 3;
const END_PAUSE_MS = 2_000;

export function ScrollingList({
  label,
  className,
  children,
  ordered = true,
  focusable = true,
}: {
  label: string;
  className: string;
  children: ReactNode;
  ordered?: boolean;
  focusable?: boolean;
}) {
  const list = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = list.current;
    if (!element || !focusable) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pauseUntil = Date.now() + END_PAUSE_MS;
    let atEnd = false;
    const timer = window.setInterval(() => {
      if (
        reduced.matches ||
        document.hidden ||
        element.matches(':hover, :focus-within')
      )
        return;
      const end = element.scrollHeight - element.clientHeight;
      if (end <= 0 || Date.now() < pauseUntil) return;
      if (element.scrollTop >= end - 1) {
        if (!atEnd) {
          atEnd = true;
          pauseUntil = Date.now() + END_PAUSE_MS;
        } else {
          atEnd = false;
          element.scrollTop = 0;
          pauseUntil = Date.now() + END_PAUSE_MS;
        }
      } else {
        atEnd = false;
        element.scrollTop += PIXELS_PER_TICK;
      }
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [focusable]);

  const List = ordered ? 'ol' : 'ul';
  return (
    <List
      ref={(element) => {
        list.current = element;
      }}
      aria-label={label}
      tabIndex={focusable ? 0 : undefined}
      className={className}
    >
      {children}
    </List>
  );
}
