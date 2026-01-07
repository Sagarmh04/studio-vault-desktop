import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      onDeepLinkAuth: (callback: (url: string) => void) => void
      onAuthSuccess: (callback: (data: any) => void) => void
      onAuthError: (callback: (error: string) => void) => void
      logout: () => void
      retryAuth: () => void
      removeListeners: () => void
    }
  }
}