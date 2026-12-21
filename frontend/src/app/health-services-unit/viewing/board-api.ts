import type { BoardTicket } from './board-model';

export type ImageItem = {
  itemId: number;
  imageId: number;
  name: string;
  revision: string;
};
export type VideoItem = { itemId: number; videoId: number; name: string };
export type Announcement = { itemId: number; text: string };
export type DisplayConfig = {
  selected: 'IMAGE' | 'VIDEO';
  isVideoMuted: boolean;
  queueSoundEnabled: boolean;
};

async function read<T>(operation: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/health-services-unit/api/${operation}`, {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
  });
  if (!response.ok) throw new Error('Queue data is temporarily unavailable.');
  return response.json() as Promise<T>;
}

async function readList<T>(
  operation: string,
  field: 'tickets' | 'items',
  signal: AbortSignal,
) {
  const result = await read<Record<typeof field, T[]>>(operation, signal);
  if (!Array.isArray(result?.[field])) throw new Error('Invalid queue data.');
  return result[field];
}

export const boardApi = {
  tickets: (signal: AbortSignal) =>
    readList<BoardTicket>('getTodayTickets', 'tickets', signal),
  announcements: (signal: AbortSignal) =>
    readList<Announcement>('announcements', 'items', signal),
  images: (signal: AbortSignal) =>
    readList<ImageItem>('heroPlaylist', 'items', signal),
  videos: (signal: AbortSignal) =>
    readList<VideoItem>('videoPlaylist', 'items', signal),
  display: (signal: AbortSignal) =>
    read<DisplayConfig>('displayConfig', signal),
};
