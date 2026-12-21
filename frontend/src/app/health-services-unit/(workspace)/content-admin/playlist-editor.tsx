'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Content, RunCommand } from './content-types';

export function PlaylistEditor({
  kind,
  content,
  run,
}: {
  kind: 'image' | 'video';
  content: Content;
  run: RunCommand;
}) {
  const video = kind === 'video';
  const playlists = video ? content.videoPlaylists : content.imagePlaylists;
  const assets = video ? content.videos : content.images;
  const items = video ? content.videoItems : content.imageItems;
  const [selection, select] = useState<number>();
  const [assetId, setAssetId] = useState('');
  const playlist = playlists.find(({ id }) => id === selection) ?? playlists[0];
  const members = items.filter((item) => item.playlistId === playlist?.id);
  const available = assets.filter(
    (asset) =>
      !members.some((item) => item.assetId === asset.id) &&
      (!('active' in asset) || asset.active),
  );
  const active = playlists.find((entry) => entry.active);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get('name') ?? '');
    if (await run({ action: 'playlist.save', kind, name })) form.reset();
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div>
        <h3 className="font-semibold">
          {video ? 'Video playlists' : 'Image playlists'}
        </h3>
        <p className="text-sm text-muted-foreground">
          On display: {active?.name ?? 'No active playlist'}
        </p>
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={create}>
        <Input
          name="name"
          className="w-56"
          placeholder="Playlist name"
          aria-label="New playlist name"
          required
          maxLength={255}
        />
        <Button variant="outline" type="submit">
          Create playlist
        </Button>
      </form>
      {playlist && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Editing playlist
              <NativeSelect
                value={playlist.id}
                onChange={(e) => {
                  select(Number(e.target.value));
                  setAssetId('');
                }}
              >
                {playlists.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button
              variant="outline"
              disabled={Boolean(playlist.active)}
              onClick={() =>
                void run({ action: 'playlist.activate', kind, id: playlist.id })
              }
            >
              Set active
            </Button>
            {video && (
              <Button
                variant="outline"
                disabled={!playlist.active}
                onClick={() =>
                  void run({
                    action: 'playlist.deactivate',
                    kind,
                    id: playlist.id,
                  })
                }
              >
                Deactivate
              </Button>
            )}
            <Button
              variant="destructive"
              disabled={Boolean(playlist.active) || playlists.length < 2}
              onClick={() => {
                if (
                  window.confirm(
                    `Delete playlist "${playlist.name}" and its memberships?`,
                  )
                )
                  void run({
                    action: 'playlist.delete',
                    kind,
                    id: playlist.id,
                  });
              }}
            >
              Delete playlist
            </Button>
          </div>
          <form
            key={`${playlist.id}:${playlist.name}`}
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run({
                action: 'playlist.save',
                kind,
                id: playlist.id,
                name: String(new FormData(e.currentTarget).get('name') ?? ''),
              });
            }}
          >
            <Input
              name="name"
              defaultValue={playlist.name}
              className="w-56"
              aria-label="Rename selected playlist"
              required
              maxLength={255}
            />
            <Button variant="outline" type="submit">
              Rename playlist
            </Button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect
              value={assetId}
              aria-label="Media to add"
              onChange={(e) => setAssetId(e.target.value)}
            >
              <option value="">Select {kind}</option>
              {available.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              disabled={
                !available.some((asset) => asset.id === Number(assetId))
              }
              onClick={async () => {
                const asset = Number(assetId);
                const result = video
                  ? await run({
                      action: 'videoItem.add',
                      playlistId: playlist.id,
                      assetId: asset,
                    })
                  : await run({
                      action: 'imageItem.save',
                      playlistId: playlist.id,
                      assetId: asset,
                      order:
                        Math.max(0, ...members.map(({ order }) => order)) + 1,
                      active: true,
                    });
                if (result) setAssetId('');
              }}
            >
              Add to playlist
            </Button>
          </div>
          <ul className="divide-y rounded-lg border">
            {members.length === 0 && (
              <li className="p-3 text-sm text-muted-foreground">
                This playlist has no items.
              </li>
            )}
            {members.map((item) => {
              const name =
                assets.find((asset) => asset.id === item.assetId)?.name ??
                'Unavailable item';
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-2 p-3 text-sm"
                >
                  <p className="mr-auto min-w-0 break-words font-medium">
                    {name}
                  </p>
                  <label className="flex items-center gap-1">
                    Order{' '}
                    <Input
                      key={item.order}
                      className="w-20"
                      type="number"
                      min={1}
                      max={video ? members.length : undefined}
                      defaultValue={item.order}
                      aria-label={`Order for ${name}`}
                      onBlur={async (e) => {
                        const input = e.currentTarget;
                        const order = input.valueAsNumber;
                        if (order === item.order) return;
                        if (
                          !input.checkValidity() ||
                          !Number.isSafeInteger(order) ||
                          order < 1
                        ) {
                          input.value = String(item.order);
                          return;
                        }
                        const ok = video
                          ? await run({
                              action: 'videoItem.move',
                              playlistId: playlist.id,
                              id: item.id,
                              order,
                            })
                          : await run({
                              action: 'imageItem.save',
                              playlistId: playlist.id,
                              assetId: item.assetId,
                              order,
                              active: Boolean(item.active),
                            });
                        if (!ok) input.value = String(item.order);
                      }}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void run(
                        video
                          ? {
                              action: 'videoItem.toggle',
                              playlistId: playlist.id,
                              id: item.id,
                              active: !item.active,
                            }
                          : {
                              action: 'imageItem.save',
                              playlistId: playlist.id,
                              assetId: item.assetId,
                              order: item.order,
                              active: !item.active,
                            },
                      )
                    }
                  >
                    {item.active ? 'Make inactive' : 'Make active'}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (
                        !window.confirm(`Remove "${name}" from this playlist?`)
                      )
                        return;
                      void run(
                        video
                          ? {
                              action: 'videoItem.delete',
                              playlistId: playlist.id,
                              id: item.id,
                            }
                          : {
                              action: 'imageItem.delete',
                              playlistId: playlist.id,
                              assetId: item.assetId,
                            },
                      );
                    }}
                  >
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
