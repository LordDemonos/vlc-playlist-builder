import type { PlaylistMakerApi } from './index'

declare global {
  interface Window {
    playlistMaker: PlaylistMakerApi
  }
}

export {}
