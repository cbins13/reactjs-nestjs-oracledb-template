'use client';

import { Toast } from '@base-ui/react/toast';
import { Icon } from '@/components/ui/icon';
import { CloseIcon, ErrorIcon, SuccessIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const manager = Toast.createToastManager();

/** Show a toast from anywhere on the client. Errors stay longer and are announced assertively. */
export const toast = {
  success: (message: string) =>
    manager.add({ description: message, type: 'success', timeout: 4000 }),
  error: (message: string) =>
    manager.add({ description: message, type: 'error', timeout: 8000, priority: 'high' }),
};

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((item) => {
    const error = item.type === 'error';
    return (
      <Toast.Root
        key={item.id}
        toast={item}
        className={cn(
          'flex items-start gap-2.5 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg transition-[transform,opacity] duration-200 data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0',
          error && 'border-destructive/40',
        )}
      >
        <Icon
          icon={error ? ErrorIcon : SuccessIcon}
          className={cn('mt-0.5', error && 'text-destructive')}
        />
        <Toast.Description className="min-w-0 flex-1 break-words" />
        <Toast.Close
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          <Icon icon={CloseIcon} size="sm" />
        </Toast.Close>
      </Toast.Root>
    );
  });
}

/** Mount once per page that raises toasts. */
export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} limit={4}>
      <Toast.Portal>
        <Toast.Viewport className="fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] flex-col gap-2 sm:w-96">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
