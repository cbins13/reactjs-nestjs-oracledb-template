'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type {
  Content,
  ImageAsset,
  RunCommand,
  VideoAsset,
} from './content-types';

const PAGE_SIZE = 12;

export function MediaLibrary({
  kind,
  content,
  run,
  upload,
}: {
  kind: 'image' | 'video';
  content: Content;
  run: RunCommand;
  upload: (data: FormData) => Promise<boolean>;
}) {
  const video = kind === 'video';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const library: (ImageAsset | VideoAsset)[] = video
    ? content.videos
    : content.images;
  const items = library.filter((asset) =>
    `${asset.name} ${'fileName' in asset ? asset.fileName : ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const ok = video
      ? await run({
          action: 'video.register',
          fileName: String(data.get('fileName')),
          name: String(data.get('name')),
        })
      : await upload(data);
    if (ok) form.reset();
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {video ? 'Video library' : 'Image library'}
        </h3>
        <Input
          className="w-60"
          aria-label={`Search ${kind} library`}
          placeholder={`Search ${kind}s…`}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={add}>
        {video ? (
          <label className="grid gap-1 text-sm">
            Unregistered file
            <NativeSelect name="fileName" required>
              <option value="">Select an existing file</option>
              {content.candidates.map((file) => (
                <option key={file}>{file}</option>
              ))}
            </NativeSelect>
          </label>
        ) : (
          <label className="grid gap-1 text-sm">
            Image file
            <Input
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              required
            />
          </label>
        )}
        <label className="grid gap-1 text-sm">
          {video ? 'Display name' : 'Display name (optional)'}
          <Input
            name={video ? 'name' : 'imageName'}
            required={video}
            maxLength={255}
          />
        </label>
        <Button type="submit" disabled={video && !content.candidates.length}>
          {video ? 'Register video' : 'Upload image'}
        </Button>
      </form>
      {video && content.candidates.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No unregistered video files found in the configured directory.
        </p>
      )}
      <ul className="divide-y rounded-lg border">
        {items.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">
            No {kind}s to show.
          </li>
        )}
        {items
          .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
          .map((asset) => (
            <li key={asset.id} className="grid gap-2 p-3 text-sm">
              <div className="flex flex-wrap items-start gap-3">
                {!('fileName' in asset) && (
                  <img
                    src={`/health-services-unit/content-admin/media/${asset.id}`}
                    width={80}
                    height={50}
                    alt={asset.name}
                    className="h-12 w-20 rounded bg-muted object-cover"
                  />
                )}
                <div className="mr-auto min-w-0 break-words">
                  <p className="font-medium">{asset.name}</p>
                  <p className="text-muted-foreground">
                    {'fileName' in asset &&
                      `${asset.fileName} · ${asset.mime} · ${(asset.size / 1024 ** 2).toFixed(2)} MiB · ${asset.active ? 'Active' : 'Inactive'} · `}
                    {asset.created?.slice(0, 16).replace('T', ' ')}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    const question = video
                      ? `Remove "${asset.name}" from the video library?`
                      : `Delete "${asset.name}" and remove it from every image playlist?`;
                    if (window.confirm(question))
                      void run({
                        action: video ? 'video.delete' : 'image.delete',
                        id: asset.id,
                      });
                  }}
                >
                  Delete
                </Button>
              </div>
              <form
                key={`${asset.id}:${asset.name}:${'active' in asset ? asset.active : ''}`}
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  const name = String(data.get('name') ?? '');
                  void run(
                    'active' in asset
                      ? {
                          action: 'video.save',
                          id: asset.id,
                          name,
                          active: data.get('active') === 'on',
                        }
                      : { action: 'image.rename', id: asset.id, name },
                  );
                }}
              >
                <Input
                  name="name"
                  defaultValue={asset.name}
                  className="w-52"
                  aria-label={`Display name for ${asset.name}`}
                  required
                  maxLength={255}
                />
                {'active' in asset && (
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={Boolean(asset.active)}
                    />{' '}
                    Active
                  </label>
                )}
                <Button size="sm" variant="outline" type="submit">
                  Save
                </Button>
              </form>
            </li>
          ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span>
            Page {current} of {pages}
          </span>
          <Button
            variant="outline"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
