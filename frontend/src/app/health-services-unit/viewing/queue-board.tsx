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
      className="min-w-0 rounded-xl border bg-card"
      aria-labelledby="now-serving"
    >
      <div className="rounded-t-xl bg-primary px-4 py-3 text-primary-foreground">
        <h2 id="now-serving" className="text-lg font-semibold">
          Now Serving
        </h2>
      </div>
      <ScrollingList
        label="Now serving tickets"
        focusable={rows.length > 0}
        className="max-h-[25rem] divide-y overflow-y-auto overscroll-contain outline-offset-[-2px] focus-visible:outline-2"
      >
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2"
          >
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <span className="break-all font-mono text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                {row.ticket}
              </span>
              <Priority priority={row.priority} />
            </div>
            <p className="max-w-full break-words text-sm font-medium">
              {assignmentLabel(row)}
            </p>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-4 text-sm text-muted-foreground">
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
    <div className="min-w-0 rounded-lg border bg-card">
      <h3 className="border-b bg-muted/50 px-3 py-2 text-sm font-semibold">
        {label}
      </h3>
      <ScrollingList
        label={`${label} waiting tickets`}
        focusable={rows.length > 0}
        className="max-h-52 divide-y overflow-y-auto overscroll-contain outline-offset-[-2px] focus-visible:outline-2"
      >
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex min-h-10 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-3 py-1.5"
          >
            <span className="min-w-0 break-all font-mono text-lg font-semibold">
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
    <main className="mx-auto min-h-svh max-w-[112rem] px-4 py-5 sm:px-7 sm:py-7">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <HeartPulse aria-hidden="true" className="size-6" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {FACILITY}
          </h1>
        </div>
        <BoardClock />
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 space-y-4">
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
          <section aria-labelledby="waiting" className="space-y-2">
            <h2 id="waiting" className="text-lg font-semibold">
              Waiting
            </h2>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
        <div className="min-w-0 space-y-3">
          {ticketMode ? (
            <TicketKiosk onReturnToMedia={() => setTicketMode(false)} />
          ) : (
            <>
              <BoardMedia
                config={config}
                images={images.data ?? []}
                videos={videos}
              />
              <Button
                type="button"
                className="h-11 w-full text-base"
                onClick={() => setTicketMode(true)}
              >
                <Ticket aria-hidden="true" /> Get a queue ticket
              </Button>
            </>
          )}
        </div>
      </div>
      {Boolean(announcements.data?.length) && (
        <section
          className="mt-5 space-y-2 rounded-xl border bg-card px-4 py-3"
          aria-labelledby="announcements"
        >
          <h2 id="announcements" className="text-sm font-semibold">
            Announcements
          </h2>
          <ScrollingList
            label="Announcements"
            ordered={false}
            className="flex max-h-36 flex-wrap gap-x-6 gap-y-2 overflow-y-auto text-sm outline-offset-4 focus-visible:outline-2"
          >
            {announcements.data?.map(({ itemId, text }) => (
              <li className="max-w-full break-words" key={itemId}>
                {text}
              </li>
            ))}
          </ScrollingList>
        </section>
      )}
    </main>
  );
}
