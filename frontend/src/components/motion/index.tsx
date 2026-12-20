'use client';

import type { ComponentProps, ReactNode } from 'react';
import { motion, type HTMLMotionProps, type Variants } from 'motion/react';
import { fade, fadeUp, scaleIn, slideIn, stagger } from '@/lib/motion';

/**
 * Drop-in animated wrappers for future features. For anything bespoke, use
 * `motion.*` from 'motion/react' directly with the presets in '@/lib/motion'.
 */

const PRESETS = { fade, 'fade-up': fadeUp, 'scale-in': scaleIn, 'slide-left': slideIn('left'), 'slide-right': slideIn('right') } satisfies Record<string, Variants>;

type Preset = keyof typeof PRESETS;

/** Animate a block in once, on mount (or when scrolled into view with `onView`). */
export function Reveal({ preset = 'fade-up', delay = 0, onView = false, ...props }: HTMLMotionProps<'div'> & { preset?: Preset; delay?: number; onView?: boolean }) {
  return (
    <motion.div
      variants={PRESETS[preset]}
      initial="hidden"
      {...(onView ? { whileInView: 'show', viewport: { once: true, margin: '-40px' } } : { animate: 'show' })}
      transition={{ delay }}
      {...props}
    />
  );
}

/** Container whose <StaggerItem> children animate in sequence. */
export function Stagger({ gap = 0.06, delay = 0, ...props }: HTMLMotionProps<'div'> & { gap?: number; delay?: number }) {
  return <motion.div variants={stagger(gap, delay)} initial="hidden" animate="show" {...props} />;
}

export function StaggerItem({ preset = 'fade-up', ...props }: HTMLMotionProps<'div'> & { preset?: Preset }) {
  return <motion.div variants={PRESETS[preset]} {...props} />;
}

/** Number that eases from its previous value to the new one (for stats / counters). */
export { AnimatedNumber } from './animated-number';

export type { ComponentProps, ReactNode };
