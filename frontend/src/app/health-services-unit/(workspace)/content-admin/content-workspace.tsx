'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { changeContent, refreshContent } from './actions';
import type {
  Announcement,
  Command,
  Content,
  RunCommand,
} from './content-types';
import { MediaLibrary } from './media-library';
import { PlaylistEditor } from './playlist-editor';

const AREAS = [
  'Primary Control',
  'Video Content',
  'Slideshow Images',
  'Display Information',
] as const;

function DisplayControl({
  content,
  run,
}: {
  content: Content;
  run: RunCommand;
}) {
  const [selected, setSelected] = useState(content.display.selected);
  const [muted, setMuted] = useState(Boolean(content.display.muted));
  const [queueSoundEnabled, setQueueSoundEnabled] = useState(
    Boolean(content.display.queueSoundEnabled),
  );
  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void run({ action: 'display.save', selected, muted, queueSoundEnabled });
      }}
    >
      <div className="flex flex-wrap gap-4">
        <label className="grid gap-1 text-sm">
          Display mode
          <NativeSelect
            value={selected}
            onChange={(event) =>
              setSelected(event.target.value === 'VIDEO' ? 'VIDEO' : 'IMAGE')
            }
          >
            <option value="IMAGE">Slideshow images</option>
            <option value="VIDEO" disabled={!content.hasPlayableVideo}>
              Video playlist
            </option>
          </NativeSelect>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={muted}
            onChange={(event) => setMuted(event.target.checked)}
          />{' '}
          Mute videos
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={queueSoundEnabled}
            onChange={(event) => setQueueSoundEnabled(event.target.checked)}
          />
          Play queue chime
        </label>
      </div>
      {!content.hasPlayableVideo && (
        <p className="text-sm text-muted-foreground">
          Activate a playlist with a playable video to select Video.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        Reload viewing devices after changing the active video playlist.
      </p>
      <Button
        type="submit"
        disabled={selected === 'VIDEO' && !content.hasPlayableVideo}
      >
        Save display settings
      </Button>
    </form>
  );
}

function Announcements({
  rows,
  run,
}: {
  rows: Announcement[];
  run: RunCommand;
}) {
  const [editing, setEditing] = useState<Announcement | null>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (
      await run({
        action: 'announcement.save',
        id: editing?.id,
        text: String(form.get('text')),
        order: Number(form.get('order')),
        active: form.get('active') === 'on',
      })
    ) {
      setEditing(undefined);
    }
  }
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <Button onClick={() => setEditing(null)}>Add announcement</Button>
      {editing !== undefined && (
        <form
          key={editing?.id ?? 'new'}
          className="grid gap-3 rounded-lg border p-3"
          onSubmit={submit}
        >
          <label className="grid gap-1 text-sm">
            Announcement text
            <textarea
              name="text"
              required
              maxLength={500}
              defaultValue={editing?.text ?? ''}
              className="min-h-20 rounded-lg border bg-background p-2"
            />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              Order{' '}
              <Input
                name="order"
                type="number"
                min={1}
                required
                defaultValue={
                  editing?.order ??
                  Math.max(0, ...rows.map((row) => row.order)) + 1
                }
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editing ? Boolean(editing.active) : true}
              />{' '}
              Active
            </label>
            <Button type="submit">Save announcement</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(undefined)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      <ul className="divide-y rounded-lg border">
        {rows.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">
            No announcements.
          </li>
        )}
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-start gap-2 p-3 text-sm"
          >
            <div className="mr-auto min-w-0 break-words">
              <p className="font-medium">{row.text}</p>
              <p className="text-muted-foreground">
                Order {row.order} · {row.active ? 'Active' : 'Inactive'} ·{' '}
                {row.updated?.slice(0, 16).replace('T', ' ')}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void run({
                  action: 'announcement.save',
                  id: row.id,
                  text: row.text,
                  order: row.order,
                  active: !row.active,
                })
              }
            >
              {row.active ? 'Make inactive' : 'Make active'}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                if (window.confirm(`Delete this announcement?\n${row.text}`))
                  void run({ action: 'announcement.delete', id: row.id });
              }}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ContentWorkspace({ initial }: { initial: Content }) {
  const [content, setContent] = useState(initial);
  const [area, setArea] = useState<(typeof AREAS)[number]>('Primary Control');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const operation = useRef(false);

  async function run(
    work?: () => Promise<{ ok: true } | { ok: false; error: string }>,
  ) {
    if (operation.current) return false;
    operation.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      if (work) {
        const result = await work();
        if (!result.ok) {
          setMessage({ text: result.error, error: true });
          return false;
        }
      }
      const result = await refreshContent();
      if (result.ok) {
        setContent(result.data);
        setMessage({ text: work ? 'Content saved.' : 'Content refreshed.' });
      } else
        setMessage({
          text: work
            ? 'Content was saved. Refresh to load the latest state.'
            : result.error,
          error: true,
        });
      return Boolean(work) || result.ok;
    } catch {
      setMessage({
        text: 'The request could not be confirmed. Refresh before retrying.',
        error: true,
      });
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function mutate(command: Command) {
    return run(() => changeContent(command));
  }
  function upload(data: FormData) {
    const file = data.get('image');
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 ** 2) {
      setMessage({ text: 'Choose an image up to 10 MiB.', error: true });
      return Promise.resolve(false);
    }
    return run(async () => {
      const response = await fetch('/health-services-unit/content-admin/media/upload', {
        method: 'POST',
        body: data,
      });
      if (response.ok) return { ok: true };
      const reply: { message?: unknown } | null = await response
        .json()
        .catch(() => null);
      return {
        ok: false,
        error:
          typeof reply?.message === 'string'
            ? reply.message
            : 'The image could not be uploaded.',
      };
    });
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Content sections" className="flex flex-wrap gap-2">
        {AREAS.map((name) => (
          <Button
            key={name}
            variant={area === name ? 'default' : 'outline'}
            aria-pressed={area === name}
            disabled={busy}
            onClick={() => setArea(name)}
          >
            {name}
          </Button>
        ))}
        <Button
          className="ml-auto"
          variant="outline"
          disabled={busy}
          onClick={() => void run()}
        >
          Refresh
        </Button>
      </nav>
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          Working…
        </p>
      )}
      {message && (
        <p
          role={message.error ? 'alert' : 'status'}
          className={
            message.error
              ? 'text-sm text-destructive'
              : 'text-sm text-muted-foreground'
          }
        >
          {message.text}
        </p>
      )}
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-4"
        aria-label={area}
      >
        {area === 'Primary Control' && (
          <DisplayControl
            key={`${content.display.selected}:${content.display.muted}:${content.display.queueSoundEnabled}`}
            content={content}
            run={mutate}
          />
        )}
        {area === 'Video Content' && (
          <>
            <MediaLibrary
              kind="video"
              content={content}
              run={mutate}
              upload={upload}
            />
            <PlaylistEditor kind="video" content={content} run={mutate} />
          </>
        )}
        {area === 'Slideshow Images' && (
          <>
            <MediaLibrary
              kind="image"
              content={content}
              run={mutate}
              upload={upload}
            />
            <PlaylistEditor kind="image" content={content} run={mutate} />
          </>
        )}
        {area === 'Display Information' && (
          <Announcements rows={content.announcements} run={mutate} />
        )}
      </fieldset>
    </div>
  );
}
