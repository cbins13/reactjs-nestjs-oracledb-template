/**
 * Shared animation vocabulary (built on `motion`, the successor to framer-motion).
 *
 * Use these presets instead of inventing per-component timings so the whole app
 * moves the same way. Reduced-motion is handled globally by <MotionConfig> in
 * components/theme/theme-provider.tsx.
 *
 *   import { motion } from 'motion/react';
 *   import { fadeUp, spring } from '@/lib/motion';
 *   <motion.div variants={fadeUp} initial="hidden" animate="show" />
 *
 * Ready-made wrappers live in '@/components/motion'.
 */
import type { Transition, Variants } from 'motion/react';

/** Easing curves. `out` for entrances, `inOut` for movement across the screen. */
export const ease = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const duration = { fast: 0.15, base: 0.25, slow: 0.4 } as const;

export const spring: Transition = { type: 'spring', stiffness: 380, damping: 30, mass: 0.8 };
export const softSpring: Transition = { type: 'spring', stiffness: 220, damping: 26 };

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: duration.base, ease: ease.out } },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: duration.slow, ease: ease.out } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: { duration: duration.base, ease: ease.out } },
};

export const slideIn = (from: 'left' | 'right' | 'up' | 'down' = 'left', distance = 16): Variants => {
  const axis = from === 'left' || from === 'right' ? 'x' : 'y';
  const sign = from === 'left' || from === 'up' ? -1 : 1;
  return {
    hidden: { opacity: 0, [axis]: sign * distance },
    show: { opacity: 1, [axis]: 0, transition: { duration: duration.slow, ease: [...ease.out] } },
  } as Variants;
};

/** Parent variants that reveal children one after another. */
export const stagger = (gap = 0.06, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

/** Hover/tap feedback for clickable cards and buttons. */
export const interactive = {
  whileHover: { y: -2 },
  whileTap: { scale: 0.985 },
  transition: spring,
} as const;
