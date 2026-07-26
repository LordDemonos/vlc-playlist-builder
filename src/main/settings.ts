import Store from 'electron-store'
import { DEFAULT_VIDEO_EXTENSIONS } from '../shared/extensions'
import type { AppSettings, DisplayMode } from '../shared/types'

function isDisplayMode(value: unknown): value is DisplayMode {
  return value === 'default' || value === 'windowed' || value === 'fullscreen'
}

const store = new Store<AppSettings>({
  name: 'vlc-playlist-builder',
  defaults: {
    lastBrowseFolder: null,
    lastSaveFolder: null,
    videoExtensions: [...DEFAULT_VIDEO_EXTENSIONS],
    displayMode: 'windowed'
  }
})

export function getSettings(): AppSettings {
  const displayMode = store.get('displayMode')
  return {
    lastBrowseFolder: store.get('lastBrowseFolder'),
    lastSaveFolder: store.get('lastSaveFolder'),
    videoExtensions: store.get('videoExtensions'),
    displayMode: isDisplayMode(displayMode) ? displayMode : 'windowed'
  }
}

export function setLastBrowseFolder(folder: string | null): void {
  store.set('lastBrowseFolder', folder)
}

export function setLastSaveFolder(folder: string | null): void {
  store.set('lastSaveFolder', folder)
}

export function setVideoExtensions(extensions: string[]): void {
  store.set('videoExtensions', extensions)
}

export function setDisplayMode(mode: DisplayMode): void {
  store.set('displayMode', mode)
}
