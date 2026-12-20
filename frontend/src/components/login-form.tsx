'use client';

import { useActionState, useState } from 'react';
import { ArrowRightIcon, HideIcon, ShowIcon } from '@/lib/icons';
import { login } from '@/app/actions/auth';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, { error: '', username: '' });
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="space-y-6" aria-busy={pending}>
      <div className="space-y-2.5">
        <Label htmlFor="username">Username</Label>
        <Input id="username" name="username" autoComplete="username" placeholder="Enter your username"
          defaultValue={state.username} required maxLength={255} disabled={pending}
          aria-describedby={state.error ? 'login-error' : undefined} className="h-12 bg-background px-3.5" />
      </div>
      <div className="space-y-2.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input id="password" name="password" type={showPassword ? 'text' : 'password'}
            autoComplete="current-password" placeholder="Enter your password" required maxLength={255}
            disabled={pending} aria-describedby={state.error ? 'login-error' : undefined}
            className="h-12 bg-background pr-12 pl-3.5" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} disabled={pending}
            aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            {showPassword ? <HideIcon className="size-4" /> : <ShowIcon className="size-4" />}
          </button>
        </div>
      </div>
      <FormError id="login-error" message={state.error} />
      <Button type="submit" disabled={pending} className="h-12 w-full gap-2 text-sm font-medium">
        {pending ? <><Spinner />Signing in…</> : <>Sign in<ArrowRightIcon className="size-4" /></>}
      </Button>
    </form>
  );
}
