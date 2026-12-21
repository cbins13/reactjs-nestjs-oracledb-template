'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowRight, HeartPulse, Ticket } from 'lucide-react';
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
import { LoopingList } from './scrolling-list';

const QUEUE_INTERVAL = 15_000;
const CONTENT_INTERVAL = 120_000;
const EMPTY: BoardTicket[] = [];
const clockFormat = new Intl.DateTimeFormat('en-PH', {
  timeStyle: 'medium',
  timeZone: 'Asia/Manila',
});
const dateFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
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
    <div className="ml-auto min-w-40 text-right leading-tight">
      <p className="text-lg font-bold tracking-tight">{FACILITY}</p>
      <p className="min-h-5 text-sm text-muted-foreground">
        {now && dateFormat.format(now)}
      </p>
      {now && (
        <time
          dateTime={now.toISOString()}
          className="block font-mono text-sm font-bold tabular-nums"
        >
          {clockFormat.format(now)}
        </time>
      )}
    </div>
  );
}

const MARQUEE_PIXELS_PER_SECOND = 60;

function Marquee({ items }: { items: string[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLUListElement>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const signature = items.join('\n');

  // The announcements stay still while they fit. Once they are wider than the
  // strip, a second copy follows the first so the loop has no gap.
  useEffect(() => {
    const frame = viewport.current;
    const single = group.current;
    if (!frame || !single) {
      setSeconds(null);
      return;
    }
    const measure = () => {
      const unit = single.scrollWidth;
      setSeconds(
        unit > frame.clientWidth
          ? Math.max(10, Math.round(unit / MARQUEE_PIXELS_PER_SECOND))
          : null,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(single);
    return () => observer.disconnect();
  }, [signature]);

  const messages = (hidden: boolean, ref?: React.Ref<HTMLUListElement>) => (
    <ul
      ref={ref}
      aria-hidden={hidden || undefined}
      className={`flex shrink-0 items-center ${hidden ? 'motion-reduce:hidden' : ''}`}
    >
      {items.map((text, index) => (
        <li
          key={index}
          className="shrink-0 whitespace-nowrap px-10 text-lg font-bold"
        >
          {text}
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-labelledby="announcements"
      className="flex h-11 items-stretch overflow-hidden border-b bg-card"
    >
      <h2
        id="announcements"
        className="flex shrink-0 items-center border-r px-4 text-sm font-bold uppercase tracking-wide"
      >
        Announcements
      </h2>
      <div ref={viewport} className="relative min-w-0 flex-1 overflow-hidden">
        {items.length === 0 ? (
          <p className="flex h-full items-center px-4 text-sm text-muted-foreground">
            No announcements.
          </p>
        ) : (
          <div
            className={`absolute inset-y-0 left-0 flex w-max items-center ${seconds !== null ? 'board-marquee' : ''}`}
            style={
              seconds !== null ? { animationDuration: `${seconds}s` } : undefined
            }
          >
            {messages(false, group)}
            {seconds !== null && messages(true)}
          </div>
        )}
      </div>
    </section>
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

function Priority({
  priority,
  onPrimary = false,
}: {
  priority: BoardTicket['priority'];
  onPrimary?: boolean;
}) {
  if (!priority) return null;
  const tone = onPrimary
    ? 'border-primary-foreground/50 text-primary-foreground'
    : priority === 'EMERGENCY'
      ? 'border-destructive/40 text-destructive'
      : 'border-primary/30 text-primary';
  return (
    <span
      className={`inline-flex w-fit rounded border px-1.5 py-0.5 text-[0.65rem] font-semibold tracking-wide ${tone}`}
    >
      {priority}
    </span>
  );
}

function Serving({ rows }: { rows: BoardTicket[] }) {
  return (
    <section
      className="min-w-0 rounded-lg border bg-card px-3 pb-2 pt-3"
      aria-labelledby="now-serving"
    >
      <h2 id="now-serving" className="mb-2 text-xl font-bold tracking-tight">
        NOW SERVING
      </h2>
      <LoopingList
        label="Now serving tickets"
        className="h-[16.6rem]"
        listClassName="flex flex-col gap-[5px] pb-[5px]"
      >
        {rows.map((row) => {
          const label = assignmentLabel(row);
          return (
            <li
              key={row.id}
              className="grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md border bg-muted/60 px-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="break-all font-mono text-2xl font-bold tracking-tight">
                  {row.ticket}
                </span>
                <Priority priority={row.priority} />
              </div>
              <ArrowRight
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <p className="min-w-0 break-words text-right text-sm font-semibold leading-tight">
                {label === '—' ? '–' : label}
              </p>
            </li>
          );
        })}
        {rows.length === 0 && (
          <li className="flex h-12 items-center px-3 text-sm text-muted-foreground">
            No tickets are being served.
          </li>
        )}
      </LoopingList>
    </section>
  );
}

function WaitingColumn({
  label,
  rows,
  onHiddenChange,
}: {
  label: string;
  rows: BoardTicket[];
  onHiddenChange: (label: string, hidden: number) => void;
}) {
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <h3 className="pb-2 text-center text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </h3>
      <LoopingList
        label={`${label} waiting tickets`}
        className="min-h-0 flex-1"
        listClassName="flex flex-col gap-1.5 pb-1.5"
        onHiddenChange={(hidden) => onHiddenChange(label, hidden)}
      >
        {rows.map((row) => (
          <li
            key={row.id}
            className="mx-auto flex h-12 w-fit min-w-[8.5rem] shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-4 text-primary-foreground"
          >
            <span className="min-w-0 break-all font-mono text-[1.7rem] font-bold leading-none tracking-tight">
              {row.ticket}
            </span>
            <Priority priority={row.priority} onPrimary />
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-3 text-center text-xs text-muted-foreground">
            No tickets
          </li>
        )}
      </LoopingList>
    </div>
  );
}

export function QueueBoard() {
  const [ticketMode, setTicketMode] = useState(false);
  const [hiddenByColumn, setHiddenByColumn] = useState<Record<string, number>>(
    {},
  );
  const updateHidden = useCallback((label: string, hidden: number) => {
    setHiddenByColumn((current) =>
      current[label] === hidden ? current : { ...current, [label]: hidden },
    );
  }, []);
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

  const hiddenWaiting = Object.values(hiddenByColumn).reduce(
    (total, hidden) => total + hidden,
    0,
  );
  const marqueeItems = (announcements.data ?? [])
    .map(({ text }) => text.trim())
    .filter(Boolean);

  return (
    <main className="flex min-h-svh flex-col bg-muted/40 lg:h-svh lg:overflow-hidden">
      <header className="flex h-16 shrink-0 items-center gap-4 border-b bg-card px-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-primary/60 bg-card text-primary">
            <HeartPulse aria-hidden="true" className="size-7" />
          </span>
          <div className="leading-tight">
            <p className="font-serif text-sm font-semibold tracking-[0.14em] text-[#1f4e86]">
              SAINT LOUIS UNIVERSITY
            </p>
            <p className="text-[0.5rem] text-muted-foreground">
              Baguio City, Philippines
            </p>
          </div>
        </div>
        <BoardClock />
      </header>

      <Marquee items={marqueeItems} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 p-2 lg:grid-cols-[45%_1fr]">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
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
          <section
            aria-labelledby="waiting"
            className="flex min-h-72 min-w-0 flex-1 flex-col rounded-lg border bg-card px-3 pb-2 pt-3"
          >
            <h2 id="waiting" className="mb-1 text-xl font-bold tracking-tight">
              WAITING
              {hiddenWaiting > 0 && (
                <span className="ml-2 text-lg text-primary">
                  +{hiddenWaiting}
                </span>
              )}
            </h2>
            <div className="grid min-h-0 flex-1 grid-cols-3 divide-x divide-border">
              {WAITING_COLUMNS.map((label) => (
                <WaitingColumn
                  key={label}
                  label={label}
                  rows={board.waiting[label]}
                  onHiddenChange={updateHidden}
                />
              ))}
            </div>
          </section>
        </div>
        <div className="relative min-h-[28rem] min-w-0 overflow-hidden rounded-lg border bg-card p-3">
          {ticketMode ? (
            <TicketKiosk
              onReturnToMedia={() => setTicketMode(false)}
              returnLabel={videoSelected ? 'Video' : 'Images'}
            />
          ) : (
            <div className="relative h-full overflow-hidden rounded-md">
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
          )}
        </div>
      </div>
    </main>
  );
}
