'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeartPulse, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FACILITY } from '../print-ticket';
import { TicketKiosk } from '../ticket-kiosk';
import { boardApi, type DisplayConfig, type VideoItem } from './board-api';
import { BoardMedia } from './board-media';
import {
  assignmentLabel,
  buildBoard,
  shouldChime,
  WAITING_COLUMNS,
  type BoardTicket,
} from './board-model';
import { useBoardPoll } from './use-board-poll';
import { ScrollingList } from './scrolling-list';

const QUEUE_INTERVAL = 15_000;
const CONTENT_INTERVAL = 120_000;
const EMPTY: BoardTicket[] = [];
const clockFormat = new Intl.DateTimeFormat('en-PH', {
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
const dateFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Manila',
});

function BoardClock() {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="ml-auto min-w-28 text-right">
      {now && (
        <time
          dateTime={now.toISOString()}
          className="block text-2xl font-semibold tabular-nums"
        >
          {clockFormat.format(now)}
        </time>
      )}
      <p className="min-h-5 text-sm text-muted-foreground">
        {now && dateFormat.format(now)}
      </p>
    </div>
  );
}

function playChime(context: AudioContext) {
  const start = context.currentTime;
  [660, 880].forEach((frequency, index) => {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const at = start + index * 0.16;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.12, at + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.25);
  });
}

function Priority({ priority }: { priority: BoardTicket['priority'] }) {
  if (!priority) return null;
  return (
    <span
      className={`inline-flex w-fit rounded border px-1.5 py-0.5 text-[0.65rem] font-semibold tracking-wide ${priority === 'EMERGENCY' ? 'border-destructive/40 text-destructive' : 'border-primary/30 text-primary'}`}
    >
      {priority}
    </span>
  );
}

function Serving({ rows }: { rows: BoardTicket[] }) {
  return (
    <section
      className="min-w-0"
      aria-labelledby="now-serving"
    >
      <h2 id="now-serving" className="mb-2 text-lg font-bold tracking-tight">
        NOW SERVING
      </h2>
      <ScrollingList
        label="Now serving tickets"
        focusable={rows.length > 0}
        className="h-[25rem] overflow-y-auto overscroll-contain border-y border-border/70 bg-card outline-offset-[-2px] focus-visible:outline-2"
      >
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex h-20 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border/60 px-4 py-2"
          >
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <span className="break-all font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                {row.ticket}
              </span>
              <Priority priority={row.priority} />
            </div>
            <p className="max-w-[55%] break-words text-right text-sm font-semibold">
              {assignmentLabel(row)}
            </p>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="h-20 px-4 py-3 text-sm text-muted-foreground">
            No tickets are being served.
          </li>
        )}
      </ScrollingList>
    </section>
  );
}

function WaitingColumn({
  label,
  rows,
}: {
  label: string;
  rows: BoardTicket[];
}) {
  return (
    <div className="min-w-0">
      <h3 className="pb-2 text-center text-[0.65rem] font-bold uppercase tracking-[0.24em] text-muted-foreground">
        {label}
      </h3>
      <ScrollingList
        label={`${label} waiting tickets`}
        focusable={rows.length > 0}
        className="h-60 overflow-y-auto overscroll-contain px-2 outline-offset-[-2px] focus-visible:outline-2"
      >
        {rows.map((row) => (
          <li
            key={row.id}
            className="mb-1 flex h-9 items-center justify-center gap-2 rounded-full bg-[#ff7417] px-3 py-1 text-[#171b20] shadow-sm"
          >
            <span className="min-w-0 break-all font-mono text-lg font-bold tracking-tight">
              {row.ticket}
            </span>
            <Priority priority={row.priority} />
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-3 text-xs text-muted-foreground">No tickets</li>
        )}
      </ScrollingList>
    </div>
  );
}

export function QueueBoard() {
  const [ticketMode, setTicketMode] = useState(false);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const soundEnabled = useRef(false);
  const previous = useRef<BoardTicket[] | null>(null);

  const observeConfig = useCallback((config: DisplayConfig) => {
    soundEnabled.current = config.queueSoundEnabled === true;
  }, []);
  const { data: config } = useBoardPoll(
    boardApi.display,
    QUEUE_INTERVAL,
    60_000,
    observeConfig,
  );
  const videoSelected = config?.selected === 'VIDEO';
  const queueSoundEnabled = config?.queueSoundEnabled === true;

  const observeTickets = useCallback((current: BoardTicket[]) => {
    const chime = shouldChime(previous.current, current);
    previous.current = current;
    if (chime && soundEnabled.current && audio.current?.state === 'running') {
      playChime(audio.current);
    }
  }, []);

  const queue = useBoardPoll(
    boardApi.tickets,
    QUEUE_INTERVAL,
    60_000,
    observeTickets,
  );
  const images = useBoardPoll(boardApi.images, CONTENT_INTERVAL, 240_000);
  const announcements = useBoardPoll(
    boardApi.announcements,
    CONTENT_INTERVAL,
    240_000,
  );
  const board = useMemo(() => buildBoard(queue.data ?? EMPTY), [queue.data]);

  useEffect(() => {
    if (!videoSelected) return;
    let request: AbortController | undefined;
    async function loadVideos() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const playlist = await boardApi.videos(controller.signal);
        if (controller.signal.aborted) return;
        setVideos(playlist);
      } catch {
        // Preserve the last working display on reconnect. Initial failure uses images.
      }
    }
    void loadVideos();
    window.addEventListener('online', loadVideos);
    return () => {
      request?.abort();
      window.removeEventListener('online', loadVideos);
    };
  }, [videoSelected]);

  useEffect(
    () => () => {
      const context = audio.current;
      audio.current = null;
      if (context) void context.close().catch(() => {});
    },
    [],
  );

  useEffect(() => {
    if (!queueSoundEnabled) return;
    function startAudio() {
      try {
        audio.current ??= new AudioContext();
        if (audio.current.state !== 'running')
          void audio.current.resume().catch(() => {});
      } catch {
        // Queue display still works when Web Audio is unavailable.
      }
    }
    startAudio();
    // Browsers may require a gesture before permitting audio on a display.
    window.addEventListener('click', startAudio);
    window.addEventListener('keydown', startAudio);
    return () => {
      window.removeEventListener('click', startAudio);
      window.removeEventListener('keydown', startAudio);
    };
  }, [queueSoundEnabled]);

  return (
    <main className="min-h-svh overflow-hidden bg-background">
      <header className="flex h-[4.25rem] items-center gap-4 border-b bg-card px-5 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-primary/60 bg-card text-primary">
            <HeartPulse aria-hidden="true" className="size-7" />
          </span>
          <div>
            <p className="text-[0.58rem] font-semibold tracking-[0.18em] text-primary">
              SAINT LOUIS UNIVERSITY
            </p>
            <h1 className="text-base font-bold tracking-tight sm:text-xl">
              {FACILITY}
            </h1>
          </div>
        </div>
        <BoardClock />
      </header>

      <div className="grid h-10 grid-cols-3 items-center overflow-hidden border-b bg-card text-[0.7rem] font-semibold text-muted-foreground sm:text-sm">
        <p className="truncate border-r px-4 py-2 text-center">
          The HSU is open from 7:30 A.M. to 5:30 P.M. Monday to Saturday
        </p>
        <p className="truncate border-r px-4 py-2 text-center">
          Please be reminded to wear your face mask whenever entering the clinic.
        </p>
        <p className="truncate px-4 py-2 text-center">
          The Health Services Unit is open from 7:30 A.M. to 5:30 P.M.
        </p>
      </div>

      <div className="grid h-[calc(100svh-6.5rem)] grid-cols-1 items-stretch lg:grid-cols-[44%_56%]">
        <div className="min-w-0 px-4 py-3 sm:px-5">
          {queue.error && (
            <p
              role="status"
              className="rounded-lg border border-destructive/30 bg-card px-3 py-2 text-sm text-destructive"
            >
              {queue.data
                ? 'Queue refresh delayed. Showing the last update.'
                : 'The queue is temporarily unavailable. Checking again automatically.'}
            </p>
          )}
          {!queue.data && !queue.error && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading the queue…
            </p>
          )}
          <Serving rows={board.serving} />
          <section aria-labelledby="waiting" className="mt-3">
            <h2 id="waiting" className="mb-1 text-lg font-bold tracking-tight">
              WAITING
              {Object.values(board.waiting).reduce((total, rows) => total + rows.length, 0) >
                6 && (
                <span className="ml-2 text-base text-[#ef9ac1]">
                  +{Object.values(board.waiting).reduce((total, rows) => total + rows.length, 0) - 6}
                </span>
              )}
            </h2>
            <div className="grid grid-cols-3 divide-x divide-border/60">
              {WAITING_COLUMNS.map((label) => (
                <WaitingColumn
                  key={label}
                  label={label}
                  rows={board.waiting[label]}
                />
              ))}
            </div>
          </section>
        </div>
        <div className="relative min-w-0 bg-[#3e7aa8] p-3 text-white lg:p-4">
          {ticketMode ? (
            <TicketKiosk onReturnToMedia={() => setTicketMode(false)} />
          ) : (
            <>
              <div className="relative h-full overflow-hidden rounded-lg">
                <BoardMedia
                  config={config}
                  images={images.data ?? []}
                  videos={videos}
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="absolute bottom-4 right-4 h-11 px-5 text-base shadow-lg"
                  onClick={() => setTicketMode(true)}
                >
                  <Ticket aria-hidden="true" /> Get a queue ticket
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
