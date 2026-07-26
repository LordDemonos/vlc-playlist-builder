import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  DisplayMode,
  ExportRequest,
  ExportResult,
  ScanCompletePayload,
  ScanProgress,
  ScanRoot
} from '../shared/types'

const api = {
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  setDisplayMode: (mode: DisplayMode): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:setDisplayMode', mode),
  selectFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectFolder'),
  savePlaylistDialog: (defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('dialog:savePlaylist', defaultName),
  startScan: (roots: ScanRoot[]): Promise<ScanCompletePayload> =>
    ipcRenderer.invoke('scan:start', roots),
  cancelScan: (): Promise<boolean> => ipcRenderer.invoke('scan:cancel'),
  savePlaylist: (request: ExportRequest): Promise<ExportResult> =>
    ipcRenderer.invoke('export:save', request),
  onScanProgress: (callback: (progress: ScanProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ScanProgress): void => {
      callback(progress)
    }
    ipcRenderer.on('scan:progress', listener)
    return () => {
      ipcRenderer.removeListener('scan:progress', listener)
    }
  }
}

export type PlaylistMakerApi = typeof api

contextBridge.exposeInMainWorld('playlistMaker', api)
