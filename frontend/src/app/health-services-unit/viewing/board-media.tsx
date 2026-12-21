'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ImageIcon, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DisplayConfig, ImageItem, VideoItem } from './board-api';

const CONTENT = '/health-services-unit/media';
const IMAGE_INTERVAL = 10_000;
const VIDEO_RETRIES = 3;

function Images({ items }: { items: ImageItem[] }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<number[]>([]);
  const visible = items.filter((item) => !failed.includes(item.itemId));
  const current = visible[index % visible.length];
  const id = current?.itemId;
  const count = visible.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setTimeout(
      () => setIndex((previous) => (previous + 1) % count),
      IMAGE_INTERVAL,
    );
    return () => window.clearTimeout(timer);
  }, [id, count]);

  if (!current) {
    return (
      <div className="grid aspect-video place-content-center justify-items-center gap-3 bg-muted/40 p-4 text-center text-sm text-muted-foreground">
        <ImageIcon aria-hidden="true" className="size-7" />
        <p>No display media available</p>
      </div>
    );
  }
  return (
    <img
      key={current.itemId}
      className="aspect-video w-full bg-black object-contain"
      src={`${CONTENT}/hero-image/${current.imageId}?v=${encodeURIComponent(current.revision)}`}
      alt={current.name}
      onError={() =>
        setFailed((previous) =>
          previous.includes(current.itemId)
            ? previous
            : [...previous, current.itemId],
        )
      }
    />
  );
}

function CurrentVideo({
  item,
  muted,
  loop,
  failed,
  ended,
}: {
  item: VideoItem;
  muted: boolean;
  loop: boolean;
  failed: () => void;
  ended: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const handledError = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function failOnce() {
    if (handledError.current) return;
    handledError.current = true;
    clearTimeout(timeout.current);
    failed();
  }

  const fail = useEffectEvent(failOnce);
  async function start(element: HTMLVideoElement, cancelled = () => false) {
    try {
      await element.play();
    } catch (error) {
      if (cancelled()) return;
      if (
        !(error instanceof DOMException) ||
        error.name !== 'NotAllowedError'
      ) {
        return failOnce();
      }
      if (!element.muted) {
        element.muted = true;
        return await start(element, cancelled);
      }
      setBlocked(true);
    } finally {
      if (!cancelled()) clearTimeout(timeout.current);
    }
  }
  const play = useEffectEvent(start);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    let cancelled = false;
    handledError.current = false;
    element.muted = muted;
    element.src = `${CONTENT}/video/${item.videoId}`;
    timeout.current = setTimeout(() => fail(), 15_000);
    void play(element, () => cancelled);
    return () => {
      cancelled = true;
      clearTimeout(timeout.current);
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [item.videoId, muted]);

  return (
    <div className="relative aspect-video bg-black">
      <video
        ref={video}
        preload="metadata"
        playsInline
        loop={loop}
        onEnded={ended}
        onError={failOnce}
        aria-label={item.name}
        className="size-full object-contain"
      />
      {blocked && (
        <div className="absolute inset-0 grid place-content-center bg-black/55">
          <Button
            type="button"
            onClick={() => {
              if (!video.current) return;
              setBlocked(false);
              timeout.current = setTimeout(failOnce, 15_000);
              void start(video.current);
            }}
          >
            <Play aria-hidden="true" /> Play video
          </Button>
        </div>
      )}
    </div>
  );
}

function VideoPlaylist({
  items,
  muted,
  fallback,
}: {
  items: VideoItem[];
  muted: boolean;
  fallback: React.ReactNode;
}) {
  const [state, setState] = useState({
    index: 0,
    retries: 0,
    excluded: [] as number[],
    revision: 0,
  });
  const item = items[state.index];
  if (!item || state.excluded.length === items.length) return fallback;

  function advance(failure: boolean) {
    setState((current) => {
      if (failure && current.retries < VIDEO_RETRIES) {
        return {
          ...current,
          retries: current.retries + 1,
          revision: current.revision + 1,
        };
      }
      const excluded = failure
        ? [...current.excluded, current.index]
        : current.excluded;
      const index = items.findIndex(
        (_, offset) =>
          !excluded.includes((current.index + 1 + offset) % items.length),
      );
      return {
        index: index < 0 ? 0 : (current.index + 1 + index) % items.length,
        excluded,
        retries: 0,
        revision: current.revision + 1,
      };
    });
  }

  return (
    <CurrentVideo
      key={state.revision}
      item={item}
      muted={muted}
      loop={items.length - state.excluded.length === 1}
      failed={() => advance(true)}
      ended={() => advance(false)}
    />
  );
}

export function BoardMedia({
  config,
  images,
  videos,
}: {
  config: DisplayConfig | null;
  images: ImageItem[];
  videos: VideoItem[];
}) {
  const fallback = (
    <Images
      key={images
        .map(
          ({ itemId, imageId, revision }) => `${itemId}:${imageId}:${revision}`,
        )
        .join(',')}
      items={images}
    />
  );
  return (
    <section
      aria-label="Clinic media"
      className="h-full overflow-hidden rounded-xl border bg-card"
    >
      {config?.selected === 'VIDEO' && videos.length ? (
        <VideoPlaylist
          key={`${config.isVideoMuted}:${videos.map(({ itemId, videoId }) => `${itemId}:${videoId}`).join(',')}`}
          items={videos}
          muted={config.isVideoMuted}
          fallback={fallback}
        />
      ) : (
        fallback
      )}
    </section>
  );
}
