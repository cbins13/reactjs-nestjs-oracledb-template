import type { ComponentProps } from 'react';
import type { LucideIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const SIZES = { xs: 'size-3', sm: 'size-3.5', md: 'size-4', lg: 'size-5', xl: 'size-6', '2xl': 'size-8' } as const;

type IconProps = Omit<ComponentProps<LucideIcon>, 'size'> & {
  /** The icon to render, taken from '@/lib/icons'. */
  icon: LucideIcon;
  size?: keyof typeof SIZES;
};

/**
 * Consistent icon wrapper: one size scale, one stroke width, decorative by default
 * (pass `aria-label` to make an icon meaningful to screen readers).
 */
export function Icon({ icon: Glyph, size = 'md', className, 'aria-label': label, ...props }: IconProps) {
  return (
    <Glyph
      strokeWidth={1.75}
      className={cn('shrink-0', SIZES[size], className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      {...props}
    />
  );
}
