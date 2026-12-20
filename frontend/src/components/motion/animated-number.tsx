'use client';

import { useEffect } from 'react';
import { animate, useMotionValue, useTransform, motion } from 'motion/react';

export function AnimatedNumber({ value, format = (n: number) => Math.round(n).toLocaleString(), className }: {
  value: number; format?: (n: number) => string; className?: string;
}) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, format);
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}
