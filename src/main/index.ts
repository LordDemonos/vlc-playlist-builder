import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { dirname, join } from 'path'
import { writeM3uPlaylist } from './exportM3u'
import { installAppMenu } from './menu'
import { scanRoots } from './scanner'
import {
  getSettings,
  setDisplayMode,
  setLastBrowseFolder,
  setLastSaveFolder
} from './settings'
import type {
  DisplayMode,
  ExportRequest,
  ExportResult,
  ScanCompletePayload,
  ScanProgress,
  ScanRoot
} from '../shared/types'

let mainWindow: BrowserWindow | null = null
let scanGeneration = 0
let activeAbort: AbortController | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 800,
    minHeight: 560,
    show: false,
    backgroundColor: '#09090b',
    title: 'VLC Playlist Builder',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function sendProgress(progress: ScanProgress): void {
  mainWindow?.webContents.send('scan:progress', progress)
}

function registerIpc(): void {
  ipcMain.handle('settings:get', () => getSettings())

  ipcMain.handle('settings:setDisplayMode', (_event, mode: DisplayMode) => {
    setDisplayMode(mode)
    return getSettings()
  })

  ipcMain.handle('dialog:selectFolder', async () => {
    const settings = getSettings()
    try {
      const result = await dialog.showOpenDialog(mainWindow!, {
        title: 'Select video folder',
        defaultPath: settings.lastBrowseFolder ?? undefined,
        properties: ['openDirectory']
      })
      if (result.canceled || result.filePaths.length === 0) return null
      const folder = result.filePaths[0]!
      setLastBrowseFolder(folder)
      return folder
    } finally {
      // Native dialogs on Windows can leave the BrowserWindow without keyboard focus.
      mainWindow?.focus()
    }
  })

  ipcMain.handle('dialog:savePlaylist', async (_event, defaultName: string) => {
    const settings = getSettings()
    try {
      const result = await dialog.showSaveDialog(mainWindow!, {
        title: 'Save VLC playlist',
        defaultPath: settings.lastSaveFolder
          ? join(settings.lastSaveFolder, defaultName)
          : defaultName,
        filters: [
          { name: 'M3U8 Playlist', extensions: ['m3u8'] },
          { name: 'M3U Playlist', extensions: ['m3u'] }
        ]
      })
      if (result.canceled || !result.filePath) return null
      setLastSaveFolder(dirname(result.filePath))
      return result.filePath
    } finally {
      mainWindow?.focus()
    }
  })

  ipcMain.handle('scan:start', async (_event, roots: ScanRoot[]): Promise<ScanCompletePayload> => {
    activeAbort?.abort()
    scanGeneration += 1
    const generation = scanGeneration
    const controller = new AbortController()
    activeAbort = controller

    const settings = getSettings()
    const { library, progress } = await scanRoots({
      roots,
      extensions: settings.videoExtensions,
      signal: controller.signal,
      generation,
      onProgress: sendProgress
    })

    if (activeAbort === controller) {
      activeAbort = null
    }

    return { generation, library, progress }
  })

  ipcMain.handle('scan:cancel', () => {
    activeAbort?.abort()
    return true
  })

  ipcMain.handle('export:save', async (_event, request: ExportRequest): Promise<ExportResult> => {
    // Integrity: only serialize the explicit visible path list from the renderer snapshot.
    const result = await writeM3uPlaylist(request)
    if (result.ok) {
      setLastSaveFolder(dirname(result.path))
    }
    return result
  })
}

app.whenReady().then(() => {
  installAppMenu()
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
