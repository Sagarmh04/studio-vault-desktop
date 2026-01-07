import { app, shell, BrowserWindow, safeStorage, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import path from 'path'
import fs from 'fs'
import axios from 'axios'

let mainWindow: BrowserWindow | null = null
let refreshTimer: NodeJS.Timeout | null = null

// --- CONFIGURATION ---
const COGNITO_DOMAIN = "auth.studiovault.in"
const CLIENT_ID = "2e49p9ffj0s5vt12gor6qmguji" // Your Client ID
const REDIRECT_URI = "studiovault://auth"
const SESSION_FILE = path.join(app.getPath('userData'), 'secure-session.json')

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    title: "StudioVault",
    icon: path.join(__dirname, '../../resources/icon.png'),
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    // TRIGGER AUTO-LOGIN ON LAUNCH
    tryAutoLogin()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ====================================================================
//  SECURE STORAGE & AUTO-LOGIN LOGIC
// ====================================================================

// 1. Save Tokens (Encrypted)
function saveSession(tokens: any) {
  if (!safeStorage.isEncryptionAvailable()) {
    console.error("Encryption not available!")
    return
  }
  try {
    const data = JSON.stringify(tokens)
    const encrypted = safeStorage.encryptString(data)
    fs.writeFileSync(SESSION_FILE, encrypted)
    console.log("Session saved securely.")

    // Start the silent refresh timer
    startRefreshTimer(tokens.refresh_token)
  } catch (err) {
    console.error("Failed to save session:", err)
  }
}

// 2. Load & Refresh Tokens (On App Start)
async function tryAutoLogin() {
  if (!fs.existsSync(SESSION_FILE)) {
    console.log("No previous session found.")
    if (mainWindow) mainWindow.webContents.send('auth-error', 'No session found')
    return
  }

  try {
    console.log("Found session file, attempting auto-login...")
    const encrypted = fs.readFileSync(SESSION_FILE)
    const decrypted = safeStorage.decryptString(encrypted)
    const tokens = JSON.parse(decrypted)

    if (tokens.refresh_token) {
      // Use the Refresh Token to get a fresh Access Token
      await refreshAccessToken(tokens.refresh_token)
    } else {
      if (mainWindow) mainWindow.webContents.send('auth-error', 'Invalid session')
    }
  } catch (err) {
    console.error("Auto-login failed (session might be corrupt):", err)
    if (mainWindow) mainWindow.webContents.send('auth-error', 'Session expired')
  }
}

// 3. The Refresh Logic (Talks to AWS)
async function refreshAccessToken(refreshToken: string) {
  try {
    const url = `https://${COGNITO_DOMAIN}/oauth2/token`
    const params = new URLSearchParams()
    params.append('grant_type', 'refresh_token')
    params.append('client_id', CLIENT_ID)
    params.append('refresh_token', refreshToken)

    const response = await axios.post(url, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 10000 // 10 second timeout
    })

    console.log("Token Refreshed Successfully!")

    // Update our current tokens (Cognito may or may not return a new refresh token)
    const newTokens = {
      ...response.data,
      refresh_token: response.data.refresh_token || refreshToken // Keep old if new one not sent
    }

    // Save and Notify UI
    saveSession(newTokens)
    if (mainWindow) mainWindow.webContents.send('auth-success', newTokens)

  } catch (error: any) {
    console.error("Failed to refresh token:", error?.code || error?.response?.data || error.message)

    // Check if it's a network error
    const isNetworkError = error.code === 'ENOTFOUND' ||
      error.code === 'ENETUNREACH' ||
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNREFUSED' ||
      error.message?.includes('Network Error') ||
      error.message?.includes('timeout')

    if (isNetworkError) {
      // Don't delete session on network error - user can retry
      if (mainWindow) mainWindow.webContents.send('auth-error', 'no-internet')
    } else {
      // Token is invalid/revoked - clear session
      if (fs.existsSync(SESSION_FILE)) fs.unlinkSync(SESSION_FILE)
      if (mainWindow) mainWindow.webContents.send('auth-error', 'Session expired')
    }
  }
}

// 4. Timer to refresh every 50 minutes (so it never expires while open)
function startRefreshTimer(refreshToken: string) {
  if (refreshTimer) clearInterval(refreshTimer)
  refreshTimer = setInterval(() => {
    console.log("Performing silent token refresh...")
    refreshAccessToken(refreshToken)
  }, 50 * 60 * 1000) // 50 Minutes
}

// ====================================================================
//  INITIAL LOGIN HANDLER
// ====================================================================

async function handleAuthUrl(url: string) {
  try {
    const urlObj = new URL(url)
    const code = urlObj.searchParams.get('code')
    if (!code) return

    console.log("Exchanging code for token...")
    const tokenEndpoint = `https://${COGNITO_DOMAIN}/oauth2/token`
    const params = new URLSearchParams()
    params.append('grant_type', 'authorization_code')
    params.append('client_id', CLIENT_ID)
    params.append('code', code)
    params.append('redirect_uri', REDIRECT_URI)

    const response = await axios.post(tokenEndpoint, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    })

    console.log("Login Success!")
    saveSession(response.data) // <--- SAVE TO DISK HERE

    if (mainWindow) mainWindow.webContents.send('auth-success', response.data)

  } catch (error: any) {
    console.error("Login Error:", error?.response?.data || error.message)
    if (mainWindow) mainWindow.webContents.send('auth-error', error.message)
  }
}

// ====================================================================
//  APP LIFECYCLE
// ====================================================================

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('studiovault', process.execPath, [path.resolve(process.argv[1])])
  }
} else {
  app.setAsDefaultProtocolClient('studiovault')
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
      const url = commandLine.pop()
      if (url?.startsWith('studiovault://')) handleAuthUrl(url)
    }
  })

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.studiovault.app')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    createWindow()
    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })

    // Handle macOS deep links
    app.on('open-url', (event, url) => {
      event.preventDefault()
      handleAuthUrl(url)
    })

    // Handle Logout
    ipcMain.on('logout', () => {
      console.log("Logging out...")
      if (refreshTimer) {
        clearInterval(refreshTimer)
        refreshTimer = null
      }
      if (fs.existsSync(SESSION_FILE)) {
        fs.unlinkSync(SESSION_FILE)
      }
    })

    // Handle Retry Auth (for network errors)
    ipcMain.on('retry-auth', () => {
      console.log("Retrying authentication...")
      tryAutoLogin()
    })
  })
}