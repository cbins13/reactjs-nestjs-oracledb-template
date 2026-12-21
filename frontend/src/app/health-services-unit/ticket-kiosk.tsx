'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck,
  CircleCheck,
  ClipboardCheck,
  GraduationCap,
  HeartPulse,
  Printer,
  Smile,
  X,
  Stethoscope,
  Syringe,
  Ticket,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { kioskApi } from './kiosk-api';
import {
  issueTicket,
  PATIENT_TYPES,
  PURPOSES,
  type IssuanceResult,
  type SavedTicket,
  type Selection,
  type TicketDraft,
} from './kiosk-issuance';
import {
  FACILITY,
  formatTicketTime,
  printTicket,
  VALIDITY_NOTICE,
  WAITING_INSTRUCTIONS,
} from './print-ticket';

const CHECK_INTERVAL = 15_000;
const patientIcons = { Student: GraduationCap, Employee: BriefcaseBusiness };
const purposeIcons = {
  Consultation: Stethoscope,
  'Follow-up': CalendarCheck,
  'Physical Exam': ClipboardCheck,
  Vaccine: Syringe,
  Dental: Smile,
};

export function TicketKiosk({
  onReturnToMedia,
  returnLabel = 'Return to media',
}: { onReturnToMedia?: () => void; returnLabel?: string } = {}) {
  const embedded = Boolean(onReturnToMedia);
  const [userType, setUserType] = useState<Selection['userType'] | ''>('');
  const [queueType, setQueueType] = useState<Selection['queueType'] | ''>('');
  const [screen, setScreen] = useState<
    IssuanceResult | { kind: 'working'; draft?: TicketDraft } | null
  >(null);
  const [sessionFull, setSessionFull] = useState<'AM' | 'PM' | null>(null);
  const [statsRefresh, setStatsRefresh] = useState(0);
  const [seconds, setSeconds] = useState(15);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState(false);
  const [lastTicket, setLastTicket] = useState<SavedTicket>();
  const [cooldown, setCooldown] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const inFlight = useRef(false);
  const printInFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const phase = screen?.kind;
  const saved = screen?.kind === 'saved' ? screen.ticket : null;
  const pending =
    screen?.kind === 'working' || screen?.kind === 'unresolved'
      ? screen.draft
      : undefined;
  const canChoose = !phase || phase === 'error';
  const consultationFull = Boolean(sessionFull);
  const canExit = phase !== 'working' && phase !== 'unresolved' && !printing;
  const selection =
    canChoose && userType && queueType &&
    (queueType !== 'Consultation' || !consultationFull)
      ? { userType, queueType }
      : null;

  useLayoutEffect(() => {
    if (!form.current) return;
    // The browser can check the server-rendered radios before React hydrates.
    const choices = new FormData(form.current);
    setUserType(PATIENT_TYPES.find((type) => type === choices.get('patient')) ?? '');
    setQueueType(PURPOSES.find((purpose) => purpose === choices.get('service')) ?? '');
  }, []);

  useEffect(() => () => clearTimeout(cooldownTimer.current), []);

  useEffect(() => {
    if (!canChoose) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      const result = await kioskApi.availability(controller.signal);
      if (controller.signal.aborted) return;
      setSessionFull(
        result.ok && result.data.full ? result.data.session : null,
      );
      timer = setTimeout(check, CHECK_INTERVAL);
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [canChoose, statsRefresh]);

  useEffect(() => {
    if (phase !== 'paused') return;
    const controller = new AbortController();
    let nextCheck = Date.now() + CHECK_INTERVAL;
    let checking = false;
    const ticker = window.setInterval(async () => {
      const remaining = Math.max(0, Math.ceil((nextCheck - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining > 0 || checking) return;
      checking = true;
      const status = await kioskApi.status(controller.signal);
      if (controller.signal.aborted) return;
      if (status.ok && status.data === 'ACTIVE') setScreen(null);
      nextCheck = Date.now() + CHECK_INTERVAL;
      setSeconds(15);
      checking = false;
    }, 250);
    return () => {
      controller.abort();
      window.clearInterval(ticker);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === 'saved' || phase === 'paused' || phase === 'unresolved')
      heading.current?.focus();
  }, [phase]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || printInFlight.current || cooldown) return;
    const retry = screen?.kind === 'unresolved' ? screen.draft : null;
    const attempt = retry ? { draft: retry } : selection ? { selection } : null;
    if (!attempt) return;

    inFlight.current = true;
    setScreen({ kind: 'working', draft: retry ?? undefined });
    try {
      const result = await issueTicket(kioskApi, attempt);
      if (result.kind === 'paused') setSeconds(15);
      if (result.kind === 'error' && result.code === 'CONSULT_LIMIT_REACHED') {
        setQueueType('');
        setStatsRefresh((current) => current + 1);
      }
      if (embedded && result.kind === 'saved') {
        reset();
        setLastTicket(result.ticket);
        setNoticeOpen(true);
        setCooldown(true);
        cooldownTimer.current = setTimeout(() => setCooldown(false), 5_000);
        print(result.ticket);
      } else {
        setScreen(result);
      }
    } finally {
      inFlight.current = false;
    }
  }

  function print(ticket: SavedTicket) {
    if (printInFlight.current) return;
    printInFlight.current = true;
    setPrinting(true);
    setPrintError(false);
    try {
      printTicket(ticket, () => {
        printInFlight.current = false;
        setPrinting(false);
      });
    } catch {
      setPrintError(true);
    }
  }

  function reset() {
    setUserType('');
    setQueueType('');
    setScreen(null);
    setPrintError(false);
  }

  const Container = embedded ? 'div' : 'main';
  return (
    <Container
      className={
        embedded
          ? 'flex h-full w-full flex-col overflow-y-auto'
          : 'mx-auto min-h-svh w-full max-w-3xl px-5 py-8 sm:px-10 sm:py-14'
      }
    >
      {embedded ? (
        <div className="mb-3 flex justify-end">
          <Button
            variant="outline"
            type="button"
            disabled={!canExit}
            onClick={() => {
              if (canExit && !inFlight.current && !printInFlight.current)
                onReturnToMedia?.();
            }}
          >
            {returnLabel}
          </Button>
        </div>
      ) : (
        <header className="mb-6 flex items-center gap-3 sm:mb-9">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
            <HeartPulse aria-hidden="true" className="size-6" />
          </span>
          <p className="text-base font-semibold tracking-tight">{FACILITY}</p>
        </header>
      )}

      <section
        className={
          embedded
            ? 'p-2 lg:p-3'
            : 'rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-9'
        }
      >
        {saved ? (
          <>
            <div className="text-center">
              <CircleCheck
                aria-hidden="true"
                className="mx-auto mb-3 size-8 text-primary"
              />
              <h1
                ref={heading}
                tabIndex={-1}
                className="text-2xl font-semibold tracking-tight outline-none"
              >
                Your ticket is ready
              </h1>
            </div>
            <div className="mt-6 rounded-xl border border-dashed border-primary/35 bg-background px-4 py-6 text-center sm:px-6">
              <p className="break-all font-mono text-4xl font-bold tracking-tight text-primary sm:text-6xl">
                {saved.ticket}
              </p>
              <p className="mt-4 font-medium">
                {saved.userType} <span aria-hidden="true">·</span>{' '}
                {saved.queueType}
              </p>
              <time
                dateTime={saved.displayTime.toISOString()}
                className="mt-1 block text-sm text-muted-foreground"
              >
                {formatTicketTime(saved.displayTime)}
              </time>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm font-medium">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-primary"
                />{' '}
                Waiting
              </p>
            </div>
            <p className="mt-5 text-sm font-medium">{WAITING_INSTRUCTIONS}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {VALIDITY_NOTICE}
            </p>
            {printError && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                Printing could not start. Print this ticket again.
              </p>
            )}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                className="h-12 text-base"
                onClick={() => print(saved)}
                disabled={printing}
              >
                <Printer aria-hidden="true" />{' '}
                {printing ? 'Opening print dialog…' : 'Print Ticket'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 text-base"
                onClick={reset}
                disabled={printing}
              >
                New Ticket
              </Button>
            </div>
          </>
        ) : phase === 'paused' ? (
          <div className="py-5">
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-2xl font-semibold tracking-tight outline-none"
            >
              Ticket issuance is paused
            </h1>
            <p className="mt-3 text-muted-foreground">
              This kiosk will check the queue again automatically.
            </p>
            <p
              aria-live="off"
              className="mt-6 w-fit rounded-lg bg-muted px-4 py-2 font-medium tabular-nums"
            >
              {seconds > 0
                ? `Checking again in ${seconds}s`
                : 'Checking queue status…'}
            </p>
          </div>
        ) : (
          <form ref={form} onSubmit={submit} aria-busy={phase === 'working'}>
            <h1
              ref={heading}
              tabIndex={-1}
              className={
                embedded
                  ? 'text-center text-xl font-bold tracking-tight outline-none'
                  : 'text-3xl font-semibold tracking-tight outline-none sm:text-4xl'
              }
            >
              {pending
                ? 'Confirm your ticket'
                : embedded
                  ? 'Welcome! TAP on the screen to choose the BEST option below:'
                  : 'Get a queue ticket'}
            </h1>
            {pending ? (
              <div className="mt-5 rounded-xl border p-4">
                <p className="font-mono text-xl font-bold text-primary">
                  {pending.ticket}
                </p>
                <p className="mt-1 text-sm font-medium">
                  {pending.userType} · {pending.queueType}
                </p>
                {screen?.kind === 'unresolved' && (
                  <p
                    role="alert"
                    className="mt-3 text-sm text-muted-foreground"
                  >
                    {screen.message}
                  </p>
                )}
              </div>
            ) : (
              <>
                {!embedded && (
                  <p className="mt-2 text-muted-foreground">
                    Choose your patient type and the service you need.
                  </p>
                )}
                <fieldset disabled={!canChoose} className={embedded ? 'mt-3' : 'mt-7'}>
                  <legend className={embedded ? 'mb-2 w-full text-center text-xl font-bold' : 'mb-3 text-sm font-semibold'}>
                    {embedded ? 'Choose your identity:' : 'Patient type'}
                  </legend>
                  <div className="grid grid-cols-2 gap-3">
                    {PATIENT_TYPES.map((type) => {
                      const Icon = patientIcons[type];
                      return (
                        <label
                          key={type}
                          className={
                            embedded
                              ? 'flex min-h-[8.5rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border px-3 text-xl font-bold has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-default'
                              : 'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 font-medium has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-default sm:px-4'
                          }
                        >
                          <input
                            className="sr-only"
                            type="radio"
                            name="patient"
                            value={type}
                            checked={userType === type}
                            onChange={() => setUserType(type)}
                          />
                          <Icon
                            aria-hidden="true"
                            className={
                              embedded
                                ? 'size-9 shrink-0 text-primary'
                                : 'size-5 shrink-0 text-primary'
                            }
                          />
                          {type}
                          {embedded && (
                            <span className="text-xs font-semibold">
                              {type[0]}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset disabled={!canChoose} className={embedded ? 'mt-3' : 'mt-6'}>
                  <legend className={embedded ? 'mb-2 w-full text-center text-xl font-bold' : 'mb-3 text-sm font-semibold'}>
                    {embedded ? 'Choose your reason:' : 'Service'}
                  </legend>
                  <div className={embedded ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-3 sm:grid-cols-3'}>
                    {PURPOSES.map((purpose) => {
                      const Icon = purposeIcons[purpose];
                      return (
                      <label
                        key={purpose}
                        className={
                          embedded
                            ? 'flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border px-3 text-center text-lg font-bold has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-default has-disabled:opacity-60'
                            : 'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm font-medium has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-default has-disabled:opacity-60 sm:px-4'
                        }
                      >
                        <input
                          className="sr-only"
                          type="radio"
                          name="service"
                          value={purpose}
                          checked={queueType === purpose}
                          onChange={() => setQueueType(purpose)}
                          disabled={
                            purpose === 'Consultation' && consultationFull
                          }
                          aria-describedby={
                            purpose === 'Consultation' && consultationFull
                              ? 'consultation-full'
                              : undefined
                          }
                        />
                        <Icon
                          aria-hidden="true"
                          className={
                            embedded
                              ? 'size-6 shrink-0 text-primary'
                              : 'size-5 shrink-0 text-primary'
                          }
                        />
                        {purpose}
                        {embedded && (
                          <span className="text-xs font-semibold">
                            {purpose[0]}
                          </span>
                        )}
                      </label>
                      );
                    })}
                  </div>
                  {sessionFull && (
                    <p
                      id="consultation-full"
                      role="status"
                      className="mt-3 text-sm text-muted-foreground"
                    >
                      Consultation is full for the current {sessionFull}{' '}
                      session.
                    </p>
                  )}
                </fieldset>
              </>
            )}
            {screen?.kind === 'error' && (
              <p
                role="alert"
                className="mt-4 rounded-lg border p-3 text-sm text-destructive"
              >
                {screen.message}
              </p>
            )}
            <Button
              type="submit"
              className={
                embedded
                  ? 'mx-auto mt-4 flex h-11 w-56 justify-center px-4 text-base'
                  : 'mt-6 h-12 w-full justify-between px-4 text-base'
              }
              disabled={
                phase === 'working' ||
                printing ||
                cooldown ||
                (canChoose && !selection)
              }
            >
              <span className="flex items-center gap-2">
                <Ticket aria-hidden="true" />
                {phase === 'working' ? (
                  'Saving ticket…'
                ) : cooldown ? (
                  <>
                    <Spinner /> Please wait…
                  </>
                ) : phase === 'unresolved'
                    ? 'Retry saving ticket'
                    : embedded
                      ? 'Get Ticket'
                      : 'Generate Ticket'}
              </span>
              <ArrowRight aria-hidden="true" />
            </Button>
            {phase === 'working' && (
              <p role="status" className="sr-only">
                Saving ticket
              </p>
            )}
            {cooldown && phase !== 'working' && (
              <p
                role="status"
                className="mt-2 text-center text-sm text-muted-foreground"
              >
                Please wait a moment before getting another ticket.
              </p>
            )}
          </form>
        )}
      </section>
      {embedded &&
        lastTicket &&
        noticeOpen &&
        phase !== 'working' &&
        phase !== 'unresolved' && (
          <div
            role={printError ? 'alert' : 'status'}
            className="sticky bottom-3 z-10 mt-auto flex shrink-0 items-center gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg"
          >
            <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <p className="min-w-0 flex-1">
              Ticket <strong>{lastTicket.ticket}</strong> saved.
              {printError && ' The print dialog could not open.'}
            </p>
            {printError && (
              <Button
                type="button"
                variant="outline"
                disabled={printing}
                onClick={() => print(lastTicket)}
              >
                Print again
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close notification"
              onClick={() => setNoticeOpen(false)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
    </Container>
  );
}
