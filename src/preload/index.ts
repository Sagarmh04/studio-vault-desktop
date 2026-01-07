import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Define the API structure
const api = {
  // Listeners for Auth Flow
  onDeepLinkAuth: (callback: (url: string) => void) =>
    ipcRenderer.on('deep-link-auth', (_event, url) => callback(url)),

  onAuthSuccess: (callback: (data: any) => void) =>
    ipcRenderer.on('auth-success', (_event, data) => callback(data)),

  onAuthError: (callback: (error: string) => void) =>
    ipcRenderer.on('auth-error', (_event, error) => callback(error)),

  logout: () => ipcRenderer.send('logout'),
  retryAuth: () => ipcRenderer.send('retry-auth'),

  removeListeners: () => {
    ipcRenderer.removeAllListeners('deep-link-auth')
    ipcRenderer.removeAllListeners('auth-success')
    ipcRenderer.removeAllListeners('auth-error')
  }
}

// Expose APIs
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // FIX: Cast window to 'any' to silence the "Property does not exist" error
  // @ts-ignore (Optional, but helps with some strict configs)
  (window as any).electron = electronAPI
    // @ts-ignore
    (window as any).api = api
}