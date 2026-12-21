'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const PIXELS_PER_SECOND = 30;

/**
 * A fixed-height list that stays still while every row fits. Once the rows
 * exceed the available height it loops them seamlessly (a second copy follows
 * the first) and fades both the top and bottom edges.
 *
 * Give the list its row spacing with `gap-*` plus the same `pb-*` so the loop
 * distance, which is the height of one copy, includes the trailing gap.
 */
export function LoopingList({
  label,
  className,
  listClassName,
  children,
  onHiddenChange,
}: {
  label: string;
  className: string;
  listClassName: string;
  children: ReactNode;
  /** Receives how many rows do not fully fit in the view (0 while all fit). */
  onHiddenChange?: (hidden: number) => void;
}) {
  const report = useRef(onHiddenChange);
  useEffect(() => {
    report.current = onHiddenChange;
  });
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    const frame = viewport.current;
    const single = list.current;
    if (!frame || !single) return;
    const measure = () => {
      const height = single.offsetHeight;
      const overflowing = height > frame.clientHeight;
      let hidden = 0;
      if (overflowing) {
        for (const row of single.children) {
          const { offsetTop, offsetHeight } = row as HTMLElement;
          if (offsetTop + offsetHeight > frame.clientHeight) hidden += 1;
        }
      }
      report.current?.(hidden);
      setSeconds(
        height > frame.clientHeight
          ? Math.max(8, Math.round(height / PIXELS_PER_SECOND))
          : null,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(single);
    return () => {
      observer.disconnect();
      report.current?.(0);
    };
  }, []);

  const running = seconds !== null;
  return (
    <div
      ref={viewport}
      tabIndex={running ? 0 : undefined}
      role={running ? 'group' : undefined}
      aria-label={running ? label : undefined}
      className={`board-loop-viewport overflow-hidden outline-offset-[-2px] focus-visible:outline-2 motion-reduce:overflow-y-auto ${running ? '[mask-image:linear-gradient(to_bottom,transparent,black_14%,black_86%,transparent)] motion-reduce:[mask-image:none]' : ''} ${className}`}
    >
      <div
        className={running ? 'board-loop-y' : undefined}
        style={running ? { animationDuration: `${seconds}s` } : undefined}
      >
        <ol ref={list} aria-label={running ? undefined : label} className={listClassName}>
          {children}
        </ol>
        {running && (
          <ol
            aria-hidden="true"
            className={`${listClassName} motion-reduce:hidden`}
          >
            {children}
          </ol>
        )}
      </div>
    </div>
  );
}
