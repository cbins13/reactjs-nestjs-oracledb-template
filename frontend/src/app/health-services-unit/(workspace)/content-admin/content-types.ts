export type ImageAsset = { id: number; name: string; created: string };
export type VideoAsset = ImageAsset & {
  fileName: string;
  mime: string;
  size: number;
  active: number;
};
export type Playlist = { id: number; name: string; active: number };
export type Item = {
  id: number;
  assetId: number;
  playlistId: number;
  order: number;
  active: number;
};
export type Announcement = {
  id: number;
  text: string;
  order: number;
  active: number;
  updated: string;
};
export type Content = {
  display: { selected: 'IMAGE' | 'VIDEO'; muted: number; queueSoundEnabled: number };
  announcements: Announcement[];
  images: ImageAsset[];
  videos: VideoAsset[];
  imagePlaylists: Playlist[];
  videoPlaylists: Playlist[];
  imageItems: Item[];
  videoItems: Item[];
  candidates: string[];
  hasPlayableVideo: boolean;
};

export type Command =
  | {
      action: 'display.save';
      selected: 'IMAGE' | 'VIDEO';
      muted: boolean;
      queueSoundEnabled: boolean;
    }
  | {
      action: 'announcement.save';
      id?: number;
      text: string;
      order: number;
      active: boolean;
    }
  | {
      action: 'announcement.delete' | 'image.delete' | 'video.delete';
      id: number;
    }
  | {
      action: 'playlist.save';
      kind: 'image' | 'video';
      id?: number;
      name: string;
    }
  | {
      action: 'playlist.activate' | 'playlist.deactivate' | 'playlist.delete';
      kind: 'image' | 'video';
      id: number;
    }
  | { action: 'image.rename'; id: number; name: string }
  | {
      action: 'imageItem.save';
      playlistId: number;
      assetId: number;
      order: number;
      active: boolean;
    }
  | {
      action: 'imageItem.delete' | 'videoItem.add';
      playlistId: number;
      assetId: number;
    }
  | { action: 'video.register'; name: string; fileName: string }
  | { action: 'video.save'; id: number; name: string; active: boolean }
  | { action: 'videoItem.move'; playlistId: number; id: number; order: number }
  | {
      action: 'videoItem.toggle';
      playlistId: number;
      id: number;
      active: boolean;
    }
  | { action: 'videoItem.delete'; playlistId: number; id: number };

export type RunCommand = (command: Command) => Promise<boolean>;
