import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArrowUpRightIcon, BrandIcon, SecureIcon } from '@/lib/icons';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { LoginForm } from '@/components/login-form';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in | Workspace' };

export default async function LoginPage() {
  if (await getSession()) redirect('/admin');

  return (
    <main className="grid min-h-svh lg:grid-cols-[1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-blue p-12 text-brand-white lg:flex lg:flex-col xl:p-16" aria-label="Welcome to Workspace">
        <div className="pointer-events-none absolute -right-56 bottom-12 size-[680px] rounded-full border border-brand-white/10" />
        <div className="pointer-events-none absolute -right-36 bottom-32 size-[520px] rounded-full border border-brand-white/10" />
        <div className="pointer-events-none absolute -right-16 bottom-52 size-[360px] rounded-full border border-brand-white/10" />
        <div className="relative flex items-center gap-3 text-lg font-semibold tracking-tight">
          <span className="flex size-9 items-center justify-center rounded-xl border border-brand-white/20 bg-brand-white/10"><BrandIcon className="size-5" /></span>
          Workspace
        </div>
        <div className="relative my-auto max-w-lg py-24">
          <div className="mb-7 flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-brand-yellow uppercase">
            <span className="size-1.5 rounded-full bg-brand-yellow" />Your connected workspace
          </div>
          <p className="text-5xl leading-[1.1] font-medium tracking-[-0.045em] xl:text-6xl">Your work,<br />all in one place.</p>
          <p className="mt-7 max-w-sm text-base leading-7 text-brand-white/70">A focused space to manage your team, access your tools, and keep things moving.</p>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-brand-white/65"><SecureIcon className="size-4" />Access reserved for your organization</div>
      </section>
      <section className="flex min-h-svh flex-col bg-background px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-base font-semibold tracking-tight lg:invisible">
            <BrandIcon className="size-5 text-primary" />Workspace
          </div>
          <ThemeToggle />
        </div>
        <div className="mx-auto my-auto w-full max-w-[360px] py-14">
          <div className="mb-9">
            <div className="mb-6 inline-flex size-11 items-center justify-center rounded-xl border bg-card text-primary shadow-xs"><ArrowUpRightIcon className="size-5" /></div>
            <p className="mb-3 text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">Welcome back</p>
            <h1 className="text-3xl font-semibold tracking-tight">Sign in to Workspace</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Enter your credentials to continue.</p>
          </div>
          <LoginForm />
          <p className="mt-7 text-center text-xs leading-5 text-muted-foreground">Need access? Contact your administrator.</p>
        </div>
        
      </section>
    </main>
  );
}
