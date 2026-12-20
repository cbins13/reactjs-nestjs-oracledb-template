'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/ui/icon';
import { DarkModeIcon, LightModeIcon, SystemModeIcon } from '@/lib/icons';

const OPTIONS = [
  { value: 'light', label: 'Light', icon: LightModeIcon },
  { value: 'dark', label: 'Dark', icon: DarkModeIcon },
  { value: 'system', label: 'System', icon: SystemModeIcon },
] as const;

const subscribe = () => () => {};

/** Brief colour cross-fade on switch; removed right after so it never affects hover states etc. */
function withTransition(change: () => void) {
  const root = document.documentElement;
  root.classList.add('theme-transition');
  change();
  window.setTimeout(() => root.classList.remove('theme-transition'), 300);
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme = 'system', setTheme } = useTheme();
  // The server can't know the theme: render a neutral icon until hydrated to avoid a mismatch.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Change colour theme" className={className} />}>
        {/* Both glyphs are in the DOM; CSS shows the right one, so there is no flash on first paint. */}
        <Icon icon={LightModeIcon} className="scale-100 rotate-0 transition-transform duration-300 dark:scale-0 dark:-rotate-90" />
        <Icon icon={DarkModeIcon} className="absolute scale-0 rotate-90 transition-transform duration-300 dark:scale-100 dark:rotate-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuRadioGroup value={mounted ? theme : ''} onValueChange={(v) => withTransition(() => setTheme(v))}>
          {OPTIONS.map(({ value, label, icon }) => (
            <DropdownMenuRadioItem key={value} value={value}><Icon icon={icon} />{label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
