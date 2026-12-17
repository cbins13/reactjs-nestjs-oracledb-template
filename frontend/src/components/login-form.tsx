'use client';

import { useActionState, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LoaderCircle, CircleAlert } from 'lucide-react';
import { login } from '@/app/actions/auth';
import { Button } from '@/components/ui/button';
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
          aria-describedby={state.error ? 'login-error' : undefined} className="h-12 bg-white px-3.5" />
      </div>
      <div className="space-y-2.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input id="password" name="password" type={showPassword ? 'text' : 'password'}
            autoComplete="current-password" placeholder="Enter your password" required maxLength={255}
            disabled={pending} aria-describedby={state.error ? 'login-error' : undefined}
            className="h-12 bg-white pr-12 pl-3.5" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} disabled={pending}
            aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      {state.error && (
        <div id="login-error" role="alert" className="flex gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm leading-5 text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" /><span>{state.error}</span>
        </div>
      )}
      <Button type="submit" disabled={pending} className="h-12 w-full gap-2 text-sm font-medium">
        {pending ? <><LoaderCircle className="size-4 animate-spin" />Signing in…</> : <>Sign in<ArrowRight className="size-4" /></>}
      </Button>
    </form>
  );
}
