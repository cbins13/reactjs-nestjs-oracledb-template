'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ease } from '@/lib/motion';

// A template re-mounts on every navigation, so each admin page fades in.
export default function AdminTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: ease.out }} className="space-y-6">
      {children}
    </motion.div>
  );
}
